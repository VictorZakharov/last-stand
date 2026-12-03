// The Vial of Bog-Light (data/decor.ts; an artifact): a glass flask of the green ichor the Thornwood's bogs give up, a
// round belly and a long thin neck (a tall straight vial read as a wine bottle from the room), glowing faintly,
// stoppered with a cork sealed in wax, held round its belly in a silver ring on three legs over a round of slate.
import { Node, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the flask: where its foot is, its belly's radius and the height of its widest, its neck's radius, its height (m) */
const VIAL = { foot: 0.03, r: 0.05, widest: 0.048, neck: 0.009, high: 0.2 };
/** the ichor's level over the flask's foot (m) */
const LEVEL = 0.066;

/** The flask's profile, out from its axis: a round belly, a long neck and a lip. */
function profile(inset: number): Vec2[] {
  const { r, widest, neck, high } = VIAL;
  const pts: [number, number][] = [[0, 0], [r * 0.45, 0.002], [r * 0.85, 0.016], [r, widest], [r * 0.85, 0.08],
    [r * 0.45, 0.1], [neck * 1.15, 0.112], [neck, 0.124], [neck, high * 0.96], [neck * 1.35, high * 0.97],
    [neck * 1.35, high], [0, high]];
  return pts.map(([x, y]) => new Vec2(Math.max(0, x - inset), y));
}

/** The profile cut off at height `y`, closed across there. */
function filledTo(points: Vec2[], y: number): Vec2[] {
  const under = points.filter((p) => p.y <= y);
  const above = points.find((p) => p.y > y) ?? under[under.length - 1];
  const last = under[under.length - 1];
  const t = above.y > last.y ? (y - last.y) / (above.y - last.y) : 0;
  return under.concat([new Vec2(last.x + (above.x - last.x) * t, y), new Vec2(0, y)]);
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const { foot, r, widest, neck, high } = VIAL;
  // (the round of slate, and the stand's three legs curling out to it from the ring)
  part(g, turned([[0, 0], [0.07, 0], [0.071, 0.008], [0.066, 0.012], [0, 0.012]], 28), F.slate);
  const holdAt = foot + widest;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
    const out = (d: number, y: number): [number, number, number] => [Math.sin(a) * d, y, Math.cos(a) * d];
    line(g, out(0.056, 0.012), out(0.05, 0.03), 0.0028, F.silver, 8);
    line(g, out(0.05, 0.03), out(r + 0.004, holdAt), 0.0024, F.silver, 8);
    part(g, shapes.sphere(0.004, 8, 6), F.silver, out(0.056, 0.014));
  }
  // (the ring holding it, and a little cup under its foot on a stem from the slate)
  ring(g, r + 0.003, 0.0026, F.silver, [0, holdAt]);
  part(g, turned([[0, 0.012], [0.008, 0.012], [0.004, 0.018], [0.004, foot - 0.008], [r * 0.6, foot - 0.004],
    [r * 0.62, foot], [0, foot]], 20), F.silver);
  // (the vial: its glass, the ichor inside to its level, a glowing meniscus)
  part(g, shapes.lathe(profile(0), 28), F.glass, [0, foot, 0]);
  const inside = filledTo(profile(0.0025), LEVEL);
  part(g, shapes.lathe(inside, 24), F.ichor, [0, foot + 0.0025, 0]);
  // (the cork in its neck, the wax run down over it, a cord tied under the lip)
  part(g, shapes.cylinder(neck * 1.05, neck * 0.9, 0.024, 14), F.sand, [0, foot + high + 0.006, 0]);
  part(g, shapes.sphere(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(neck * 1.5, 0.008, neck * 1.5), F.wax, [0, foot + high + 0.016, 0]);
  part(g, shapes.cylinder(neck * 1.45, neck * 1.45, 0.014, 14), F.wax, [0, foot + high + 0.012, 0]);
  ring(g, neck + 0.0012, 0.0012, F.leather, [0, foot + high * 0.9]);
  part(g, shapes.box(0.003, 0.02, 0.0015), F.leather, [neck + 0.002, foot + high * 0.86, 0], [0, 0, 0.2]);
}
