// The Marble Bust's head: the mage's own grown head (entities/models/person) carved in stone, clean-shaven. Its skin is
// the stone, lifted off his scalp to where his hair lies and cut there into locks, as a sculptor carves hair (the hairs
// themselves are ribbons a hair wide); its eyes his, an iris cut and a pupil drilled in each as a Roman portrait's are.
import { Attribute, Geometry, Vec3 } from '../engine/api/index.ts';
import { EYE, HEAD_MM, toGroup } from '../entities/models/head';
import type { GrownFace } from '../entities/models/person/growing';
import { THROATS, throatCarried } from '../entities/models/person/throat';

/** A mesh of the grown head as it's carved from: its points and its triangles. */
interface Shape { positions: Float32Array; indices: Uint32Array }
/** What of a grown head the stone is carved from, in the harness's figure (m). */
export interface BustFace { skin: Shape; eyes: Shape[]; hair: Float32Array[] }

/** the kinds of a grown head's pieces it's carved from (realHead.ts `KIND`), and how a head of the harness's is scaled to
 *  a hero's (its `SMALLER`): said here, as a worker carves it, which can't load what draws one */
const KIND = { skin: 1, hair: 4, eye: 7 } as const;
const SMALLER = 0.942;

export function bustFaceOf({ parts }: GrownFace): BustFace {
  const shape = (part: GrownFace['parts'][number]): Shape => {
    const [{ positions, indices }] = part.meshes;
    return { positions, indices };
  };
  return {
    // (his throat carried down, as into a collar: his own neck ends over the chest, and his head hung in the air)
    skin: shape(throatCarried(parts.find(({ kind }) => kind === KIND.skin)!, THROATS.mage, 1)),
    eyes: parts.filter(({ kind }) => kind === KIND.eye).map(shape),
    // (the first hair is his scalp's: his brows and what he has of a beard aren't carved)
    hair: parts.find(({ kind }) => kind === KIND.hair)!.meshes.map(({ positions }) => positions),
  };
}

/** The stone's head in the head's frame (m: y up from the chin, z forward from the ears), and how much the chisel cut into
 *  it at a point (0 to 1, darker there). */
export interface BustHead { skin: Geometry; eyes: Geometry[]; cut: (at: Vec3) => number; eyeCut: (at: Vec3) => number }

const smooth = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** Head `face` carved, `noise` the stone's own (0 to 1 at a point). */
export function carvedHead(face: BustFace, noise: (x: number, y: number, z: number) => number): BustHead {
  const box = [Infinity, -Infinity, -Infinity];
  for (const { positions } of face.eyes) {
    for (let at = 0; at < positions.length; at += 3) {
      box[0] = Math.min(box[0], positions[at + 1]);
      box[1] = Math.max(box[1], positions[at + 1]);
      box[2] = Math.max(box[2], positions[at + 2]);
    }
  }
  // (set by his eyes, as on a hero: heroLook.ts)
  const eye = toGroup(EYE.x, EYE.y, EYE.z);
  const [up, ahead] = [eye.y - SMALLER * (box[0] + box[1]) / 2, eye.z + EYE.r * HEAD_MM - SMALLER * box[2]];
  const placed = (points: Float32Array): Float32Array =>
    points.map((each, at) => each * SMALLER + [0, up, ahead][at % 3]);

  const hair = hairRound(face.hair.map(placed));
  const skin = placed(face.skin.positions), at = new Vec3();
  for (let point = 0; point < skin.length; point += 3) {
    at.fromArray(skin, point);
    const { cover, off } = hair(at);
    if (cover > 0 && off > 0) {
      const lift = cover * (off + LOCKS.deep * (lockAt(at, noise) - 0.6)), away = at.distanceTo(SKULL);
      at.sub(SKULL).multiplyScalar(1 + lift / away).add(SKULL);
    }
    intoChest(at);
    at.toArray(skin, point);
  }
  const eyes = face.eyes.map(({ positions, indices }) => solid(placed(positions), indices));
  const middles = eyes.map((each) => {
    each.computeBoundingBox();
    return each.boundingBox!.getCenter(new Vec3());
  });
  return {
    skin: solid(skin, face.skin.indices), eyes,
    cut: (point) => {
      const { cover, off } = hair(point);
      // (his ears stand out of his hair: none of it is on them)
      return cover * smooth(1 + (off + LOCKS.deep) / 0.004) * 0.5 * (1 - Math.min(1, lockAt(point, noise) * 1.6));
    },
    eyeCut: (point) => irisCut(point, middles.reduce((near, each) =>
      (each.distanceToSquared(point) < near.distanceToSquared(point) ? each : near))),
  };
}

/** the middle of his skull: his hair is found, lifted and combed round it */
const SKULL = toGroup(0, 128, -12);
/** how deep the grooves between his locks are cut (m) */
const LOCKS = { deep: 0.0065 };
/** the ways round his skull his hair is looked for in, and how many of its points in one say there's hair there */
const TURNS = 60, RISES = 30, HAIRY = 10;

/** Where his hair is round his skull: how much of it lies the way a point is (0 to 1), and how far off the point its
 *  outside is (m). */
