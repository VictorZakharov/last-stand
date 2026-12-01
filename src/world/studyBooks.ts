// The library's study (#964; game/study.ts walks it): small round reading tables about the room, a book lying on each
// that's lit while a hero is to read it next, and the open books heroes hold as they read. Built with the room by
// world/houses/library.ts (`buildStudy`, given the room's own book models, so their programs are the shelves' and are
// warmed with the room), kept in `study` for the game's module, which moves and lights them.
import * as THREE from 'three';
import { table, type Mats } from './rooms';
import type { Obstacle } from '../types';

/** A reading spot: its table's middle and top (the room's frame, m), and where a hero stands to read there and which
 *  way he faces (rad about y: 0 faces +z). */
export interface StudySpot { x: number; z: number; top: number; stand: [number, number]; facing: number }

/** the tables' size (m across) and height */
const TABLE = { wide: 0.56, high: 0.8 };
/** how far from a table's middle a hero stands to read (m) */
const STAND_OFF = 0.72;

/** the reading tables (the room's frame: its middle at 0, the door at +z), each turned to the room so its reader stands
 *  on the open floor: by the back cases either side of the Codex, by the hearth, in the front's west corner and by
 *  the west cases, and the east's front corner. Kept off Brother Hollis's ways to the cases and the door's line. */
const TABLES: readonly [number, number, number][] = [
  // [x, z, which way the reader stands from it (rad: 0 toward +z)]
  [-4.0, -2.95, 0.7],
  [2.45, -3.2, -0.25],
  [4.75, -1.75, -Math.PI / 2 + 0.25],
  [-2.65, 3.45, Math.PI],
  [-4.55, 1.95, Math.PI / 2 - 0.3],
  [4.55, 3.4, Math.PI + 0.6],
];

/** What the study's game module moves and lights: the spots (the room's frame), the books lying on them (one per hero
 *  studying at once, put on the spot he's to read at next), the open books in heroes' hands, and the room's group. */
export const study: {
  spots: StudySpot[];
  lying: THREE.Mesh[];
  open: THREE.Group[];
  group: THREE.Group | null;
  /** the lit cover's material of each lying book (its emissive is its glow) */
  glow: THREE.MeshStandardMaterial[];
} = { spots: [], lying: [], open: [], group: null, glow: [] };

/** the most heroes studying at once (a party of four) */
export const STUDY_HEROES = 4;

/** The study built into the library's group `g`: its tables (their circles into `obstacles`), and for each hero who may
 *  study at once a book lying (`lying()`: the room's lying book, its cover's material its own to light) and an open one
 *  (`open(seed)`). Returns what a warm-up's draw must show (a hidden mesh compiles nothing). */
export function buildStudy(g: THREE.Group, M: Mats, obstacles: Obstacle[], lying: () => THREE.Mesh, open: (seed: number) => THREE.Group): () => void {
  study.group = g;
  study.spots = TABLES.map(([x, z, out]) => {
    table(g, M, x, z, TABLE.wide, TABLE.wide, obstacles, TABLE.high, true);
    const sx = x + Math.sin(out) * STAND_OFF, sz = z + Math.cos(out) * STAND_OFF;
    return { x, z, top: TABLE.high, stand: [sx, sz], facing: out + Math.PI };
  });
  study.lying = []; study.open = []; study.glow = [];
  for (let k = 0; k < STUDY_HEROES; k++) {
    const book = lying();
    book.name = 'study book';
    book.visible = false;
    g.add(book);
    study.lying.push(book);
    study.glow.push((book.material as THREE.MeshStandardMaterial[])[0]);
    const held = open(11 + k);
    held.name = 'study open book';
    held.visible = false;
    g.add(held);
    study.open.push(held);
  }
  return () => { for (const o of [...study.lying, ...study.open]) o.visible = true; };
}
