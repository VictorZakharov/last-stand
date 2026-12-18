// What stands on the floor for a pose to land on (a warrior's blow coming down on a prop's top or the arena's
// wall's, models/warrior.ts): asked through here, so the heroes' models load nothing of the fight's world. The page
// sets the world's own (`world/collision.ts`, as it loads); a worker that poses the heroes sets its copy's
// (`npm run check:worker-imports`). Till one is set nothing stands.

/** The top of what stands at (`x`, `z`) (m), -Infinity where nothing does. */
export type TopAt = (x: number, z: number) => number;

const nothing: TopAt = () => -Infinity;

/** The tops a pose reads: the props' and the wall's. */
export const TOPS: { prop: TopAt; wall: TopAt } = { prop: nothing, wall: nothing };

/** The top of the props at (`x`, `z`) (m): `world/collision.ts`'s `propTopAt` on the page. */
export const propTopAt: TopAt = (x, z) => TOPS.prop(x, z);

/** The top of the arena's wall at (`x`, `z`) (m): `world/collision.ts`'s `wallTopAt` on the page. */
export const wallTopAt: TopAt = (x, z) => TOPS.wall(x, z);
