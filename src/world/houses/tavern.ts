// The tavern's room, the Ember & Oak (data/houses/tavern.ts: its cottage, its size, what's used in it): the hearth, the
// bar with its shelves of bottles and kegs, the party's round table for Wordwatch and the party board.
// Built of the rooms' kit (world/rooms.ts) and found by world/houses.ts with every other house's room in this folder;
// left unfinished (`built`), its keeper set to work as it's finished on the page (world/roomLives/tavern.ts). What it
// loads names nothing of the page, held by `npm run check:worker-imports` (#1506), so a worker may build it.
import { LitMaterial, Mesh, Node, Outline, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HOUSES, type RoomId } from '../../data/houses';
import { boards, pbrMaterialMaps, wood } from '../../core/textures';
import {
  banner, barrel, begin, bench, BODY, box, built, type Built, CANDLE, chandelier, DISPLAY,
  framed, hearth, heldCandle, keepApart, lantern, LANTERN, type Mats, onWall, parchment, ROOM_LOOK, sign, stool, stoolSeatOf, table,
  piece, writing,
} from '../rooms';
import { keepPotteryApart, plateShelf, potteryOn } from '../potShelf';
import { bottles, herbs, mantel, oldBottleDraws } from '../tavernDressing';
import { buildFinch, type FinchParts } from '../finchPerch';
import { bread } from '../tavernBread';
import { fruit } from '../tavernFood';
import { barCounter } from '../tavernBar';
import { laidProp } from '../propRows';
import { standing } from '../solids';
import { registerStool } from '../wordwatchSeats';
import { mulberry } from '../../util';
import { TOP_THINGS } from '../tavernTables';
import { buildChessTable, takenSpots } from '../chessTable';
import { fireside, houseCup, shelfTrim } from '../tavernJoinery';
import { roundTopRows } from '../roundTop';
import { benchProp, pedestalRows, supperTableProp } from '../../data/joinery';
import { part, turned } from '../decorKit';
import { TAVERN_LOFT } from '../../data/houses/tavern';
import { carpet, DYES } from '../tavernCarpets';
import { Cloths } from '../tavernCloth';
import { fillHall } from '../tavernHall';
import { buildTavernLoft } from '../tavernLoft';
import { hung, Pictures } from '../tavernPictures';
import { BAR, BAR_CUPS, BOTTLE_SHELVES, BAR_STOOL_HIGH, BAR_STOOL_RUNG, BAR_STOOL_X, BAR_STOOLS, TABLES } from '../../data/tavern';
import { buildRoomParchment } from '../parchments';
import type { ShelfBottle } from '../tavernDressing';

/** What the tavern's keeper is set to work by as it's finished (world/roomLives/tavern.ts): the bottles standing on its
 *  shelves, each where it stands in the room, for him to wipe the real ones. */
export interface TavernBuilt { shelved: ShelfBottle[]; finch: FinchParts }

/** Two axes crossed behind a round shield on a wall (its frame, facing +z), centred at (x, y). */
function crossedAxes(g: Node, M: Mats, x: number, y: number): void {
  for (const d of [-1, 1]) {
    const axe = new Node();
    axe.position.set(x, y, 0.08);
    axe.rotation.z = d * 0.75;
    g.add(axe);
    const haft = new Mesh(shapes.cylinder(0.022, 0.026, 1.1, 8), M.oak);
    haft.castShadow = true;
    axe.add(haft);
    const head = new Outline();
    head.moveTo(0, -0.06); head.lineTo(0.12, -0.12); head.quadraticCurveTo(0.2, 0, 0.12, 0.12); head.lineTo(0, 0.06);
    const blade = new Mesh(shapes.extrude(head, { depth: 0.02, bevelEnabled: false }), M.iron);
    blade.position.set(d * 0.02, 0.45, -0.01);
    blade.scale.x = d;
    blade.castShadow = true;
    axe.add(blade);
  }
  const shield = new Mesh(shapes.cylinder(0.32, 0.32, 0.05, 24).rotateX(Math.PI / 2), M.panel);
  shield.position.set(x, y, 0.13);
  shield.castShadow = true;
  g.add(shield);
  const rim = new Mesh(shapes.torus(0.32, 0.02, 6, 24), M.iron);
  rim.position.set(x, y, 0.16);
  g.add(rim);
  const boss = new Mesh(shapes.sphere(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), M.brass);
  boss.position.set(x, y, 0.16);
  g.add(boss);
}

