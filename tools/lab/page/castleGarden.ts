// `lab castlegarden`: what the eye catches as the hero comes to Highwarden's garden. From play: "when entering
// the garden, flowers are flickering once". Two things change there in one frame. What's planted comes in after him
// on a first visit, so he's walked from the arch to the gate by the browser's own clock: it must be in before he can
// see it, or grow up in sight, never be there all at once. And each patch of flowers is drawn from fewer petals from
// afar and from all of them near by, so he's walked out through the gate with every such change drawn both ways from
// where the camera stands, the world held: the same spot of the picture may not be another colour after it, and the
// frame that changes may not miss the flowers. `canary` shows the plants at a stroke, then swaps the beds before him
// for their shapes from afar, and leaves those beds out of a frame: each must be caught.
import { perfClock } from '../../../src/core/perfClock';
import type { ViewMode } from '../../../src/core/renderer';
import { fromFrame, inFrame, POSTERN_AT } from '../../../src/data/castlePlan';
import { goTo } from '../../../src/game/village';
import { roomHere } from '../../../src/game/rooms';
import { G } from '../../../src/state';
import { ROOM_LADDER } from '../../../src/world/roomLadder';
import { Vec3 } from './sceneApi.ts';
import type { Geometry, InstancedMesh, Mesh, Node } from './sceneApi.ts';
import type { Fixture, Lab, Report } from './lab';
import { toLobby } from './hallMoves';
import { drawFrame, type Canvas } from './light';
import { goInto, placeAt } from './roomsEntered';
import { viewBy } from './villageHallCull';

/** What `lab castlegarden` takes. */
export interface CastleGardenOptions { canary: boolean; view: ViewMode; fixture: Fixture }

/** how far before the gate's middle he sets out for the garden, and how far past it he goes (m) */
const FROM = 7;
const TO = 12;
/** the longest each of his walks may take (frames) */
const FRAMES = 1500;
/** how far past the gate's middle his order to it ends (m) */
const COME = 2;
/** how near the gate he sees what's planted past it (m, before its middle) */
const SEEN_FROM = 6;
/** the least of their height what's planted may come in at, seen (a share of it), and the least it takes to be up
 *  (frames) */
const LOW = 0.2;
const GROWN_IN = 12;
/** the picture is read in squares of this many pixels, as an eye takes petals together; how much a square's light may
 *  change at a stroke (of 255), and the most of the picture's squares that may change by more: walked, the most any
 *  bed's own change reads is 0.01% of them, and the beds before him swapped by hand 0.10% */
const SQUARE = 12;
const CHANGE = 9;
const MOST = 0.0005;
/** how many beds before him the canary swaps, and how far on they're looked for (m) */
const PLANTED_ON = 12;
const AHEAD_OF_HIM = 6;

/** What's planted in the garden, a mesh each. */
function plantedNow(): Mesh[] {
  const planted: Mesh[] = [];
  G.scene.traverse((node: Node) => {
    if ((node as Mesh).isMesh && node.name.startsWith('garden ')) planted.push(node as Mesh);
  });
  return planted;
}

/** The light of `canvas` in squares, three numbers each. */
function squaresOf({ pixels, width, height }: Canvas): Float32Array {
  const [across, down] = [Math.floor(width / SQUARE), Math.floor(height / SQUARE)];
  const squares = new Float32Array(across * down * 3);
  const scale = 255 / (SQUARE * SQUARE);
  for (let y = 0; y < down * SQUARE; y++) {
    for (let x = 0; x < across * SQUARE; x++) {
      const [from, to] = [(y * width + x) * 4, (Math.floor(y / SQUARE) * across + Math.floor(x / SQUARE)) * 3];
      for (let c = 0; c < 3; c++) squares[to + c] += pixels[from + c] * scale;
    }
  }
  return squares;
}

/** What changed between two pictures: the share of their squares that did, and by how much the most of them. */
interface Changed { share: number; most: number }

function changedBetween(before: Float32Array, after: Float32Array): Changed {
  let [changed, most] = [0, 0];
  for (let k = 0; k < before.length; k += 3) {
    let by = 0;
    for (let c = 0; c < 3; c++) by = Math.max(by, Math.abs(before[k + c] - after[k + c]));
    if (by > CHANGE) changed++;
    most = Math.max(most, by);
  }
  return { share: changed / (before.length / 3), most };
}

const toldOf = ({ share, most }: Changed): string =>
  `${(share * 100).toFixed(2)}% of the picture, by ${most.toFixed(0)}`;

/** What's planted by hand after the place is open, as `room.ts` names it; null till it's there. */
const plantingNow = (): Node | null => {
  const planting = G.arena.roomOf('castle').group.getObjectByName('garden planting');
  return planting?.visible ? planting : null;
};

