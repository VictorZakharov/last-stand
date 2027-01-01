// Seats stood on a level floor in Node, one of each kind met in play, and nothing else of the arena: enough for the
// game's own `Player` to walk to one, sit and get up (`lab sitmotions`).

/** Each kind of seat: its top's height, how far its top runs either way and across (m), and the room it's in. Heights
 *  are the places' own: the lowest stool, the campfire's bench, the forest's logs and the crypt's highest column. */
export const SEAT_KINDS = {
  lowbench: { top: 0.49, half: 0.95, across: 0.5, round: true, sit: 0.03 },
  bench: { top: 0.6, half: 0.95, across: 0.6, round: true, sit: 0.03 },
  log: { top: 0.76, half: 1.5, across: 0.76, round: true, sit: 0.22 },
  column: { top: 0.86, half: 1.2, across: 0.88, round: true, sit: 0.2 },
  stone: { top: 0.55, half: 0, across: 0.6 },
  stool: { top: 0.47, half: 0, across: 0.36 },
  tavern: { top: 0.47, half: 0, across: 0.36, room: 'tavern' },
  barstool: { top: 0.66, half: 0, across: 0.36, room: 'tavern' },
  tavernbench: { top: 0.47, half: 0.8, across: 0.32, sit: 0.03, room: 'tavern' },
  bed: { bed: true },
  armchair: { top: 0.48, half: 0, across: 0.5, armchair: true },
  chesschair: { top: 0.46, half: 0, across: 0.42, highBacked: true },
  homechair: { top: 0.46, half: 0, across: 0.42, highBacked: true, from: 0.91 },
  fire: { ground: true, across: 1.2 },
};

/** how far the level floor runs from its middle (m) */
const FLOOR = 4;
/** how far off the wall is (m) */
const FAR = 30;
/** An arena's wall with none of it near: what the game asks of `Wall` (world/wall.ts), held by `seatStage.test.mjs`. */
export const FAR_WALL = {
  near: FAR,
  most: FAR,
  reachAt: () => FAR,
  rimAt: () => FAR,
  roomOut: () => FAR,
  keepIn: () => undefined,
  standsIn: () => true,
  standsOnWay: () => true,
  swing: () => undefined,
  divided: () => false,
  faceAhead: () => false,
  cast: () => false,
};
/** how far apart a long seat's circles stand (m) */
const CIRCLES_APART = 0.3;

/** A bed, sat on at its long edge, its rails open to the floor under them, its headboard along +x. */
function bedOf(Mesh, shapes) {
  const mesh = new Mesh(shapes.box(2.1, 0.28, 1.04));
  mesh.name = 'flat';
  mesh.position.y = 0.36;
  mesh.updateMatrixWorld(true);
  const circles = [-0.7, 0, 0.7].map((x) => ({ x, z: 0, r: 0.52, h: 0.5 }));
  return {
    ax: 0, az: 0, bx: 0, bz: 0, sit: 0.32, near: 0.21, bed: 0.5, faces: { x: 0, z: 1 },
    circles, meshes: [mesh], outline: [],
  };
}

/** The library's armchair's arms, either side of who sits in it (src/world/houses/library.ts), their tops 70 cm up. */
function armsOf(Mesh, shapes) {
  return [-0.46, 0.46].map((x) => {
    const arm = new Mesh(shapes.box(0.14, 0.36, 0.64));
    arm.name = 'flat';
    arm.position.set(x, 0.52, -0.03);
    arm.updateMatrixWorld(true);
    return arm;
  });
}

/** the chessboard's table before its chair: how far ahead of it, its foot's circle, and its top's height (m) */
const CHESS_TABLE = { ahead: 0.67, r: 0.425, h: 0.76 };

/** A chessboard's chair with its high back (src/world/chessFurniture.ts), drawn out by its rail from its open side,
 *  and its table's foot, its second circle there too. */
function chessChairOf({ Mesh, Node }, shapes, seats, { top, from = 0.77 }) {
  const slide = new Node(), rail = 1.137;
  const cushion = new Mesh(shapes.box(0.464, 0.045, 0.406));
  cushion.name = 'flat';
  cushion.position.set(0, top - 0.0225, 0.01);
  // (as wide and as thick as its rail)
  const back = new Mesh(shapes.box(0.5, rail - 0.4, 0.06));
  back.name = 'flat';
  back.position.set(0, (rail + 0.4) / 2, -0.22);
  slide.add(cushion, back);
  slide.updateMatrixWorld(true);
  const seat = seats.chairSeat({ x: 0, z: 0, r: 0.3, h: rail }, 0, -0.014, 0, [cushion], [{ root: back }]);
  seat.entry = { x: from, z: 0, slide, rail, knobs: { across: 0.204, high: 0.045 } };
  seat.circles.push({ x: 0, z: CHESS_TABLE.ahead, r: CHESS_TABLE.r, h: CHESS_TABLE.h });
  return seat;
}

/** Seat `kind` in the middle of the floor, its long way along x. */
function seatOf(api, shapes, seats, kind) {
  const { Mesh } = api;
  const { top, half, across, round, ground, sit, bed, armchair, highBacked } = SEAT_KINDS[kind];
  const r = across / 2;
  if (highBacked) return chessChairOf(api, shapes, seats, SEAT_KINDS[kind]);
  if (bed) return bedOf(Mesh, shapes);
  if (ground) return seats.fireSeat({ x: 0, z: 0, r, h: 0.4 }, []);
  const long = Math.max(half * 2, across);
  const shape = round ? shapes.cylinder(r, r, long, 24).rotateZ(Math.PI / 2) : shapes.box(long, 0.08, across);
  const mesh = new Mesh(shape);
  mesh.name = round ? 'round' : 'flat';
  mesh.position.y = round ? top - r : top - 0.04;
  mesh.updateMatrixWorld(true);
  if (armchair) {
    const outline = armsOf(Mesh, shapes).map((root) => ({ root }));
    return seats.chairSeat({ x: 0, z: 0, r: 0.42, h: 0.9 }, 0, -0.06, -0.2, [mesh], outline);
  }
  if (!half) return seats.stoolSeat(0, 0, r, [mesh], []);
  const count = Math.ceil(half * 2 / CIRCLES_APART);
  const circles = Array.from({ length: count + 1 }, (_, k) => ({ x: -half + k * half * 2 / count, z: 0, r, h: top }));
  return seats.lengthSeat(0, 0, 0, half - 0.25, sit, circles, [mesh], []);
}

/** The floor with seat `kind` on it shown as the arena: `G.arena`, and the seat. */
export async function stageSeat(load, kind) {
  const api = await load('/src/engine/api/index.ts');
  const shapes = await load('/src/engine/api/shapes/index.ts');
  const seats = await load('/src/world/seats.ts');
  const { G } = await load('/src/state.ts');
  const { groundHeight, setRelief, tubesRelief } = await load('/src/world/ground.ts');
  // (level: the arena's own floor has a dais in its middle, and he stood 35 cm over the seats and the floor they stand
  // on, so nothing he held ever met either)
  setRelief({ ...tubesRelief([], FLOOR), dais: false });
  if (groundHeight(0, 0) !== 0) throw new Error(`the seats' floor is ${groundHeight(0, 0)} m high`);
  const seat = seatOf(api, shapes, seats, kind);
  const { room = null } = SEAT_KINDS[kind];
  G.arena = {
    room, roomOf: () => null, place: 'village', hallShown: false, rooms: {},
    obstacles: [...seat.circles], seats: [seat],
    wall: FAR_WALL, props: [], propsRev: 0,
  };
  G.enemies = [];
  return seat;
}
