// `lab houses`: the village's houses walked into and out of as a player does (`src/game/rooms.ts`, the rooms in
// `src/world/rooms.ts`, the library's in `src/world/houses/library.ts`):
// stood at each cottage's door, its name the object
// near and E taking him in; inside, the village hidden and the room shown, the yard's dummies gone from it, no program
// compiled, the walls the camera stands outside of cut away from above and none through the close views (the camera
// kept inside them), a walk at the back wall held in; the house of records' trophies shown for the bosses beaten
// alone, its great ledger's card opened by E with its pages fitting the window; the tavern's party board opening Play
// together; the library's Codex opening the in-game guide, put away by Esc; its scholar talked to by E, the talk card
// within the window, Esc ending it; and the door inside by E putting him back
// before the cottage's door, the village shown again and the room hidden, the
// yard's dummies still on their spots. Each in another of the views. A room within another (the player's living room,
// behind the records room) is walked into through the open span and out the same way.
import { boundsOf, Box3, Mesh, Node, Vec3 } from './sceneApi.ts';
import { boxOf } from './lab';
import { plantLayout } from './kitPlant';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import {
  doorHouse,
  HOUSES,
  ROOM_IDS,
  insideOf,
  outsideOf,
  roomAt,
  sceneBounds,
  type RoomId,
} from '../../../src/data/houses';
import { objectNear, villageObject } from '../../../src/game/village';
import { chronicleOf } from '../../../src/game/chronicle';
import { writeRecords } from '../../../src/game/rooms';
import { faceCamera, settleCamera, viewMode, type ViewMode } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import { toVillage } from './village';
import { holdThroughDoor } from './housesDoor';
import { throughDoorway } from './housesDoorway';
import { throughTheWall } from './housesThrough';
import { ownCutNow, roomGroup } from './roomFrame';
import { doorFacesSteady } from './housesFaces';
import { plasterSeams, wallPictures } from './housesPlaster';
import { boomGivenBack, boomInRoom, ownBoom, ownZoom, zoomGivenBack, zoomInRoom } from './housesZoom';
import { spawnFrames } from './housesSpawn';
import { YARD_DUMMIES, type VillageObject } from '../../../src/data/village';
import { PIPELINES, PIPELINES_ASKED } from '../../../src/engine/pipelinesAside';
import { RUST } from '../../../src/engine/index';
import { resolveWorld } from '../../../src/world/collision';
import type { Enemy } from '../../../src/entities/enemy';
import { builtRoom } from './roomFrame';

/** `--canary`: the yard's dummies kept in its walls as if they stood
 *  there, the room left shown as he comes out, the door's hold made a press, and a sheet laid in the door frame's face
 *  inside. */
export interface HousesOptions {
  canary: boolean;
  /** the houses visited (every house when none are named) */
  rooms?: RoomId[];
}

/** the frames a stand settles for, the most frames a door may take to open (a warm-up's bar), and a walk's frames */
const SETTLE = 15;
/** Frame count used when following a door transition. */
export const DOOR_FRAMES = 600;
const WALK = 150;
/** how far a hero may come out from where he's put, coming in or going out (m) */
const PLACED_WITHIN = 0.3;
/** how far inside its walls' inner faces the hero walked into the back wall must still stand (m) */
const KEPT_IN = 0.1;
/** Clear lanes (x, m) to the back wall. Both Homestead walks pass under the west end of the loft.
 *  Odo's west aisle ends between his crate and a curio stand. Pass the east end of the counter. */
const LANES: Partial<Record<RoomId, number>> = {
  home: -2.95,
  records: -3.2,
  tavern: 2.2,
  library: -2.44,
  merchant: 2.67,
};
/** where a lane starts (z), where none is clear all the way from the door: the library's, past its reading tables and
 *  between two of the gallery's posts (from the door he slid round a table and met a post dead on) */
const LANE_FROM: Partial<Record<RoomId, number>> = { library: -1.7 };
/** how far from its back wall's face a walk down its lane may stop (m): the library's cases stand out from the wall */
const BACK_STOP: Partial<Record<RoomId, number>> = {
  home: 0.85,
  records: 0.85,
  tavern: 1.0,
  library: 1.45,
  merchant: 0.85,
  // The cottage lanes end at the hearth, including clearance for the hero.
  apiary: 1.52, dyehouse: 1.52, gardener: 1.52, orchard: 1.52, pottery: 1.52,
};
/** the houses of the village, timber rooms of the kit's, each come into by a door of its own: the stone chamber under
 *  the ruins and the Deep behind it are `lab trials`', Highwarden's ward
 * and keep `lab castle`'s and `npm run castle`'s */
const KIT_ROOMS: readonly RoomId[] = ROOM_IDS.filter((id) => !HOUSES[id].way && !HOUSES[id].from);
/** how far a yard dummy may stand from its spot after a visit (m): the lobby's foes stand in the village's frame, and
 *  kept in the room's walls as he stood inside, they were shoved into its corner by the fountain and left there */