/** How far past the garden's gate he is (m; less than 0: he's in the ward, the way the gate's own frame goes). */
const pastGate = (): number => -fromFrame(POSTERN_AT, G.player.pos.x, G.player.pos.z)[1];
/** The spot `past` the garden's gate, on its middle line. */
const beyondGate = (past: number): [number, number] => inFrame(POSTERN_AT, 0, -past);

/** What was read of a walk. */
interface Told { lines: string[]; problems: string[] }

/** Him sent from the arch straight to the garden on his first visit, by the browser's own clock: where he is as what's
 *  planted shows, and how it comes in. */
async function plantedInTime(lab: Lab, view: ViewMode, canary: boolean): Promise<Told> {
  const browser = window.__labClock;
  const [clock, step] = [perfClock.now, browser.frame];
  const told: Told = { lines: [], problems: [] };
  let [shownAt, came, grown, lowest] = [NaN, 0, 0, 1];
  // (from above the whole garden is planted before he comes: over his shoulder it's put off)
  await viewBy(lab, view);
  perfClock.now = browser.realNow;
  try {
    await goInto(lab, 'castle');
    if (roomHere() !== 'castle') throw new Error('lab: castlegarden: he never came to the ward');
    const [x, z] = beyondGate(COME);
    goTo(x, z);
    let last = browser.realNow();
    let up = 0;
    for (let frame = 0; frame < FRAMES; frame++) {
      await browser.realFrame();
      const now = browser.realNow();
      browser.frame = Math.min(50, now - last);
      last = now;
      await lab.step(1);
      if (!G.player.walkTo) goTo(x, z);
      const planting = plantingNow();
      if (planting) {
        if (canary) planting.scale.y = 1;
        if (Number.isNaN(shownAt)) {
          shownAt = pastGate();
          lowest = planting.scale.y;
          came = frame;
        }
        if (planting.scale.y >= 1) up++;
        else grown++;
      }
      if (pastGate() > 0 && up > 2) break;
    }
  } finally {
    perfClock.now = clock;
    browser.frame = step;
    G.player.walkTo = null;
  }
  if (Number.isNaN(shownAt)) {
    const stood = `he stood ${pastGate().toFixed(1)} m past its gate`;
    told.problems.push(`castlegarden: what is planted in the garden never came in: ${stood}`);
    return told;
  }
  const inSight = shownAt > -SEEN_FROM;
  told.lines.push(`a first visit, straight to the garden: planted ${came} frames after he came, `
    + `${Math.abs(shownAt).toFixed(1)} m ${shownAt < 0 ? 'before' : 'past'} its gate, `
    + `up from ${(lowest * 100).toFixed(0)}% in ${grown} frames`);
  if ((inSight || canary) && (lowest > LOW || grown < GROWN_IN)) {
    told.problems.push(`castlegarden: the garden's plants stood there at a stroke in his sight, ${told.lines[0]}`);
  }
  return told;
}

/** The faults planted on the beds before him: their shapes from afar shown close by, and them out of a frame. */
function plantedOnBeds(lab: Lab, patches: readonly InstancedMesh[]): Told {
  const told: Told = { lines: [], problems: [] };
  const [x, z] = beyondGate(pastGate() + AHEAD_OF_HIM);
  const spot = new Vec3(x, 1.4, z);
  const middle = new Vec3();
  const off = (mesh: InstancedMesh): number => {
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    return mesh.localToWorld(middle.copy(mesh.boundingSphere!.center)).distanceTo(spot);
  };
  const beds = patches.filter((mesh) => mesh.geometry.userData.afar)
    .sort((one, other) => off(one) - off(other)).slice(0, PLANTED_ON);
  if (!beds.length) throw new Error('lab: castlegarden: no bed before him to plant a fault on');
  const settled = squaresOf(drawFrame(lab));
  const shapes = beds.map((mesh) => mesh.geometry);
  const counts = beds.map((mesh) => mesh.count);
  beds.forEach((mesh) => { mesh.geometry = mesh.geometry.userData.afar as Geometry; });
  const popped = changedBetween(squaresOf(drawFrame(lab)), settled);
  beds.forEach((mesh, k) => { mesh.geometry = shapes[k]; });
  // (none of them drawn: `visible` is the wall's cull's to set, each frame)
  beds.forEach((mesh) => { mesh.count = 0; });
  const blinked = changedBetween(squaresOf(drawFrame(lab)), settled);
  beds.forEach((mesh, k) => { mesh.count = counts[k]; });
  if (popped.share > MOST) told.problems.push(`castlegarden: canary: another shape, ${toldOf(popped)}`);
  if (blinked.share > MOST) told.problems.push(`castlegarden: canary: missed by a frame, ${toldOf(blinked)}`);
  told.lines.push(`canary: ${beds.length} beds before him, as from afar: ${toldOf(popped)}; gone: ${toldOf(blinked)}`);
  return told;
}

