// A skinned body met by a ray, for the fight with nothing drawn: its parts are never made ahead (`readyHulls`), as the
// server aims nothing (each guest judges his own hero's hits). Made as each foe kind was first built, a Thornling's
// were some 4,500 parts, 1.3 MB of a room's heap a kind. What's met is still met as the game meets it (`hullHit`
// and `bodyHit` make a body's tree as they first need it).
import type * as Real from '../../../../entities/models/hulls';

export {
  bodyHit, hullHit, hullsOf, keepPoses, reachOf, type HullHit, type Hulls, type Reach,
} from '../../../../entities/models/hulls';

export const readyHulls: typeof Real.readyHulls = () => undefined;
