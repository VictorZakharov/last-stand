// The minimap inside the Homestead (from the owner: "lets add minimap to homestead too"): its two rooms seen from
// above, the engine's own picture of them cut at a man's height over a floor (roomShot.ts: the floors, rugs,
// furniture and curios as they stand), framed by its walls drawn over it, one room with the door out (the wall
// between the two open from side to side, world/rooms.ts `openingOf`). The living room has two floors, each its plan (from the owner: "we need a 1st floor view and a 2nd floor
// view, as player is going up the stairs, we need to fade one into the other"): the ground floor's shows it and the
// stair and none of the loft, the loft's shows its deck and the stair, the rest of the house greyed under it, as
// the loft covers only the back of the room ("we need to grey out the rest"). The two fade into each other with the
// hero's height on the stair. Till the pictures are taken (a moment after he comes in) the plans are plank floors,
// the loft's deck on its own. Drawn once a scene and a step of the fade into a canvas of its own, turned with the
// camera each time the minimap is drawn (minimapGpu.ts), the hero's arrow over it.
import { HOUSES, roomAt, roomsOfScene, sceneBounds, type RoomId } from '../data/houses';
import { LOFT } from '../data/houses/home';
import { paintRoad } from './roadMapArt';
import { villageCentre } from './roadMap';
import { drawVillagePlan } from './villageMinimap';
import { mottleGround } from './villageMinimapDetail';
import { inOwnHouseRoom } from '../game/home';
import { canvasOf, readCtx2d } from '../core/textures';
import { G } from '../state';
import { sharpPixels } from './minimapSharp';
import { PROP_LOOK, tone } from './minimapPropKit';
import { mulberry } from '../util';
import { roomShot, roomShotRevision, type RoomShots, type Storey } from './roomShot';

/** Only the road uses the regional drawing in the HUD. The Homestead
 * keeps its floor plans and other settlements keep their existing HUD. */
export const roomMapped = (room: RoomId | null): room is RoomId =>
  room === 'wagon' || !!room && inOwnHouseRoom(room);

let regional: HTMLCanvasElement | undefined;
const route = { x: 148, z: 130, diameter: 328 };
function routePlan() {
  if (regional) return regional;
  const px = 656, s = px / route.diameter;
  regional = canvasOf(px, px);
  const g = readCtx2d(regional);
  g.translate(px / 2 - route.x * s, px / 2 - route.z * s);
  g.save();
  g.translate(villageCentre[0] * s, villageCentre[1] * s);
  mottleGround(g, s, 320, () => g.beginPath());
  drawVillagePlan(g, s);
  g.restore();
  g.scale(s, s);
  paintRoad(g, 'region');
  return regional;
}

/** the ground outside the house, the floors' planks, the walls and their ink, the loft's deck */
const LOOK = {
  outside: '#16120e',
  plank: '#7a5434',
  wall: '#4a4036',
  ink: 'rgba(8,6,4,.9)',
  deck: '#6e4a2c',
};
/** how the house is greyed round the loft in the loft's plan (a canvas filter over the ground floor's picture) */
const GREYED = 'grayscale(1) brightness(0.62)';
/** how far the scene's farthest corner stays in from the round's edge (px of its 200) */
const MARGIN = 8;
/** how wide a floor's planks are (m) */
const PLANK = 0.32;
/** how thick the walls are drawn (m), and how wide the door out */
const WALL = 0.3;
const DOOR_HALF = 0.75;
/** how far the loft's deck reaches past its edges' line (m): the beam along its front and west edges */
const DECK_BEAM = 0.18;
/** how many steps the fade between the floors' plans is drawn in (each a backdrop painted once as he climbs) */
const FADE_STEPS = 12;
/** the share of the stair's rise climbed where the fade begins and where it ends */
const FADE_FROM = 0.15;
const FADE_TO = 0.85;

/** The scene `room` is in: its middle (m) and its pixels a metre on a minimap `width` px across. */
export function roomFrame(room: RoomId, width: number): { x: number; z: number; scale: number } {
  if (room === 'wagon') return { x: route.x, z: route.z, scale: width / route.diameter };
  const bounds = sceneBounds(room);
  const halfX = (bounds.x1 - bounds.x0) / 2 + WALL;
  const halfZ = (bounds.z1 - bounds.z0) / 2 + WALL;
  const scale = (width / 2 - MARGIN) / Math.hypot(halfX, halfZ);
  return { x: (bounds.x0 + bounds.x1) / 2, z: (bounds.z0 + bounds.z1) / 2, scale };
}