/** Him walked out through the gate and among the beds, every patch that changes its shape drawn both ways. */
async function shapesAlike(lab: Lab, view: ViewMode, canary: boolean): Promise<Told> {
  const told: Told = { lines: [], problems: [] };
  await viewBy(lab, view);
  placeAt(beyondGate(-FROM), POSTERN_AT.turn + Math.PI);
  await lab.step(20);
  if (pastGate() > 0) throw new Error('lab: castlegarden: he was to be stood before the gate');
  const patches = plantedNow()
    .filter((mesh) => (mesh as InstancedMesh).isInstancedMesh && !!mesh.geometry.userData.afar);
  let [changes, worst, missed] = [0, { share: 0, most: 0 }, { share: 0, most: 0 }];
  if (!ROOM_LADDER.on) throw new Error('lab: castlegarden: the ladder is off');
  for (let frame = 0; frame < FRAMES && pastGate() < TO; frame++) {
    const before = new Map(plantedNow().map((mesh) => [mesh, mesh.geometry]));
    await lab.step(1, () => ({ keys: ['w'] }));
    const swapped = plantedNow().filter((mesh) => (mesh as InstancedMesh).isInstancedMesh
      && before.has(mesh) && before.get(mesh) !== mesh.geometry);
    if (!swapped.length) continue;
    changes += swapped.length;
    const now = swapped.map((mesh) => mesh.geometry);
    const first = squaresOf(drawFrame(lab));
    const settled = squaresOf(drawFrame(lab));
    swapped.forEach((mesh) => { mesh.geometry = before.get(mesh)!; });
    const was = squaresOf(drawFrame(lab));
    swapped.forEach((mesh, k) => { mesh.geometry = now[k]; });
    const [popped, blinked] = [changedBetween(was, settled), changedBetween(first, settled)];
    if (popped.share > worst.share) worst = popped;
    if (blinked.share > missed.share) missed = blinked;
    const names = [...new Set(swapped.map(({ name }) => name.replace('garden ', '')))].join(', ');
    const where = `${pastGate().toFixed(1)} m past the gate, ${names}`;
    if (popped.share > MOST) {
      told.problems.push(`castlegarden: ${where}: another shape at a stroke, ${toldOf(popped)}`);
    }
    if (blinked.share > MOST) told.problems.push(`castlegarden: ${where}: missed by a frame, ${toldOf(blinked)}`);
  }
  if (canary) {
    const instanced = plantedNow().filter((mesh) => (mesh as InstancedMesh).isInstancedMesh);
    const onBeds = plantedOnBeds(lab, instanced as InstancedMesh[]);
    told.lines.push(...onBeds.lines);
    told.problems.push(...onBeds.problems);
  }
  if (!changes) told.problems.push('castlegarden: no bed changed its shape as he came among them: nothing was read');
  if (pastGate() < TO) told.problems.push(`castlegarden: he came ${pastGate().toFixed(1)} m past the gate, not ${TO}`);
  told.lines.push(`out through the gate, ${patches.length} patches with a shape for afar: ${changes} changed theirs; `
    + `the most seen of one: ${toldOf(worst)}; the most missed by its first frame: ${toldOf(missed)}`);
  return told;
}

/** `lab castlegarden`: him come to the garden, what changes at a stroke there read. */
export async function castleGarden(lab: Lab, { canary, view, fixture }: CastleGardenOptions): Promise<Report> {
  await lab.setup(fixture);
  await toLobby(lab);
  const planted = await plantedInTime(lab, view, canary);
  const shapes = await shapesAlike(lab, view, canary);
  const lines = [...planted.lines, ...shapes.lines];
  const problems = [...planted.problems, ...shapes.problems];
  if (!canary) return { text: lines.join('\n'), problems, moments: [] };
  const caught: [string, boolean][] = [
    ['plants there at a stroke', problems.some((line) => line.includes('stood there at a stroke'))],
    ['a shape changed close by', problems.some((line) => line.includes('another shape'))],
    ['flowers out of a frame', problems.some((line) => line.includes('missed by a frame'))],
  ];
  for (const [what, seen] of caught) lines.push(`canary, ${what}: ${seen ? 'caught' : 'NOT caught'}`);
  return { text: lines.join('\n'), moments: [],
    problems: caught.filter(([, seen]) => !seen).map(([what]) => `castlegarden: its canary went unseen: ${what}`) };
}
