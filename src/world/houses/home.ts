// The player's own house (data/houses/home.ts): the save slot's home, where his curios stand and his stash is kept (from
// Victor's review of #1076). Laid out as the house of records' room was while it held the curios, so their spots
// (data/decor.ts `DISPLAY_SPOTS`) and the placing menu's picture of the room (ui/screens/curios/curiosRoom.ts) stand as
// they did: the west wall's two bookcases, the small round table between them under a painting, the open shelf and
// two stacks of ledgers (homeFurniture.ts); the curios lectern by the door (curiosLectern.ts); the hearth on the east
// wall, a reading desk and a chest of drawers. Taller than the other rooms, a loft along its back wall (homeLoft.ts:
// its stair, its bed, two spots of its own), the stash's chest at the front of the nook under it, the village's own
// (world/village.ts `takeStashChest`), its lid swung and its hoard heaped as the room runs. As every room: 10 point
// lights, two casting (the hearth and the chandelier). Built of the rooms' kit (world/rooms.ts) and found by
// world/houses.ts with every other house's room in this folder.
import { gamesTable } from '../chessFurniture';
import { LitMaterial, Node, Vec3 } from '../../engine/api/index.ts';
import { HOUSES, type RoomId } from '../../data/houses';
import { HOME_CHEST } from '../../data/houses/home';
import { HOME_CASES, HOME_SHELF } from '../../data/decor';
import { takeStashChest } from '../village';
import { preloadBust } from '../decor/bust';
import { dressHomeDecor } from '../homeDecor';
import { furnishOrders } from '../joinery';
import { cabinet, movable } from '../furniture';
import { dressDesk } from '../homeDesk';
import { dressHomeFurniture } from '../homeFurniture';
import { buildLoft, keepBox } from '../homeLoft';
import { watchCurios } from '../../ui/trophyCard';
import {
  begin, box, CANDLE, candle, chandelier, drum, finish, framed, hearth, lantern, LANTERN,
  keepApart, onWall, RIDGE_UNDER, type Room, rug, stool, stoolSeatOf, table, writing,
} from '../rooms';

/** where the reading desk stands along the east wall (the room's frame, z), as the house of records' */
const DESK = 2.2;
/** the chest of drawers against the east wall in the back corner (its middle's z, its width, depth and height) */
const DRAWERS = { z: -2.3, w: 1.1, d: 0.48, high: 0.92 };

/** A painting in oils: hills under an evening sky, a river winding through them, a few trees, in a gilt frame's
 *  canvas (`w` by `h` px). */
function landscape(cx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const sky = cx.createLinearGradient(0, 0, 0, h * 0.6);
  sky.addColorStop(0, '#3a4a6a'); sky.addColorStop(0.6, '#c88a50'); sky.addColorStop(1, '#e8c080');
  cx.fillStyle = sky;
  cx.fillRect(0, 0, w, h);
  let r = seed;
  const rnd = (): number => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  // (hills, far to near, darker as they come)
  const hills = ['#6a6a5a', '#4a5a3a', '#2e4428', '#1e2e1a'];
  hills.forEach((colour, k) => {
    cx.fillStyle = colour;
    cx.beginPath();
    const base = h * (0.5 + k * 0.12);
    cx.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 16) cx.lineTo(x, base - Math.sin(x / w * (3 + k) + k * 2.1) * h * 0.06 - rnd() * h * 0.02);
    cx.lineTo(w, h);
    cx.fill();
  });
  // (the river catching the sky)
  cx.strokeStyle = 'rgba(232,192,128,0.75)';
  cx.lineWidth = h * 0.03;
  cx.beginPath();
  cx.moveTo(w * 0.45, h * 0.62);
  cx.bezierCurveTo(w * 0.3, h * 0.75, w * 0.7, h * 0.82, w * 0.5, h);
  cx.stroke();
  // (trees, dark crowns on short trunks)
  for (let k = 0; k < 7; k++) {
    const x = rnd() * w, y = h * (0.7 + rnd() * 0.22), s = h * (0.04 + rnd() * 0.04);
    cx.fillStyle = '#141e10';
    cx.fillRect(x - s * 0.1, y - s * 0.2, s * 0.2, s);
    cx.beginPath();
    cx.arc(x, y - s * 0.5, s * 0.6, 0, Math.PI * 2);
    cx.fill();
  }
  // (a varnish's warmth over it all, and a dark edge where the frame shades it)
  cx.fillStyle = 'rgba(120,70,20,0.12)';
  cx.fillRect(0, 0, w, h);
  cx.strokeStyle = 'rgba(0,0,0,0.45)';
  cx.lineWidth = w * 0.03;
  cx.strokeRect(0, 0, w, h);
}

