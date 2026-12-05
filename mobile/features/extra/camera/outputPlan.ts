export type BoundOutputs = 'both' | 'photo' | 'video';

/**
 * Which camera outputs to bind. Older/budget devices (e.g. LEGACY camera hardware) can't run
 * preview + photo + video at once and reject the whole session, leaving photos "not bound to a valid
 * Camera". So: try both together; if the camera refuses before ever working, bind photo only and
 * switch to video just for the length of a recording.
 */
export function createOutputPlan() {
  let split = false;
  let bound: BoundOutputs = 'both';
  let isReady = false;
  let workedCombined = false;

  return {
    outputs: () => bound,
    /** Whether the bound outputs are attached and usable. */
    ready: () => isReady,
    /** The camera accepted the current outputs. */
    configured() {
      isReady = true;
      if (!split) workedCombined = true;
    },
    /** Configuring the camera failed. 'retry' means the outputs changed and it should be reconfigured. */
    failed(): 'retry' | 'fatal' {
      if (split || workedCombined) return 'fatal';
      split = true;
      bound = 'photo';
      isReady = false;
      return 'retry';
    },
    /** A recording is about to start. Returns true if the outputs change (wait for `configured`). */
    wantVideo: () => switchTo('video'),
    /** Back to photos after a recording. Returns true if the outputs change. */
    wantPhoto: () => switchTo('photo'),
  };

  function switchTo(next: 'photo' | 'video'): boolean {
    if (!split || bound === next) return false;
    bound = next;
    isReady = false;
    return true;
  }
}
