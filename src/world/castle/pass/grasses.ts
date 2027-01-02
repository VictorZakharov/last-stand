// The meadow's grass where he's nearest to it, under the walls and past the garden's balustrade: mats of blades laid to the
// slope, thick by him and thinning out to where the ground's own look carries it. Each blade is the colour of the turf it
// stands on (`meadowGrassLook`: the ground's own sum), so no edge shows where they stop.
import { Attribute, Color, Geometry, InstancedMesh, type LitMaterial, Mat4, type Node, Quat, Vec3 } from '../../../engine/api/index.ts';
import { mulberry, TAU } from '../../../util';
import { asClutter, cullInCells, eachInstance } from '../../culling';
import { asGrass } from '../../props';
import { pastWalls } from '../pastWalls';
import { meadowAt, openAt } from './cover';
import { meadowGrass } from './highland';
import { landHigh } from './lie';
import { gateShows, pieceAt, type Pieces } from './sowing';
import { roadGroups } from './roadJoin';

/** how far apart the mats are laid (m) */
const APART = 0.92;
/** how many kinds of mat there are, and in how many pieces round they're drawn: those behind the walls aren't */
const KINDS = 3, PIECES = 12;
/** a mat: how wide it is (m), and its blades */
const MAT = { wide: 1.35, blades: 96 };
/** the ground they're laid over (m) */
const OVER = { x: [-52, 90], z: [-74, 58] } as const;

const UP = new Vec3(0, 1, 0);
const lean = new Quat(), turned = new Quat(), out = new Vec3(), spot = new Vec3(), size = new Vec3(), stand = new Mat4();
const opened = new Color();

/** A mat of blades. Its corners' colour is no colour: red is how high up its blade a corner is, green how light its blade. */
function mat(seed: number): Geometry {
  const rng = mulberry(seed);
  const at: number[] = [], ways: number[] = [], share: number[] = [];
  for (let k = 0; k < MAT.blades; k++) {
    const [x, z] = [(rng() - 0.5) * MAT.wide, (rng() - 0.5) * MAT.wide];
    // (one in nine a stalk gone to seed)
    const stalk = rng() < 0.11;
    const high = stalk ? 0.3 + rng() * 0.16 : 0.1 + rng() * 0.15, half = stalk ? 0.006 : 0.011 + rng() * 0.009;
    const way = rng() * TAU, over = high * (0.25 + rng() * 0.55), light = 0.72 + rng() * 0.5;
    const [alongX, alongZ] = [Math.cos(way), Math.sin(way)];
    const corner = (up: number, side: number): void => {
      const wide = half * side * (1 - up * 0.45), bow = over * up * up;
      at.push(x + alongX * bow - alongZ * wide, high * up * (1 - 0.16 * up), z + alongZ * bow + alongX * wide);
      const size = Math.hypot(alongX * 0.42, 1, alongZ * 0.42);
      ways.push((alongX * 0.42) / size, 1 / size, (alongZ * 0.42) / size);
      share.push(up, light, 1);
    };
    corner(0, -1); corner(0, 1); corner(0.55, 1);
    corner(0, -1); corner(0.55, 1); corner(0.55, -1);
    corner(0.55, -1); corner(0.55, 1); corner(1, 0);
  }
  const made = new Geometry();
  for (const [name, numbers] of [['position', at], ['normal', ways], ['color', share]] as const) made.setAttribute(name, new Attribute(new Float32Array(numbers), 3));
  return made;
}

interface Laid { x: number; y: number; z: number; turn: number; big: number }

/** The grass to be laid under `parent`: what the gate shows of it, and the rest. */
export function grasses(parent: Node): { shown(): Generator<void>; rest(): Generator<void> } {
  const grass = meadowGrass();
  const mats = Array.from({ length: KINDS }, (_, k) => mat(171 + k));
  return {
    shown: () => lay(parent, grass, mats, (piece) => gateShows(piece, PIECES)),
    rest: () => lay(parent, grass, mats, (piece) => !gateShows(piece, PIECES)),
  };
}

function* lay(parent: Node, grass: LitMaterial, mats: readonly Geometry[], isWanted: Pieces): Generator<void> {
  const rng = mulberry(6061);
  const pieces: (Laid[] | null)[] = Array.from({ length: PIECES }, (_, piece) => (isWanted(piece) ? [] : null));
  for (let row = OVER.z[0]; row < OVER.z[1]; row += APART) {
    yield;
    for (let column = OVER.x[0]; column < OVER.x[1]; column += APART) {
      const [x, z] = [column + (rng() - 0.5) * APART, row + (rng() - 0.5) * APART], [turn, big, chance] = [rng() * TAU, rng(), rng()];
      const piece = pieces[pieceAt(x, z, PIECES)];
      if (!piece || chance >= meadowAt(x, z)) continue;
      piece.push({ x, y: landHigh(x, z), z, turn, big: 0.85 + big * 0.4 });
    }
  }
  for (const [n, patch] of pieces.entries()) for (const [laid, pass] of roadGroups(patch ?? [])) {
    yield;
    // (a plain level draws the first of them alone: dealt all over the piece, not a row at a time)
    const dealt = mulberry(6100 + n);
    for (let k = laid.length - 1; k > 0; k--) {
      const other = Math.floor(dealt() * (k + 1));
      [laid[k], laid[other]] = [laid[other], laid[k]];
    }
    const mesh = new InstancedMesh(mats[n % KINDS], grass, laid.length);
    laid.forEach(({ x, y, z, turn, big }, k) => {
      out.set(landHigh(x - 0.5, z) - landHigh(x + 0.5, z), 1, landHigh(x, z - 0.5) - landHigh(x, z + 0.5)).normalize();
      lean.setFromUnitVectors(UP, out).multiply(turned.setFromAxisAngle(UP, turn));
      mesh.setMatrixAt(k, stand.compose(spot.set(x, y - 0.012, z), lean, size.set(1.06, big, 1.06)));
      mesh.setColorAt(k, opened.setRGB(1, 1, openAt(x, z, y)));
    });
    mesh.name = `pass grass ${n}`;
    if (pass) mesh.userData.roadPart = false;
    mesh.castShadow = false;
    const drawn = cullInCells(mesh, eachInstance);
    parent.add(...asGrass(...drawn));
    asClutter(mesh);
    pastWalls(mesh);
  }
}