const DUMMY_KEPT = 0.05;
/** each visit: the house and the view it's walked in */
const VISITS: readonly { id: RoomId; view: ViewMode }[] = [
  { id: 'home', view: 'top' },
  // (over the shoulder too: its open doorway pictured from either side, the crest over it, the ledger by it)
  { id: 'home', view: 'third' },
  { id: 'records', view: 'top' },
  // (the Homestead's front door over the shoulder: its camera as he comes in)
  { id: 'records', view: 'third' },
  { id: 'tavern', view: 'third' },
  { id: 'records', view: 'first' },
  { id: 'tavern', view: 'top' },
  { id: 'library', view: 'third' },
  { id: 'library', view: 'top' },
  { id: 'merchant', view: 'third' },
  { id: 'apiary', view: 'third' },
  { id: 'dyehouse', view: 'top' },
  { id: 'gardener', view: 'third' },
  { id: 'gardener', view: 'top' },
  { id: 'orchard', view: 'third' },
  { id: 'pottery', view: 'top' },
];

/** Which of the canary's faults a visit has planted in it. */
interface Plants {
  /** the scholar's talk card made wider than the window */
  talk: boolean;
  /** a sheet in the plane of the door frame's face */
  frame: boolean;
  /** all the others: the dummies kept in the room's walls, the room left drawn, a tap made a press, the zoom let go */
  rest: boolean;
}

/** the room whose first visit has the sheet in its door's frame: the Homestead's front door is the Hall of Records',
 *  the living room opening into it wall to wall with no frame of its own */
const FRAMED: RoomId = 'records';

/** What a visit found: its lines, its problems, and whether a canary planted in it was caught. */
interface Visit {
  lines: string[];
  problems: string[];
  caught?: boolean;
}

/** the pipelines the engine has made so far (`src/engine/pipelinesAside.ts`): three compiles no program for the scene
 *  under it, and its count of them read 0 whatever was drawn */
const programs = (): number => PIPELINES.made;

/** What the pipelines asked for since the census held `from` are, with how many of each. */
function madeSince(from: number): string {
  const counts = new Map<string, number>();
  for (const asked of PIPELINES_ASKED.slice(from)) counts.set(asked.what, (counts.get(asked.what) ?? 0) + 1);
  const named = [...counts].map(([what, count]) => `${count} ${what}`).join('; ') || 'none named';
  return `${named}; drawn by ${meshesMetFirst()}`;
}

/** The meshes drawn by the batches whose pipeline a frame's draw met first (the engine's note, as `lab pipelines`
 *  reads it), by name: what to hand over ahead. */
function meshesMetFirst(): string {
  const bridge = RUST.bridge as { askedInDraw?: (scene: Node) => { mesh: Mesh }[] } | null;
  const meshes = bridge?.askedInDraw?.(G.scene) ?? [];
  const names = meshes.map(({ mesh }) => `${mesh.parent?.name ?? '?'} / ${mesh.name || 'unnamed'}`);
  return [...new Set(names)].join(', ') || 'no mesh noted';
}
const yardDummies = (): Enemy[] => G.enemies.filter((e) => e.def.dummy);

/** How far each of the yard's dummies stands from its spot (`YARD_DUMMIES`, in the order they were stood). */
function dummiesOffSpots(): number[] {
  return yardDummies().map((dummy, i) => {
    const [x, z] = YARD_DUMMIES[i];
    return Math.hypot(dummy.pos.x - x, dummy.pos.z - z);
  });
}

/** The yard's dummies against their spots after a visit to `id`: its line and what's wrong. */
function dummyProblems(id: RoomId): { line: string; problems: string[] } {
  const off = dummiesOffSpots();
  const problems: string[] = [];
  if (off.length !== YARD_DUMMIES.length) problems.push(`${id}: ${off.length} yard dummies of ${YARD_DUMMIES.length}`);
  const moved = off.filter((d) => d > DUMMY_KEPT);
  if (moved.length) {
    const most = Math.max(...moved).toFixed(2);
    problems.push(`${id}: out of it, ${moved.length} yard dummies off their spots, by up to ${most} m`);
  }
  const line = `${id}: the yard's dummies off their spots by ${off.map((d) => d.toFixed(2)).join(', ')} m`;
  return { line, problems };
}

/** Where the square and the training yard are pictured from after the visits: south of the fountain, over the
 *  shoulder toward the yard (x, z, m), and the way he faces (rad about y). */
const YARD_SEEN_FROM: readonly [number, number] = [-1.5, -6.5];
const YARD_SEEN_FACING = Math.atan2(7, 19);

/** The square and the training yard over the shoulder, the yard's dummies where the visits left them. */
async function yardPicture(lab: Lab): Promise<Pictured> {
  await viewAs(lab, 'third');
  await stand(lab, YARD_SEEN_FROM, YARD_SEEN_FACING);
  faceCamera(YARD_SEEN_FACING);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  return lab.screen('houses-yard-after');
}

/** The canary's fault: each yard dummy kept in the world's walls and off its props, the room's while he's in one. */
function keepDummiesInWorld(): void {
  for (const dummy of yardDummies()) resolveWorld(dummy.pos, dummy.radius);
}
const villageShown = (): boolean => G.arena.groupOf('village').visible;
const roomShown = (id: RoomId): boolean => builtRoom(id).group.visible;

/** how far off the opening's middle he walks through it either side too (m): well past where the doorway's frame
 *  stood (0.75 m), clear of what stands by the walls each side */
const OFF_MIDDLE = 2.5;

/** where he stands across the living room to picture it looking to the front (x, m): east of the stair, whose east
 *  side (x -0.6) the camera over his shoulder stood 6 cm beside from the room's middle, looking along it, a dark slab
 *  up the middle of the picture (on main too) */
