// The tavern's room, the Ember & Oak (data/houses/tavern.ts: its cottage, its size, what's used in it): the hearth, the
// bar with its shelves of bottles and kegs, the party's round table with the village's map on it and the party board.
// Built of the rooms' kit (world/rooms.ts) and found by world/houses.ts with every other house's room in this folder.
import { LitMaterial, Mesh, Node, Outline, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HOUSES, type RoomId } from '../../data/houses';
import { boards, pbrMaterialMaps, wood } from '../../core/textures';
import {
  banner, barrel, begin, bench, BENCH_SAT, BODY, box, CANDLE, chandelier, CHANDELIER_DROP, DISPLAY, drum, finish,
  framed, hearth, heldCandle, keepApart, lantern, LANTERN, type Mats, onWall, parchment, RIDGE_UNDER, ROOM_LOOK, type Room, rug, sign, stool, stoolSeatOf, table, tankard,
  writing,
} from '../rooms';
import { keepPotteryApart, plateShelf, potteryOn } from '../potShelf';
import { bottles, herbs, mantel, oldBottleDraws } from '../tavernDressing';
import { barCounter } from '../tavernBar';
import { lengthSeat } from '../seats';
import { mulberry } from '../../util';
import { keeperTalk, tavernKeeper } from '../tavernKeeper';
import { TOP_THINGS } from '../tavernTables';
import { buildChessTable, takenSpots } from '../chessTable';
import { BAR_STOOL_HIGH, BAR_STOOL_RUNG, BAR_STOOL_X, BAR_STOOLS } from '../../data/tavern';
import { buildRoomParchment } from '../parchments';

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
const CHESS_WHITE = 0.6, CHESS_STOOL = 0.75, CHESS_CANDLE = 0.32, CHESS_BOARD_ROOM = 0.34, CHESS_TAKEN_ROOM = 0.07;
/** the top of the hearth's mantel shelf (m: `hearth` in rooms.ts, its opening's 1.0 high, 0.35 over it, 0.1 thick) */
const MANTEL_TOP = 1.45;

/** the tavern's light: as every room's, its sky's share fuller, as the library's is (at the rooms' own, the
 *  walls, the floor and the corners stood near black round the bar's lit shelves, from play, #958: "too dark and
 *  difficult to see inside, especially on screens with lower brightness"). Strengths alone: nothing compiles. */
const tavernLook = (): typeof ROOM_LOOK =>
  ({ ...ROOM_LOOK, hemi: { sky: 0x9ca3b5, ground: 0x62412d, intensity: 0.95 }, envIntensity: 0.18 });
// (made as the room is built, never as this module loads: world/rooms.ts may not have made `ROOM_LOOK` yet then)
// Carry more of the warmth along the serving ledge. The old lights fell behind the counter front.
const BAR_LIGHT = { ...LANTERN, intensity: 11, out: 1.76, color: 0xffc179 };
const CHANDELIER_LIGHT = 34;
/** where the two lanterns either side of the door hang on the front wall (m off its middle: outside its windows, at
 *  2.97 ± 0.45), before the barrels by the door and the bar's end, which faced away from every light (#958, #1003) */
const DOOR_LANTERNS = 3.8;

/** The tavern: the hearth in the back wall, the bar down the east wall with its shelves of bottles and kegs, the party's
 *  round table by the hearth with its map, a long table and benches, barrels by the door, the party board beside it. */
