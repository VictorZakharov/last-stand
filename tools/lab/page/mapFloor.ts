// The floor he's on as the large map has it, the one part of it that's a photo (`src/ui/sheetFloor.ts`), for
// `uiMapZoom.ts`. From the owner, of the keep's rooms at the closest: "low detail when zoomed".
// - its rooms are drawn finer than with the minimap's picture laid there, as it was, and as light;
// - and no hero is left in it, where he stood as it was taken.
import { INSIDE } from '../../../src/data/castleKeep';
import { KEEP } from '../../../src/data/castlePlan';
import { G } from '../../../src/state';
import { floorHere, forgetPlaceSheet, sheetHere } from '../../../src/ui/placeSheets';
import { floorShot, stepFloorShot } from '../../../src/ui/floorShot';
import { placeMapHere } from '../../../src/ui/placeMinimap';
import { ROOM_SHOT } from '../../../src/ui/roomShot';
import { SHEET_FLOOR, SHEET_FLOOR_WORK } from '../../../src/ui/sheetFloor';
import type { Lab } from './lab';
import type { FloorShot } from '../../../src/world/placeMap';
import { keep, partOn, readBox, readGrey, type Finds, type PictureBox, type Read } from './mapFinds';
import { mapPainted } from './mapPainted';
import { Mesh, shapes, UnlitMaterial } from './sceneApi.ts';

/** how long the map is waited for (ms: the dev server hands its worker's modules over one by one) */
export const COMES_MS = 25_000;
/** the frames given for it to be drawn again once it has come */
const REST_FRAMES = 6;
/** the least sharper the rooms read than with the minimap's picture in them, and how much lighter or darker they may be
 *  (of 255) */
const ROOMS_SHARPER_LEAST = 1.15, ROOMS_LIGHT_MOST = 8;
/** a floor's picture taken to look for him in (px a metre), how much of it round him is read (m to each side), how far
 *  off he's moved for the one without him (m), by how much a px differs (of 255), and the share of them that may */
const HIM = { metre: 24, reach: 1.2, moved: 5, apart: 24, most: 0.01 };
/** a box laid where he stands (m a side), and the least share of what's read round him that it changes */
const MARK = 1, MARKED_LEAST = 0.1;

/** The keep's rooms on the screen, canvas px, whole ones; what of them is in the window. */
function roomsOn(read: Read): PictureBox {
  const sheet = partOn(read, '.vm-sheet');
  const { x0, x1, z0, z1 } = sheetHere().view;
  const across = (x: number): number => sheet.left + ((x - x0) / (x1 - x0)) * sheet.width;
  const down = (z: number): number => sheet.top + ((z - z0) / (z1 - z0)) * sheet.height;
  const inside = (at: number, most: number): number => Math.round(Math.min(most, Math.max(0, at)));
  const [left, right] = [-INSIDE.x, INSIDE.x].map((x) => inside(across(KEEP.x + x), read.width));
  const [top, foot] = [-INSIDE.z, INSIDE.z].map((z) => inside(down(KEEP.z + z), read.height));
  return { left, top, width: right - left, height: foot - top };
}

/** The keep's rooms at the closest against the same with the minimap's picture laid in them. `plant`, the canary's: the
 *  minimap's both times. */
export async function readRooms(lab: Lab, finds: Finds, name: string, plant: boolean): Promise<void> {
  const { lines, problems } = finds;
  const readWith = async (minimaps: boolean): Promise<Read> => {
    SHEET_FLOOR.minimaps = minimaps;
    forgetPlaceSheet();
    if (!await mapPainted(lab, COMES_MS)) problems.push(`mapZoom: ${name}: his floor never drawn on it`);
    await lab.step(REST_FRAMES);
    return readGrey();
  };
  const [was, now] = [await readWith(true), await readWith(plant)];
  SHEET_FLOOR.minimaps = false;
  const rooms = roomsOn(now);
  const [before, after] = [was, now].map((read) => readBox(read, rooms));
  const sharper = after.sharp / before.sharp;
  const lighter = after.light - before.light;
  lines.push(`  ${name}: its rooms ${rooms.width} by ${rooms.height} px, ${sharper.toFixed(2)} times as sharp as with `
    + `the minimap's picture and ${lighter.toFixed(1)} of 255 lighter, `
    + `pictured in ${SHEET_FLOOR_WORK.took.toFixed(0)} ms`);
  keep(finds, `${name}, closer, its rooms as the minimap has them`, was);
  if (sharper < ROOMS_SHARPER_LEAST) {
    problems.push(`mapZoom: ${name}: its rooms no sharper than the minimap's (${sharper.toFixed(2)})`);
  }
  if (Math.abs(lighter) > ROOMS_LIGHT_MOST) {
    problems.push(`mapZoom: ${name}: its rooms ${lighter.toFixed(1)} of 255 lighter than the minimap's`);
  }
}