const FROM_BACK_X = 1.2;

/** The hero put at (x, z), facing `facing`, and let settle. */
export async function stand(lab: Lab, [x, z]: readonly [number, number], facing: number): Promise<void> {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  await lab.step(SETTLE);
}

/** The hero put at (x, z) facing `facing`, the camera turned behind him to look his way, and let settle: a picture of
 *  what's before him (the camera keeps its own turn as he's stood, and the doorway's picture from the living room
 *  looked into the room, away from it). */
export async function lookingAt(lab: Lab, at: readonly [number, number], facing: number): Promise<void> {
  await stand(lab, at, facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
}

/** The view switched by V, as the player switches it, until it's `view`. */
export async function viewAs(lab: Lab, view: ViewMode): Promise<void> {
  for (let presses = 0; viewMode() !== view && presses < 3; presses++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(2);
  }
  if (viewMode() !== view) throw new Error(`lab: the view never came to ${view}`);
  await lab.step(60);
}

/** `o` used by E where the hero stands: a problem if it isn't the object near him. */
export async function useByE(lab: Lab, o: VillageObject, problems: string[]): Promise<void> {
  const near = objectNear();
  if (near !== o) problems.push(`at ${o.id}'s stand the object near is ${near?.id ?? 'none'}`);
  await lab.step(1, () => ({ keys: ['e'] }));
}

/** Whether the walls of room `id`'s house keep the camera and the hero inside (m to spare): its scene's, the two
 *  rooms of a house of two and the doorway between them. */
function inside(id: RoomId, at: Vec3, spare: number): boolean {
  const { x0, x1, z0, z1, high } = sceneBounds(id);
  const within = (v: number, from: number, to: number): boolean => v > from - spare && v < to + spare;
  return within(at.x, x0, x1) && within(at.z, z0, z1) && at.y < high + spare;
}

/** Which of the room's walls and its ceiling are cut away now. */
const cutAway = ownCutNow;

/** The room's cut away walls as the view should have them: from above the front and the ceiling, else none. */
function cutAwayProblems(id: RoomId, view: ViewMode): string[] {
  const cut = cutAway(id);
  const fixtures = roomGroup(id).children.filter(child => child.name === 'chandelier');
  const wrongFixtures = fixtures.filter(
    f => f.visible !== (view !== 'top') || !f.children.some(child => (child as Mesh).isMesh)
  );
  const lighting = wrongFixtures.length
    ? [`${id} in ${view}: chandelier visibility wrong or hardware merged into the room`]
    : [];
  if (view === 'top') {
    const missing = ['front', 'ceiling'].filter((name) => !cut.includes(name));
    const wrong = cut.filter((name) => name === 'back');
    const standing = missing.map((name) => `${id} from above: the ${name} stands`);
    return [...lighting, ...standing, ...wrong.map(() => `${id} from above: the back wall is cut away`)];
  }
  const problems = [...lighting, ...cut.map((name) => `${id} in ${view}: the ${name} is cut away`)];
  // (the camera passes a room's walls in the close views, each a ghost of itself as it stands past it: outside the
  // room with none a ghost, it looks at a wall's back, or from inside one)
  const ghosts = builtRoom(id).ghostNow?.() ?? [];
  if (!inside(id, G.camera.position, 0.05) && !ghosts.length) {
    problems.push(`${id} in ${view}: the camera stands outside the room, no wall a ghost`);
  }
  return problems;
}

/** The house of records' trophies against the bosses beaten (`beaten`): what's wrong. */
function trophyProblems(beaten: readonly string[]): { line: string; problems: string[] } {
  const places = builtRoom('records').trophyPlaces?.() ?? [];
  const shown = Object.fromEntries(places.filter((p) => p.boss).map((p) => [p.boss!, p.shown]));
  const problems = Object.entries(shown).flatMap(([boss, on]) => {
    const want = beaten.includes(boss);
    if (on === want) return [];
    const why = on ? 'hangs though its boss was never beaten' : 'is missing though its boss was beaten';
    return [`the ${boss} trophy ${why}`];
  });
  if (!Object.keys(shown).length) problems.push('the house of records hangs no trophy mounts');
  const each = Object.entries(shown).map(([boss, on]) => `${boss} ${on ? 'shown' : 'empty mount'}`);
  const line = `trophies: ${each.join(', ')}`;
  return { line, problems };
}

/** The great ledger's card opened by E: its pages, and the card within the window. */
async function ledgerProblems(lab: Lab, moments: Pictured[]): Promise<string[]> {
  const ledger = villageObject('ledger')!;
  await stand(lab, ledger.stand, Math.PI);
  const problems: string[] = [];
  await useByE(lab, ledger, problems);
  await lab.step(5);
  const card = document.getElementById('vcard')!;
  const opened = !card.classList.contains('hidden') && card.dataset.page === 'records';
  if (!opened) problems.push('the ledger opened no records card');
  // Feats and bests share the first section. Count the four boards by their headings.
  const boards = card.querySelectorAll('.rec-book section h3').length;
  if (boards < 4) problems.push(`the ledger's card shows ${boards} boards of 4`);
  moments.push(await lab.screen('houses-ledger'));
  await lab.step(3);
  const box = boxOf(card);
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    problems.push(`the ledger's card leaves the window: ${box.left},${box.top} to ${box.right},${box.bottom}`);
  }
  return problems;
}

