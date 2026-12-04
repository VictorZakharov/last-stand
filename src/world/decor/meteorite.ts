// The Fallen Star (data/decor.ts; an artifact): a lump of iron that came down burning over the Thornwood. Its crust is
// fused black, pressed all over with the shallow thumbprint hollows the air burns into a falling iron, its edges
// rounded by the burn; one face is sawn flat and polished, etched to show the crossing bands of crystal that only a
// star-iron has, a few seams in it still glowing faintly. It sits tipped back in a brass cradle of three padded arms on
// a brass stem, over a turned walnut base banded in brass.
// (a knobbly icosahedron on two brass sticks over a plain foot, a grey disc on its front with straight lines across it,
// read as "a lumpy rock on two sticks", from Kenneth's review of #1076)
import { Attribute, Geometry, LitMaterial, Node, Vec3 } from '../../engine/api/index.ts';
import { mergeVertices } from '../../engine/api/geometry/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { mulberry } from '../../util';
import { fbm, shaped } from '../decorCarve';
import { fineMats, line, part, ring, swept, turned } from '../decorKit';
import type { Mats } from '../rooms';

type P3 = [number, number, number];

/** the stone: its radius, how it's stretched (x, y, z), where its sawn face is (z, m), its tip back (rad) */
const STONE = { r: 0.064, stretch: [1.18, 0.9, 0.82], face: 0.036, tip: 0.3 } as const;
/** the thumbprints: how many, how wide (rad of the ball) and how deep (a share of the radius) */
const PRINTS = { count: 46, wide: 0.42, deep: 0.075 };
/** the base's height, where the stone's middle sits, the stem's top just under its foot (m) */
const BASE = 0.026;
const SEAT = 0.112;
const STEM = SEAT - STONE.r * STONE.stretch[1] - 0.002;
/** the etching's canvas (px; 256 KB on the GPU) */
const ETCH_PX = 256;

/** The polished face's etching: a steel ground crossed by three sets of bands at sixty degrees, each band light with a
 *  darker edge (the plates of one iron grown through another), the gaps between filled with a fine dark mesh. */
function paintEtching(): HTMLCanvasElement {
  const c = canvasOf(ETCH_PX), cx = ctx2d(c);
  const rng = mulberry(71);
  cx.fillStyle = '#44484e';
  cx.fillRect(0, 0, ETCH_PX, ETCH_PX);
  // (the fine mesh in the gaps: speckled darker)
  for (let k = 0; k < 2400; k++) {
    cx.fillStyle = rng() < 0.5 ? '#3a3e44' : '#52565c';
    cx.fillRect(rng() * ETCH_PX, rng() * ETCH_PX, 1 + rng() * 2, 1);
  }
  cx.translate(ETCH_PX / 2, ETCH_PX / 2);
  for (const turn of [0.2, 0.2 + Math.PI / 3, 0.2 + (2 * Math.PI) / 3]) {
    cx.save();
    cx.rotate(turn);
    for (let k = 0; k < 34; k++) {
      const across = (rng() - 0.5) * ETCH_PX * 1.4;
      const wide = 1.5 + rng() * 3.5;
      const from = (rng() - 0.5) * ETCH_PX * 1.2, long = 30 + rng() * 120;
      cx.fillStyle = rng() < 0.5 ? '#9ca1a8' : '#868b92';
      cx.fillRect(from, across, long, wide);
      cx.fillStyle = '#26292e';
      cx.fillRect(from, across - 1, long, 1);
      cx.fillRect(from, across + wide, long, 1);
    }
    cx.restore();
  }
  return c;
}

let etched: LitMaterial | null = null;
/** The polished face's steel, etched (made once, shared by both rooms). */
const etchedMaterial = (): LitMaterial => (etched ??= new LitMaterial({
  map: textureFromCanvas(paintEtching()), metalness: 0.85, roughness: 0.32, envMapIntensity: 1.4,
}));

/** The thumbprints' middles: directions over the ball, the same each build. */
function printsOf(): Vec3[] {
  const rng = mulberry(43);
  return Array.from({ length: PRINTS.count }, () =>
    new Vec3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize());
}

/** The stone's shape: a ball lumped, stretched and pressed with thumbprints, its front sawn flat (`STONE.face`). */
function stoneShape(): Geometry {
  const prints = printsOf();
  return shaped(shapes.icosahedron(STONE.r, 16), (p) => {
    const dir = p.clone().normalize();
    const lump = fbm(dir.x * 1.8 + 2, dir.y * 1.8, dir.z * 1.8) - 0.5;
    let pressed = 0;
    for (const at of prints) {
      const off = Math.acos(Math.min(1, dir.dot(at))) / PRINTS.wide;
      if (off < 1) pressed = Math.max(pressed, (1 - off * off) ** 1.5);
    }
    const r = STONE.r * (1 + lump * 0.42 - pressed * PRINTS.deep);
    p.set(dir.x * r * STONE.stretch[0], dir.y * r * STONE.stretch[1], Math.min(dir.z * r * STONE.stretch[2], STONE.face));
  });
}