/** Asks for room `room`'s scene from above (roomShot.ts), as the minimap shows it. */
export function askRoomShot(room: RoomId): void {
  const frame = roomFrame(room, REF);
  roomShot(room, frame.x, frame.z, REF / 2 / frame.scale);
}

/** The step of the fade from the ground floor's plan (0) to the loft's (`FADE_STEPS`) in room `room`'s scene, by
 *  how far up the stair the hero stands. */
export function loftStep(room: RoomId): number {
  if (!roomsOfScene(room).includes('home') || !G.player) return 0;
  const climbed = G.player.obj.position.y / LOFT.top;
  const share = Math.min(1, Math.max(0, (climbed - FADE_FROM) / (FADE_TO - FADE_FROM)));
  return Math.round(share * share * (3 - 2 * share) * FADE_STEPS);
}

/** What the room's backdrop shows, for its key: the pictures come and the fade's step. */
export const roomMapKey = (room: RoomId): string => `${roomShotRevision()}|${loftStep(room)}`;

/** the minimap's width the plan is laid out for (px; its pixels are the screen's, `sharpPixels`) */
const REF = 200;

/** each floor's plan as drawn, and which scene, pictures and pixels it's of */
const layers: Record<Storey, { canvas: HTMLCanvasElement | null; key: string }> = {
  ground: { canvas: null, key: '' },
  loft: { canvas: null, key: '' },
};
/** the scene as drawn, and which and at how many pixels */
let drawn: HTMLCanvasElement | null = null;
let drawnFor = '';

/** Draws room `room`'s scene on the minimap round the origin (`c` turned with the camera), `width` px across. */
export function drawRoomOnMinimap(c: CanvasRenderingContext2D, room: RoomId, width: number): void {
  if (room === 'wagon') {
    c.drawImage(routePlan(), -width / 2, -width / 2, width, width);
    return;
  }
  const px = sharpPixels(c, width);
  const frame = roomFrame(room, width);
  const shots = roomShot(room, frame.x, frame.z, width / 2 / frame.scale);
  const step = loftStep(room);
  const layerKey = `${roomsOfScene(room).join(',')}|${px}|${roomShotRevision()}`;
  const key = `${layerKey}|${step}`;
  if (!drawn || drawnFor !== key) {
    // (the same canvas through the stair's fade: a new one was up to 9 MB a step of it)
    if (drawn?.width !== px) drawn = canvasOf(px, px);
    drawnFor = key;
    const own = readCtx2d(drawn);
    own.save();
    own.clearRect(0, 0, px, px);
    if (step < FADE_STEPS) own.drawImage(layer('ground', room, width, px, layerKey, shots), 0, 0);
    if (step > 0) {
      own.globalAlpha = step / FADE_STEPS;
      own.drawImage(layer('loft', room, width, px, layerKey, shots), 0, 0);
      own.globalAlpha = 1;
    }
    own.scale(px / width, px / width);
    own.translate(width / 2, width / 2);
    inMetres(own, room, width);
    walls(own, room, 1 / frame.scale);
    own.restore();
  }
  c.drawImage(drawn, -width / 2, -width / 2, width, width);
}

/** Floor `storey`'s plan of the scene, `px` a side, drawn again only as `key` changes. */
function layer(storey: Storey, room: RoomId, width: number, px: number, key: string,
  shots: RoomShots): HTMLCanvasElement {
  const kept = layers[storey];
  if (kept.canvas && kept.key === key) return kept.canvas;
  const canvas = canvasOf(px, px);
  const c = readCtx2d(canvas);
  c.scale(px / width, px / width);
  c.translate(width / 2, width / 2);
  c.fillStyle = LOOK.outside;
  c.fillRect(-width / 2, -width / 2, width, width);
  inMetres(c, room, width);
  if (storey === 'ground') groundPlan(c, room, width, shots.ground);
  else loftPlan(c, room, width, shots);
  kept.canvas = canvas;
  kept.key = key;
  return canvas;
}

/** Turns `c`'s units from the minimap's px round its middle to the scene's metres. */
function inMetres(c: CanvasRenderingContext2D, room: RoomId, width: number): void {
  const frame = roomFrame(room, width);
  c.scale(frame.scale, frame.scale);
  c.translate(-frame.x, -frame.z);
}