/** The page's fetch of the co-op relay's health answered here, as down (Play together asks it as it opens: the lab
 *  has no business with production's relay, which refuses a page on localhost); returns the undoing. */
function relayAnswered(): () => void {
  const fetched = window.fetch;
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith('/health')) return Promise.resolve(new Response('{}', { status: 503 }));
    return fetched(input, init);
  };
  return () => {
    window.fetch = fetched;
  };
}

/** The tavern's party board by the door opened by E: the Play together dialog up, then put away by E again. */
async function partyBoardProblems(lab: Lab): Promise<string[]> {
  const board = villageObject('partyBoard')!;
  await stand(lab, board.stand, Math.atan2(board.at[0] - board.stand[0], board.at[1] - board.stand[1]));
  const problems: string[] = [];
  const undo = relayAnswered();
  try {
    await useByE(lab, board, problems);
    await lab.step(5);
    const dialog = document.getElementById('coop')!;
    if (dialog.classList.contains('hidden')) problems.push('the party board opened no Play together dialog');
    await lab.step(1, () => ({ keys: ['e'] }));
    await lab.step(5);
    if (!dialog.classList.contains('hidden')) problems.push('E at the party board left Play together open');
  } finally {
    undo();
  }
  return problems;
}

/** The library's Codex used by E: the in-game guide opened over the pause menu, within the window; Esc puts both
 *  away. */
async function codexProblems(lab: Lab, moments: Pictured[]): Promise<string[]> {
  const book = villageObject('codex')!;
  await stand(lab, book.stand, Math.PI);
  const problems: string[] = [];
  await useByE(lab, book, problems);
  await lab.step(5);
  const guide = document.getElementById('guide')!;
  if (guide.classList.contains('hidden')) problems.push('the Codex opened no guide');
  await lab.step(3);
  const box = boxOf(guide.querySelector('.gd-box') ?? guide);
  if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) {
    problems.push(`the guide leaves the window: ${box.left},${box.top} to ${box.right},${box.bottom}`);
  }
  moments.push(await lab.screen('houses-codex-guide'));
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(5);
  if (!guide.classList.contains('hidden')) problems.push('Esc left the guide open');
  if (G.menuOpen) problems.push('the pause menu under the guide stayed open after it was put away');
  return problems;
}

/** Brother Hollis talked to by E at his table: seated, the talk card up within the window with what he says and any
 *  replies, and Esc ending it. `plant`:
 *  the card made wider than the window, which must be found (returned as `caught`). */
async function scholarProblems(
  lab: Lab,
  moments: Pictured[],
  plant: boolean
): Promise<{ problems: string[]; caught: boolean }> {
  const problems: string[] = [];
  const room = builtRoom('library');
  if (!room.folk?.()) problems.push('the library has no scholar seated');
  // (held at his table, where he's talked to across it)
  const rounds = room.rounds?.();
  if (rounds) rounds.hold = true;
  const him = villageObject('scholar')!;
  await stand(lab, him.stand, Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1]));
  await useByE(lab, him, problems);
  await lab.step(30);
  const card = document.getElementById('talk')!;
  const box = card.querySelector('.tk-box') as HTMLElement;
  // (its max width lifted too, and kept from shrinking: the modal box's own and its flex row both held a width set
  // past the window in it)
  const unplant = plant ? await plantLayout(lab, box, { width: innerWidth * 2 }) : null;
  await lab.step(3);
  if (card.classList.contains('hidden')) problems.push('E at the scholar opened no talk');
  const within = (r: DOMRect) =>
    r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
  const outside = (what: string, r: DOMRect) =>
    `${what} leaves the window: ${r.left.toFixed(0)},${r.top.toFixed(0)} to ${r.right.toFixed(0)},` +
    `${r.bottom.toFixed(0)}`;
  const boxAt = boxOf(box);
  const caught = plant && !within(boxAt);
  if (!within(boxAt) && !plant) problems.push(outside('the talk card', boxAt));
  for (const reply of card.querySelectorAll('.tk-reply')) {
    const r = boxOf(reply);
    if (!within(r) && !plant) problems.push(outside(`the reply "${reply.textContent}"`, r));
  }
  moments.push(await lab.screen('houses-scholar-talk'));
  if (!card.querySelector('.tk-says')?.textContent) problems.push('the scholar said nothing');
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(5);
  if (!card.classList.contains('hidden')) problems.push('Esc left the talk open');
  if (G.menuOpen) problems.push('the Esc that ended the talk opened the pause menu');
  await unplant?.();
  return { problems, caught };
}

