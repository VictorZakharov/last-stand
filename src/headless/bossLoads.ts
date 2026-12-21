// The bosses' code loading in a room (`swap/game/bossReady.ts`), for a harness to wait on: a boss's chunk is imported
// while the room steps on, so the step its boss comes at follows how busy its thread's machine is. `lab fight` waits
// out each load before its next step, so a room fought again from its seed comes to the same fight (its twins).
const pending = new Set<Promise<unknown>>();

/** `load` counted as in flight until it settles; itself. */
export function loadingBoss<T>(load: Promise<T>): Promise<T> {
  pending.add(load);
  void load.finally(() => pending.delete(load)).catch(() => undefined);
  return load;
}

/** Whether a boss's code is loading in this room. */
export const bossesLoading = (): boolean => pending.size > 0;

/** A room handler must settle any loads it started before returning control to the SDK. */
export const waitForBosses = (): Promise<void> | undefined =>
  pending.size ? Promise.all(pending).then(() => undefined) : undefined;
