// A foe's joints as the engine's crowd posed them, asked for by a hero's pose that meets his body (a cut held to it).
// Asked through here, so the heroes' models load nothing of the engine's bridge: the page's crowd sets itself
// (`engine/crowd.ts`, as it loads), and in a worker that poses the heroes none does (`npm run check:worker-imports`).
import type { Node } from '../../engine/api/index.ts';

/** What pulls a posed crowd's joints into the nodes under a root. */
export const CROWD_SYNC: { under: (root: Node) => void } = { under: () => undefined };

/** Pull any stale crowd joints under `root` into its nodes before reading where they are. */
export const syncCrowdUnder = (root: Node): void => CROWD_SYNC.under(root);