/** One visit: in at the door, what the room shows, a walk at its back wall, out by its door. */
async function visit(lab: Lab, id: RoomId, view: ViewMode, plants: Plants, moments: Pictured[]): Promise<Visit> {
  const canary = plants.rest;
  const lines: string[] = [];
  const problems: string[] = [];
  await viewAs(lab, view);
  // (a room within another: in at that one's door, then through the door in its back wall)
  const within = HOUSES[id].within;
  const door = villageObject(`${doorHouse(id)}Door`)!;
  const out = outsideOf(id);
  await stand(lab, door.stand, out.facing + Math.PI);
  // (from above, a zoom of his own outside, out past a room's: given back as he comes out)
  if (view === 'top') ownZoom();
  const boomOutside = await ownBoom(lab, view);
  const before = programs();
  const askedBefore = PIPELINES_ASKED.length;
  // (held, as a player holds it: a tap first, which must take him nowhere; pictured mid-hold at each house's first)
  const first = VISITS.findIndex((v) => v.id === id) === VISITS.findIndex((v) => v.id === id && v.view === view);
  const held = await holdThroughDoor(lab, door, moments, first ? `houses-${id}-hold-${view}` : null, canary);
  const tapCaught = held.some((p) => p.includes('a tap of E'));
  if (!canary) problems.push(...held);
  // (the canary's jump as he crosses the doorway, caught as a step no walk takes: a room within another's alone)
  let doorwayCaught = !within;
  if (within) {
    await lab.until(() => G.arena.room === within, DOOR_FRAMES, `${within}'s door never took him in`);
    await lab.step(SETTLE);
    // (walked through its open doorway, no door to hold: pictured from before it first, the room beyond lit)
    if (view !== 'top') {
      await lookingAt(lab, [0, roomAt(within) - (HOUSES[within].half[1] - 1.9)], Math.PI);
      moments.push(await lab.screen(`houses-${id}-doorway-from-${within}-${view}`));
    }
    // (through it off its middle either side first, where a doorway's frame stood: the opening runs wall to wall; each
    // walk starts where it's placed, so one held back leaves the next its own)
    for (const [a, b, x] of [[within, id, OFF_MIDDLE], [id, within, -OFF_MIDDLE]] as const) {
      const off = await throughDoorway(lab, a, b, false, x);
      lines.push(off.line);
      problems.push(...off.problems);
    }
    // The war table occupies the middle of the opening. Cross beside it for the camera checks.
    const walked = await throughDoorway(lab, within, id, canary);
    lines.push(walked.line);
    problems.push(...walked.problems);
    doorwayCaught = walked.problems.some((p) => p.includes('in a frame'));
  }
  await lab.until(() => G.arena.room === id, DOOR_FRAMES, `${id}'s door never took him in`);
  // (as it first shows, a frame or two in: a wall left out or left a ghost by the camera from before the door)
  if (view === 'third' && !within) moments.push(await lab.screen(`houses-${id}-entry-${view}`));
  await lab.step(SETTLE, () => {
    if (canary) keepDummiesInWorld();
    return {};
  });
  const into = insideOf(id);
  const placed = Math.hypot(G.player.pos.x - into.x, G.player.pos.z - into.z);
  // (a room within another's is walked into through its open doorway, where he comes out by it: `throughDoorway`)
  if (!within && placed > PLACED_WITHIN)
    problems.push(`${id}: he came in ${placed.toFixed(2)} m from the door's inside`);
  if (villageShown()) problems.push(`${id}: the village is drawn inside the room`);
  if (!roomShown(id)) problems.push(`${id}: the room isn't shown`);
  const seenFoes = G.enemies.filter((e) => e.model.kit.u.uDissolve.value < 1).length;
  if (seenFoes) problems.push(`${id}: ${seenFoes} of the lobby's foes drawn in the room`);
  problems.push(...cutAwayProblems(id, view));
  const compiled = programs() - before;
  const made = madeSince(askedBefore);
  // (no two faces round its door in one plane, from inside and from above)
  const faces = first ? doorFacesSteady(id, plants.frame) : null;
  if (faces) {
    lines.push(faces.line);
    if (!plants.frame && faces.places) problems.push(faces.line);
  }
  builtRoom(id).cutAway(G.camera.getWorldPosition(new Vec3()));
  // (its trophies hung again for the bosses beaten: the check showed every part)
  if (id === 'records') writeRecords();
  if (compiled && !canary) problems.push(`${id} in ${view}: ${compiled} pipelines made going in (${made})`);
  lines.push(`${id} in ${view}: in at ${G.player.pos.x.toFixed(2)},${G.player.pos.z.toFixed(2)}; cut away: `
    + `${cutAway(id).join(', ') || 'none'}; pipelines made ${compiled}`);
  moments.push(await lab.screen(`houses-${id}-${view}`));
  // Look both ways across the open span with the camera behind the hero in the other half of the house.
  if (id === 'home' && view === 'third') {
    const through = await throughTheWall(lab, moments, view);
    lines.push(...through.lines);
    problems.push(...through.problems);
  }
  if (id === 'tavern' && view === 'third') {
    // (the shelf pottery and the sign's clearance from the ridge, close enough to judge what the player met in #733)
    moments.push(lab.picture('houses-tavern-pottery', ['back'], [], {
      at: new Vec3(-4.3, 2.05, -3.85), distance: 5,
    }));
    // (wide enough to show the ridge beam where it meets the wall beside the sign)
    moments.push(lab.picture('houses-tavern-sign', ['right'], [], {
      at: new Vec3(-5.35, 2.3, -1.0), distance: 10,
    }));
  }
  if (id === 'library' && view === 'third') {
    // (the name board and banner's feet clear of the wainscot's rail,
    // close enough to judge what the player met in #990)
    moments.push(lab.picture('houses-library-boards', ['back'], [], {
      at: new Vec3(0, 1.35, -4.1), distance: 3,
    }));
  }
  // (over the shoulder, a house walked into at its door: a room within another's is walked into, its camera kept)
  const boomed = view === 'third' && !within ? await boomInRoom(lab, id, canary || plants.talk) : null;
  if (boomed) {
    lines.push(boomed.line);
    problems.push(...boomed.problems);
  }
  // (from above, the wheel turned out and in as far as it goes, before any card
  // opens over the room: the zoom kept to the room's)
  const zoomed = view === 'top' ? await zoomInRoom(lab, id, moments, canary) : null;
  if (zoomed) {
    lines.push(zoomed.line);
    problems.push(...zoomed.problems);
  }
  // (walked at the back wall down a lane clear of what stands in the room: held in by it)
  await stand(lab, [LANES[id] ?? 0, LANE_FROM[id] ?? G.player.pos.z], Math.PI);
  const from = G.player.pos.z;
  await lab.step(WALK, () => ({ keys: ['w'] }));
  // The open edge of the Hall of Records is inside the house. Only the far exterior wall stops a walk.
  const back = sceneBounds(id).z0;
  const walked = from - G.player.pos.z;
  const reached = G.player.pos.z < back + (BACK_STOP[id] ?? 0.85);
  if (!reached) problems.push(`${id}: walking at the back wall he stopped ${walked.toFixed(2)} m on, short of it`);
  if (G.player.pos.z < back + KEPT_IN) {
    problems.push(`${id}: walked through the back wall to z ${G.player.pos.z.toFixed(2)}`);
  }
  lines.push(`${id}: walked at the back wall to z ${G.player.pos.z.toFixed(2)} (its face at ${back})`);
  if (id === 'records') {
    const trophies = trophyProblems(['colossus']);
    lines.push(trophies.line);
    problems.push(...trophies.problems);
    if (view === 'top') problems.push(...await ledgerProblems(lab, moments));
  }
  if (id === 'tavern' && view === 'third') problems.push(...await partyBoardProblems(lab));
  let talkCaught: boolean | undefined;
  if (id === 'library' && view === 'third') {
    problems.push(...await codexProblems(lab, moments));
    const talk = await scholarProblems(lab, moments, plants.talk);
    problems.push(...talk.problems);
    talkCaught = talk.caught;
  }
  // (out by its door inside, held as going in was: pictured mid-hold, its frame and leaf as he sees them; a room within
  // another's walked out of through its open doorway, with no door to hold)
  const leaving = programs();
  if (!within) {
    const way = villageObject(`${id}Out`)!;
    await stand(lab, way.stand, 0);
    if (view !== 'top') moments.push(await lab.screen(`houses-${id}-door-inside-${view}`));
    problems.push(...await holdThroughDoor(lab, way, moments, first ? `houses-${id}-hold-out-${view}` : null));
  } else {
    if (view !== 'top') {
      await lookingAt(lab, [FROM_BACK_X, roomAt(id) + HOUSES[id].half[1] - 1.9], 0);
      moments.push(await lab.screen(`houses-${id}-doorway-inside-${view}`));
    }
    const walked = await throughDoorway(lab, id, within);
    lines.push(walked.line);
    problems.push(...walked.problems);
    await lab.step(SETTLE);
    const outer = villageObject(`${within}Out`)!;
    await stand(lab, outer.stand, 0);
    problems.push(...await holdThroughDoor(lab, outer, moments, null));
  }
  await lab.until(() => G.arena.room === null, DOOR_FRAMES, `${id}'s door inside never let him out`);
  await lab.step(SETTLE);
  const outAt = Math.hypot(G.player.pos.x - out.x, G.player.pos.z - out.z);
  if (outAt > PLACED_WITHIN) problems.push(`${id}: he came out ${outAt.toFixed(2)} m from before its door`);
  if (!villageShown()) problems.push(`${id}: out of it, the village isn't shown`);
  // (planted for this read alone, no frame drawn with it: the arena's own
  // check says such a frame an error of the page's)
  if (canary) builtRoom(id).group.visible = true;
  const leftShown = roomShown(id);
  if (canary) builtRoom(id).group.visible = false;
  if (leftShown && !canary) problems.push(`${id}: out of it, the room is still drawn`);
  if (programs() !== leaving) problems.push(`${id}: ${programs() - leaving} pipelines made going out`);
  if (view === 'top' && !canary) problems.push(...zoomGivenBack(id));
  if (!canary) problems.push(...boomGivenBack(id, boomOutside));
  const dummies = dummyProblems(id);
  lines.push(dummies.line);
  const dummiesMoved = dummies.problems.length > 0;
  if (!canary) problems.push(...dummies.problems);
  const zoomCaught = zoomed?.caught === true;
  const caught: boolean[] = [];
  if (plants.talk) caught.push(talkCaught === true, boomed?.caught === true);
  if (plants.frame) caught.push((faces?.places ?? 0) > 0);
  if (canary) caught.push(tapCaught, leftShown, dummiesMoved, zoomCaught, doorwayCaught);
  return {
    lines,
    problems,
    caught: caught.length ? caught.every(Boolean) : undefined,
  };
}

