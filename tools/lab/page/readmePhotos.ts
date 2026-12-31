// tools/lab readme: the README's pictures of places, taken in the game's own photo mode (P: a free camera, no panels,
// src/ui/photo.ts), so each is one a player can take: the village at dusk, Highwarden from over its walls and four of
// its keep's rooms, and the Homestead furnished from Odo's catalogue. Each says where its camera stood; its only
// problem is a place or photo mode that never came.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import type { RoomId } from '../../../src/data/houses';
import type { Layout } from '../../../src/furniture/data/furniture';
import { problem } from '../../../src/furniture/game/furniture';
import { holdHour } from '../../../src/game/clock';
import { writeHome } from '../../../src/game/rooms';
import { setAloft } from '../../../src/world/ground';
import { photoCamera, photoOn, takePhoto } from '../../../src/ui/photo';
import type { Lab, Pictured } from './lab';
import { goInto } from './roomsEntered';

/** Where a photo is taken from, what it's turned to (m, the place's frame) and its lens (vertical degrees). */
export interface Shot {
  from: readonly [number, number, number];
  to: readonly [number, number, number];
  fov: number;
}

/** A photo of a place: the room (the village if unsaid), the hour outside, its camera, and where the hero stands and
 *  faces (x, z, rad; as he arrives if unsaid), `upstairs` on the storey over the door's. */
interface Place {
  room?: RoomId;
  hour: number;
  shot: Shot;
  hero?: readonly [number, number, number];
  upstairs?: boolean;
}

/** frames a place is given to come to rest in: its folk about their work, its fires alight, the eye adapted */
const SETTLE = 150;
/** frames photo mode is given to open and to move */
const TURN = 12;

/** Photo mode's camera put on `shot`. */
function aim(shot: Shot): void {
  const camera = photoCamera();
  const [x, y, z] = shot.to;
  const offset = new Vec3(...shot.from).sub(new Vec3(x, y, z));
  camera.target.set(x, y, z);
  camera.distance = offset.length();
  camera.yaw = Math.atan2(offset.x, offset.z);
  camera.pitch = Math.asin(offset.y / camera.distance);
  camera.fov = shot.fov;
  camera.roll = 0;
}

/** `blob` as the address a picture is sent by. */
function asUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('lab: readme: a photo that could not be read'));
    reader.readAsDataURL(blob);
  });
}

/** The frame as the game's Take photo saves it (no panels), stepped with `step`'s input. */
export async function taken(
  lab: Lab, label: string, note: string, step?: Parameters<Lab['step']>[1],
): Promise<Pictured> {
  const photo = takePhoto();
  lab.drawing = true;
  await lab.step(1, step);
  lab.drawing = false;
  const { blob, width, height } = await photo;
  return { label, tiles: [{ view: 'screen', png: await asUrl(blob), width, height }], notes: [note] };
}

/** `shot` of what's shown now: photo mode opened by P, its camera put there, Take photo, and closed again. */
async function photograph(lab: Lab, label: string, shot: Shot, note: string): Promise<Pictured> {
  await lab.press('KeyP');
  await lab.step(TURN);
  if (!photoOn()) throw new Error(`lab: readme: P opened no photo mode for ${label}`);
  aim(shot);
  await lab.step(TURN);
  await lab.madeWhole();
  const pictured = await taken(lab, label, `${note}, in photo mode from ${shot.from.join(', ')} m`);
  await lab.press('Escape');
  await lab.step(TURN);
  return pictured;
}

/** `place` gone into as its door takes him, left to settle, and photographed. */
export async function photoOf(lab: Lab, label: string, place: Place, note: string): Promise<Pictured> {
  holdHour(place.hour);
  await goInto(lab, place.room);
  if (place.hero) {
    const [x, z, facing] = place.hero;
    G.player.walkTo = null;
    setAloft(!!place.upstairs);
    G.player.place(new Vec3(x, G.arena.groundHeight(x, z), z), facing);
  }
  await lab.step(SETTLE);
  return photograph(lab, label, place.shot, note);
}

/** The village as its lamps are lit: the campfire, the Homestead, the fountain, the hall of heroes, the ways out. */
const DUSK: Place = {
  hour: 19.2, shot: { from: [-28, 8, 13.5], to: [-3, 1.6, -4], fov: 54 }, hero: [-10, 14.5, 2.6],
};
/** The village at dusk, as Take photo saves it. */
export const dusk = (lab: Lab): Promise<Pictured> => photoOf(lab, 'dusk', DUSK, 'the village at dusk');

