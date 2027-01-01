// `lab villagelife --only cat,cow,dog,goat,hen,rooster,sheep`: an animal held in each way it holds itself and seen from its side,
// its front, its back and close to its face, on the yard's bare earth by the hour asked for; and its walk read for a
// planted foot that slides or one that goes under the ground.
import { Mesh, Node, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import type { AnimalKind } from '../../../src/data/villageAnimals';
import { YARD } from '../../../src/data/village';
import { animalsNow } from '../../../src/game/villageAnimals';
import type { Creature, Pose } from '../../../src/world/animals';
import { G } from '../../../src/state';
import { gaitRead } from './beastGait';
import { tileOf } from './hallGlow';
import { countedFrame } from './villageHallCull';

const REST: Pose = {
  lie: 0, round: 0, walk: 0, feed: 0, sit: 0, look: 0, wag: 1.6, t: 0.4, wash: 0, stretch: 0, dig: 0,
};
const WALKS: [string, Partial<Pose>][] = [['walks', { walk: 1, round: 0.1 }], ['walks on', { walk: 1, round: 0.4 }]];
/** The ways each kind holds itself. */
const HELD: Record<AnimalKind, [string, Partial<Pose>][]> = {
  cat: [
    ['stands', {}], ...WALKS, ['sits', { sit: 1 }], ['washes', { wash: 1, sit: 1 }], ['stretches', { stretch: 1 }],
    ['lies', { lie: 1 }],
  ],
  dog: [
    ['stands', {}], ...WALKS, ['sits', { sit: 1, wag: 13 }], ['sniffs', { feed: 1 }], ['stretches', { stretch: 1 }],
    ['lies', { lie: 1 }],
  ],
  cow: [['stands', {}], ...WALKS, ['grazes', { feed: 1 }], ['chews', { chew: 1 }], ['kneels', { lie: 0.5 }], ['lies', { lie: 1, chew: 1 }]],
  goat: [['stands', {}], ...WALKS, ['grazes', { feed: 1 }], ['looks round', { look: 0.9 }], ['lies', { lie: 1 }]],
  // (its times: scratching the earth, shaking its feathers up)
  hen: [['stands', {}], ...WALKS, ['pecks', { feed: 1 }], ['scratches', { dig: 1, t: 0.5 }], ['shakes', { t: 7.9 }]],
  rabbit: [
    ['stands', {}], ...WALKS, ['nibbles', { feed: 1 }], ['sits', { sit: 1 }], ['washes', { wash: 1, sit: 1 }],
    ['looks round', { look: 0.9 }],
  ],
  rooster: [
    ['stands', {}], ...WALKS, ['pecks', { feed: 1 }], ['crows', { crow: 1 }], ['faces another', { ruff: 1, low: 1 }],
    ['leaps', { ruff: 1, air: 1, kick: 1, flap: 1, t: 0.35 }],
  ],
  sheep: [['stands', {}], ...WALKS, ['grazes', { feed: 1 }], ['looks up', { look: 0.9, hark: 1 }], ['kneels', { lie: 0.5 }], ['lies', { lie: 1, chew: 1 }]],
};
/** where it's looked at from: the turn round from its nose (rad), how far off, how high and how high it looks (m, for a
 *  cat: each kind's by its size) */
const VIEWS: [string, number, number, number, number][] = [
  ['side', 1.5, 1.0, 0.3, 0.2], ['front', 0.35, 0.95, 0.32, 0.2], ['back', 2.7, 1.05, 0.45, 0.17],
  ['other side', -1.2, 1.0, 0.4, 0.17], ['face', 0.3, 0.78, 0.42, 0.32],
];
/** how much bigger than a cat each is seen as, and how far ahead of its middle and how high its face is,
 *  and how near its face is seen from (m) */
const SEEN: Record<AnimalKind, { size: number; ahead: number; face: number; near: number }> = {
  cat: { size: 1, ahead: 0.18, face: 0.36, near: 0.42 }, dog: { size: 1.95, ahead: 0.4, face: 0.68, near: 0.63 },
  goat: { size: 2.4, ahead: 0.46, face: 0.88, near: 0.71 }, hen: { size: 1.02, ahead: 0.1, face: 0.4, near: 0.62 },
  rabbit: { size: 0.8, ahead: 0.12, face: 0.26, near: 0.4 }, rooster: { size: 1.35, ahead: 0.12, face: 0.58,
    near: 0.72 },
  cow: { size: 4.6, ahead: 1.12, face: 1.24, near: 1.35 }, sheep: { size: 2.5, ahead: 0.55, face: 0.84, near: 0.7 },
};
/** how much lower its face is held as it sits, lies, feeds or bows (a share of its height) */
const LOWER: Record<string, number> = {
  washes: 0.1, lies: 0.4, stretches: 0.4, grazes: 0.85, sniffs: 0.8, pecks: 0.8, 'faces another': 0.15,
};
/** the most a planted foot may slide, of a cat's size (m),
 * a joint's turning change in a frame (rad/s), and a hen's head
 *  go as it's held (m) */
const SLIDES = 0.008;
const JOLTS = 18;
const HEAD_DRIFTS = 0.012;

/** Each coat of `kind` in every way it holds itself, seen round. */
export async function beastsSeen(
  lab: Lab, kind: AnimalKind, problems: string[], lines: string[], canary = false,
): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  const coats = new Map(animalsNow().filter(({ animal }) => animal.kind === kind).map((one) => [one.animal.coat, one]));
  const { size, ahead: reach, face, near } = SEEN[kind];
  const x = YARD.x + 1;
  const z = YARD.z;
  G.player.place(new Vec3(x + 6, 0, z + 5), 0);
  await lab.step(10);
  for (const [coat, { beast }] of coats) {
    beast.root.position.set(x, 0, z);
    beast.root.rotation.y = 0.5;
    for (const { beast: other } of animalsNow()) other.root.visible = other === beast;
    beast.seenFrom(20);
    const far = trianglesOf(beast.root);
    beast.seenFrom(1);
    const count = `${trianglesOf(beast.root)} triangles near by, ${far} from afar`;
    lines.push(`${kind} ${coat}: ${count}; ${walkRead(kind, beast, problems, canary)}`);
    for (const [name, pose] of HELD[kind]) {
      beast.pose({ ...REST, ...pose });
      const tiles = VIEWS.map(([view, turn, off, high, at]) => {
        const close = view === 'face';
        const way = beast.root.rotation.y + turn;
        const ahead = close ? reach : 0;
        const drop = close ? face * (LOWER[name] ?? 0) : 0;
        const tx = x + Math.sin(beast.root.rotation.y) * ahead;
        const tz = z + Math.cos(beast.root.rotation.y) * ahead;
        const away = close ? near : off * size;
        const eye = close ? face - drop + 0.08 : high * size;
        G.camera.position.set(tx + Math.sin(way) * away, eye, tz + Math.cos(way) * away);
        G.camera.lookAt(new Vec3(tx, close ? face - drop : at * size, tz));
        G.camera.updateMatrixWorld(true);
        return tileOf(`${name} ${view}`, countedFrame(lab).canvas);
      });
      moments.push({ label: `${kind} ${coat} ${name}`, tiles, notes: [] });
    }
  }
  for (const { beast } of animalsNow()) beast.root.visible = true;
  return moments;
}