/** `lab houses`. */
/** how far one box may run into another before it's a fixture through a beam (m: a chain's end meets its hook) */
const TOUCH = 0.01;
/** how far the canary lifts a chandelier (m: its wheel's candles into the beam over it, as they stood before) */
const LIFTED = 0.25;
/** the wainscot rail's top up a room's wall (m): the wainscot's 1.05 plus
 * its rail's 0.07 (`shell` in world/rooms.ts) */
const RAIL_TOP = 1.12;
/** how far under the ceiling a cross beam's underside is (m: `CROSS_UNDER` in world/rooms.ts) */
const BEAM_UNDER = 0.26;
/** how far the canary sinks the library's boards (m: its banner's foot behind the rail, as #990 found them) */
const SUNK = 0.3;

/** A box shrunk by `by` on every side. */
const shrunk = (box: Box3, by: number): Box3 =>
  box.clone().expandByVector(new Vec3(-by, -by, -by));

/**
 * Every room's chandeliers held clear of its ceiling's beams and planks (from play, of a house's: "Fix light fixture,
 * it goes through a beam"): each mesh of a chandelier (its wheel, its chains, its candles) against each of the
 * ceiling's, box against box. A chain's box spans from its foot to its hook, so a chain hung through a beam is found as
 * a wheel or a candle in one is. With `canary`, the first room's chandelier lifted by `LIFTED` first, which must be
 * found.
 */