export function build(group: Node): Room {
  const id: RoomId = 'tavern', b = begin(id, group, 4711), { g, M, obstacles, rng } = b;
  const [hx, hz] = HOUSES[id].half, high = HOUSES[id].high;
  // (its tables and seats in a wood of their own: in the floor's dark oak they read as one with it, from play, "tables
  // should stand out from the floor"; a ruddy rim and legs nearly black, a pale top worn by the tankards, its grain
  // finer: the oak's and the floor's maps and programs, other colours and repeats)
  const legs = new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), color: 0x1c100a });
  const rim = new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), color: 0xa8461a });
  const worn = new LitMaterial({ ...pbrMaterialMaps(boards(), [1, 2], 0.5), color: 0xfff0d8, roughness: 0.6 });
  const T: Mats = { ...M, oak: rim, timber: legs };
  // (the chess table's top a wood of its own, a fine grain and a faint relief: in the boards' and the rim's, a texel a
  // centimetre and more seen from a seat, its grain stood in steps that shimmered as the view moved, "textures
  // z-fighting", Victor's review)
  const chessTop = new LitMaterial({ ...pbrMaterialMaps(wood(), 3, 0.35), color: 0xffe2bc, roughness: 0.6 });
  /** a table in the tavern's wood: its top a hair over the rim, at the height the cups stand */
  const inn = (x: number, z: number, w: number, d: number, round = false, top = worn): void => {
    table(g, T, x, z, w, d, obstacles, TOP - WORN, round);
    if (round) drum(g, w / 2 - 0.05, w / 2 - 0.05, WORN, x, TOP - WORN, z, top, 24).castShadow = false;
    else box(g, w - 0.08, WORN, d - 0.08, x, TOP - WORN, z, top).castShadow = false;
  };
  hearth(g, M, new Vec3(0.6, 0, -hz), 0, high, b.updaters, obstacles);
  // (tankards and a pot on the mantel)
  // (on its top at 1.45, jugs, tankards and candles: five tankards alike stood a centimetre over it)
  mantel(g, M, 0.6, MANTEL_TOP, -hz + 0.8);
  // --- the bar: a counter down the east wall, a shelf of bottles behind it, kegs on a rack ---
  const barX = hx - 1.3, barFrom = -hz + 0.9, barTo = 1.0;
  // (framed and fielded, a thick top with its nosing, a brass foot rail: world/tavernBar.ts)
  barCounter(g, M, barX, barFrom, barTo, { worn, rim });
  for (let z = barFrom + 0.3; z < barTo - 0.2; z += 0.8) obstacles.push({ x: barX, z, r: 0.42, h: 1.07 });
  obstacles.push({ x: barX, z: barTo - 0.2, r: 0.42, h: 1.07 });
  // (the keeper's place clear: his cask stands at his left, his mug slides across before him)
  for (const [z, metal] of [[-1.9, false], [-1.4, true], [0.25, false], [0.6, false]] as const) tankard(g, M, barX - 0.1, 1.07, z, metal);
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
  for (const y of [1.35, 1.85]) {
    box(east, 2.6, 0.05, 0.3, -1.0, y - 0.05, 0.15, M.oak);
    for (const sx of [-1, 1]) box(east, 0.04, 0.12, 0.24, -1.0 + sx * 1.2, y - 0.17, 0.12, M.iron);
  }
  // (every form of bottle, from a stream of their own: one shape in five tints, they read as one bottle copied)
  oldBottleDraws(rng);
  // (where each stands in the room, for the keeper to wipe the real ones)
  const shelved = bottles(east, [1.35, 1.85], -2.25, 0.25, 0.15).standing
    .map((one) => ({ ...one, at: g.worldToLocal(east.localToWorld(one.at.clone())) }));
  // (kegs on a rack behind the bar, at its far end)
  // (a quarter metre further into the corner than first built: drawing in the mug at the back counter's end, the
  // keeper's hand went 14 cm into the nearer keg, Kenneth's round 8, `lab tavern`)
  box(g, 0.7, 0.4, 1.5, hx - 0.4, 0, -hz + 0.85, M.timber);
  for (const z of [-hz + 0.45, -hz + 1.2]) barrel(g, M, hx - 0.4, 0.4, z, true, Math.PI / 2);
  // (round its barrels' ends and bellies with his arm's swing: at 0.6, walking past its end behind the bar the
  // keeper's hand went 18 cm into a barrel, Kenneth's round 8, `lab tavern`)
  obstacles.push({ x: hx - 0.4, z: -hz + 0.85, r: 0.8, h: 1.0 });
  // (lanterns over the bar)
  lantern(east, M, -2.6, 2.6, 0, 0, 1, BAR_LIGHT);
  lantern(east, M, 0.6, 2.6, 0, 0, 1, BAR_LIGHT);
  // --- the party's round table by the hearth, a map spread on it, stools round ---
  const [px, pz] = [-hx + 2.2, -hz + 2.4];
  inn(px, pz, 1.5, 1.5, true);
  const map = writing(M, 512, 384, 0.9, 0.66);
  map.mesh.rotation.set(-Math.PI / 2, 0, 0.2);
  map.mesh.position.set(px, 0.765, pz);
  g.add(map.mesh);
  map.write((cx, w, h) => drawMap(cx, w, h));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.4;
    const [sx, sz] = [px + Math.cos(a) * 1.05, pz + Math.sin(a) * 1.05];
    b.seats.push(stoolSeatOf(stool(g, T, sx, sz), sx, sz));
  }
  // (off the map, its dish clear of its edge by 4 cm: at 0.45, -0.3 the dish stood 1.6 cm over its edge, half on it)
  heldCandle(g, M, px + PARTY_CANDLE[0], TOP, pz + PARTY_CANDLE[1], 0.18, CANDLE, 2.4);
  tankard(g, M, px - 0.5, 0.76, pz + 0.2);
  tankard(g, M, px - 0.2, 0.76, pz - 0.5, true);
  // (what stands on the tables, kept off by a mug a hero puts down: world/tavernTables.ts)
  TOP_THINGS.length = 0;
  TOP_THINGS.push({ x: px + PARTY_CANDLE[0], z: pz + PARTY_CANDLE[1], room: HELD_CANDLE_ROOM }, { x: px - 0.5, z: pz + 0.2 }, { x: px - 0.2, z: pz - 0.5 });
  // --- a long table with benches, west by the front ---
  const [lx, lz] = [-hx + 1.6, 1.4];
  inn(lx, lz, 0.9, 2.2);
  for (const sx of [-1, 1]) {
    const seat = bench(g, T, lx + sx * 0.75, lz, 2.0, Math.PI / 2), o = { x: lx + sx * 0.75, z: lz, r: 0.2, h: 0.45 };
    obstacles.push(o);
    // (along its length, its ends' legs left out)
    b.seats.push(lengthSeat(o.x, o.z, Math.PI / 2, BENCH_SAT, 0.02, [o], [seat.top], [{ root: seat.group }]));
  }
  heldCandle(g, M, lx, TOP, lz - 0.2, 0.2, CANDLE, -0.4);
  supper(g, M, lx, lz + 0.44);
  for (const [dx, dz] of [[-0.25, 0.6], [0.2, -0.7], [0.25, 0.3]]) tankard(g, M, lx + dx, 0.76, lz + dz, dz < 0);
  TOP_THINGS.push({ x: lx, z: lz - 0.2, room: HELD_CANDLE_ROOM }, ...[[-0.25, 0.6], [0.2, -0.7], [0.25, 0.3]].map(([dx, dz]) => ({ x: lx + dx, z: lz + dz })));
  // --- a small table in the middle, a chessboard on it (world/chessTable.ts) ---
  inn(0.3, -0.2, 0.9, 0.9, true, chessTop);
  const smallTable = obstacles[obstacles.length - 1];
  // (white's stool, black's across the board from it, and one for whoever watches)
  const stools = [CHESS_WHITE, CHESS_WHITE + Math.PI, 2.2].map((a) => {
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
  buildChessTable(g, 0.3, -0.2, TOP, CHESS_WHITE, { w: stools[0], b: stools[1] }, b.updaters);
  // (its candle off to the board's side, its loop along the table's edge: in the middle it stood on the board. By its
  // a-file, white's left: by the h-file it stood between the two places Kenneth circled for the pieces taken, "when you
  // eat a piece, have it placed on the side of the board, see orange circles", where each side's catch stands now)
  const candleAt = CHESS_WHITE + Math.PI / 2;
  const [cx, cz] = [0.3 + Math.cos(candleAt) * CHESS_CANDLE, -0.2 + Math.sin(candleAt) * CHESS_CANDLE];
  // (finer than the room's, seen a foot off from the stools, its light higher over it: "cup need better work/more
  // detail", Kenneth's of it)
  heldCandle(g, M, cx, TOP, cz, 0.16, { ...CANDLE, color: 0xffc683, intensity: 2.5 }, -CHESS_WHITE, true);
  TOP_THINGS.push({ x: cx, z: cz, room: HELD_CANDLE_ROOM }, { x: 0.3, z: -0.2, room: CHESS_BOARD_ROOM },
    ...takenSpots().map((at) => ({ ...at, room: CHESS_TAKEN_ROOM })));
  // --- barrels by the door, the party board beside it ---
  barrel(g, M, -hx + 0.5, 0, hz - 0.5);
  barrel(g, M, -hx + 1.15, 0, hz - 0.45);
  barrel(g, M, -hx + 0.75, 0.8, hz - 0.5, false, 0.4);
  obstacles.push({ x: -hx + 0.8, z: hz - 0.5, r: 0.7, h: 1.6 });
  barrel(g, M, hx - 0.45, 0, hz - 0.5);
  obstacles.push({ x: hx - 0.45, z: hz - 0.5, r: 0.35, h: 0.8 });
  const board = writing(M, 512, 640, 0.9, 1.12);
  framed(east, M, board, hz - 1.7, 1.6, 0.9, 1.12);
  board.write((cx, w, h) => drawPartyBoard(cx, w, h));
  const west = onWall(g, id, 'west');
  lantern(west, M, -0.6, 2.4, 0, 0, 1);
  banner(west, M, 2.9, high - 0.35, [0.36, 0.18, 0.04], rng, 0.7);
  const tavernSign = new Node();
  tavernSign.name = 'tavern-sign';
  west.add(tavernSign);
  // (at 1.0 its backing ran through the ridge beam at 0; at 1.4 its nearest edge, 0.22, clears the beam's 0.13)
  sign(tavernSign, M, 1.4, 2.55, 'THE EMBER & OAK', 'Hearth, ale and good company');
  // (marked once it's built: `keepApart` marks the meshes there as it's called, and called first it marked none)
  keepApart(tavernSign, true);
  // (the back wall: crossed axes and a shield beside the hearth, a shelf of plates and jugs the other side)
  const back = onWall(g, id, 'back');
  crossedAxes(back, M, -2.6, 2.0);
  // (the pottery from a stream of its own: what's built after it, the herbs, stays put however the shelves fill)
  const potter = mulberry(733), pottery = potteryOn(back);
  plateShelf(back, pottery, M, -4.3, 1.75, 1.4, potter);
  plateShelf(back, pottery, M, -4.3, 2.35, 1.4, potter);
  // (between the wall's posts at 2.7 and 5.3: at 3.0 its board ran through the first, from play)
  plateShelf(back, pottery, M, 4.0, 1.95, 1.6, potter);
  keepPotteryApart(pottery);
  // (dried herbs from the beams)
  // (over the bar alone: over the long table they hung before the sign)
  // (five, the last 0.4 m short of the east wall's lantern: a sixth hung in its frame as the player saw it)
  herbs(g, barX - 0.75, high - 0.26, -2.2, 5);
  // (a pair of antlers over the west wall, and sacks of grain)
  // (a lantern either side of the door, on the front wall: they hung on the side walls over the barrels by the door
  // and the party board, their light a metre out from those walls, behind the barrels' faces to the room and the bar's
  // end, which stood near black, #958 and #1003. Each light stays in the room as the front wall is cut away, moved onto
  // the room's group as every wall lantern's is: `finish`)
  const front = onWall(g, id, 'front');
  for (const x of [-DOOR_LANTERNS, DOOR_LANTERNS]) lantern(front, M, x, 2.4, 0, 0, 1);
  // (under the ridge beam and hung from it, as the house of records' is: at 0.4 off it, the beam ran through its wheel)
  chandelier(g, M, -0.4, high - CHANDELIER_DROP, 0.05, high - RIDGE_UNDER).intensity = CHANDELIER_LIGHT;
  rug(g, M, 0.2, 2.2, 2.0, 1.4, ['#3a2414', '#a07030', '#5a1a14'], 77);
  // (its keeper behind the bar, his cask, his mugs and his ale: world/tavernKeeper.ts)
  const keep = tavernKeeper(b, () => keeperTalk.talking, shelved);
  // (one lost page behind the bar while the hunt shows it: world/parchments.ts)
  buildRoomParchment(g, 'tavern', 1.8, -1.4);
  return finish(id, b, {
    look: tavernLook(),
    *seatFolk() { yield* keep.seatSteps(); },
    keeper: keep.keeper, serveAle: keep.serve, always: keep.always, tavern: () => keep,
  });
}

/** Bread and orchard fruit on the long table, inside the strip left clear for returning mugs. */
function supper(g: Node, M: Mats, x: number, z: number): void {
  const tray = new Node();
  tray.position.set(x, TOP, z);
  tray.rotation.y = -0.35;
  g.add(tray);
  TOP_THINGS.push({ x, z, room: 0.25 });
  drum(tray, 0.174, 0.146, 0.019, 0, 0, 0, M.pewter, 24);
  const lip = new Mesh(shapes.torus(0.17, 0.006, 5, 24).rotateX(Math.PI / 2), M.brass);
  lip.position.y = 0.019;
  tray.add(lip);
  const crust = new LitMaterial({ color: 0xcb7936, roughness: 0.93 });
  const fruit = new LitMaterial({ color: 0xa52418, roughness: 0.41 });
  const bun = new Mesh(shapes.sphere(1, 16, 10), crust);
  bun.scale.set(0.069, 0.055, 0.115);
  bun.position.set(-0.056, 0.066, 0);
  tray.add(bun);
  for (const dz of [-0.048, 0, 0.048]) {
    const score = new Mesh(shapes.sphere(1, 10, 6), M.wax);
    score.scale.set(0.047, 0.009, 0.009);
    score.position.set(-0.056, 0.116 - Math.abs(dz) * 0.12, dz);
    score.rotation.y = -0.24;
    tray.add(score);
  }
  for (const dz of [-0.052, 0.047]) {
    const apple = new Mesh(shapes.sphere(0.045, 12, 8), fruit);
    apple.position.set(0.071, 0.06, dz);
    apple.scale.y = 0.91;
    tray.add(apple);
    drum(tray, 0.002, 0.003, 0.016, 0.071, 0.098, dz, M.timber, 5);
  }
}

/** The map spread on the party's table: the village, its two ways out, the roads, inked on parchment. */
function drawMap(cx: CanvasRenderingContext2D, w: number, h: number): void {
  parchment(cx, w, h, 13);
  cx.strokeStyle = '#4a2a10'; cx.lineWidth = 4; cx.strokeRect(12, 12, w - 24, h - 24);
  cx.strokeStyle = '#6a3a14'; cx.lineWidth = 3;
  cx.beginPath(); cx.ellipse(w / 2, h / 2, w * 0.3, h * 0.32, 0.2, 0, Math.PI * 2); cx.stroke();
  cx.setLineDash([10, 8]);
  cx.beginPath(); cx.moveTo(w / 2, h / 2); cx.quadraticCurveTo(w * 0.7, h * 0.35, w * 0.86, h * 0.2); cx.stroke();
  cx.beginPath(); cx.moveTo(w / 2, h / 2); cx.quadraticCurveTo(w * 0.3, h * 0.62, w * 0.14, h * 0.8); cx.stroke();
  cx.setLineDash([]);
  cx.fillStyle = '#5a1a0a';
  cx.font = `700 26px ${DISPLAY}`;
  cx.textAlign = 'center';
  cx.fillText('Crypt', w * 0.84, h * 0.14);
  cx.fillText('Thornwood', w * 0.2, h * 0.9);
  // (the party's marks: a cross on each way out, a ring round the village)
  cx.lineWidth = 5;
  for (const [x, y] of [[w * 0.86, h * 0.2], [w * 0.14, h * 0.8]]) {
    cx.beginPath(); cx.moveTo(x - 12, y - 12); cx.lineTo(x + 12, y + 12); cx.moveTo(x + 12, y - 12); cx.lineTo(x - 12, y + 12); cx.stroke();
  }
  cx.fillStyle = '#3a200c';
  cx.beginPath(); cx.arc(w / 2, h / 2, 9, 0, Math.PI * 2); cx.fill();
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
