// The Mage's open headgear. Fit each piece to the current face's own ray grid,
// in the same angular coordinates as the hair. Only the raised Hood hides it.
import { Node, Vec3, type Material } from '../../engine/api/index.ts';
import { TAU, lerp } from '../../util';
import { gem, plate, taperTube, type SurfaceFn } from './armor';
import type { HeadPlace } from './head';
import { lozenge } from './mageRegalia';
import { Sculpt } from './shapes';

/** Give the background builder a break between fittings and between the crown's leaves. */
export function* mageHeadwear(head: HeadPlace, gold: Material, bronze: Material, steel: Material, cloth: Material, bezel: Material, ruby: Material) {
  const pieces = new Sculpt();
  const mount = (name: string) => {
    const node = new Node();
    node.name = name;
    node.visible = false;
    head.group.add(node);
    return node;
  };
  const circlet = mount('Circlet'), crown = mount('Crown'), mask = mount('Mask'), cowl = mount('Cowl');
  const trim = (node: Node, fn: SurfaceFn, v: number, steps: number, radius: number) => {
    const path = Array.from({ length: steps + 1 }, (_, i) => fn(i / steps, v, new Vec3()));
    pieces.add(taperTube(path, () => radius, steps, 5), gold, node);
  };
  const jewel = (node: Node, a: number, p: Vec3, size: number) => {
    pieces.add(lozenge(size), bezel, node, p.toArray(), [-0.13, a, 0], [0.8, 1, 1]);
    pieces.add(gem(size * 0.18), ruby, node, [p.x + Math.sin(a) * size * 0.18, p.y, p.z + Math.cos(a) * size * 0.18], [-0.13, a, 0], [1, 1.35, 1]);
  };

  // The fine band dips into a pendant over the brow. The crown stands off the
  // hair above it, rising to eight outward-leaning leaves with inset stones.
  for (const node of [circlet, crown]) {
    const tall = node === crown;
    const band: SurfaceFn = (u, v, out) => {
      const a = (u - 0.5) * TAU, front = Math.max(0, Math.cos(a));
      const drop = tall ? 0 : 0.13 * front ** 10;
      const el = 0.43 + 0.05 * Math.sin(a) ** 2 - drop + (tall ? 0.19 : 0.08) * v;
      return head.surface(a, el, lerp(22, 4, front ** 3) + (tall ? 5 + v * 10 : 0), out);
    };
    pieces.add(plate(band, 48, 2, 0.004), bronze, node);
    for (const v of [0, 1]) trim(node, band, v, 48, 0.0017);
    yield;
    if (!tall) {
      for (const a of [0, -0.6, 0.6]) jewel(node, a, band(0.5 + a / TAU, 0.5, new Vec3()), a ? 0.016 : 0.035);
      yield;
      continue;
    }
    for (let i = 0; i < 8; i++) {
      const a = (i - 4) * TAU / 8;
      const leaf: SurfaceFn = (u, v, out) => {
        const x = 2 * u - 1, rise = (i % 2 ? 0.031 : 0.052) * (1 - Math.abs(x)) ** 2;
        const t = a + x * Math.PI / 8;
        band(0.5 + t / TAU, 0.9, out);
        const lift = v * (0.004 + rise * 0.22) + 0.004 * (1 - Math.abs(x));
        out.x += Math.sin(t) * lift;
        out.z += Math.cos(t) * lift;
        out.y += (0.01 + rise) * v;
        return out;
      };
      pieces.add(plate(leaf, 8, 2, 0.003), bronze, node);
      trim(node, leaf, 1, 8, 0.0017);
      jewel(node, a, leaf(0.5, 0.12, new Vec3()), i % 2 ? 0.019 : 0.031);
      yield;
    }
  }

  // A folded cowl worn down around the jaw leaves the crown of the head
  // exposed. Its shoulder folds use the same cloth rig as the open hood.
  const folded: SurfaceFn = (u, v, out) => {
    const a = (u - 0.5) * TAU, front = Math.max(0, Math.cos(a));
    const edge = 0.014 * Math.cos(a + 0.52) + 0.018 * Math.sin(a * 2);
    const fold = Math.sin(4 * Math.PI * v + Math.sin(a) * 1.9);
    const r = 0.115 + 0.009 * fold - 0.026 * v;
    return out.set(Math.sin(a) * r, -0.126 + 0.155 * v + edge, Math.cos(a) * (r + 0.023 + 0.011 * front));
  };
  pieces.add(plate(folded, 36, 16, 0), cloth, cowl);
  trim(cowl, folded, 1, 36, 0.002);
  yield;

  // An openwork half mask. Each eye has its own opening, bordered by the
  // swept brow and a cheek guard that drops to a point below the outer eye.
  for (const side of [-1, 1]) {
    const wing: SurfaceFn = (u, v, out) => {
      const t = u * TAU, x = Math.cos(t), y = Math.sin(t);
      const az = 0.45 + 0.315 * x;
      const el = 0.104 + 0.108 * y + 0.018 * x;
      const outer = Math.max(0, 0.59 + 0.69 * x);
      const edge = 0.11 + 0.28 * y + 0.21 * Math.max(0, x) ** 4
        - 0.13 * Math.max(0, -y) ** 6;
      return head.surface(side * lerp(az, outer, v), lerp(el, edge, v), 6 + 3 * Math.sin(v * Math.PI), out);
    };
    pieces.add(plate(wing, 32, 4, 0.003), steel, mask);
    trim(mask, wing, 0, 32, 0.0018);
    trim(mask, wing, 1, 32, 0.002);
    const tie: SurfaceFn = (u, v, out) => head.surface(side * (1.04 + u * 0.8), 0.25 + u * 0.14 + v * 0.074, 6, out);
    pieces.add(plate(tie, 9, 1, 0.002), bronze, mask);
    yield;
  }
  jewel(mask, 0, head.surface(0, 0.3, 8), 0.042);
  yield* pieces.buildSteps();
  return [circlet, crown, mask, cowl];
}