/** The box of each part under `object`, in the world: its meshes', and those of the meshes a merge of what stands
 *  still took from under it (`mergedParts`, kept by `mergeStill` in dev builds: merged, a chandelier and the ceiling's
 *  beams are no meshes of their own, and read by its meshes alone this check passed with nothing read). */
export function partBoxes(object: Node): Box3[] {
  const boxes: Box3[] = [];
  object.traverse((o) => {
    // (a merge itself is no part: its box is round every part merged into it, the ceiling's timbers' the whole ceiling)
    if ((o as Mesh).isMesh && !o.userData.mergedOf) boxes.push(boundsOf(o));
    for (const box of (o.userData.mergedParts as Box3[] | undefined) ?? []) boxes.push(box.clone());
  });
  return boxes;
}

function fixturesClear(canary: boolean): { lines: string[]; problems: string[]; caught: boolean } {
  const lines: string[] = [];
  const problems: string[] = [];
  let caught = false;
  // (the canary lifts the first room's chandelier that has one: the living room has none)
  let toLift = canary;
  for (const id of KIT_ROOMS) {
    const room = roomGroup(id);
    room.updateMatrixWorld(true);
    const ceiling = room.getObjectByName('ceiling');
    if (!ceiling) throw new Error(`lab: houses: the ${id} has no ceiling named`);
    const fixtures = room.children.filter((child) => child.name === 'chandelier');
    const lifted = toLift ? fixtures[0] : undefined;
    if (lifted) toLift = false;
    const beams = partBoxes(ceiling).map((box) => shrunk(box, TOUCH));
    if (!beams.length) throw new Error(`lab: houses: the ${id}'s ceiling has no parts to read`);
    let through = 0;
    for (const fixture of fixtures) {
      const parts = partBoxes(fixture);
      if (!parts.length) throw new Error(`lab: houses: the ${id}'s chandelier has no parts to read`);
      // (the canary's lift: its parts are merged into the room's still meshes, so its group moves nothing drawn)
      if (fixture === lifted) for (const part of parts) part.translate(new Vec3(0, LIFTED, 0));
      through += parts.filter((part) => beams.some((beam) => beam.intersectsBox(part))).length;
    }
    const note = lifted ? ' (lifted: the canary)' : '';
    lines.push(
      `fixtures: the ${id}'s ${fixtures.length} chandelier(s), ${through} part(s) into the ceiling's beams${note}`
    );
    if (lifted) caught = through > 0;
    else if (through)
      problems.push(`fixtures: the ${id}'s chandelier runs into the ceiling's beams (${through} parts)`);
  }
  // (the tavern's sign against the same beams: absent on a commit before it was named, so an A/B's main side skips it)
  const sign = builtRoom('tavern').group.getObjectByName('tavern-sign');
  let signCaught = true;
  if (sign) {
    sign.updateMatrixWorld(true);
    const parts = partBoxes(sign);
    if (!parts.length) throw new Error('lab: houses: the tavern sign has no parts to read');
    // (back to #733's place: west-wall local x 1.4 to 1.0 is +0.4 m in world z; its group is already merged)
    if (canary) for (const part of parts) part.translate(new Vec3(0, 0, 0.4));
    const ceiling = builtRoom('tavern').group.getObjectByName('ceiling')!;
    const beams = partBoxes(ceiling).map((box) => shrunk(box, TOUCH));
    const through = parts.filter((part) => beams.some((beam) => beam.intersectsBox(part))).length;
    lines.push(`fixtures: the tavern's sign, ${through} part(s) into the ceiling's beams`
      + `${canary ? ' (old place: the canary)' : ''}`);
    if (canary) signCaught = through > 0;
    else if (through) problems.push(`fixtures: the tavern's sign runs into the ceiling's beams (${through} parts)`);
  } else if (canary) signCaught = false;
  // (the library's name board and banner hung between its wainscot's rail and the ceiling's beams: hung too low,
  // the banner's foot stood behind the rail, #990; absent on a commit before they were named, so an A/B's main side
  // skips it)
  const boards = builtRoom('library').group.getObjectByName('library-boards');
  let boardsCaught = true;
  if (boards) {
    boards.updateMatrixWorld(true);
    const parts = partBoxes(boards);
    if (!parts.length) throw new Error('lab: houses: the library boards have no parts to read');
    // (back where #990 found them: the whole row lower, the banner's foot behind the rail)
    if (canary) for (const part of parts) part.translate(new Vec3(0, -SUNK, 0));
    const ceiling = builtRoom('library').group.getObjectByName('ceiling')!;
    const beams = partBoxes(ceiling).map((box) => shrunk(box, TOUCH));
    const through = parts.filter((part) => beams.some((beam) => beam.intersectsBox(part))).length;
    // (the wainscot's rail tops out 1.12 m up the wall, the beams' undersides at the room's height less 0.26)
    const foot = Math.min(...parts.map(part => part.min.y));
    const head = Math.max(...parts.map(part => part.max.y));
    const under = foot < RAIL_TOP + TOUCH,
      over = head > HOUSES.library.high - BEAM_UNDER - TOUCH;
    lines.push(
      `fixtures: the library's boards ${through} part(s) into the ceiling's beams, foot at ${
        foot.toFixed(2)
      } m, head at ${
        head.toFixed(2)
      } m` +
        `${canary ? ' (sunk: the canary)' : ''}`
    );
    if (canary) boardsCaught = under;
    else {
      if (through) problems.push(`fixtures: the library's boards run into the ceiling's beams (${through} parts)`);
      if (under)
        problems.push(
          `fixtures: the library's boards hang into the wainscot's rail (foot at ${foot.toFixed(2)} m)`
        );
      if (over)
        problems.push(`fixtures: the library's boards run into the ceiling's beams (head at ${head.toFixed(2)} m)`);
    }
  } else if (canary) boardsCaught = false;
  return { lines, problems, caught: caught && signCaught && boardsCaught };
}

