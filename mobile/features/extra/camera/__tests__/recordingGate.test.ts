import { createRecordingGate } from '../recordingGate';

test('a stop requested before the recorder has really started is applied once it starts', () => {
  const gate = createRecordingGate();
  gate.starting();
  expect(gate.requestStop()).toBe('deferred');
  expect(gate.started()).toBe(true); // caller must stop right away
});

test('a stop after the recorder started happens immediately', () => {
  const gate = createRecordingGate();
  gate.starting();
  expect(gate.started()).toBe(false);
  expect(gate.requestStop()).toBe('stop-now');
});

test('a new recording forgets an old stop request', () => {
  const gate = createRecordingGate();
  gate.starting();
  gate.requestStop();
  gate.starting();
  expect(gate.started()).toBe(false);
});

test('stopping when nothing is recording does nothing', () => {
  const gate = createRecordingGate();
  expect(gate.requestStop()).toBe('idle');
  gate.starting();
  gate.started();
  gate.finished();
  expect(gate.requestStop()).toBe('idle');
});
