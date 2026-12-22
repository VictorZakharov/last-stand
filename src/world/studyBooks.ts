// The library's study (#964; game/study.ts walks it): small round reading tables about the room, a book lying on each
// that's lit while a hero is to read it next, and the open books heroes hold as they read. Built with the room by
// world/houses/library.ts (`buildStudy`, given the room's own book models, so their programs are the shelves' and are
// warmed with the room), kept in `study` for the game's module, which moves and lights them.
import { Color, LitMaterial, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import { table, type Mats } from './rooms';
import { openAsOf } from './openBook';
import type { Shelving } from './shelfSlots';
import type { Obstacle } from '../types';
import { HERO_RADIUS } from '../data/balance';
import { roundTableProp } from '../data/joinery';
import type { Rounds, RoundsActor, RoundsAs } from './scholarRounds';

/** A reading spot: its table's middle and top (the room's frame, m), and where a hero stands to read there and which
 *  way he faces (rad about y: 0 faces +z). */
export interface StudySpot { x: number; z: number; top: number; stand: [number, number]; facing: number }

/** the tables' size (m across) and height */
const TABLE = { wide: 0.56, high: 0.8 };
/** how far from a table's middle a hero stands to read (m): its circle, his body's (`HERO_RADIUS`) and a little more,
 *  so nothing pushes him off it (at 0.72 his body's circle lay 6 cm into the table's, and the camera shook) */
const STAND_OFF = TABLE.wide / 2 + 0.05 + HERO_RADIUS + 0.04;

/** the reading tables (the room's frame: its middle at 0, the door at +z), each by the room's sides, turned to it so its
 *  reader stands on the open floor: by the back cases either side of the Codex, under the front window and by the
 *  west cases. Keep the doorway clear on both sides. Kept off Brother Hollis's ways to the cases
 *  and the door's line, and the room's middle clear: one stood out between the rugs and the globe (from Kenneth's
 *  play: "have it be on the sides, not middle of room"; `lab insights` holds each by a wall). The one by the west cases
 *  stands into their corner, clear of the way past Brother Hollis's table from the gap by the ladder (at -4.55, 1.95
 *  it closed it: `lab insights --gap`) */
const TABLES: readonly [number, number, number][] = [
  // [x, z, which way the reader stands from it (rad: 0 toward +z)]
  [-4.0, -2.95, 0.7],
  [2.45, -3.2, -0.25],
  [-2.65, 3.45, Math.PI],
  [-4.78, 2.35, Math.PI / 2 - 0.3],
];

/** What the study's game module moves and lights: the reading tables (the room's frame), the shelves' books
 *  (world/shelfSlots.ts), a closed book for each hero (the shelves' model, set to the book he's to take or holds shut:
 *  lit where it lies or stands for him to find), the open books in heroes' hands (each with its sizing to the book it
 *  is), and the room's group (game/studyBooks.ts moves them). */
export const study: {
  spots: StudySpot[];
  closed: Mesh[];
  open: Node[];
  openAs: ((size: Vec3, colour: Color, n: number) => void)[];
  shelves: Shelving[];
  group: Node | null;
  /** each closed book's cover's material (its spine's map and colour the book's; never lit: the book to take is outlined) */
  closedGlow: LitMaterial[];
  /** Brother Hollis's rounds run on hero `k`'s stand-in (`RoundsAs.reader`): his books' beats, the hero's books
   *  (the room sets it as it's built) */
  reader: ((actor: RoundsActor, k: number, as: RoundsAs) => Rounds) | null;
  /** the cases' fronts among the room's obstacles: a hero stands as near them as Hollis does to take a book */
  cases: Obstacle[];
} = { spots: [], closed: [], open: [], openAs: [], shelves: [], group: null, closedGlow: [], reader: null, cases: [] };

/** the most heroes studying at once (a party of four) */
export const STUDY_HEROES = 4;

/** What the room hands the study to build its books from (its own models: their programs the shelves'). */
export interface StudyParts {
  /** a shelf's book standing as the shelves' are (a unit box: its thickness x, height y, depth z, spine +z) */
  closed(): Mesh;
  /** an open book laid alone in its group (`openBook`), opened as another by `openAsOf` */
  open(seed: number): Node;
  /** how wide across the open book is laid (`openAsOf`) */
  openWidth: number;
}

/** a hero's closed and open book's names, found again by the page (`liveStudy`) */
const closedName = (k: number): string => `study closed book ${k}`;
const openName = (k: number): string => `study open book ${k}`;

/** The study built into the library's group `g`: its tables (their circles into `obstacles`), the shelves' books
 *  (`shelves`), and for each hero who may study at once a closed book and an open one. Returns what a
 *  warm-up's draw must show (a hidden mesh compiles nothing). */
export function buildStudy(g: Node, M: Mats, obstacles: Obstacle[], parts: StudyParts): void {
  for (const [x, z] of TABLES) table(g, { ...M }, roundTableProp(TABLE.wide, TABLE.high), x, z, obstacles);
  for (let k = 0; k < STUDY_HEROES; k++) {
    const closed = parts.closed();
    closed.name = closedName(k);
    closed.visible = false;
    g.add(closed);
    const group = parts.open(11 + k);
    group.name = openName(k);
    group.userData.openWidth = parts.openWidth;
    group.visible = false;
    g.add(group);
  }
}

/** The study as built in the library's group `g` (`buildStudy`: here, or in a worker, #1506) set up for the game's
 *  module (`study`), the shelves' books `shelves`. Returns what a warm-up's draw must show (a hidden mesh compiles
 *  nothing). */
export function liveStudy(g: Node, shelves: Shelving[]): () => void {
  study.group = g;
  study.shelves = shelves;
  study.spots = TABLES.map(([x, z, out]) => {
    const sx = x + Math.sin(out) * STAND_OFF, sz = z + Math.cos(out) * STAND_OFF;
    return { x, z, top: TABLE.high, stand: [sx, sz], facing: out + Math.PI };
  });
  study.closed = [];
  study.open = [];
  study.openAs = [];
  study.closedGlow = [];
  for (let k = 0; k < STUDY_HEROES; k++) {
    const closed = g.getObjectByName(closedName(k)) as Mesh;
    study.closed.push(closed);
    study.closedGlow.push((closed.material as LitMaterial[])[0]);
    const group = g.getObjectByName(openName(k))!;
    study.open.push(group);
    study.openAs.push(openAsOf(group, group.userData.openWidth as number));
  }
  return () => { for (const o of [...study.closed, ...study.open]) o.visible = true; };
}

/** Every hero's study books hidden (after the warm-up's draw has shown them: no study holds one then). */
export function studyHidden(): void {
  for (const o of [...study.closed, ...study.open]) o.visible = false;
}
