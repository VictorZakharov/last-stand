// A measure that throws leaves nothing of its own on the page for the next.

/** What a measure puts on the lab as it runs: what it does before each frame, the keys it holds down, and whether the
 *  page's motion is let run. */
export interface PutOn {
  beforeFrame: (() => void)[];
  keysHeld: Set<string>;
  readonly motionReduced: boolean;
  reduceMotion(reduced: boolean): Promise<void>;
}

/**
 * `played`, and where it throws, what it watches each frame and the keys it holds taken off `lab` again, and the
 * page's motion put back: left on, a chess state's watch on its camera threw in every state after it in the run, and
 * with motion left running the next one's camera still glided as it was held to stand. `putAway` then closes what it
 * had open; where that throws too, the first throw is the one said.
 */
export async function leavingNothingOn<T>(
  lab: PutOn, played: () => Promise<T>, putAway?: () => Promise<unknown>,
): Promise<T> {
  const watching = [...lab.beforeFrame];
  const held = [...lab.keysHeld];
  const reduced = lab.motionReduced;
  try {
    return await played();
  } catch (error) {
    lab.beforeFrame.splice(0, lab.beforeFrame.length, ...watching);
    lab.keysHeld.clear();
    for (const key of held) lab.keysHeld.add(key);
    if (lab.motionReduced !== reduced) await lab.reduceMotion(reduced);
    await putAway?.().catch(() => undefined);
    throw error;
  }
}