/** Walk through village entrances and check the rooms on both sides. */
export async function houses(lab: Lab, options: HousesOptions): Promise<Report> {
  await toVillage(lab);
  if (!G.arena.rooms) return { text: 'no houses: the lobby is not the village', problems: ['no rooms built'] };
  // (the Hollow Colossus beaten, the Elder Thornheart not: one trophy hung, one mount empty)
  chronicleOf(G.profile).bosses = { colossus: 2 };
  // (every frame drawn: a program is compiled only as a frame draws what needs it, and the lab draws none unasked)
  lab.drawing = true;
  const moments: Pictured[] = [];
  const visits: Visit[] = [];
  // (a part of the visits for a change to one room: the canary's runs visit them all, its plants in the first)
  const wanted = VISITS.filter(({ id }) => !options.rooms || options.rooms.includes(id));
  for (const [i, { id, view }] of wanted.entries()) {
    const plants: Plants = {
      talk: options.canary && id === 'library' && view === 'third',
      frame: options.canary && i === VISITS.findIndex((at) => at.id === FRAMED),
      rest: options.canary && i === 0,
    };
    visits.push(await visit(lab, id, view, plants, moments));
  }
  // (every room's front wall over his shoulder, its plaster's seams as the owner saw them, whatever rooms are visited:
  // a change to the shell shows in each; then every room's walls read)
  await wallPictures(lab, KIT_ROOMS, moments);
  moments.push(await yardPicture(lab));
  // (each house with a door of its own spawned in over the shoulder from before it, its first frames' walls read)
  const spawned: Awaited<ReturnType<typeof spawnFrames>>[] = [];
  await viewAs(lab, 'third');
  for (const id of options.rooms ?? KIT_ROOMS) {
    // (a room with no door in the village, reached from another's: the Guardian's Deep, from the stone chamber)
    if (HOUSES[id].within || HOUSES[id].from) continue;
    const door = villageObject(`${id}Door`)!;
    const facing = outsideOf(id).facing + Math.PI;
    await stand(lab, door.stand, facing);
    faceCamera(facing);
    settleCamera(G.player.pos);
    await lab.step(SETTLE);
    spawned.push(await spawnFrames(lab, id, moments));
  }
  const fixtures = fixturesClear(options.canary);
  const plaster = plasterSeams(KIT_ROOMS, options.canary);
  const lines = [`houses: ${options.rooms ? options.rooms.join(', ') : KIT_ROOMS.join(', ')}`, ...fixtures.lines,
    ...plaster.lines, ...visits.flatMap((v) => v.lines), ...spawned.map((s) => s.line)];
  const problems = [...fixtures.problems, ...plaster.problems, ...visits.flatMap((v) => v.problems),
    ...spawned.flatMap((s) => s.problems)];
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  const talked = visits.find((v, i) => VISITS[i].id === 'library' && VISITS[i].view === 'third');
  const framed = visits[VISITS.findIndex(at => at.id === FRAMED)];
  const caught =
    visits[0].caught === true &&
    framed.caught === true &&
    talked?.caught === true &&
    fixtures.caught &&
    plaster.caught;
  lines.push(
    `canary: ${caught ? 'caught' : 'missed'} (the dummies kept in the room's ` +
      'walls, the room left drawn going out, a tap through a door made a press, the zoom ' +
      `let go in a room: ${visits[0].caught ? 'found' : 'unseen'}; ` +
      `a sheet in the front door's frame: ${framed.caught ? 'found' : 'unseen'}; ` +
      `the scholar's talk card wider than the window and the library's camera read out past its front wall: ` +
      `${talked?.caught ? 'found' : 'unseen'}; ` +
      `a chandelier lifted, the tavern sign returned and the library boards sunk into their beams and rail: ` +
      `${fixtures.caught ? 'found' : 'unseen'}; ` +
      `a plaster face slid along its wall and one tinted, in every room: ${plaster.caught ? 'found' : 'unseen'})`
  );
  return { text: lines.join('\n'), problems: caught ? [] : ['canary: a planted fault went unseen'], moments };
}