/** The ground floor's plan: its picture, or the rooms' planks till it's taken. */
function groundPlan(c: CanvasRenderingContext2D, room: RoomId, width: number, shot: HTMLCanvasElement | null): void {
  if (shot) {
    picture(c, room, width, shot);
    return;
  }
  floor(c, room);
}

/** The loft's plan: the ground floor's greyed, and over it the loft's deck and the stair as the loft's picture has
 *  them (its deck's boards till it's taken). */
function loftPlan(c: CanvasRenderingContext2D, room: RoomId, width: number, shots: RoomShots): void {
  c.save();
  c.filter = GREYED;
  groundPlan(c, room, width, shots.ground ?? shots.loft);
  c.restore();
  c.save();
  c.clip(loftArea());
  if (shots.loft) picture(c, room, width, shots.loft);
  else deckBoards(c, room);
  c.restore();
}

/** The loft's deck and its stair in the scene (m): what of the loft's plan isn't greyed. */
function loftArea(): Path2D {
  const [hx, hz] = HOUSES.home.half;
  const z = roomAt('home');
  const west = LOFT.stair.x0 - DECK_BEAM;
  const area = new Path2D();
  area.rect(west, z - hz, hx - west, hz + LOFT.front + DECK_BEAM);
  area.rect(LOFT.stair.x0, z + LOFT.front, LOFT.stair.x1 - LOFT.stair.x0, LOFT.stair.foot - LOFT.front);
  return area;
}

/** A floor's picture laid over the scene's square, as roomShot.ts took it. */
function picture(c: CanvasRenderingContext2D, room: RoomId, width: number, shot: HTMLCanvasElement): void {
  const frame = roomFrame(room, width);
  const half = width / 2 / frame.scale;
  c.drawImage(shot, frame.x - half, frame.z - half, half * 2, half * 2);
}

/** Room `room`'s scene's floor of planks, each its own shade, running across it from wall to wall. */
function floor(c: CanvasRenderingContext2D, room: RoomId): void {
  const { x0, x1, z0, z1 } = sceneBounds(room);
  const rng = mulberry(z1 * 97 + 11);
  for (let z = z0; z < z1; z += PLANK) {
    c.fillStyle = tone(LOOK.plank, 0.82 + rng() * 0.3);
    c.fillRect(x0, z, x1 - x0, Math.min(PLANK, z1 - z));
    c.fillStyle = 'rgba(20,12,6,.35)';
    c.fillRect(x0, z, x1 - x0, PLANK * 0.08);
  }
}

/** The loft's deck as boards and its edges' beam, inside its area (`c` clipped to it). */
function deckBoards(c: CanvasRenderingContext2D, room: RoomId): void {
  const bounds = sceneBounds(room);
  c.fillStyle = LOOK.deck;
  c.fillRect(bounds.x0, bounds.z0, bounds.x1 - bounds.x0, bounds.z1 - bounds.z0);
  c.strokeStyle = 'rgba(30,18,8,.55)';
  c.lineWidth = PLANK * 0.08;
  c.beginPath();
  for (let x = bounds.x0; x < bounds.x1; x += PLANK) {
    c.moveTo(x, bounds.z0);
    c.lineTo(x, bounds.z1);
  }
  c.stroke();
  c.strokeStyle = tone(PROP_LOOK.bark, 1);
  c.lineWidth = DECK_BEAM;
  c.stroke(loftArea());
}

/** The walls round room `room`'s scene, one room from its back wall to its front (the wall between its rooms open
 *  from side to side: drawn round each room, the two read as two), the door out in its front wall. */
function walls(c: CanvasRenderingContext2D, room: RoomId, pixel: number): void {
  // (a place that reaches past its walls has them in its picture)
  if (HOUSES[room].bounds) return;
  const { x0, x1, z0, z1 } = sceneBounds(room);
  const outer = new Path2D();
  outer.rect(x0 - WALL, z0 - WALL, x1 - x0 + WALL * 2, z1 - z0 + WALL * 2);
  outer.rect(x0, z0, x1 - x0, z1 - z0);
  const gap = new Path2D();
  gap.rect(-DOOR_HALF, z1 - pixel, DOOR_HALF * 2, WALL + pixel * 2);
  c.save();
  c.fillStyle = LOOK.wall;
  c.fill(outer, 'evenodd');
  c.strokeStyle = LOOK.ink;
  c.lineWidth = pixel;
  c.stroke(outer);
  c.fillStyle = '#8a6840';
  c.fill(gap);
  c.restore();
}
