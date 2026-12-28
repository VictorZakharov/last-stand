// The donkey's harness (from Kenneth's picture: dark red-brown leather, steel rings): each strap a band drawn over its
// hide where it lies (`DonkeyForm.out`), following the joints the hide under it follows, so nothing it does brings its
// coat through the leather. A saddle and girth that carry the cart's shafts, a breast collar it pulls with, breeching
// round its quarters to hold the cart back, a strap along its spine, and a halter to lead it by.
import { Color, Geometry, Vec3 } from '../../engine/api/index.ts';
import * as solids from '../../engine/api/shapes/index.ts';
import { joint, Laid, onHead, type DonkeyForm } from './donkeyForm';
import { tugFit } from './donkeyHitch';

const LEATHER = 0x44190f, EDGE = 0x240d08, PAD = 0x35140f, STEEL = 0x70767c, THREAD = 0xa88b62;
/** where the shafts run through the saddle's loops: off its middle, and how high, and the girth's z (m) */
export const TUGS = tugFit();

export function* tackSteps(form: DonkeyForm, tugX = TUGS.x):
  Generator<void, { leather: Geometry; steel: Geometry; lead: Vec3; hook: Vec3 }, undefined> {
  const leather = new Laid(form), steel = new Laid(form), c = new Color();
  const lay = (into: Laid, g: Geometry, at: Vec3, turn: (p: Vec3) => Vec3, tint: number, by: Vec3, on: number | null = null): void => {
    const base = into.count, p = g.attributes.position, n = g.attributes.normal;
    c.set(tint);
    for (let i = 0; i < p.count; i++) into.point(turn(new Vec3().fromBufferAttribute(p, i)).add(at), turn(new Vec3().fromBufferAttribute(n, i)), c, on, by);
    const ix = g.index!;
    for (let i = 0; i < ix.count; i++) into.index.push(base + ix.getX(i));
  };
  /** a ring of wire `r` round at `at`, its hole facing `faces` */
  const ring = (at: Vec3, faces: Vec3, r: number, wire = 0.0034, on: number | null = null, by = at): void => {
    const z = faces.clone().normalize(), x = Math.abs(z.y) > 0.9 ? new Vec3(1, 0, 0) : new Vec3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
    lay(steel, solids.torus(r, wire, 6, 16), at, (p) => x.clone().multiplyScalar(p.x).addScaledVector(y, p.y).addScaledVector(z, p.z), STEEL, by, on);
  };
  /** a ring standing on a strap `thick` through at `p`, on its own boss: what a rein runs through */
  const terret = (p: Vec3, faces: Vec3, r: number, thick: number, on: number | null = null, field = form.field): Vec3 => {
    const n = form.normal(p, field), top = p.clone().addScaledVector(n, 0.002 + thick);
    lay(steel, solids.sphere(0.0072, 8, 6), top, (q) => q, STEEL, p, on);
    ring(top.clone().addScaledVector(n, r + 0.0015), faces, r, 0.0034, on, p);
    return top.clone().addScaledVector(n, r * 2 - 0.002);
  };
  /** a ring hung from a strap `thick` through at `p` by a staple driven in it, `r` round; its middle told */
  const hung = (p: Vec3, over: Vec3, r: number, thick: number, on: number | null = null, field = form.field): Vec3 => {
    const n = form.normal(p, field), top = p.clone().addScaledVector(n, 0.001 + thick), eye = 0.0085;
    // (the staple stands across the strap, half of it out; the ring through it, fallen the way down is)
    ring(top, over, eye, 0.003, on, p);
    const falls = new Vec3(0, -1, 0).addScaledVector(n, 0.55).normalize(), at = top.clone().addScaledVector(n, eye - 0.0005).addScaledVector(falls, r - 0.0045);
    ring(at, falls.clone().cross(over).cross(falls).lengthSq() > 1e-6 ? falls.clone().cross(over) : n, r, 0.0034, on, p);
    return at.addScaledVector(falls, r);
  };
  /** A strap over the hide through `at`, `wide` and `thick`, its stitches along both edges; what its ends are told. */
  const strap = (at: Vec3[], wide: number, thick: number, tint = LEATHER, on: number | null = null, stitched = true, field = form.field): { at: Vec3; n: Vec3; along: Vec3 }[] => {
    const told = at.map((p, i) => {
      const n = form.normal(p, field), along = at[Math.min(at.length - 1, i + 1)].clone().sub(at[Math.max(0, i - 1)]).normalize();
      return { at: p, n: n.addScaledVector(along, -n.dot(along)).normalize(), along };
    });
    const edge = new Color(EDGE), face = new Color(tint);
    // (a cushioned band: its back on the hide, its face a little domed, its edges dark)
    const PROFILE = [[-0.5, -0.4], [-0.5, 0.55], [-0.4, 0.9], [-0.15, 1], [0.15, 1], [0.4, 0.9], [0.5, 0.55], [0.5, -0.4]] as const;
    leather.sheet(told.map(({ at: p, n, along }) => {
      const over = along.clone().cross(n);
      return PROFILE.map(([w, h]) => p.clone().addScaledVector(over, w * wide).addScaledVector(n, 0.0025 + h * thick));
    }), (_j, i) => (i < 2 || i > 5 ? edge : face), () => on, true, (j) => told[j].at);
    if (stitched) {
      const thread = new Color(THREAD);
      let run = 0;
      for (let i = 0; i + 1 < told.length; i++) {
        const { at: a, n, along } = told[i], b = told[i + 1].at, long = a.distanceTo(b), over = along.clone().cross(n);
        for (; run < long; run += 0.014) for (const s of [-1, 1]) {
          const p = a.clone().lerp(b, run / long).addScaledVector(over, s * wide * 0.36).addScaledVector(n, 0.0025 + thick * 0.985);
          const k = leather.count, across = over.clone().multiplyScalar(0.0011), way = along.clone().multiplyScalar(0.0042);
          for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) leather.point(p.clone().addScaledVector(across, u).addScaledVector(way, v), n, thread, on, a);
          leather.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
        run -= long;
      }
    }
    return told;
  };
  /** the hide's points out of `from(t)` along `way(t)`, t from 0 to 1 */
  const over = (n: number, from: (t: number) => Vec3, way: (t: number) => Vec3, field = form.field): Vec3[] =>
    Array.from({ length: n + 1 }, (_, i) => form.out(from(i / n), way(i / n).normalize(), 0.5, field));
  /** a buckle over a strap at one of its told places */
  const buckle = ({ at, n, along }: { at: Vec3; n: Vec3; along: Vec3 }, wide: number, thick: number, on: number | null = null): void => {
    const side = along.clone().cross(n), p = at.clone().addScaledVector(n, thick + 0.005);
    const bar = (w: number, h: number, u: number, v: number): void => lay(steel, solids.box(w, h, 0.0055), p.clone().addScaledVector(side, u).addScaledVector(along, v), (q) => side.clone().multiplyScalar(q.x).addScaledVector(along, q.y).addScaledVector(n, q.z), STEEL, at, on);
    for (const s of [-1, 1]) { bar(0.006, 0.034, s * (wide / 2 + 0.005), 0); bar(wide + 0.016, 0.006, 0, s * 0.017); }
    bar(0.005, 0.034, 0, 0.002);
  };
  const { z } = TUGS, V = (x: number, y: number, w: number): Vec3 => new Vec3(x, y, w);
  // the girth all round, and the saddle's padded arch over its back with the rings the reins would run through
  const girth = strap(over(48, () => V(0, 0.8, z), (t) => V(Math.sin(t * 2 * Math.PI), -Math.cos(t * 2 * Math.PI), -0.02 + 0.05 * Math.cos(t * 2 * Math.PI))), 0.048, 0.007);
  yield;
  const arch = (a: number) => over(22, () => V(0, 0.82, z), (t) => V(Math.sin((t * 2 - 1) * a), Math.cos((t * 2 - 1) * a), 0));
  strap(arch(1.15).map((p) => p.add(form.normal(p).multiplyScalar(0.004))), 0.088, 0.012, PAD);
  strap(arch(1.62).map((p) => p.add(form.normal(p).multiplyScalar(0.0135))), 0.05, 0.007);
  let hook = V(0, 0, 0);
  for (const a of [-0.36, 0.36]) {
    hook = terret(form.out(V(0, 0.82, z), V(Math.sin(a), Math.cos(a), 0)), V(0, 0, 1), 0.017, 0.021);
  }
  const crown = form.out(V(0, 0.82, z), V(0, 1, 0));
  lay(leather, solids.sphere(0.024, 12, 8), crown.clone().add(V(0, 0.028, 0)), (p) => V(p.x * 1.2, p.y * 0.9, p.z * 1.6), LEATHER, crown);
  for (const i of [9, 39]) buckle(girth[i], 0.048, 0.008);
  yield;
  // the loops its shafts lie in, hung off the saddle either side
  for (const s of [-1, 1]) {
    const hang = form.out(V(0, 0.86, z), V(s, 0.12, 0).normalize()), at = V(s * tugX, TUGS.y, z), rows: Vec3[][] = [], tone = new Color(LEATHER);
    for (let i = 0; i <= 18; i++) {
      const a = i / 18 * Math.PI * 2;
      const way = V(Math.sin(a), Math.cos(a), 0);
      rows.push([[-0.021, 0.027], [0.021, 0.027], [0.021, 0.034], [-0.021, 0.034]].map(([w, r]) => at.clone().addScaledVector(way, r).add(V(0, 0, w))));
    }
    leather.sheet(s > 0 ? rows : rows, () => tone, () => null, true, () => hang);
    const top = at.clone().add(V(0, 0.032, 0)), up = hang.clone().add(form.normal(hang).multiplyScalar(0.02)), fall: Vec3[][] = [];
    for (let i = 0; i <= 5; i++) {
      const p = up.clone().lerp(top, i / 5).add(V(s * 0.012 * Math.sin(i / 5 * Math.PI), 0, 0));
      fall.push([[-0.018, -0.003], [0.018, -0.003], [0.018, 0.004], [-0.018, 0.004]].map(([w, d]) => p.clone().add(V(s * d, d * 0.4, w))));
    }
    leather.sheet(s > 0 ? fall : fall.map((r) => r.slice().reverse()), () => tone, () => null, true, () => hang);
  }
  // the breast collar, a deep band round its chest from side to side, a strap over its neck to hold it up
  const collar = strap(over(40, (t) => V(0, 0.79 - 0.045 * Math.sin(t * Math.PI), 0.17), (t) => { const a = (t * 2 - 1) * 1.72; return V(Math.sin(a), 0, Math.cos(a)); }), 0.07, 0.011);
  strap(over(30, (t) => V(0, 0.92, 0.26 + 0.03 * Math.cos((t * 2 - 1) * 1.9)), (t) => { const a = (t * 2 - 1) * 2.18; return V(Math.sin(a), Math.cos(a), 0.16 * Math.cos(a) - 0.05); }), 0.026, 0.005, LEATHER, null, false);
  hung(collar[20].at, collar[20].along, 0.016, 0.0115);
  buckle(collar[9], 0.05, 0.012);
  buckle(collar[31], 0.05, 0.012);
  yield;
  // the breeching: round behind its quarters, along its flanks to the girth, hung from its croup by two straps
  const seat = (t: number): number => (t * 2 - 1) * 1.62;
  strap(over(44, () => V(0, 0.735, -0.36), (t) => V(Math.sin(seat(t)), 0.02, -Math.cos(seat(t)))), 0.048, 0.008);
  for (const s of [-1, 1]) {
    strap(over(16, (t) => V(0, 0.737 + 0.015 * t, -0.37 + 0.47 * t), () => V(s, 0, 0)), 0.03, 0.006);
    const p = form.out(V(0, 0.737, -0.35), V(s, 0, 0)), n = form.normal(p);
    ring(p.clone().addScaledVector(n, 0.0115), n, 0.02, 0.004, null, p);
    const q = form.out(V(0, 0.75, 0.115), V(s, 0, 0)), m = form.normal(q);
    ring(q.clone().addScaledVector(m, 0.0105), m, 0.02, 0.004, null, q);
  }
  for (const [back, lean, wide] of [[-0.45, 0.13, 0.024], [-0.27, 0.0, 0.028]] as const) {
    const told = strap(over(30, (t) => V(0, 0.8, back + lean * Math.abs(t * 2 - 1)), (t) => { const a = (t * 2 - 1) * 1.72; return V(Math.sin(a), Math.cos(a), 0); }), wide, 0.005, LEATHER, null, false);
    buckle(told[7], wide, 0.006);
    buckle(told[23], wide, 0.006);
    for (const i of [13, 17]) terret(told[i].at, told[i].along, 0.0125, 0.0045);
  }
  // along its spine from the saddle to the loop under its tail
  strap(over(30, (t) => V(0, 0.82, z - 0.05 - 0.545 * t), () => V(0, 1, 0)), 0.03, 0.006);
  for (const t of [0.1, 0.36, 0.7]) terret(form.out(V(0, 0.82, z - 0.05 - 0.545 * t), V(0, 1, 0)), V(0, 0, 1), 0.0145, 0.006);
  yield;
  // its halter: a noseband, a strap over the poll behind its ears, cheekpieces down to it, one under its throat
  const head = joint('head'), on = (x: number, along: number, under: number): Vec3 => V(...onHead(x, along, under));
  const face = on(0, 1, 0).sub(on(0, 0, 0)).normalize(), below = on(0, 0, 1).sub(on(0, 0, 0)).normalize();
  const round = (n: number, along: number, slope: number, from = 0, to = 1, field = form.head): Vec3[] => over(n, () => on(0, along, 0.035),
    (t) => { const a = (from + (to - from) * t) * Math.PI * 2; return V(Math.sin(a), 0, 0).addScaledVector(below, -Math.cos(a)).addScaledVector(face, slope * -Math.cos(a)); }, field);
  const noseband = strap(round(26, 0.188, 0.0), 0.021, 0.0045, LEATHER, head, false, form.head);
  strap(round(22, -0.002, 0.25, -0.3, 0.3, form.field), 0.02, 0.0045, LEATHER, head, false);
  for (const s of [-1, 1]) {
    const cheek = strap(over(14, (t) => on(0, 0.018 + 0.17 * t, 0.06 + 0.03 * Math.sin(t * Math.PI) - 0.012 * t), () => V(s, 0, 0)), 0.019, 0.0045, LEATHER, head, false);
    buckle(cheek[4], 0.017, 0.005, head);
    ring(cheek[14].at.clone().addScaledVector(cheek[14].n, 0.0088), cheek[14].n, 0.0165, 0.0034, head);
    ring(cheek[0].at.clone().addScaledVector(cheek[0].n, 0.0088), cheek[0].n, 0.014, 0.003, head);
  }
  // (and the ring the lead is tied to, hung from the noseband under its chin)
  const lead = hung(noseband[13].at, noseband[13].along, 0.017, 0.0045, head, form.head);
  return { leather: leather.geometry(), steel: steel.geometry(), lead, hook };
}
