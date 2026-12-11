// Whether the page runs an older build than the worker that controls it, read from the caches alone as the page starts
// (ui/pwa.ts, #930). A new deploy's worker can take over while the page still boots (the page a slow network's
// reload got from the old worker's cache, its 4 s wait spent, and the new worker installed meanwhile): its
// `controllerchange` fired before `initPwa` listened, and the page played the old build, never told.

/**
 * Whether the page's build is older than the worker's: its entry script (`holds` says whether a cache has it) is not in
 * the worker's cache (`served`) but in one made before it (`names`, `caches.keys()`: in the order they were made). An
 * entry in no cache, or in one made after the worker's, is a page from the network, newer than the worker or its own
 * (a deploy the worker hasn't installed yet, or is installing): nothing to reload onto.
 */
export async function olderThanWorker(names: readonly string[], served: string, holds: (name: string) => Promise<boolean>): Promise<boolean> {
  const at = names.indexOf(served);
  if (at < 0 || await holds(served)) return false;
  for (const name of names.slice(0, at)) if (await holds(name)) return true;
  return false;
}