function hairRound(hair: Float32Array[]): (at: Vec3) => { cover: number; off: number } {
  const count = new Float32Array(TURNS * RISES), far = new Float32Array(TURNS * RISES);
  const wayOf = (x: number, y: number, z: number, away: number): [number, number] =>
    [(Math.atan2(x, z) / (2 * Math.PI) + 0.5) * TURNS, Math.acos(Math.max(-1, Math.min(1, y / away))) / Math.PI * RISES];
  for (const points of hair) {
    for (let at = 0; at < points.length; at += 3) {
      const [x, y, z] = [points[at] - SKULL.x, points[at + 1] - SKULL.y, points[at + 2] - SKULL.z], away = Math.hypot(x, y, z);
      const [turn, rise] = wayOf(x, y, z, away);
      const cell = Math.min(RISES - 1, Math.floor(rise)) * TURNS + Math.floor(turn) % TURNS;
      count[cell]++;
      // (its thick, not its furthest hair)
      far[cell] += away ** 8;
    }
  }
  const cover = blurred(count.map((n) => Math.min(1, n / HAIRY)));
  const filled = far.map((sum, cell) => (count[cell] ? (sum / count[cell]) ** (1 / 8) : 0));
  const weight = blurred(count.map((n) => (n ? 1 : 0))), reach = blurred(filled);
  const between = (of: Float32Array, turn: number, rise: number): number => {
    const [t, r] = [turn - 0.5, rise - 0.5], [t0, r0] = [Math.floor(t), Math.floor(r)];
    const cell = (a: number, b: number): number => of[Math.min(RISES - 1, Math.max(0, b)) * TURNS + (a + TURNS) % TURNS];
    const across = (row: number): number => cell(t0, row) + (cell(t0 + 1, row) - cell(t0, row)) * (t - t0);
    return across(r0) + (across(r0 + 1) - across(r0)) * (r - r0);
  };
  return ({ x, y, z }) => {
    const [dx, dy, dz] = [x - SKULL.x, y - SKULL.y, z - SKULL.z], away = Math.hypot(dx, dy, dz);
    const [turn, rise] = wayOf(dx, dy, dz, away), some = between(weight, turn, rise);
    if (some <= 0) return { cover: 0, off: 0 };
    return { cover: smooth((between(cover, turn, rise) - 0.35) / 0.4), off: between(reach, turn, rise) / some - away };
  };
}

/** Each way's number evened with those next to it. */
function blurred(of: Float32Array): Float32Array {
  return of.map((_, cell) => {
    const turn = cell % TURNS, rise = Math.floor(cell / TURNS);
    let sum = 0, all = 0;
    for (let b = Math.max(0, rise - 1); b <= Math.min(RISES - 1, rise + 1); b++) {
      for (let a = -1; a <= 1; a++) {
        const by = (a ? 1 : 2) * (b === rise ? 2 : 1);
        sum += by * of[b * TURNS + (turn + a + TURNS) % TURNS];
        all += by;
      }
    }
    return sum / all;
  });
}

/** How far a lock stands out at `at` (0 in a groove, 1 on a lock's crest): locks combed forward from the crown, each
 *  curling a little at its end, broken into clumps. */
function lockAt(at: Vec3, noise: (x: number, y: number, z: number) => number): number {
  const az = Math.atan2(at.x - SKULL.x, at.z - SKULL.z);
  const up = at.y - SKULL.y;
  // (smooth where the strands meet at the crown, or they read as a starburst from above)
  const fromCrown = Math.min(1, Math.max(0, (Math.hypot(at.x - SKULL.x, at.z - SKULL.z) - 0.02) / 0.04));
  const curl = Math.sin(up * 90 + az * 3) * 0.8;
  const strand = 0.5 + 0.5 * Math.sin(az * 30 + up * 46 + curl + noise(at.x * 30, at.y * 30, at.z * 30) * 5);
  const clump = noise(at.x * 45 + 3, at.y * 45, at.z * 45);
  return fromCrown * (0.25 + 0.75 * strand ** 1.6 * (0.55 + 0.9 * clump));
}

/** where his neck goes into the chest (m under the chin), and the oval it comes to there (half as wide, half as deep, its
 *  middle): the chest closes half a centimetre inside that (bust.ts `ROLL`), all round. Held within it alone, his neck was the
 *  narrower at its front, and a dark slit stood open there */
const NECK = { from: -0.008, held: -0.045, wide: 0.0655, deep: 0.0565, z: -0.02 };
function intoChest(at: Vec3): void {
  const low = smooth((NECK.from - at.y) / (NECK.from - NECK.held));
  const over = Math.hypot(at.x / NECK.wide, (at.z - NECK.z) / NECK.deep);
  if (low <= 0 || over < 0.3) return;
  const kept = 1 + (1 / over - 1) * low;
  at.set(at.x * kept, at.y, NECK.z + (at.z - NECK.z) * kept);
}

/** How dark the chisel left an eye at `p` (its middle `middle`, looking along +z): its iris a ring cut round, its
 *  pupil a drilled hollow, as a Roman portrait's eyes are carved; the rest plain. */
function irisCut(p: Vec3, middle: Vec3): number {
  const off = p.clone().sub(middle).normalize();
  const angle = Math.acos(Math.min(1, Math.max(-1, off.z)));
  const ring = Math.max(0, 1 - Math.abs(angle - IRIS.ring) / IRIS.width);
  const pupil = Math.max(0, 1 - angle / IRIS.pupil);
  return Math.min(0.75, ring * 0.55 + pupil * 0.75);
}
/** the iris's ring and the pupil cut into the eye: the ring's angle off the eye's axis, its width, the pupil's (rad) */
const IRIS = { ring: 0.36, width: 0.07, pupil: 0.16 };

/** A geometry of `positions`, smooth over its seams: a point it has twice has one normal. */
function solid(positions: Float32Array, indices: Uint32Array): Geometry {
  const places = new Map<string, number>(), first = new Uint32Array(positions.length / 3);
  for (let point = 0; point < first.length; point++) {
    const key = [0, 1, 2].map((c) => Math.round(positions[3 * point + c] * 1e5)).join();
    const had = places.get(key);
    if (had === undefined) places.set(key, point);
    first[point] = had ?? point;
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(positions, 3));
  geometry.setIndex(new Attribute(indices.map((point) => first[point]), 1));
  geometry.computeVertexNormals();
  return geometry;
}