/** the height of the tavern's table tops, where its cups and candles stand (m), and how thick their worn top is */
const TOP = 0.76, WORN = 0.012;
/** how far a mug put down keeps its middle off a candle in its chamberstick (m: the loop reaches 9 cm out, a mug's
 *  body 4.5) */
const HELD_CANDLE_ROOM = 0.16;
/** where the party table's candle stands from its middle (m) */
const PARTY_CANDLE = [0.25, -0.5] as const;
/** the angle round the small table white's stool stands at (rad, from +x toward +z: where its first stool always
 *  stood), how far off the table's middle its candle stands beside the board (m: the board 0.21 to its edge that way,
 *  the dish 0.066 across), how far a mug put down keeps off the board's middle (m: its corners 0.29 out), and off each
 *  place a piece taken may stand beside the board (m: a mug's body 4.5 cm round, a piece's base 1.3) */
const CHESS_WHITE = 0.6, CHESS_STOOL = 0.75, CHESS_CANDLE = 0.366, CHESS_BOARD_ROOM = 0.34, CHESS_TAKEN_ROOM = 0.07;
/** the top of the hearth's mantel shelf (m: `hearth` in rooms.ts, its opening's 1.0 high, 0.35 over it, 0.1 thick) */
const MANTEL_TOP = 1.45;
/** how far (m) the kegs keep bodies off past what's drawn of them: the keeper's arm's swing as he walks by */
const KEG_SWING = 0.2;

/** the tavern's light: as every room's, its sky's share fuller, as the library's is (at the rooms' own, the
 *  walls, the floor and the corners stood near black round the bar's lit shelves, from play, #958: "too dark and
 *  difficult to see inside, especially on screens with lower brightness"). Strengths alone: nothing compiles. */
const tavernLook = (): typeof ROOM_LOOK =>
  ({ ...ROOM_LOOK, hemi: { sky: 0x9ca3b5, ground: 0x62412d, intensity: 0.95 }, envIntensity: 0.18 });
// (made as the room is built, never as this module loads: world/rooms.ts may not have made `ROOM_LOOK` yet then)
// Carry more of the warmth along the serving ledge. The old lights fell behind the counter front.
/** how high the rail the dried herbs hang from is (m) */
const HERBS = 2.38;
const BAR_LIGHT = { ...LANTERN, intensity: 11, out: 1.76, color: 0xffc179 };
const CHANDELIER_LIGHT = 24;
/** where the two lanterns either side of the door hang on the front wall (m off its middle: outside its windows, at
 *  2.97 ± 0.45), before the barrels by the door and the bar's end, which faced away from every light (#958, #1003) */
const DOOR_LANTERNS = 3.86;
/** how far off a wall what's hung over one of its posts hangs: on the post's face, which ran through it (m) */
const ON_POST = 0.12;

/** The tavern: the hearth in the back wall, the bar down the east wall with its shelves of bottles and kegs, the party's
 *  Wordwatch table by the hearth, a long table and benches, barrels by the door, the party board beside it. */
