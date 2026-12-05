/**
 * Tracks whether the recorder has *actually* started. Starting can take seconds (slow devices), and a
 * stop sent before that is silently ignored by the camera — so a release during startup is deferred.
 */
export function createRecordingGate() {
  let state: 'idle' | 'starting' | 'recording' = 'idle';
  let stopWanted = false;

  return {
    /** Recording requested; the recorder is being created/started. */
    starting() {
      state = 'starting';
      stopWanted = false;
    },
    /** The recorder confirmed it started. Returns true if the caller must stop it immediately. */
    started(): boolean {
      state = 'recording';
      const stopNow = stopWanted;
      stopWanted = false;
      return stopNow;
    },
    /** The user asked to stop. */
    requestStop(): 'stop-now' | 'deferred' | 'idle' {
      if (state === 'recording') return 'stop-now';
      if (state === 'starting') {
        stopWanted = true;
        return 'deferred';
      }
      return 'idle';
    },
    /** The recording ended (finished, failed or never started). */
    finished() {
      state = 'idle';
      stopWanted = false;
    },
  };
}
