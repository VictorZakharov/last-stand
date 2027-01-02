// What grows rough on the crag's top between the walls and the woods: gorse in flower, heather and bracken, in drifts. A bush
// is a lumped dome with sprays of shoots standing out of it, dark at its foot. The open ground a guard looks out over was a lawn
// without them. They stand still and nobody comes to one, so they've no obstacles.
import { textureFromCanvas } from '../../../core/textures';
import {
  Color, type Geometry, InstancedMesh, LitMaterial, type Node, type Texture,
} from '../../../engine/api/index.ts';
import { mulberry, TAU } from '../../../util';
import { asClutter, cullInCells, eachInstance } from '../../culling';
import { asGrass, asLeaves, setInstance } from '../../props';
import { pastWalls } from '../pastWalls';
import { scrubAt } from './cover';
import { LAND, landHigh } from './lie';
import { noiseAt } from './noise';
import { gateShows, pieceAt } from './sowing';
import { roadGroups } from './roadJoin';
import { SOLID, scrubShapes } from './scrubShapes';

/** the ground they're over, from the land's middle, and how far apart a bush may stand from the next (m) */
const REACH = 84, APART = 1.75;
/** in how many patches round each sort is planted, for the walls to hide some */
const PATCHES = 5;

/** A spray of shoots, spiky, light and near neutral, for a bush's tone to colour. */
function sprayTexture(): Texture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const rng = mulberry(733);
  // (its middle solid, for the dome itself)
  g.fillStyle = 'rgb(112,112,102)';
  g.beginPath();
  g.arc(size / 2, size / 2, size * SOLID, 0, TAU);
  g.fill();
  const shoots = Array.from({ length: 210 }, () => ({ way: rng() * TAU, out: Math.sqrt(rng()) * 0.36, light: rng() })).sort((a, b) => a.light - b.light);
  for (const { way, out, light } of shoots) {
    const shade = Math.round(255 * (0.56 + 0.44 * light));
    const turn = way + (rng() - 0.5) * 1.2, long = size * (0.06 + rng() * 0.07);
    const [x, y] = [size * (0.5 + Math.cos(way) * out), size * (0.5 + Math.sin(way) * out)];
    g.strokeStyle = g.fillStyle = `rgb(${shade},${shade},${Math.round(shade * 0.9)})`;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(turn) * long, y + Math.sin(turn) * long);
    g.stroke();
    for (let k = 1; k <= 4; k++) for (const side of [-1, 1]) {
      const at = (k / 4.4) * long, leaf = turn + side * 0.75;
      g.beginPath();
      g.ellipse(x + Math.cos(turn) * at + Math.cos(leaf) * 3.4, y + Math.sin(turn) * at + Math.sin(leaf) * 3.4, 4.4, 1.7, leaf, 0, TAU);
      g.fill();
    }
  }
  const map = textureFromCanvas(canvas);
  map.anisotropy = 4;
  return map;
}

/** The same varieties grow on the road below the pass. */
export function scrubKit() {
  const sprays = asLeaves(new LitMaterial({ map: sprayTexture(), alphaTest: 0.45, roughness: 0.92, vertexColors: true }));
  const shapes = scrubShapes();
  return { sprays, shapes };
}

/** The scrub to be planted under `parent`: what the gate shows of it, and the rest. */
export function scrub(parent: Node): { shown(): Generator<void>; rest(): Generator<void> } {
  const { sprays, shapes } = scrubKit();
  // The view through the gate depends on the patch, not on each of
  // the 9,409 candidate spots in both passes.
  const visible = Array.from({ length: PATCHES }, (_, patch) => gateShows(patch, PATCHES));
  return {
    shown: () => plant(parent, sprays, shapes, visible),
    rest: () => plant(parent, sprays, shapes, visible.map(shown => !shown)),
  };
}

function* plant(parent: Node, sprays: LitMaterial, shapes: readonly Geometry[], wanted: readonly boolean[]): Generator<void> {
  const rng = mulberry(7127);
  type Shrub = { x: number; z: number; turn: number; wide: number; tone: number };
  const stands = shapes.map(() => Array.from({ length: PATCHES }, (): Shrub[] => []));
  const half = Math.ceil(REACH / APART);
  for (let row = -half; row <= half; row++) {
    if (row % 8 === 0) yield;
    for (let column = -half; column <= half; column++) {
      const [dx, dz, turn, size, tone, chance, pick] = [rng(), rng(), rng(), rng(), rng(), rng(), rng()];
      const [x, z] = [LAND.x + (column + dx) * APART, LAND.z + (row + dz) * APART];
      const patch = pieceAt(x, z, PATCHES);
      if (!wanted[patch] || chance > scrubAt(x, z)) continue;
      // (each sort keeps to drifts of its own, with a few strays)
      const sort = noiseAt(x * 0.035, z * 0.035, 87) + (pick - 0.5) * 0.45;
      const kind = sort > 0.12 ? 0 : sort > -0.16 ? 1 : 2;
      stands[kind][patch].push({ x, z, turn: turn * TAU, wide: [1.05, 0.7, 0.85][kind] + size ** 2 * [1.35, 0.8, 0.9][kind], tone });
    }
  }
  const tint = new Color();
  for (const [kind, shape] of shapes.entries()) {
    for (const [patch, rows] of stands[kind].entries()) for (const [mine, pass] of roadGroups(rows)) {
      yield;
      // (a plain level draws the first of them alone: dealt over the whole patch, not a side of it at a time)
      const dealt = mulberry(7200 + kind * PATCHES + patch);
      for (let k = mine.length - 1; k > 0; k--) {
        const other = Math.floor(dealt() * (k + 1));
        [mine[k], mine[other]] = [mine[other], mine[k]];
      }
      const mesh = new InstancedMesh(shape, sprays, mine.length);
      mine.forEach(({ x, z, turn, wide, tone }, k) => {
        setInstance(mesh, k, x, landHigh(x, z) - 0.06, z, 0, turn, 0, wide, wide * (0.85 + tone * 0.35), wide);
        mesh.setColorAt(k, tint.setScalar(0.8 + tone * 0.4));
      });
      mesh.name = `pass scrub ${kind} ${patch}`;
      if (pass) mesh.userData.roadPart = false;
      mesh.castShadow = mesh.receiveShadow = false;
      parent.add(...asGrass(...cullInCells(mesh, eachInstance)));
      asClutter(mesh);
      pastWalls(mesh);
    }
  }
}
