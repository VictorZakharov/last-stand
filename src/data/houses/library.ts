// The library (its room built by world/houses/library.ts): its cottage, its room's size, what stands in it to use,
// and where its scholar sits. Read by data/houses.ts with every other house's file in this folder.
import { boardObject } from '../../chess/villagers';
import type { House } from '../houses';
import type { VillageObject } from '../village';

declare module '../houses' {
  interface RoomIds { library: true }
}

/** Brother Hollis's reading table in the library (world/houses/library.ts): where his chair stands (x, z in the room's
 *  frame) and how it's turned (rad about y: 0 faces +z, the door), towards the room's middle, so he's seen from the
 *  door. */
export const SCHOLAR_DESK = { x: -2.55, z: -0.3, turn: 0.5 };

/** which of his rounds Brother Hollis goes on that can be switched off (world/scholarRounds.ts): dusting a case, off for
 *  now, from play: "Remove dusting for Hollis, just have it disabled for now. Only picking books." Off, he never dusts
 *  and his cloth isn't built; its code, its lab part and its guide's words are kept for it to come back. */
export const SCHOLAR_DOES = { dust: false };

/** The library outside (world/libraryHouse.ts), in its cottage's frame (m): its pointed windows, each its middle along its
 *  wall (the front's clear of the tower's stone and of the gallery's beam over them inside, #1796: at -1.3 one's frame and
 *  curtain ran into the tower, at 2.08 one stood behind the gallery's post), and its study tower: its middle and how far out its eight faces stand. The room's are these, scaled to it, so
 *  the two always match (from Kenneth: "window shapes should match, and add the tower too, to match the outside"). */
export const LIBRARY_OUTSIDE = {
  size: [6.2, 4.6], front: [-1.05, 1.28, 2.22], back: [-2, -0.7, 0.7, 2], right: [-0.62, 0.62], left: [-1.1], half: 0.24,
  tower: { x: -2.85, z: 2.05, out: 1.13 },
} as const;
const HALF: [number, number] = [5.6, 4.2];
const WIDER = (HALF[0] * 2) / LIBRARY_OUTSIDE.size[0], DEEPER = (HALF[1] * 2) / LIBRARY_OUTSIDE.size[1];
/** the tower in the room's frame, and where the room's front and west walls stop at it (m) */
export const LIBRARY_TOWER = {
  x: LIBRARY_OUTSIDE.tower.x * WIDER, z: LIBRARY_OUTSIDE.tower.z * DEEPER, out: LIBRARY_OUTSIDE.tower.out * WIDER, high: 6.5,
};
/** The gallery over the cases, walked round to from the tower's stair: its floor's top, its inner edge along the back
 *  (z) and the sides (x either way) (m). */
export const LIBRARY_GALLERY = { top: 3.0, back: -2.35, side: 3.7 };
/** the pointed windows' sills, points and half widths inside (m) */
const LANCET = { low: 0.95, high: 2.55, half: 0.43 };
/** how far from the hearth's middle the east wall's two stand (m): its breast is wider than the wall between them */
const BY_HEARTH = 1.62;

/** The room's windows, from the outside's: `x` in each wall's own frame, faced from inside. */
function windows(): NonNullable<House['windows']> {
  const { front, back, left } = LIBRARY_OUTSIDE;
  const at = (side: 'back' | 'front' | 'west' | 'east') => (x: number) => ({ side, x, ...LANCET, pointed: true as const });
  return [...back.map((x) => x * WIDER).map(at('back')), ...front.map((x) => -x * WIDER).map(at('front')),
    ...left.map((z) => -z * DEEPER).map(at('west')), ...[-BY_HEARTH, BY_HEARTH].map(at('east'))];
}

/** Brother Hollis at his reading table: talked to across it. */
function scholar(): Omit<VillageObject, 'room'> {
  const { x, z, turn } = SCHOLAR_DESK, c = Math.cos(turn), s = Math.sin(turn);
  return { id: 'scholar', floor: 0, use: 'talk', at: [x + s * 0.1, z + c * 0.1], reach: 2.4,
    stand: [x + s * 1.45, z + c * 1.45], label: 1.62, tall: 1.5, name: 'Brother Hollis', verb: 'Talk' };
}

/** The room's ceiling cut round the tower, within its wall's stone: run on through it, the ceiling and one of its beams
 *  ended in the air over the stair (m: its corners, from the front's side round to the west's). */
function roundTower(): (readonly [number, number])[] {
  const { x, z, out } = LIBRARY_TOWER, reach = (out + 0.1) / Math.cos(Math.PI / 8);
  return [1, -1, -3, -5].map((k) => [x + Math.cos((k * Math.PI) / 8) * reach, z + Math.sin((k * Math.PI) / 8) * reach] as const);
}

export const HOUSE: House = {
  // (the cottage south of the square, between the campfire and the training yard: where a new hero learns, the yard
  // a few steps off; its door toward the square. From play: "add library to one of the village houses")
  id: 'library', cottage: 4, name: 'Library', half: HALF, high: 6.0,
  windows: windows(), ownFront: true,
  // (each wall ends in the middle of the tower's stone, 0.3 m thick: ended at its inner face, the plaster lay in one plane with it
  // from the floor to the ceiling and flickered, #1795)
  corner: { x: LIBRARY_TOWER.x + LIBRARY_TOWER.out + 0.15, z: LIBRARY_TOWER.z - LIBRARY_TOWER.out - 0.15, ceiling: roundTower() },
  // (a scholar's door: panelled and carved)
  door: 'panelled',
  objects: ([lx, lz]) => [
    boardObject('library'),
    // (the library's great book on its lectern before the back wall's shelves: the in-game guide)
    { id: 'codex', floor: 0, use: 'guide', at: [0, -lz + 2.2], reach: 1.9, stand: [0, -lz + 3.45], label: 1.55, tall: 1.7,
      name: 'Codex of Wardenhollow', verb: 'Read the guide' },
    scholar(),
    // (the study, #964: the scroll shelf on the east wall by the front (the west's is the tower's corner), its menu where a foe is picked to study and what's
    // been learnt is switched on and off, data/insights.ts; the reading desk's notebook opened the Insights apart until
    // Kenneth's play put both in one menu. Its stand a little toward the back of the cabinet's middle: the lectern
    // stands before its front end)
    { id: 'studyShelf', floor: 0, use: 'study', at: [lx - 0.3, lz - 1.1], reach: 1.9, stand: [lx - 1.25, lz - 1.35], label: 1.45,
      tall: 1.3, name: 'Scrolls of foes', verb: 'Study a foe' },
  ],
};
