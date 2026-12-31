// What grows rough on the crag's top between the walls and the woods: gorse in flower, heather and bracken, in drifts. A bush
// is a lumped dome with sprays of shoots standing out of it, dark at its foot. The open ground a guard looks out over was a lawn
// without them. They stand still and nobody comes to one, so they've no obstacles.
import { textureFromCanvas } from '../../../core/textures';
import {
  Attribute, Color, Geometry, InstancedMesh, LitMaterial, Vec3, type Node, type Texture,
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

type Tone = readonly [red: number, green: number, blue: number];
/** a bush: how high its dome is to its width, its cards and how wide each is (its width 1), its leaves' colour at its foot and its
 *  crown, and the colour and share of the cards in flower */
interface Bush { rise: number; cards: number; card: number; foot: Tone; crown: Tone; flower: Tone; flowers: number }
const BUSHES: readonly Bush[] = [
  { rise: 0.66, cards: 40, card: 0.36, foot: [0.04, 0.06, 0.018], crown: [0.13, 0.2, 0.055], flower: [0.86, 0.58, 0.04], flowers: 0.46 },
  { rise: 0.36, cards: 32, card: 0.32, foot: [0.05, 0.045, 0.026], crown: [0.15, 0.13, 0.075], flower: [0.46, 0.19, 0.36], flowers: 0.62 },
  { rise: 0.5, cards: 30, card: 0.42, foot: [0.05, 0.06, 0.018], crown: [0.25, 0.27, 0.075], flower: [0.45, 0.28, 0.09], flowers: 0.35 },
];
/** the ground they're over, from the land's middle, and how far apart a bush may stand from the next (m) */
const REACH = 84, APART = 1.75;
/** in how many patches round each sort is planted, for the walls to hide some */
const PATCHES = 5;

/** how much of the spray's picture is solid, from its middle (its whole width 1) */
const SOLID = 0.27;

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

/** A bush a metre wide, its foot at the origin. */
function grown({ rise, cards, card, foot, crown, flower, flowers }: Bush, seed: number): Geometry {
  const rng = mulberry(seed);
  const at: number[] = [], ways: number[] = [], uvs: number[] = [], tones: number[] = [];
  const tone = (y: number, light: number, bloom: number): void => {
    const high = Math.min(1, Math.max(0, y / rise)) ** 0.8, inBloom = bloom * Math.min(1, high * 1.8) * 0.85;
    for (let n = 0; n < 3; n++) tones.push(Math.min(1, ((foot[n] + (crown[n] - foot[n]) * high) * (1 - inBloom) + flower[n] * inBloom) * light));
  };
  // --- the dome: lumped, its picture the spray's solid middle ---
  const [round, rows] = [11, 4];
  const lumps = Array.from({ length: 5 }, () => ({ way: rng() * TAU, up: rng() * 1.1, by: 0.1 + rng() * 0.14 }));
  const dome = (k: number, row: number): void => {
    const turn = (TAU * (k % round)) / round, tilt = (row / rows) * 1.5, flat = Math.cos(tilt), up = Math.sin(tilt);
    let big = 0.29;
    for (const lump of lumps) big += lump.by * Math.max(0, flat * Math.cos(lump.up) * Math.cos(turn - lump.way) + up * Math.sin(lump.up)) ** 6;
    const [x, y, z] = [Math.sin(turn) * flat * big, up * big * rise * 2, Math.cos(turn) * flat * big];
    at.push(x, row ? y : -0.08, z);
    const length = Math.hypot(x, y + 0.12, z);
    ways.push(x / length, (y + 0.12) / length, z / length);
    // (there and back round it, so its picture has no seam)
    const over = Math.abs(((k / round) * 4) % 2 - 1);
    uvs.push(0.5 + (over - 0.5) * SOLID * 1.2, 0.5 + (row / rows - 0.5) * SOLID * 1.2);
    tone(y * 0.8, 0.8, flowers * 0.4);
  };
  for (let row = 0; row < rows; row++) for (let k = 0; k < round; k++) {
    dome(k, row); dome(k + 1, row); dome(k + 1, row + 1);
    dome(k, row); dome(k + 1, row + 1); dome(k, row + 1);
  }
  const out = new Vec3(), across = new Vec3(), up = new Vec3(), middle = new Vec3(), corner = new Vec3(), way = new Vec3();
  for (let k = 0; k < cards; k++) {
    // (spread evenly over the dome, its foot's cards the most)
    const lift = ((k + 0.5) / cards) ** 1.15, turn = k * 2.39996 + rng() * 0.5, flat = Math.sqrt(1 - lift * lift);
    out.set(Math.sin(turn) * flat, lift, Math.cos(turn) * flat);
    middle.set(out.x * 0.38, Math.max(0.07, lift * rise * 0.8), out.z * 0.38);
    // (a card leans out from the dome: laid on it, its outline was an egg's)
    across.set(Math.cos(turn), (rng() - 0.5) * 0.9, -Math.sin(turn)).normalize();
    up.crossVectors(across, out).normalize().lerp(out, 0.2 + rng() * 0.45).normalize();
    const size = card * (0.8 + rng() * 0.45), bloom = lift > 0.22 && rng() < flowers ? 1 : 0;
    const light = 0.75 + rng() * 0.5;
    const place = (right: number, top: number): void => {
      corner.copy(middle).addScaledVector(across, (right - 0.5) * size).addScaledVector(up, (top - 0.35) * size);
      corner.y = Math.max(-0.05, corner.y);
      at.push(corner.x, corner.y, corner.z);
      way.set(corner.x * 1.4, corner.y * 1.5 + 0.35, corner.z * 1.4).normalize();
      ways.push(way.x, way.y, way.z);
      uvs.push(right, top);
      tone(corner.y, light, bloom);
    };
    // (laid from both sides: a sheet of two sides turns its normal, and every other one was black)
    place(0, 0); place(1, 0); place(1, 1);
    place(0, 0); place(1, 1); place(0, 1);
    place(0, 0); place(1, 1); place(1, 0);
    place(0, 0); place(0, 1); place(1, 1);
  }
  const made = new Geometry();
  for (const [name, numbers, each] of [['position', at, 3], ['normal', ways, 3], ['uv', uvs, 2], ['color', tones, 3]] as const) {
    made.setAttribute(name, new Attribute(new Float32Array(numbers), each));
  }
  return made;
}

/** The same varieties grow on the road below the pass. */
export function scrubKit() {
  const sprays = asLeaves(new LitMaterial({ map: sprayTexture(), alphaTest: 0.45, roughness: 0.92, vertexColors: true }));
  const shapes = BUSHES.map((bush, kind) => grown(bush, 811 + kind));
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
  const stands = BUSHES.map(() => Array.from({ length: PATCHES }, (): Shrub[] => []));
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
