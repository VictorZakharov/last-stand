// The Gold Pocket Watch (data/decor.ts): a gold hunter's watch hung from a little brass watch stand, its face to the
// room: the case engraved with a ring of scrolls, a white dial with twelve numerals' ticks, a minute track, a gilt moon
// and two blued hands, its crown and bow with a ring at the top on the stand's hook, and a fine chain of gold links
// falling from the bow in a loop to the stand's foot. The stand: a turned walnut foot, a brass post and an arm out over
// the watch ending in a hook.
// (it lay on a round velvet cushion tilted on a stem, and beside the rings on their cushions it read as one more round
// thing on a cushion, from Victor's review of #1076: "try not to have similarly looking items")
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

type P3 = [number, number, number];

/** the case's radius in the watch's own frame, and the watch's scale */
const CASE = 0.07;
const SCALE = 0.78;
/** the stand: its foot's radius and height, the post's place behind the watch and its height, the hook's height (m) */
const STAND = { foot: 0.07, base: 0.018, postZ: -0.026, high: 0.3, hook: 0.286 };
/** where the bow's ring is over the case's middle, in the watch's own frame (m) */
const BOW = CASE + 0.03;

/** The watch in its own frame (`w`): lying face up (+y), its bow toward +z. */
function watchIn(w: Node): void {
  const F = fineMats();
  part(w, turned([[0, 0], [CASE, 0], [CASE + 0.003, 0.003], [CASE + 0.003, 0.012], [CASE - 0.002, 0.016], [0, 0.016]], 40), F.gold);
  ring(w, CASE + 0.003, 0.0024, F.gold, [0, 0.008]);
  part(w, shapes.cylinder(CASE - 0.006, CASE - 0.006, 0.002, 40), F.wax, [0, 0.0165, 0]);
  ring(w, CASE - 0.006, 0.0016, F.gold, [0, 0.0175]);
  for (let k = 0; k < 60; k++) {
    const a = k * Math.PI / 30;
    const major = k % 5 === 0;
    part(w, shapes.box(major ? 0.0034 : 0.0012, 0.0008, major ? 0.011 : 0.005), F.ebony,
      [Math.sin(a) * (CASE - 0.016), 0.0176, Math.cos(a) * (CASE - 0.016)], [0, a, 0]);
  }
  part(w, shapes.cylinder(0.011, 0.011, 0.0008, 20), F.gold, [0, 0.0178, -0.02]);
  part(w, shapes.box(0.003, 0.0014, 0.04), F.sapphire, [0, 0.0185, 0.0], [0, 0.6, 0]);
  part(w, shapes.box(0.0034, 0.0014, 0.052), F.sapphire, [0.0, 0.0188, 0.0], [0, -2.0, 0]);
  part(w, shapes.sphere(0.004, 8, 6), F.gold, [0, 0.0192, 0]);
  part(w, shapes.sphere(CASE - 0.004, 32, 6, 0, Math.PI * 2, 0, 0.35).scale(1, 0.12, 1), F.glass, [0, 0.0168 - 0.004, 0]);
  // (the crown and the bow at the top: a fluted winding crown and a loop with a ring through it)
  part(w, shapes.cylinder(0.008, 0.008, 0.012, 12).rotateX(Math.PI / 2), F.gold, [0, 0.008, CASE + 0.008]);
  part(w, turned([[0, 0], [0.007, 0.0], [0.007, 0.012], [0, 0.012]], 12), F.gold, [0, 0.008, CASE + 0.016], [Math.PI / 2, 0, 0]);
  part(w, shapes.torus(0.014, 0.002, 6, 18).rotateX(Math.PI / 2), F.gold, [0, 0.008, BOW]);
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the stand: a moulded walnut foot, a brass post rising behind the watch, an arm out over it to a hook)
  part(g, turned([[0, 0], [STAND.foot, 0], [STAND.foot + 0.003, 0.005], [STAND.foot - 0.004, 0.012], [0.02, STAND.base],
    [0, STAND.base]], 32), F.walnut);
  part(g, shapes.cylinder(0.004, 0.0055, STAND.high - STAND.base, 12), F.brass,
    [0, STAND.base + (STAND.high - STAND.base) / 2 - 0.002, STAND.postZ]);
  part(g, shapes.sphere(0.0065, 12, 8), F.brass, [0, STAND.high, STAND.postZ]);
  part(g, turned([[0, 0], [0.012, 0], [0.008, 0.008], [0, 0.009]], 14), F.brass, [0, STAND.base - 0.001, STAND.postZ]);
  line(g, [0, STAND.high - 0.008, STAND.postZ], [0, STAND.hook + 0.006, 0.004], 0.0028, F.brass, 8);
  line(g, [0, STAND.hook + 0.006, 0.004], [0, STAND.hook - 0.004, 0.004], 0.0022, F.brass, 6);
  // (the watch hung from the hook by its bow's ring, its face to the room: lying face up with its bow at +z in its own
  // frame, stood up and turned so the face looks out and the bow is at the top)
  const flipped = new Node();
  flipped.rotation.z = Math.PI;
  flipped.scale.setScalar(SCALE);
  g.add(flipped);
  const watch = new Node();
  watch.rotation.x = Math.PI / 2;
  flipped.add(watch);
  watchIn(watch);
  // (the bow's ring, its own frame's (0, 0.008, BOW), hangs round the hook's foot)
  const ringAt = new Vec3(0, 0.008, BOW).applyAxisAngle(new Vec3(1, 0, 0), Math.PI / 2)
    .applyAxisAngle(new Vec3(0, 0, 1), Math.PI).multiplyScalar(SCALE);
  const hang = new Vec3(0, STAND.hook - 0.004 - 0.014 * SCALE, 0.004).sub(ringAt);
  flipped.position.copy(hang);
  // (the chain: a loop of little gold links from the bow down beside the watch to the stand's foot)
  const from = new Vec3(0, STAND.hook - 0.016, 0.006);
  const to = new Vec3(0.05, STAND.base + 0.002, 0.03);
  const bend = new Vec3(0.085, 0.16, 0.02);
  const links = 30;
  for (let k = 0; k <= links; k++) {
    const t = k / links;
    const at = from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(bend, 2 * t * (1 - t)).addScaledVector(to, t * t);
    const p: P3 = [at.x, at.y, at.z];
    part(g, shapes.torus(0.0028, 0.0008, 4, 8), F.gold, p, [k % 2 ? 0 : Math.PI / 2, 0, t * 1.2]);
  }
}
