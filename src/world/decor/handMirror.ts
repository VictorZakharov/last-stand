// The Silver Hand Mirror (data/decor.ts): a silver hand mirror as a silversmith makes one, its oval glass in a moulded
// frame (a rounded lip over the glass, a cove, a raised border scalloped all round as repoussé is), a baluster handle
// flattened as a hand holds it, a shell where it meets the frame; laid back on a walnut display stand, a slope of red
// velvet with a ledge at its foot that the handle's end rests on, a strut behind. Its silver a cool one: by the rooms'
// fire a plain silver read gold.
// (a beaded oval propped on a wire easel read as "a gold beaded oval on a spindly easel": from play, Kenneth's)
import { Attribute, Geometry, LitMaterial, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the glass's half breadth and half height (m) */
const GLASS = { a: 0.052, b: 0.07 };
/** the frame's section, as [out from the glass's edge, up off the glass's face] (m), from the back inside round its lip,
 *  its cove and its border to its outer edge and back: a silversmith's moulding */
const RIM: readonly (readonly [number, number])[] = [
  [-0.002, -0.004], [-0.0035, 0.0012], [-0.0025, 0.0036], [0.0005, 0.0052], [0.0035, 0.0048], [0.0065, 0.0032],
  [0.0095, 0.0036], [0.0135, 0.0052], [0.0175, 0.0046], [0.0205, 0.0024], [0.021, -0.0015], [0.018, -0.0045],
];
/** from which point of `RIM` out the border is scalloped, how many scallops round, how far each stands out (m) */
const SCALLOP = { from: 7, count: 22, out: 0.0032 };
/** the handle's length (m, from the frame's foot) and how much flatter it is than round */
const HANDLE = { long: 0.112, flat: 0.62 };
/** the stand: its base (m), its slope's width, length and thickness, how far back it leans from upright (rad) */
const BASE = { w: 0.2, high: 0.016, d: 0.18 };
const SLOPE = { w: 0.15, long: 0.27, thick: 0.014, lean: 0.52 };

/** The frame: `RIM` swept round the glass's oval, `rounds` round and closed on itself (no seam), its border scalloped; wound out. */
function frameGeometry(rounds = 132): Geometry {
  const positions: number[] = [];
  const index: number[] = [];
  const across = RIM.length;
  for (let i = 0; i < rounds; i++) {
    const t = (i / rounds) * Math.PI * 2;
    const c = Math.cos(t), s = Math.sin(t);
    const nx = GLASS.b * c, ny = GLASS.a * s, nl = Math.hypot(nx, ny);
    const lobe = SCALLOP.out * Math.abs(Math.cos((t * SCALLOP.count) / 2)) ** 0.7;
    RIM.forEach(([out, up], k) => {
      const o = out + (k >= SCALLOP.from ? lobe * Math.min(1, (k - SCALLOP.from + 1) / 2) : 0);
      positions.push(GLASS.a * c + (nx / nl) * o, GLASS.b * s + (ny / nl) * o, up);
    });
  }
  for (let i = 0; i < rounds; i++) {
    for (let k = 0; k < across - 1; k++) {
      const a = i * across + k, b = a + 1, c = ((i + 1) % rounds) * across + k, d = c + 1;
      index.push(a, b, c, b, d, c);
    }
  }
  const geo = new Geometry();
  geo.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

let cool: LitMaterial | null = null;
/** Its silver: cool and bright, a satin polish so the fire's light spreads on it rather than blooming, and a faint cool
 *  fill of its own (as the bust's marble has: a plain silver read gold by the hearth) */
function coolSilver(): LitMaterial {
  return (cool ??= new LitMaterial({ color: 0xa4b2c6, metalness: 1, roughness: 0.48, envMapIntensity: 0.9,
    emissive: 0x1e2834 }));
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const silver = coolSilver();
  // (the stand: a walnut base, its edge moulded by a smaller slab on it; the slope leaning back on it, a ledge at its foot)
  slab(g, BASE.w, BASE.high * 0.6, BASE.d, [0, 0, 0], F.walnut);
  slab(g, BASE.w - 0.012, BASE.high * 0.4, BASE.d - 0.012, [0, BASE.high * 0.6, 0], F.walnut);
  const slope = new Node();
  const foot = 0.05;
  slope.position.set(0, BASE.high - 0.004, foot);
  slope.rotation.x = -SLOPE.lean;
  g.add(slope);
  part(slope, shapes.box(SLOPE.w, SLOPE.long, SLOPE.thick), F.velvetRed, [0, SLOPE.long / 2, -SLOPE.thick / 2]);
  part(slope, shapes.box(SLOPE.w + 0.01, 0.02, 0.03), F.walnut, [0, 0.009, 0.011]);
  // (two struts from the base's back up to the slope's back, two thirds up it)
  const up = SLOPE.long * 0.66, cos = Math.cos(SLOPE.lean), sin = Math.sin(SLOPE.lean);
  const backY = BASE.high - 0.004 + up * cos - SLOPE.thick * sin, backZ = foot - up * sin - SLOPE.thick * cos;
  for (const s of [-1, 1]) line(g, [s * 0.045, BASE.high - 0.002, backZ - 0.03], [s * 0.045, backY + 0.004, backZ + 0.003], 0.0055, F.walnut, 8);
  // (the mirror laid on the slope, its glass to the room: the handle's end on the ledge, its back sunk a hair in the velvet)
  const mirror = new Node();
  const handleTop = -GLASS.b - 0.012;
  mirror.position.set(0, 0.021 - (handleTop - HANDLE.long), 0.0055);
  slope.add(mirror);
  part(mirror, shapes.cylinder(1, 1, 0.0022, 48).scale(GLASS.a + 0.0005, 1, GLASS.b + 0.0005).rotateX(Math.PI / 2), F.mirror,
    [0, 0, 0.0008]);
  part(mirror, frameGeometry(), silver);
  part(mirror, shapes.cylinder(1, 1, 0.003, 48).scale(GLASS.a + 0.019, 1, GLASS.b + 0.019).rotateX(Math.PI / 2), silver,
    [0, 0, -0.004]);
  // (the handle: a baluster turned and flattened, a ball at its end, a collar and a shell where it springs from the frame)
  part(mirror, turned([[0, 0], [0.0075, 0.0004], [0.0105, 0.006], [0.0085, 0.014], [0.0062, 0.03], [0.0068, 0.056],
    [0.0092, 0.078], [0.0105, 0.09], [0.0088, 0.099], [0.0112, 0.104], [0.0125, HANDLE.long - 0.002], [0, HANDLE.long]], 18)
    .scale(1, 1, HANDLE.flat), silver, [0, handleTop - HANDLE.long, -0.0012]);
  part(mirror, shapes.sphere(1, 18, 12).scale(0.017, 0.012, 0.0052), silver, [0, -GLASS.b - 0.016, 0.0012]);
}