/** The player's house's room. */
export function* build(group: Node): Generator<void | Promise<void>, Room, undefined> {
  const bust = preloadBust();
  const id: RoomId = 'home', b = begin(id, group, 431), { g, M, obstacles, rng } = b;
  const [hx, hz] = HOUSES[id].half, high = HOUSES[id].high;
  // --- the back wall: the stash's chest in its middle at the nook's front, a candlestand beside it; up in the loft a
  // light over each end, a painting over the bed ---
  const back = onWall(g, id, 'back');
  const chest = takeStashChest();
  chest.node.position.set(HOME_CHEST.x, 0, HOME_CHEST.z);
  chest.node.rotation.set(0, HOME_CHEST.facing, 0);
  movable(b, id, 'chest', node => {
    node.add(chest.node);
    cabinet(b, 'chest');
  });
  // (kept out of the room's merge: its lid swings and its hoard rises. Not merged within itself either, which is for
  // what stands still: frozen and merged a material, its lid's wood and iron joined the box's and stayed shut while
  // the lining swung up alone, and the gems, goblet and crown stood where they were built, through the shut lid; from
  // Kenneth: "the chest in the house is broken when it opens, also some floating gems on top of it when closed".
  // buildChest has merged its box's and its lid's parts each already, `mergeChildren`)
  keepApart(chest.node);
  b.updaters.push((dt) => chest.update(dt));
  // (a curio on display pointed at or tapped: its name, small, ui/trophyCard.ts)
  b.updaters.push(watchCurios());

  // (a brass candlestand by the chest's right, tucked between its end and the loft's east post (0.04 m each side), its
  // candle at a man's chest: the room's tenth light. It shuts that bay, as it did before the chest moved off the west
  // post: a body goes under the loft by the nook's front, behind the chest, `lab loft`)
  const stand = { x: HOME_CHEST.x + 0.81, z: HOME_CHEST.z + 0.4 };
  obstacles.push({ x: stand.x, z: stand.z, r: 0.16, h: 1.2, aloft: false });
  drum(g, 0.12, 0.15, 0.04, stand.x, 0, stand.z, M.brass, 12);
  drum(g, 0.018, 0.022, 1.12, stand.x, 0.04, stand.z, M.brass, 8);
  drum(g, 0.06, 0.03, 0.04, stand.x, 1.16, stand.z, M.brass, 10);
  candle(g, M, stand.x, 1.2, stand.z, 0.16, CANDLE);
  for (const sx of [-1, 1]) lantern(back, M, sx * 2.25, 3.45, 0, 0, 1, { ...LANTERN, intensity: 6, reach: 5 });
  // (over the bed in the loft, a painting of the hills in the evening)
  const over = writing(M, 512, 384, 0.96, 0.72, true);
  (over.mesh.material as LitMaterial).color.setHex(0xffffff);
  framed(back, M, over, 3.35, 3.3, 0.96, 0.72);
  over.write((cx, w, h) => landscape(cx, w, h, 7));
  // --- the middle: a rug before the hearth and the chest ---
  movable(b, id, 'blue', node => rug(node, M, 0.8, 0.4, 3.0, 2.2, ['#2a3a5a', '#c0a060', '#5a1a16'], 43));
  // --- the west wall: the bookcases round a painting over the round table; the curios lectern by the door ---
  const west = onWall(g, id, 'west');
  const view = writing(M, 512, 640, 1.0, 1.25, true);
  (view.mesh.material as LitMaterial).color.setHex(0xffffff);
  framed(west, M, view, -0.1, 1.75, 1.0, 1.25);
  view.write((cx, w, h) => landscape(cx, w, h, 19));
  // Keep the room's light count fixed. Hang the reading lamp just west of the
  // chess window so the dark pieces catch a highlight under the stair.
  lantern(back, M, -2.14, 1.79, 0, 0, 1, { ...LANTERN, color: 0xffd69e, intensity: 3.6, reach: 3.4 });
  // (the bookcases' and the open shelf's footprints against it, tight: circles round them stood out into the floor
  // between them and the stair, Victor's review)
  for (const kase of HOME_CASES.cases) keepBox(b, -hx, -kase.along - kase.wide / 2, -hx + HOME_CASES.deep + 0.04, -kase.along + kase.wide / 2);
  keepBox(b, -hx, HOME_SHELF.z - HOME_SHELF.wide / 2, -hx + HOME_SHELF.deep + 0.03, HOME_SHELF.z + HOME_SHELF.wide / 2);
  // --- the east wall: the hearth, a reading desk by the door, a chest of drawers in the back corner ---
  const east = onWall(g, id, 'east');
  hearth(g, M, new Vec3(hx, 0, 0.25), -Math.PI / 2, high, b.updaters, obstacles);
  movable(b, id, 'reading', node => {
    table(node, M, hx - 0.65, DESK, 0.7, 1.1, obstacles, 0.76);
    dressDesk(node, M, { x: hx - 0.65, z: DESK, top: 0.76 });
  });
  movable(b, id, 'stool', node => {
    b.seats.push(stoolSeatOf(stool(node, M, hx - 1.35, DESK, 0.5), hx - 1.35, DESK));
  });
  const drawers = new Node();
  drawers.position.set(hx - DRAWERS.d / 2 - 0.02, 0, DRAWERS.z);
  drawers.rotation.y = -Math.PI / 2;
  box(drawers, DRAWERS.w, 0.08, DRAWERS.d - 0.04, 0, 0, 0, M.timber);
  box(drawers, DRAWERS.w, DRAWERS.high - 0.12, DRAWERS.d, 0, 0.08, 0, M.panel);
  box(drawers, DRAWERS.w + 0.04, 0.04, DRAWERS.d + 0.03, 0, DRAWERS.high - 0.04, 0, M.timber);
  for (let k = 0; k < 3; k++) {
    const y = 0.14 + k * 0.24;
    box(drawers, DRAWERS.w - 0.08, 0.2, 0.012, 0, y, DRAWERS.d / 2 + 0.004, M.oak);
    for (const sx of [-1, 1]) drum(drawers, 0.014, 0.014, 0.02, sx * 0.28, y + 0.1, DRAWERS.d / 2 + 0.02, M.brass, 8).rotation.x = Math.PI / 2;
  }
  movable(b, id, 'drawers', node => {
    node.add(drawers);
    cabinet(b, 'drawers');
  });
  const portrait = writing(M, 512, 640, 0.8, 1.0, true);
  (portrait.mesh.material as LitMaterial).color.setHex(0xffffff);
  framed(east, M, portrait, DESK, 1.8, 0.8, 1.0);
  portrait.write((cx, w, h) => landscape(cx, w, h, 29));
  // (the lights by the front: on the side walls by it, as the front wall is cut away from above)
  lantern(west, M, -(hz - 0.7), 2.3, 0, 0, 1);
  // (the east one out before the loft's edge, under it)
  lantern(east, M, -1.0, 2.2, 0, 0, 1);
  // (hung low on long chains from the ridge beam: at the taller room's ceiling its light lit the beams)
  chandelier(g, M, 1.6, 4.0, 0.1, high - RIDGE_UNDER);
  // (the round table, the open shelf, the bookcases and two stacks of ledgers, each a spot for the curios)
  dressHomeFurniture(b, west);
  // (the loft, its stair and the nook under it; the room's floor its relief)
  movable(b, 'home', 'chess', node => gamesTable({ ...b, g: node }, 'home'));
  const { relief, camera, flight } = buildLoft(b, high);
  yield* furnishOrders(b);
  const room = finish(id, b, { relief, camera, flight });
  yield;
  yield bust;
  yield* dressHomeDecor(room, M);
  return room;
}
