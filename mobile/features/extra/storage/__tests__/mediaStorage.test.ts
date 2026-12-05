import { createMediaStorage } from '../mediaStorage';
import { createMemoryFolder, createMemoryPending } from '../testing/fakes';

const T = new Date(2026, 8, 28, 23, 4, 5);
const P = 'RC_20260928_230405.jpg';

function setup(opts: Parameters<typeof createMemoryFolder>[0] = {}) {
  const folder = createMemoryFolder({ events: ['Party'], ...opts });
  const pending = createMemoryPending();
  const storage = createMediaStorage({ folder, pending, now: () => T });
  return { folder, pending, storage };
}

describe('saving into events', () => {
  test('save moves the capture through pending into the event folder', async () => {
    const { folder, pending, storage } = setup();
    const result = await storage.save('file:///tmp/a.jpg', 'photo', 'Party');
    expect(result).toEqual({
      status: 'saved',
      item: { id: P, uri: `folder://Party/${P}`, kind: 'photo', createdAt: T.getTime(), event: 'Party' },
    });
    expect(folder.files.get(`Party/${P}`)).toBe(`pending://Party/${P}`);
    expect(pending.files.size).toBe(0);
  });

  test('two captures in the same second are both kept', async () => {
    const { folder, storage } = setup();
    await storage.save('file:///tmp/a.jpg', 'photo', 'Party');
    await storage.save('file:///tmp/b.jpg', 'photo', 'Party');
    expect([...folder.files.keys()].sort()).toEqual([`Party/${P}`, 'Party/RC_20260928_230405_1.jpg']);
  });

  test('the same file name in two events needs no renaming', async () => {
    const { folder, storage } = setup({ events: ['Party', 'Garden'] });
    await storage.save('file:///tmp/a.jpg', 'photo', 'Party');
    await storage.save('file:///tmp/b.jpg', 'photo', 'Garden');
    expect([...folder.files.keys()].sort()).toEqual([`Garden/${P}`, `Party/${P}`]);
  });

  test('saving into an event whose folder was deleted recreates it', async () => {
    const { folder, storage } = setup({ events: [] });
    const result = await storage.save('file:///tmp/a.jpg', 'photo', 'Party');
    expect(result.status).toBe('saved');
    expect(folder.events.has('Party')).toBe(true);
    expect(folder.files.has(`Party/${P}`)).toBe(true);
  });

  test('folder unavailable: the capture is held with its event, then saved after setup', async () => {
    const { folder, pending, storage } = setup({ ready: false });
    expect(await storage.save('file:///tmp/a.mp4', 'video', 'Party')).toEqual({
      status: 'pending',
      name: 'RC_20260928_230405.mp4',
      event: 'Party',
    });
    expect(await storage.pendingCount()).toBe(1);
    await storage.setup();
    expect(await storage.flushPending()).toBe(1);
    expect(pending.files.size).toBe(0);
    expect(folder.files.has('Party/RC_20260928_230405.mp4')).toBe(true);
  });

  test('copy failure keeps the capture held with the error; a later flush saves it', async () => {
    const { folder, pending, storage } = setup();
    folder.failNextImport(new Error('ENOSPC'));
    expect(await storage.save('file:///tmp/a.jpg', 'photo', 'Party')).toEqual({
      status: 'pending',
      name: P,
      event: 'Party',
      error: 'ENOSPC',
    });
    expect(pending.files.has(`Party/${P}`)).toBe(true);
    expect(await storage.flushPending()).toBe(1);
    expect(folder.files.has(`Party/${P}`)).toBe(true);
  });

  test('event folder creation failure keeps the capture held with the error', async () => {
    const { folder, storage } = setup({ events: [] });
    folder.failNextEnsure(new Error('permission denied'));
    const result = await storage.save('file:///tmp/a.jpg', 'photo', 'Party');
    expect(result).toEqual({ status: 'pending', name: P, event: 'Party', error: 'permission denied' });
  });

  test('a held shot whose name exists in the event folder is renamed, not overwritten', async () => {
    const { folder, storage } = setup({ ready: false });
    await storage.save('file:///tmp/a.jpg', 'photo', 'Party');
    folder.setReady(true);
    folder.files.set(`Party/${P}`, 'someone-else');
    expect(await storage.flushPending()).toBe(1);
    expect(folder.files.get(`Party/${P}`)).toBe('someone-else');
    expect(folder.files.get('Party/RC_20260928_230405_1.jpg')).toBe(`pending://Party/${P}`);
  });

  test('flushPending stops while the folder is unavailable', async () => {
    const { storage } = setup({ ready: false });
    await storage.save('file:///tmp/a.jpg', 'photo', 'Party');
    expect(await storage.flushPending()).toBe(0);
    expect(await storage.pendingCount()).toBe(1);
  });

  test('a save racing a pending flush imports each shot exactly once', async () => {
    const { folder, pending, storage } = setup({ async: true, destructiveCleanup: true });
    const saving = storage.save('file:///tmp/a.jpg', 'photo', 'Party');
    while (pending.files.size === 0) await Promise.resolve();
    const [result] = await Promise.all([saving, storage.flushPending()]);
    expect(result.status).toBe('saved');
    expect([...folder.files.keys()]).toEqual([`Party/${P}`]);
    expect(pending.files.size).toBe(0);
  });

  test('a save lists the event folder only once', async () => {
    const { folder, storage } = setup();
    await storage.save('file:///tmp/a.jpg', 'photo', 'Party');
    expect(folder.listCalls()).toBe(1);
  });
});

describe('reading events', () => {
  test('list shows only that event, ignores foreign files, newest first', async () => {
    const { folder, storage } = setup({ events: ['Party', 'Garden'] });
    for (const k of ['Party/.nomedia', 'Party/holiday.jpg', `Party/${P}`, 'Party/RC_20260929_010000.mp4', `Garden/${P}`])
      folder.files.set(k, 'x');
    expect((await storage.list('Party')).map((i) => [i.event, i.id])).toEqual([
      ['Party', 'RC_20260929_010000.mp4'],
      ['Party', P],
    ]);
  });

  test('delete and share act only within the given event', async () => {
    const { folder, storage } = setup({ events: ['Party', 'Garden'] });
    folder.files.set(`Party/${P}`, 'x');
    folder.files.set(`Garden/${P}`, 'x');
    await storage.delete('Party', [P, 'holiday.jpg']);
    expect([...folder.files.keys()]).toEqual([`Garden/${P}`]);
    expect(await storage.getShareUri('Garden', P)).toBe(`share://Garden/${P}`);
    await expect(storage.getShareUri('Party', P)).rejects.toThrow('Not found');
  });
});