export function* build(group: Node): Generator<void, Built<TavernBuilt>, undefined> {
  const id: RoomId = 'tavern', b = begin(id, group, 4711), { g, M, obstacles, rng } = b;
  const [hx, hz] = HOUSES[id].half, high = HOUSES[id].high;
  // (its tables and seats in a wood of their own: in the floor's dark oak they read as one with it, from play, "tables
  // should stand out from the floor"; a ruddy rim and legs nearly black, a pale top worn by the tankards, its grain
  // finer: the oak's and the floor's maps and programs, other colours and repeats)
  const legs = new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), color: 0x1c100a });
  const rim = new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), color: 0xa8461a });
  const worn = new LitMaterial({ ...pbrMaterialMaps(boards(), [1, 2], 0.5), color: 0xfff0d8, roughness: 0.6 });
  const T: Mats = { ...M, oak: rim, timber: legs };
  // (the tables' tops a wood of its own, a fine grain and a faint relief: in the boards' and the rim's, a texel a
  // centimetre and more seen from a seat, its grain stood in steps that shimmered as the view moved, "textures
  // z-fighting", Victor's review)
  const top = new LitMaterial({ ...pbrMaterialMaps(wood(), 3, 0.2), color: 0xd9b28b, roughness: 1.7 });
  const band = new LitMaterial({ map: top.map, color: 0x9c4925, roughness: 0.96, envMapIntensity: 0.08 });
  // (its slab level with the boards before the breast, where its keeper stands to stoke it: his boots were sunk in it)
  hearth(g, M, new Vec3(0.6, 0, -hz), 0, high, b.updaters, obstacles, 0.015);
  fireside(g, M, 0.6, -hz);
  // (on its top at 1.45, jugs, tankards and candles: five tankards alike stood a centimetre over it)
  mantel(g, M, 0.6, MANTEL_TOP, -hz + 0.8);
  // --- the bar: a counter down the east wall, a shelf of bottles behind it, kegs on a rack ---
  const barX = BAR.x, barFrom = BAR.from, barTo = BAR.to;
  // (framed and fielded, a thick top with its nosing, a brass foot rail: world/tavernBar.ts)
  const bar = piece(g, 'bar');
  barCounter(bar, M, barX, barFrom, barTo, { worn, rim });
  standing(bar, g, obstacles);
  // (the keeper's place clear: his cask stands at his left, his mug slides across before him)
  for (const { x, z, metal } of BAR_CUPS) houseCup(g, M, x, 1.07, z, metal);
  // (seats now, perched on at the bar, a ring of a rung round their legs: at 0.72 m his feet reached the floor only with
  // his legs near straight, as a man stood, from review; lower, his knees bend as a man's on a high stool, "the hero can
  // sit on the bar stools", Kenneth's round 3)
  for (const z of BAR_STOOLS) {
    const barStool = stool(g, T, BAR_STOOL_X, z, BAR_STOOL_HIGH, BAR_STOOL_RUNG);
    // (sat on facing the bar, whichever side he comes from: his back to the bar, he looked out at the room, "should sit
    // the other way, facing the counter", Kenneth's round 4)
    // (come close to to sit, as the bar's keep-out stands between it and the bar)
    b.seats.push({ ...stoolSeatOf(barStool, BAR_STOOL_X, z), faces: { x: 1, z: 0 }, near: 0.06 });
  }
  const east = onWall(g, id, 'east');
  // (stood round: hung at a chest's height, 30 cm out from the wall, a body walking behind the bar passed through them)
  const shelves = piece(east, 'bottle shelves');
  const deep = BOTTLE_SHELVES.x1 - BOTTLE_SHELVES.x0;
  for (const y of [1.35, 1.85]) {
    box(shelves, 2.6, 0.05, deep, -1.0, y - 0.05, deep / 2, M.oak);
    shelfTrim(shelves, M, -1, y, deep);
  }
  standing(shelves, g, obstacles);
  // (every form of bottle, from a stream of their own: one shape in five tints, they read as one bottle copied)
  oldBottleDraws(rng);
  // (where each stands in the room, for the keeper to wipe the real ones)
  const shelved = bottles(east, [1.35, 1.85], -2.25, 0.25, 0.125).standing
    .map((one) => ({ ...one, at: g.worldToLocal(east.localToWorld(one.at.clone())) }));
  // (kegs on a rack behind the bar, at its far end)
  // (a quarter metre further into the corner than first built: drawing in the mug at the back counter's end, the
  // keeper's hand went 14 cm into the nearer keg, Kenneth's round 8, `lab tavern`)
  const kegs = piece(g, 'kegs');
  box(kegs, 0.7, 0.4, 1.5, hx - 0.4, 0, -hz + 0.85, M.timber);
  for (const z of [-hz + 0.45, -hz + 1.2]) barrel(kegs, M, hx - 0.4, 0.4, z, true, Math.PI / 2);
  // (kept off by his arm's swing past what's drawn: at 0.6 round its middle, walking past its end behind the bar the
  // keeper's hand went 18 cm into a barrel, Kenneth's round 8, `lab tavern`)
  standing(kegs, g, obstacles, { pad: KEG_SWING });
  // (lanterns over the bar)
  lantern(hung(east, 'lantern by the bar', ON_POST), M, -2.6, 2.38, 0, 0, 1, BAR_LIGHT);
  lantern(hung(east, 'lantern by the bar'), M, 0.6, 2.38, 0, 0, 1, BAR_LIGHT);
  // --- Wordwatch. Extra chairs appear between the first four when players join. ---
  const { x: px, z: pz } = TABLES.partyTable;
  const woods = { ...T, top, band };
  const [hearthTable] = table(g, woods, { texel: 0.5, rows: [...pedestalRows(1.5, TOP - WORN), ...roundTopRows(TOP, 0.75, true)] },
    px, pz, obstacles, { one: true });
  for (let k = 0; k < 8; k++) {
    const a = (k < 4 ? Math.PI / 4 : 0) - k * Math.PI / 2, dx = Math.cos(a), dz = Math.sin(a);
    const sx = px + dx * 1.09, sz = pz + dz * 1.09;
    const chair = stool(g, T, sx, sz), base = stoolSeatOf(chair, sx, sz);
    const seat = { ...base, faces: { x: -dx, z: -dz }, circles: [...base.circles, hearthTable],
      entry: { x: sx - dz * 0.25, z: sz + dx * 0.25 } };
    registerStool(k, seat, chair.group);
    if (k < 4) b.seats.push(seat);
    else keepApart(chair.group); // No interaction outline to protect it from the room's static merge.
  }
  heldCandle(g, M, px + PARTY_CANDLE[0], TOP, pz + PARTY_CANDLE[1], 0.18, CANDLE, 2.4, true);
  TOP_THINGS.length = 0;
  // The idle Wordwatch board stays out. Reserve its diagonal plus a mug's radius.
  TOP_THINGS.push({ x: px, z: pz, room: 0.52 });
  TOP_THINGS.push({ x: px + PARTY_CANDLE[0], z: pz + PARTY_CANDLE[1], room: HELD_CANDLE_ROOM });
  // --- a long table by the stair, a bench on its open side (data/tavern.ts) ---
  const { x: lx, z: lz, hx: lw, hz: ll } = TABLES.longTable;
  table(g, woods, supperTableProp(lw * 2, ll * 2, TOP, WORN), lx, lz, obstacles);
  const benchRows = benchProp(ll * 2 - 0.2);
  const at = { x: lx + lw + 0.3, z: lz, yaw: Math.PI / 2 };
  const longSeat = bench(g, T, benchRows, at.x, at.z, at.yaw);
  b.seats.push(laidProp(benchRows, at, obstacles, [longSeat.top], [{ root: longSeat.group }])!);
  heldCandle(g, M, lx, TOP, lz - 0.2, 0.2, CANDLE, -0.4, true);
  supper(g, M, lx, lz + 0.44);
  for (const [dx, dz] of [[-0.25, 0.6], [0.2, -0.7], [0.25, 0.3]]) houseCup(g, M, lx + dx, TOP, lz + dz, dz < 0);
  TOP_THINGS.push({ x: lx, z: lz - 0.2, room: HELD_CANDLE_ROOM }, ...[[-0.25, 0.6], [0.2, -0.7], [0.25, 0.3]].map(([dx, dz]) => ({ x: lx + dx, z: lz + dz })));
  // --- a small table in the middle, a chessboard on it (world/chessTable.ts) ---
  const [smallTable] = table(g, woods, { texel: 0.5, rows: [...pedestalRows(0.9, TOP - WORN), ...roundTopRows(TOP, 0.45)] },
    0.3, -0.2, obstacles, { one: true });
  const stools = [0, 2, 1, -1].map((quarter) => {
    const a = CHESS_WHITE + quarter * Math.PI / 2;
    const [sx, sz] = [0.3 + Math.cos(a) * CHESS_STOOL, -0.2 + Math.sin(a) * CHESS_STOOL];
    // (sat on facing the board, whichever side he comes from: sat on as he came, he could sit with his back to it,
    // "when sitting at stools, make sure you are facing the board", Kenneth's. The table one of its circles, his feet
    // at its edge: past the stool's circle toward the board, his feet stood in the table's, and the stool was never
    // sat on, "cant sit for some reason at the chairs, other chairs work though", his)
    const base = stoolSeatOf(stool(g, T, sx, sz), sx, sz);
    const seat = { ...base, circles: [...base.circles, smallTable], faces: { x: -Math.cos(a), z: -Math.sin(a) }, near: 0,
      feet: CHESS_STOOL - smallTable.r - 0.01 };
    b.seats.push(seat);
    return seat;
  });
  buildChessTable(g, 0.3, -0.2, TOP, CHESS_WHITE, { w: stools[0], b: stools[1] }, 'tavern', stools.slice(2));
  // (its candle off to the board's side, its loop along the table's edge: in the middle it stood on the board. By its
  // a-file, white's left: by the h-file it stood between the two places Kenneth circled for the pieces taken, "when you
  // eat a piece, have it placed on the side of the board, see orange circles", where each side's catch stands now)
  const candleAt = CHESS_WHITE + Math.PI * 0.75;
  const [cx, cz] = [0.3 + Math.cos(candleAt) * CHESS_CANDLE, -0.2 + Math.sin(candleAt) * CHESS_CANDLE];
  // (finer than the room's, seen a foot off from the stools, its light higher over it: "cup need better work/more
  // detail", Kenneth's of it)
  heldCandle(g, M, cx, TOP, cz, 0.16, { ...CANDLE, color: 0xffd6a0, intensity: 1.12 }, -CHESS_WHITE, true);
  TOP_THINGS.push({ x: cx, z: cz, room: HELD_CANDLE_ROOM }, { x: 0.3, z: -0.2, room: CHESS_BOARD_ROOM },
    ...takenSpots().map((at) => ({ ...at, room: CHESS_TAKEN_ROOM })));
  // --- barrels by the door, the party board beside it ---
  const stacked = piece(g, 'barrels');
  // (clear of the stair's foot, in the corner before)
  barrel(stacked, M, 2.1, 0, hz - 0.42);
  barrel(stacked, M, 1.45, 0, hz - 0.4);
  barrel(stacked, M, 1.8, 0.8, hz - 0.42, false, 0.4);
  standing(stacked, g, obstacles);
  const lone = piece(g, 'barrel');
  barrel(lone, M, hx - 0.45, 0, hz - 0.5);
  standing(lone, g, obstacles);
  // (his flight and song set going on the page: world/roomLives/tavern.ts)
  const finch = buildFinch(east, M, hz - 0.5);
  const board = writing(M, 512, 640, 0.9, 1.12);
  framed(hung(east, 'party board'), M, board, hz - 1.7, 1.76, 0.9, 1.12);
  board.write((cx, w, h) => drawPartyBoard(cx, w, h));
  const west = onWall(g, id, 'west');
  // (over the stair, lighting it and the landing)
  lantern(hung(west, 'lantern over the stair'), M, -1.7, TAVERN_LOFT.top + 1.7, 0, 0, 1, { ...LANTERN, intensity: 22, reach: 8, out: 1.3 });
  banner(hung(west, 'banner'), M, -2.4, high - 0.35, [0.36, 0.18, 0.04], rng, 0.7);
  const tavernSign = new Node();
  tavernSign.name = 'tavern-sign';
  // (on the chimney's breast over the mantel, under the upper floor's joists)
  tavernSign.position.set(0.6, 0, -hz + 0.645);
  tavernSign.scale.setScalar(0.84);
  g.add(tavernSign);
  sign(tavernSign, M, 0, 2.17 / 0.84, 'THE EMBER & OAK', 'Hearth, ale and good company');
  // (marked once it's built: `keepApart` marks the meshes there as it's called, and called first it marked none)
  keepApart(tavernSign, true);
  // (the back wall: crossed axes and a shield beside the hearth, a shelf of plates and jugs the other side)
  const back = onWall(g, id, 'back');
  // (over the stair now: the upper floor's joists come lower than they hung)
  crossedAxes(hung(west, 'axes', ON_POST), M, -3.1, TAVERN_LOFT.top + 1.5);
  // (the pottery from a stream of its own: what's built after it, the herbs, stays put however the shelves fill)
  const potter = mulberry(733), pottery = potteryOn(back);
  plateShelf(hung(back, 'plate shelf'), pottery, M, -2.3, 1.45, 1.4, potter);
  plateShelf(hung(back, 'plate shelf'), pottery, M, -2.3, 2.0, 1.4, potter);
  // (between the wall's posts at 2.7 and 5.3: at 3.0 its board ran through the first, from play)
  plateShelf(hung(back, 'plate shelf'), pottery, M, 4.0, 1.95, 1.6, potter);
  keepPotteryApart(pottery);
  // (dried herbs from the beams)
  // (over the bar alone: over the long table they hung before the sign)
  // (five, the last 0.4 m short of the east wall's lantern: a sixth hung in its frame as the player saw it)
  // (from a rail hung over it now the ceiling's a storey up)
  box(g, 0.09, 0.1, 3.4, barX - 0.75, HERBS, -1.3, M.timber);
  for (const z of [-2.8, 0.2]) box(g, 0.03, TAVERN_LOFT.top - 0.2 - HERBS, 0.03, barX - 0.75, HERBS + 0.1, z, M.iron);
  herbs(g, barX - 0.75, HERBS, -2.2, 5);
  // (a pair of antlers over the west wall, and sacks of grain)
  // (a lantern either side of the door, on the front wall: they hung on the side walls over the barrels by the door
  // and the party board, their light a metre out from those walls, behind the barrels' faces to the room and the bar's
  // end, which stood near black, #958 and #1003. Each light stays in the room as the front wall is cut away, moved onto
  // the room's group as every wall lantern's is: `finish`)
  const front = onWall(g, id, 'front');
  for (const x of [-DOOR_LANTERNS, DOOR_LANTERNS]) lantern(hung(front, 'lantern by the door'), M, x, 2.4, 0, 0, 1);
  // (under the ridge beam and hung from it, as the house of records' is: at 0.4 off it, the beam ran through its wheel)
  // (from the upper floor's joists, its light under its wheel: over it, it burnt a white patch on them)
  const wheel = chandelier(g, M, 0.35, 2.84, 1.05, TAVERN_LOFT.top - 0.24);
  wheel.intensity = CHANDELIER_LIGHT;
  wheel.position.y = TAVERN_LOFT.top - 0.8;
  carpet(g, M, 0.2, 2.2, 2.0, 1.4, DYES.door, 77);
  // (one lost page behind the bar while the hunt shows it: world/parchments.ts)
  buildRoomParchment(g, 'tavern', 1.8, -1.4);
  // (its keeper behind the bar, his cask, his mugs and his ale, in this piece as it's finished, and the room finished
  // in the next: world/roomLives/tavern.ts, `finishSteps` in world/roomFinish.ts)
  const cloths = new Cloths(M), pictures = new Pictures(M);
  fillHall(b, cloths, pictures, { x: barX - 0.75, y: HERBS }, { x: lx, z: lz, top: TOP });
  // (last: what stands in the room before it is the lower floor's)
  const { relief, camera } = buildTavernLoft(b, high, T, cloths, pictures);
  // (what stands in the hall, the shelves behind the bar among it, keeps nobody off the floor over it)
  for (const o of b.obstacles) if (o.h < TAVERN_LOFT.top) o.aloft ??= false;
  return built(id, b, { look: tavernLook(), relief, camera }, { shelved, finch });
}