/** What `picture` shows round `at`, `HIM.reach` m to each side, read as its pixels. */
function readRound(shot: FloorShot, at: { x: number; z: number }): ImageData {
  const { picture, from, to } = shot;
  const side = Math.round(HIM.reach * 2 * HIM.metre);
  const canvas = new OffscreenCanvas(side, side);
  const context = canvas.getContext('2d')!;
  context.scale(HIM.metre, HIM.metre);
  context.translate(HIM.reach - at.x, HIM.reach - at.z);
  context.drawImage(picture, from[0], from[1], to[0] - from[0], to[1] - from[1]);
  return context.getImageData(0, 0, side, side);
}

/** The share of two pictures' pixels that differ by over `HIM.apart`: averaged over the bare floor round him, he was
 *  2.7 of 255. */
function shareApart(one: ImageData, other: ImageData): number {
  let differ = 0;
  for (let at = 0; at < one.data.length; at += 4) {
    const most = Math.max(...[0, 1, 2].map((part) => Math.abs(one.data[at + part] - other.data[at + part])));
    if (most > HIM.apart) differ++;
  }
  return differ / (one.width * one.height);
}

/** His floor's picture where he stands, taken with him there and with him gone from there: the same, or he's in it. The
 *  map is open. `plant`, the canary's: the heroes left in it. */
export async function readNobody(lab: Lab, finds: Finds, name: string, plant: boolean): Promise<void> {
  const { lines, problems } = finds;
  const map = placeMapHere();
  if (!map) throw new Error('lab: mapFloor: no place that describes its map');
  const stood = G.player.obj.position.clone();
  const { facing } = G.player;
  const taken = async (): Promise<ImageData> => {
    let shot: FloorShot | null | undefined;
    // (one is taken at a time: the game's own, asked for after, has this one let go of, and it's asked for again)
    const ask = (): void => {
      void floorShot(map, floorHere(map), HIM.metre).then((picture) => { shot = picture; });
    };
    const { realNow, realFrame } = window.__labClock;
    const from = realNow();
    for (ask(); !shot && realNow() - from < COMES_MS;) {
      if (shot === null) {
        shot = undefined;
        ask();
      }
      // (asked for here: the game asks for no more of them once his sheet has its floor)
      stepFloorShot();
      await lab.step(1);
      await realFrame();
    }
    if (!shot) throw new Error(`lab: mapFloor: his floor was never pictured in ${COMES_MS / 1000} s`);
    return readRound(shot, stood);
  };
  ROOM_SHOT.bodies = plant;
  const mark = new Mesh(shapes.box(MARK, MARK, MARK), new UnlitMaterial({ color: 0xff00ff }));
  try {
    const there = await taken();
    // (a box laid where he stands is in it: with the engine on a worker the picture was what the screen showed,
    // the same with him gone)
    mark.position.copy(stood);
    G.scene.add(mark);
    const marked = shareApart(there, await taken());
    mark.removeFromParent();
    if (marked < MARKED_LEAST) {
      problems.push(`mapZoom: ${name}: its floor's picture isn't of the floor: a box there shows in `
        + `${(marked * 100).toFixed(1)}% of it`);
    }
    // (placed, as the game does: his place written alone, he was drawn where he had stood)
    G.player.place(stood.clone().setZ(stood.z - HIM.moved), facing);
    await lab.step(2);
    const gone = await taken();
    keep(finds, `${name}, his floor where he stands`, { image: there });
    keep(finds, `${name}, his floor with him gone`, { image: gone });
    const differs = shareApart(there, gone);
    const went = G.player.obj.position.distanceTo(stood);
    if (went < HIM.moved / 2) problems.push(`mapZoom: ${name}: he never moved (${went.toFixed(1)} m): nothing read`);
    const said = `${(differs * 100).toFixed(1)}% of it`;
    lines.push(`  ${name}: its floor pictured where he stands and with him gone differs in ${said}`);
    if (differs > HIM.most) problems.push(`mapZoom: ${name}: he's in his floor's picture (${said})`);
  } finally {
    mark.removeFromParent();
    mark.geometry.dispose();
    mark.material.dispose();
    ROOM_SHOT.bodies = false;
    G.player.place(stood, facing);
  }
}
