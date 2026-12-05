import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, Text } from 'react-native';
import { createDurationStore } from '../../media/durations';
import { createMediaStorage } from '../mediaStorage';
import { MediaProvider, SHOTS_FOLDER, useMedia, type MediaContextValue } from '../MediaProvider';
import { ReadyGate } from '../ReadyGate';
import { createMemoryFolder, createMemoryPending, memoryTextIO } from '../testing/fakes';

const T = new Date(2026, 8, 28, 23, 4, 5);
const SHOT = 'RC_20260928_230405.jpg';

function makeApp(folderOpts: Parameters<typeof createMemoryFolder>[0] = {}) {
  const folder = createMemoryFolder(folderOpts);
  const pending = createMemoryPending();
  const storage = createMediaStorage({ folder, pending, now: () => T });
  const durations = createDurationStore(memoryTextIO());
  let ctx!: MediaContextValue;
  function Probe() {
    ctx = useMedia();
    return <Text>{`shots:${ctx.items.map((i) => i.id).join(',')}`}</Text>;
  }
  const renderGate = () =>
    render(
      <MediaProvider storage={storage} durations={durations}>
        <ReadyGate>
          <Text>APP</Text>
          <Probe />
        </ReadyGate>
      </MediaProvider>,
    );
  return { folder, pending, storage, renderGate, media: () => ctx };
}

test('shows the app straight away when the folder is ready', async () => {
  await makeApp().renderGate();
  expect(await screen.findByText('APP')).toBeTruthy();
});

test('shows the shots already in the folder, newest first', async () => {
  const { folder, renderGate } = makeApp({ events: [SHOTS_FOLDER] });
  folder.files.set(`${SHOTS_FOLDER}/${SHOT}`, 'x');
  folder.files.set(`${SHOTS_FOLDER}/RC_20260929_010000.mp4`, 'x');
  await renderGate();
  expect(await screen.findByText(`shots:RC_20260929_010000.mp4,${SHOT}`)).toBeTruthy();
});

test('shows folder setup until a folder is chosen, then the app', async () => {
  await makeApp({ ready: false }).renderGate();
  await fireEvent.press(await screen.findByText('Choose folder'));
  expect(await screen.findByText('APP')).toBeTruthy();
});

test('cancelling the folder picker keeps setup and explains why', async () => {
  await makeApp({ ready: false, setupResult: false }).renderGate();
  await fireEvent.press(await screen.findByText('Choose folder'));
  expect(await screen.findByText(/No folder selected/)).toBeTruthy();
});

test('a folder the backend refuses shows the reason and keeps setup', async () => {
  const reason = 'This folder can’t be used.';
  await makeApp({ ready: false, setupError: reason }).renderGate();
  await fireEvent.press(await screen.findByText('Choose folder'));
  expect(await screen.findByText(reason)).toBeTruthy();
});

test('held shots are saved once a folder is chosen', async () => {
  const { folder, pending, storage, renderGate } = makeApp({ ready: false });
  await storage.save('file:///tmp/a.jpg', 'photo', SHOTS_FOLDER);
  await renderGate();
  expect(await screen.findByText('1 shot waiting to be saved.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Choose folder'));
  expect(await screen.findByText('APP')).toBeTruthy();
  expect(folder.files.has(`${SHOTS_FOLDER}/${SHOT}`)).toBe(true);
  expect(pending.files.size).toBe(0);
});

test('a failure while saving held shots on launch never leaves the app stuck loading', async () => {
  const { storage, renderGate } = makeApp();
  storage.flushPending = async () => {
    throw new Error('flush failed');
  };
  await renderGate();
  expect(await screen.findByText('APP')).toBeTruthy();
});

test('if the folder cannot be read, the app falls back to folder setup instead of hanging', async () => {
  const { storage, renderGate } = makeApp();
  storage.list = async () => {
    throw new Error('permission revoked');
  };
  await renderGate();
  expect(await screen.findByText('Choose folder')).toBeTruthy();
});

test('a new shot shows at once with its video length, and deleting it removes both', async () => {
  const { folder, renderGate, media } = makeApp();
  await renderGate();
  await screen.findByText('APP');
  await act(async () => {
    await media().save('file:///tmp/a.mp4', 'video', 12.5);
  });
  const id = 'RC_20260928_230405.mp4';
  expect(await screen.findByText(`shots:${id}`)).toBeTruthy();
  expect(media().durationOf(id)).toBe(12.5);
  expect(await media().getShareUri(id)).toBe(`share://${SHOTS_FOLDER}/${id}`);

  await act(async () => {
    await media().remove([id]);
  });
  expect(await screen.findByText('shots:')).toBeTruthy();
  expect(folder.files.size).toBe(0);
  expect(media().durationOf(id)).toBeUndefined();
});

test('a shot that cannot reach the folder is counted as held', async () => {
  const { folder, renderGate, media } = makeApp();
  await renderGate();
  await screen.findByText('APP');
  folder.failNextImport(new Error('ENOSPC'));
  await act(async () => {
    await media().save('file:///tmp/a.jpg', 'photo');
  });
  expect(media().pendingCount).toBe(1);
  expect(media().items).toEqual([]);
});

test('a slow foreground refresh cannot drop a shot saved meanwhile', async () => {
  const handlers: ((state: string) => void)[] = [];
  // AppState.addEventListener is already a mock under jest-expo; swap it out and put the original back.
  const original = AppState.addEventListener;
  AppState.addEventListener = ((_type: string, handler: (state: string) => void) => {
    handlers.push(handler);
    return { remove() {} };
  }) as unknown as typeof AppState.addEventListener;
  const { storage, renderGate, media } = makeApp();
  await renderGate();
  await screen.findByText('APP');

  // The next foreground refresh takes its snapshot of the folder, then stalls (slow SAF folder).
  const realList = storage.list.bind(storage);
  let release!: () => void;
  const stalled = new Promise<void>((resolve) => (release = resolve));
  let calls = 0;
  storage.list = async (event) => {
    const snapshot = await realList(event);
    if (calls++ === 0) await stalled;
    return snapshot;
  };
  await act(async () => {
    handlers.forEach((h) => h('active'));
  });
  await act(async () => {
    await media().save('file:///tmp/a.jpg', 'photo');
  });
  await act(async () => {
    release();
  });

  expect(await screen.findByText(`shots:${SHOT}`)).toBeTruthy();
  AppState.addEventListener = original;
});