/** `geo`'s triangles split: those lying on the sawn face (every corner on it), given a uv by their place across it,
 *  and the rest, the crust. */
function sawn(geo: Geometry): { face: Geometry; crust: Geometry } {
  const position = geo.attributes.position.array as Float32Array;
  const face: number[] = [], crust: number[] = [];
  for (let t = 0; t < position.length; t += 9) {
    const onFace = position[t + 2] >= STONE.face - 1e-6 && position[t + 5] >= STONE.face - 1e-6
      && position[t + 8] >= STONE.face - 1e-6;
    (onFace ? face : crust).push(...position.subarray(t, t + 9));
  }
  const made = (points: number[]): Geometry => {
    const out = new Geometry();
    out.setAttribute('position', new Attribute(new Float32Array(points), 3));
    out.computeVertexNormals();
    return out;
  };
  const front = made(face);
  const uv = new Float32Array((face.length / 3) * 2);
  for (let i = 0; i < face.length / 3; i++) {
    uv[i * 2] = 0.5 + face[i * 3] / (STONE.r * 2.6);
    uv[i * 2 + 1] = 0.5 + face[i * 3 + 1] / (STONE.r * 2.6);
  }
  front.setAttribute('uv', new Attribute(uv, 2));
  // (the crust's corners welded, so its thumbprints shade round: each face lit apart, it read as a heap of chips)
  const welded = mergeVertices(made(crust));
  welded.computeVertexNormals();
  return { face: front, crust: welded };
}

export function model(g: Node, M: Mats): void {
  const F = fineMats();
  // (the base: turned walnut, banded in brass, a brass stem rising from it with a collar)
  part(g, turned([[0, 0], [0.062, 0], [0.064, 0.005], [0.06, 0.01], [0.05, 0.014], [0.046, 0.02], [0.03, 0.024],
    [0.022, BASE], [0, BASE]], 40), M.panel);
  ring(g, 0.0605, 0.0016, F.brass, [0, 0.0105], [0, 0], 40);
  part(g, turned([[0, 0], [0.012, 0], [0.009, 0.004], [0.0055, 0.008], [0.005, STEM - BASE - 0.008], [0.008, STEM - BASE - 0.004],
    [0.009, STEM - BASE], [0, STEM - BASE]], 20), F.brass, [0, BASE - 0.002, 0]);
  // (the cradle: three arms out and up from the stem's top, each curving round under the stone to a padded tip)
  const stone = new Node();
  stone.position.set(0, SEAT, 0);
  stone.rotation.x = -STONE.tip;
  g.add(stone);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI;
    const out = (r: number, y: number): P3 => [Math.sin(a) * r, y, Math.cos(a) * r * 0.8];
    // (each arm out from the stem under the stone, up round its side outside it, its tip pressed to it low on its side)
    const tip = out(STONE.r * 0.98, SEAT - STONE.r * 0.24);
    swept(g, [out(0.006, STEM - 0.003), out(0.04, STEM - 0.001), out(STONE.r * 1.12, SEAT - STONE.r * 0.6),
      out(STONE.r * 1.14, SEAT - STONE.r * 0.36), tip], [0.0034, 0.0031, 0.0029, 0.0027, 0.0024], F.brass, 8);
    part(g, shapes.sphere(1, 10, 8).scale(0.0058, 0.0038, 0.0058), F.leather, [tip[0], tip[1] + 0.0016, tip[2]]);
  }
  // (the stone: its crust fused black and thumbprinted, its sawn face polished and etched, three seams glowing in it)
  const { face, crust } = sawn(stoneShape());
  part(stone, crust, F.meteor);
  part(stone, face, etchedMaterial());
  const rng = mulberry(17);
  for (let k = 0; k < 3; k++) {
    const turn = 0.2 + (k * Math.PI) / 3;
    const long = STONE.r * (0.4 + rng() * 0.4);
    const x = (rng() - 0.5) * STONE.r * 0.6, y = (rng() - 0.5) * STONE.r * 0.5;
    part(stone, shapes.box(long, 0.0011, 0.0006), F.rune, [x, y, STONE.face + 0.0004], [0, 0, turn]);
  }
  line(g, [0, STEM - 0.004, 0], [0, STEM + 0.006, 0], 0.006, F.brass, 12);
}
