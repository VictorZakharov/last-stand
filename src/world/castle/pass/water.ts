// The tarn under the west walls and the stream that fills it: a sheet a little wider than each, which the banks come up
// through. What it looks like is its look's (engine/looks/tarn.ts). Plain geometry, for a worker.
import { Attribute, Geometry, type Node } from '../../../engine/api/index.ts';
import { TAU } from '../../../util';
import { piece } from '../../solids';
import type { CastleMats } from '../mats';
import { put } from '../wallwork';
import { BED, inTarn, stream, TARN, TARN_WATER } from './lie';

/** the tarn's corners round and out */
const ROUND = 40, OUT = 7;
/** how far past its bed the stream's sheet goes each side, and how high it stands over the bed's floor (m) */
const SPREAD = 1.5, STANDS = 0.6;

function sheetOf(at: number[], uv: number[], told: number[], faces: number[]): Geometry {
  const made = new Geometry();
  made.setAttribute('position', new Attribute(new Float32Array(at), 3));
  made.setAttribute('normal', new Attribute(Float32Array.from(at, (_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  made.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  made.setAttribute('color', new Attribute(new Float32Array(told), 3));
  made.setIndex(faces);
  return made;
}

/** The tarn's water. */
function tarn(): Geometry {
  const [at, uv, told, faces]: number[][] = [[], [], [], []];
  for (let row = 0; row <= OUT; row++) {
    for (let k = 0; k < ROUND; k++) {
      const way = (TAU * k) / ROUND, share = (row / OUT) * 1.35;
      const [x, z] = [TARN.x + Math.sin(way) * TARN.wide * share, TARN.z + Math.cos(way) * TARN.long * share];
      at.push(x, TARN_WATER, z);
      uv.push(x, z);
      told.push(0, Math.min(1, Math.max(0, 1 - inTarn(x, z) * 3.4)), 0);
      if (!row) continue;
      const [a, b] = [(row - 1) * ROUND + k, (row - 1) * ROUND + ((k + 1) % ROUND)];
      faces.push(a, a + ROUND, b + ROUND, a, b + ROUND, b);
    }
  }
  return sheetOf(at, uv, told, faces);
}

/** The stream's, from its falls to the land's edge, but for where it lies in the tarn. */
function running(): Geometry {
  const [at, uv, told, faces]: number[][] = [[], [], [], []];
  const { line, highs, alongs } = stream;
  let joined = false;
  line.forEach(([x, z], k) => {
    const [[ax, az], [bx, bz]] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]];
    const long = Math.hypot(bx - ax, bz - az), [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    if (inTarn(x, z) > 0.12) { joined = false; return; }
    const drop = (highs[Math.max(0, k - 1)] - highs[Math.min(line.length - 1, k + 1)]) / long;
    const runs = Math.min(1, 0.12 + Math.max(0, drop) * 2.6);
    const first = at.length / 3;
    for (const side of [-1, -0.4, 0.4, 1]) {
      const off = side * (BED.half + SPREAD);
      at.push(x - dz * off, highs[k] - BED.deep + STANDS, z + dx * off);
      uv.push(off, alongs[k]);
      told.push(runs, Math.abs(side) > 0.9 ? 1 : 0.55, 0);
    }
    if (joined) for (let n = 0; n < 3; n++) faces.push(first + n - 4, first + n + 1, first + n, first + n - 4, first + n - 3, first + n + 1);
    joined = true;
  });
  return sheetOf(at, uv, told, faces);
}

/** The pass's water laid. */
export function water(parent: Node, mats: CastleMats): void {
  const node = piece(parent, 'pass water');
  node.userData.mergeApart = true;
  for (const made of [tarn(), running()]) put(node, made, mats.tarn, 0, 0, 0).castShadow = false;
}