/** Bread and orchard fruit on the long table, inside the strip left clear for returning mugs. */
function supper(g: Node, M: Mats, x: number, z: number): void {
  const tray = new Node();
  tray.position.set(x, TOP, z);
  tray.rotation.y = -0.35;
  g.add(tray);
  TOP_THINGS.push({ x, z, room: 0.25 });
  part(tray, turned([[0.119, 0], [0.128, 0], [0.17, 0.022], [0.172, 0.027],
    [0.165, 0.031], [0.13, 0.011], [0, 0.011]], 40), M.pewter);
  part(tray, shapes.torus(0.17, 0.003, 5, 40), M.brass, [0, 0.028, 0], [Math.PI / 2, 0, 0]);
  bread(tray);
  fruit(tray, M, 'apple', 0.082, 0.07, 0.045, -0.052, '#b9a23a', '#a02a1c', 0.2);
  fruit(tray, M, 'apple', 0.079, 0.072, 0.044, 0.047, '#a8a23c', '#b0361e', -0.22);
}

/** The party board's notices: a call to arms, and how to raise or join a party. */
function drawPartyBoard(cx: CanvasRenderingContext2D, w: number, h: number): void {
  cx.fillStyle = '#4a3020'; cx.fillRect(0, 0, w, h);
  const notice = (x: number, y: number, nw: number, nh: number, turn: number, title: string, lines: string[], seed: number) => {
    cx.save();
    cx.translate(x, y); cx.rotate(turn);
    cx.save(); cx.translate(-nw / 2, -nh / 2);
    parchment(cx, nw, nh, seed);
    cx.restore();
    cx.fillStyle = '#3a200c'; cx.textAlign = 'center'; cx.textBaseline = 'top';
    cx.font = `700 ${Math.round(nw * 0.11)}px ${DISPLAY}`;
    cx.fillText(title, 0, -nh / 2 + nh * 0.08, nw * 0.9);
    cx.font = `500 ${Math.round(nw * 0.085)}px ${BODY}`;
    lines.forEach((l, i) => cx.fillText(l, 0, -nh / 2 + nh * 0.3 + i * nw * 0.11, nw * 0.88));
    cx.fillStyle = '#7a1a10';
    cx.beginPath(); cx.arc(0, -nh / 2 + 10, 8, 0, Math.PI * 2); cx.fill();
    cx.restore();
  };
  notice(w * 0.5, h * 0.3, w * 0.8, h * 0.42, -0.03, 'Companions Wanted', ['Raise a party here', 'and share its code,', 'or join a friend\'s.'], 21);
  notice(w * 0.3, h * 0.74, w * 0.46, h * 0.36, 0.06, 'Up to Four', ['Fall together,', 'rise together.'], 22);
  notice(w * 0.74, h * 0.76, w * 0.42, h * 0.32, -0.08, 'Spoils', ['Each keeps', 'their own.'], 23);
}
