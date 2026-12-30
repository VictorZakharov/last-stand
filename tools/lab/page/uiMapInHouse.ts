// `lab ui`'s `mapInHouse` state: the village's large map in its houses, where M and the touch Map did nothing (from the
// owner: "pls fix all known issues"). In each house and in the Homestead's living room behind it:
// - M opens the village's map, his mark on the house he's in, under its name;
// - the house he's in picked, he stays; another place picked, he walks to the door, out and on to it: the training
//   yard's middle, and another house's door, which takes him in;
// - turned from the door on his way, he goes nowhere once he's out.
// The canary opens it with the map kept shut, and reads his mark against another house.
import type { RoomId } from '../../../src/data/houses';
import { doorHouse, houseInVillage, HOUSES } from '../../../src/data/houses';
import { yardToWorld } from '../../../src/data/village';
import { roomHere } from '../../../src/game/rooms';
import { G } from '../../../src/state';
import { setVillageMap, villageMapOpen } from '../../../src/ui/villageMap';
import { toSheet } from '../../../src/ui/villageMapArt';
import { boxOf, middleOf, type Lab, type Pictured } from './lab';
import { goInto, outOfRooms } from './roomsEntered';
import type { Found } from './uiKit';

/** the canary's problems, and what each plants */
export const MAP_IN_HOUSE_CANARIES = [
  { name: 'M opens no map', what: 'the map kept shut' },
  { name: 'his mark is', what: 'his mark read against another house' },
];
/** the rooms read, each with what's picked from it, and the room that ends in (none: the training yard) */
const VISITS: { room: RoomId; picks: string; into?: RoomId }[] = [
  { room: 'tavern', picks: 'Training Yard' },
  { room: 'home', picks: HOUSES.library.name, into: 'library' },
];
/** the frames the map is given to unfold and to fold, and the most he's given to walk there */
const OPEN_FRAMES = 110, FOLD_FRAMES = 80, WALK_MOST = 1500;
/** how far his mark may be from his house (a share of the sheet), and he from the yard's middle (m) */
const MARK_OFF = 0.012, YARD_NEAR = 6;

const lines: string[] = [];
const problems: string[] = [];
const pictures: Pictured[] = [];

const nameOf = (text: string): HTMLElement =>
  [...document.querySelectorAll<HTMLElement>('#vmap .vm-name')].find((name) =>
    (name.querySelector('span') ?? name).textContent === text)!;

/** M pressed where he is, and the map given time to lie flat. */
async function opened(lab: Lab, room: RoomId, plant: boolean): Promise<boolean> {
  await lab.press('KeyM');
  // (the game hears the key in its next frame: shut before that, the plant shut nothing)
  await lab.step(1);
  if (plant) setVillageMap(false);
  await lab.step(OPEN_FRAMES);
  if (villageMapOpen()) return true;
  problems.push(`mapInHouse: ${room}: M opens no map`);
  setVillageMap(true);
  await lab.step(OPEN_FRAMES);
  return false;
}

/** His mark against the house he's in. */
function markRead(room: RoomId, against: RoomId): void {
  const sheet = boxOf(document.querySelector('#vmap .vm-sheet')!);
  const mark = middleOf(document.querySelector('#vmap .vm-you')!);
  const house = houseInVillage(against)!;
  const [u, v] = toSheet(house.x, house.z);
  const off = Math.hypot((mark.x - sheet.left) / sheet.width - u, (mark.y - sheet.top) / sheet.height - v);
  lines.push(`  ${room}: his mark ${(off * 100).toFixed(1)}% of the sheet from its house`);
  if (off > MARK_OFF) problems.push(`mapInHouse: ${room}: his mark is ${(off * 100).toFixed(1)}% from his house`);
}

/** Stepped till `done`, or `WALK_MOST` frames: the frames it took. */
async function walkedTill(lab: Lab, done: () => boolean): Promise<number> {
  let frames = 0;
  while (!done() && frames < WALK_MOST) {
    await lab.step(1);
    frames++;
  }
  return frames;
}

/** One house: the map opened in it, his own house picked, then another place, walked to. */
async function readVisit(lab: Lab, { room, picks, into }: (typeof VISITS)[number], plant: boolean): Promise<void> {
  await goInto(lab, room);
  await opened(lab, room, plant);
  markRead(room, plant ? 'library' : room);
  pictures.push(await lab.screen(`${room}: the map`));
  await lab.clickOn(nameOf(HOUSES[doorHouse(room)].name));
  await lab.step(FOLD_FRAMES);
  if (roomHere() !== room || G.player.walkTo) problems.push(`mapInHouse: ${room}: his own house picked moves him`);
  if (villageMapOpen()) problems.push(`mapInHouse: ${room}: the map stays open with his own house picked`);
  setVillageMap(true);
  await lab.step(OPEN_FRAMES);
  await lab.clickOn(nameOf(picks));
  await lab.step(1);
  if (villageMapOpen()) problems.push(`mapInHouse: ${room}: the map stays open with "${picks}" picked`);
  const yard = yardToWorld(0, 0);
  const near = (): boolean => Math.hypot(G.player.pos.x - yard[0], G.player.pos.z - yard[1]) < YARD_NEAR;
  const frames = await walkedTill(lab, () => (into ? roomHere() === into : !roomHere() && near()));
  lines.push(`  ${room}: "${picks}" picked, there ${frames} frames later`);
  if (frames >= WALK_MOST) {
    const at = roomHere() ?? `${G.player.pos.x.toFixed(1)}, ${G.player.pos.z.toFixed(1)} out of doors`;
    problems.push(`mapInHouse: ${room}: "${picks}" picked, he ended in ${at}`);
  }
}

/** Sent out of the tavern to the yard, stopped on the way, then out by the door himself: he goes no further. */
async function readTurned(lab: Lab): Promise<void> {
  await goInto(lab, 'tavern');
  setVillageMap(true);
  await lab.step(OPEN_FRAMES);
  await lab.clickOn(nameOf('Training Yard'));
  await lab.step(5);
  G.player.walkTo = null;
  await lab.step(FOLD_FRAMES);
  outOfRooms();
  await lab.step(5);
  if (G.player.walkTo) problems.push('mapInHouse: turned from the door, he still goes on from it');
}

/** The state opened. */
export async function openMapInHouse(lab: Lab): Promise<void> {
  for (const found of [lines, problems, pictures]) found.length = 0;
  await lab.reduceMotion(false);
  for (const visit of VISITS) await readVisit(lab, visit, false);
  await readTurned(lab);
}

/** What was found, the canary's plants' too. */
export async function mapInHouseFound(canary: boolean, lab: Lab): Promise<Found> {
  if (canary) await readVisit(lab, VISITS[0], true);
  return { lines, problems };
}
/** The map as it opened in each house. */
export const mapInHousePictures = (): Pictured[] => pictures;

/** The state closed: out of doors, the motion as the lab has it. */
export async function closeMapInHouse(lab: Lab): Promise<void> {
  setVillageMap(false);
  outOfRooms();
  await lab.reduceMotion(true);
  await lab.step(5);
}
