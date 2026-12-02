// The Pearl Necklace (data/decor.ts): a jeweller's bust in red velvet on an oak foot, its sloping shoulders and neck,
// and a strand of pearls lying round the neck on the shoulders, lower at the front, a gold bail and a sapphire drop
// hung from it over the chest's edge.
import { Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, setStone, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the shoulders: a cone from the neck's foot (its radius and height) out and down to the shoulders' edge */
const NECK = { r: 0.03, y: 0.225 };
const EDGE = { r: 0.07, y: 0.205 };
/** a pearl's radius; how far the strand lies out from the neck at its back and at its front */
const PEARL = 0.0045;
const STRAND = { back: 0.036, front: 0.064 };
/** how deep the bust is for its width */
const FLAT = 0.62;

/** The shoulders' height at radius `r` (on the cone between the neck and the edge). */
const shoulderAt = (r: number): number => NECK.y - ((r - NECK.r) / (EDGE.r - NECK.r)) * (NECK.y - EDGE.y);

export function model(root: Node, M: Mats): void {
  const F = fineMats();
  part(root, turned([[0, 0], [0.055, 0], [0.056, 0.008], [0.05, 0.014], [0, 0.014]], 24), M.oak);
  // (the bust and its strand flattened front to back, as a jeweller's neck-form is: round, it read as a vase)
  const g = new Node();
  g.scale.z = FLAT;
  root.add(g);
  // (the bust: a waist from the foot, a chest out to the shoulders' edge, the shoulders' slope in to the neck, the neck)
  part(g, turned([[0, 0.014], [0.028, 0.014], [0.02, 0.04], [0.022, 0.09], [0.05, 0.15], [0.068, 0.19],
    [EDGE.r, EDGE.y], [NECK.r, NECK.y], [0.022, 0.236], [0.02, 0.3], [0.024, 0.31], [0, 0.31]], 28), F.velvetRed);
  // (the shoulders' slope's normal, out and up, a pearl's middle that far off the velvet)
  const slope = new Vec2(NECK.y - EDGE.y, EDGE.r - NECK.r).normalize();
  const strandAt = (a: number): Vec3 => {
    const front = ((1 + Math.cos(a)) / 2) ** 2;
    const r = STRAND.back + (STRAND.front - STRAND.back) * front;
    const out = r + slope.x * PEARL, y = shoulderAt(r) + slope.y * PEARL;
    return new Vec3(Math.sin(a) * out, y, Math.cos(a) * out);
  };
  // (the pearls strung close round the loop: the loop walked finely, a pearl laid every pearl's width along it)
  // (each pearl round as drawn, the flattening undone on it; laid apart as they stand once flattened)
  const pearl = shapes.sphere(PEARL, 10, 8).scale(1, 1, 1 / FLAT);
  const apart = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * FLAT);
  let last = strandAt(0);
  part(g, pearl, F.pearl, last.toArray());
  for (let k = 1; k <= 720; k++) {
    const p = strandAt((k / 720) * Math.PI * 2);
    if (apart(p, last) < PEARL * 2.05 || apart(p, strandAt(0)) < PEARL * 2.05) continue;
    part(g, pearl, F.pearl, p.toArray());
    last = p;
  }
  // (the drop: a gold bail from the front pearl down over the chest's edge, the sapphire set against the velvet)
  const front = strandAt(0);
  const chest = new Vec3(0, 0.188, 0.0685);
  part(g, shapes.cylinder(0.0012, 0.0012, front.distanceTo(chest), 5), F.gold,
    front.clone().add(chest).multiplyScalar(0.5).toArray(), [Math.atan2(front.z - chest.z, front.y - chest.y), 0, 0]);
  setStone(g, 0.0075, chest.clone().add(new Vec3(0, -0.004, 0.0025)), new Vec3(0, -0.25, 1), F.sapphire, F.gold);
}
