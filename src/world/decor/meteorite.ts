// The Fallen Star (data/decor.ts; an artifact): a lump of black iron that came down burning over the Thornwood, pitted
// and knobbed, one face sawn flat and polished to a pale steel with a few seams in it still glowing, held up in three
// brass claws over a turned walnut foot.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { fineMats, line, part, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the stone: its radius, its middle's height, how far its knobs and pits reach, where its sawn face is (z, m) */
const STONE = { r: 0.068, at: 0.13, rough: 0.22, face: 0.046 };
/** the foot's height and the claws' reach (m) */
const FOOT = 0.03;

/** The stone's shape: a ball pushed in and out by a few overlapping waves (the same each build), its front sawn flat. */
function stoneGeometry() {
  const geo = shapes.icosahedron(STONE.r, 3);
  const pos = geo.attributes.position.array as Float32Array;
  for (let i = 0; i < pos.length; i += 3) {
    const v = new Vec3(pos[i], pos[i + 1], pos[i + 2]).normalize();
    const lumps = Math.sin(v.x * 5.1 + 0.4) * Math.sin(v.y * 4.3 + 1.1) * Math.sin(v.z * 3.7 + 2.3)
      + 0.5 * Math.sin(v.x * 11 + v.y * 9 + 0.7) * Math.sin(v.z * 10 + 1.9);
    const r = STONE.r * (1 + STONE.rough * lumps * 0.6) * (v.y < 0 ? 0.92 : 1);
    v.multiplyScalar(r);
    pos[i] = v.x;
    pos[i + 1] = v.y * 0.86;
    pos[i + 2] = Math.min(v.z, STONE.face);
  }
  geo.computeVertexNormals();
  return geo;
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the foot: a round of walnut, moulded)
  part(g, turned([[0, 0], [0.058, 0], [0.06, 0.006], [0.05, 0.014], [0.03, 0.022], [0.026, FOOT], [0, FOOT]], 28), F.walnut);
  // (the stone, and its sawn face: a polished plate a hair over the flat, glowing seams across it)
  part(g, stoneGeometry(), F.meteor, [0, STONE.at, 0]);
  const plate = Math.sqrt(Math.max(0, (STONE.r * 0.9) ** 2 - STONE.face ** 2));
  part(g, shapes.circle(plate, 28).scale(1, 0.84, 1), F.steel, [0, STONE.at, STONE.face + 0.0006]);
  const rng = mulberry(43);
  for (let k = 0; k < 7; k++) {
    const a = rng() * Math.PI;
    const long = plate * (0.5 + rng() * 0.8);
    const x = (rng() - 0.5) * plate * 0.8, y = (rng() - 0.5) * plate * 0.6;
    part(g, shapes.box(long, 0.0014, 0.0008), F.rune, [x, STONE.at + y, STONE.face + 0.0012], [0, 0, a]);
  }
  // (three brass claws from the foot up round the stone's lower half, each ending in a curled tip against it)
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
    const out = new Vec3(Math.cos(a), 0, Math.sin(a) * 0.7);
    const foot: [number, number, number] = [out.x * 0.018, FOOT - 0.002, out.z * 0.018];
    const knee: [number, number, number] = [out.x * 0.05, STONE.at - STONE.r * 0.72, out.z * 0.05];
    const tip: [number, number, number] = [out.x * STONE.r * 0.82, STONE.at - STONE.r * 0.28, out.z * STONE.r * 0.82];
    line(g, foot, knee, 0.0034, F.brass, 8);
    line(g, knee, tip, 0.003, F.brass, 8);
    part(g, shapes.sphere(0.0042, 8, 6), F.brass, tip);
  }
}