/** The triangles shown under `root`. */
function trianglesOf(root: Node): number {
  let triangles = 0;
  root.traverse((node) => {
    const mesh = node as Mesh;
    if (mesh.isMesh && mesh.visible) triangles += (mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3;
  });
  return Math.round(triangles);
}

/** The footwork of a course read: what slides, floats or jolts, and a hen's head beside her steps. */
function walkRead(kind: AnimalKind, beast: Creature, problems: string[], canary: boolean): string {
  const from = beast.root.position.clone();
  const turned = beast.root.rotation.y;
  const { size } = SEEN[kind];
  const read = gaitRead(kind, beast);
  beast.root.position.copy(from);
  beast.root.rotation.y = turned;
  const say = (what: string): void => { problems.push(`villagelife: the ${kind}'s ${what}`); };
  const cm = (metres: number): string => `${(metres * 100).toFixed(1)} cm`;
  if (read.slides > SLIDES * size) say(`planted foot slides ${cm(read.slides)} (${read.where})`);
  if (read.floats > SLIDES * size) say(`planted foot is held ${cm(read.floats)} off the ground`);
  if (read.jolt > JOLTS) say(`joint jolts by ${read.jolt.toFixed(0)} rad/s in a frame (${read.jolts})`);
  let text = `a planted foot slides ${cm(read.slides)} at most, `
    + `the worst jolt ${read.jolt.toFixed(0)} rad/s (${read.jolts}), `
    + `${read.cadence.toFixed(1)} steps a second`;
  if (kind === 'hen' || kind === 'rooster') {
    if (Math.abs(read.throws - 1) > 0.15) say(`head is thrown ${read.throws.toFixed(2)} times a step`);
    if (read.drifts > HEAD_DRIFTS) say(`head drifts ${cm(read.drifts)} as it's held`);
    text += `, its head thrown ${read.throws.toFixed(2)} times a step and drifting ${cm(read.drifts)} between`;
  }
  if (canary) {
    const { slides } = gaitRead(kind, beast, true);
    beast.root.position.copy(from);
    beast.root.rotation.y = turned;
    text += `; canary: its legs swung by a clock, a foot slides ${cm(slides)}`;
    if (slides <= SLIDES * size) problems.push(`canary: the ${kind}'s sliding feet went unseen`);
  }
  return text;
}
