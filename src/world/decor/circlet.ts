// Hollis's Circlet (data/decor.ts, a special curio: the hunt's gift, never sold): the circlet on its velvet cushion, as
// it lies in the Hall of Records' cabinet when it's put away (world/trophies/circlet.ts, whose geometries and materials
// it shares). Its soft teal glow in the room is the room's (world/homeDecor.ts), not the model's.
import type { Node } from '../../engine/api/index.ts';
import { buildDisplay } from '../trophies/circlet';
import type { Mats } from '../rooms';

export function model(g: Node, M: Mats): void {
  void M;
  g.add(buildDisplay());
}
