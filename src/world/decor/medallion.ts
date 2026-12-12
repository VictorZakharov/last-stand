// The Marshal's Medallion (data/decor.ts, a special curio: the war table's challenges' reward, never sold): the
// medallion hung on its velvet easel, as it stands in the Hall of Records' cabinet when it's put away
// (world/trophies/medallion.ts, whose geometries and materials it shares).
import type { Node } from '../../engine/api/index.ts';
import { buildDisplay } from '../trophies/medallion';
import type { Mats } from '../rooms';

export function model(g: Node, M: Mats): void {
  void M;
  g.add(buildDisplay());
}