/** The library from the door, looking across the reading desks to the gallery. */
export const library = (lab: Lab): Promise<Pictured> => photoOf(lab, 'library', {
  room: 'library', hour: 16, shot: { from: [2.9, 2.1, 3.4], to: [-1.4, 1.8, -1.3], fov: 60 },
  hero: [0.6, -1.2, Math.PI],
}, 'the library');

/** The merchant at his counter, with the curios on display round him. */
export const shop = (lab: Lab): Promise<Pictured> => photoOf(lab, 'shop', {
  room: 'merchant', hour: 14, shot: { from: [-2.6, 1.7, 1.2], to: [0.5, 1.2, -2.4], fov: 50 },
  hero: [0.75, -1, -2.8],
}, 'the merchant’s shop');

/** Highwarden from over its south wall in the late afternoon: the ward at its work, the keep, the lake beyond. */
const CASTLE: Place = { room: 'castle', hour: 16.5, shot: { from: [22, 34, 40], to: [0, 0, -4], fov: 50 } };
/** Highwarden from outside, as Take photo saves it. */
export const castle = (lab: Lab): Promise<Pictured> => photoOf(lab, 'castle', CASTLE, 'Highwarden');

/** The keep's great hall by candlelight, from the lower end of its tables to the Marshal's seat. */
const KEEP: Place = {
  room: 'castleKeep', hour: 19, shot: { from: [0, 3.2, 3.4], to: [0, 2.9, -10], fov: 62 }, hero: [0, 9, Math.PI],
};
/** The keep's great hall, as Take photo saves it. */
export const keep = (lab: Lab): Promise<Pictured> => photoOf(lab, 'keep', KEEP, 'the great hall of the keep');

/** The kitchen, the cook at her table. */
const KITCHEN: Place = { ...KEEP, shot: { from: [-7, 2.3, 9.6], to: [-13.2, 1.1, 3.2], fov: 56 } };
/** The kitchen, as Take photo saves it. */
export const kitchen = (lab: Lab): Promise<Pictured> => photoOf(lab, 'kitchen', KITCHEN, 'the kitchen');

/** The armoury, its armourer at the bench. */
const ARMOURY: Place = {
  ...KEEP, shot: { from: [-7.2, 2.6, -4.8], to: [-13.6, 1, -9.6], fov: 66 }, hero: [0, 6, Math.PI],
};
/** The armoury, as Take photo saves it. */
export const armoury = (lab: Lab): Promise<Pictured> => photoOf(lab, 'armoury', ARMOURY, 'the armoury');

/** The musicians' gallery over the hall by day, its rose window lit: the hero at the organ. */
const GALLERY: Place = {
  room: 'castleKeep', hour: 15, shot: { from: [2.6, 6.6, 5.2], to: [-1.6, 5.7, 10.4], fov: 66 }, hero: [-1.9, 8.2, 0.5],
  upstairs: true,
};
/** The musicians' gallery, as Take photo saves it. */
export const gallery = (lab: Lab): Promise<Pictured> => photoOf(lab, 'gallery', GALLERY, 'the musicians\' gallery');

/** put away in the Homestead's storage */
const STORED = { x: 0, z: 0, turn: 0, stored: true };
/** How the Homestead is furnished for its picture: pieces of Odo's catalogue round the War Table, what stood in their
 *  way put away. */
const FURNISHED: Layout = {
  palette: { light: 0 },
  wordwatch: STORED,
  round: STORED,
  reading: STORED,
  stool: STORED,
  blue: STORED,
  chess: STORED,
  spinet: { x: -0.1, z: 0.55, turn: 2 },
  orrery: { x: -3, z: 3.27, turn: 0 },
  barnOwl: { x: 2.55, z: 0.1, turn: 7 },
  roseLight: { x: 1.2, z: -2.85, turn: 0 },
  fountain: { x: 1.45, z: 1.5, turn: 0 },
  citrus: { x: -2.6, z: 1.1, turn: 0 },
  garnetWeave: { x: 1.45, z: 1.5, turn: 0 },
};
/** The Homestead from over the War Table, down the room. */
const HOME: Place = { room: 'records', hour: 15, shot: { from: [1.6, 2.55, 6.9], to: [-0.35, 1.1, -1], fov: 60 } };

/** The Homestead furnished, the War Table in front. */
export async function home(lab: Lab): Promise<Pictured> {
  const fault = problem(FURNISHED);
  if (fault) throw new Error(`lab: readme: the Homestead can't stand so: ${fault}`);
  holdHour(HOME.hour);
  await goInto(lab, HOME.room);
  writeHome(FURNISHED);
  await lab.step(SETTLE);
  return photograph(lab, 'home', HOME.shot, 'the Homestead furnished from the catalogue');
}
