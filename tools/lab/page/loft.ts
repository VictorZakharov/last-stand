// `lab loft`: the player's house's loft as a player meets it (src/world/homeLoft.ts, data/houses/home.ts `LOFT`; from
// Kenneth: "Let's do a loft, but exterior has to reflect it too"). Read: the room's two floors (the relief: the loft's
// floor's height up there, the room's under it, each step a rise on both), its two curio spots on their furniture, the
// open floor Victor pointed at (between the round table and the stair, the back corner, under the loft before the
// window seat and behind the stash's chest: each a place a body stands with the walk planner's margin), the hero
// walking from the room up the stair onto the loft and along it, under the loft to the window seat and to the back
// corner, between the table and the stair, from the room to the loft and down again by the walk planner (where he
// ends and how high, his height off the floor under him on the way), walking off its front edge and its west edge,
// onto the stair's head from under the loft and off the stair's sides (each stopped short, never falling or climbing),
// and the camera over his shoulder in each stand (never in the loft's floor, over it from under it or under it from on
// it, never among the ceiling's beams while they're drawn, never in his head). Pictured: the cottage from the road by
// day and by night beside its neighbours, its front by day and its gable by night (the free camera), inside from the
// door, the stair, the hero standing in the loft, the bed, the room seen down from the loft's edge, and the floor
// under it (from the stair's side, from the stash's chest, from above). `--canary` flattens the floor, lifts the
// spots, pushes him off the edge as he walks at it, drops a circle on the window seat's rug, and puts the camera
// under the loft and among the beams, each of which must be found (`commands/loft.md`).
import { Raycaster, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { enterRoom } from '../../../src/game/rooms';
import { holdHour } from '../../../src/game/clock';
import { HOUSES } from '../../../src/data/houses';
import { ownCutNow } from './roomFrame';
import { DISPLAY_SPOTS, HOME_TABLE, SPOT_IDS } from '../../../src/data/decor';
import { HOME_CHEST, HOME_CHEST_BOX, LOFT } from '../../../src/data/houses/home';
import { COTTAGES, type Cottage } from '../../../src/data/village';
import { cottageHigh } from '../../../src/world/villagePlan';
import { groundHeight, onStorey, reliefNow, setAloft, setRelief, standsAloft } from '../../../src/world/ground';
import { routing, stands as standsThere } from '../../../src/world/walkPath';
import { RIDGE_UNDER } from '../../../src/world/rooms';
import type { Obstacle } from '../../../src/types';
import { HERO_RADIUS } from '../../../src/data/balance';
import { putAway } from '../../../src/perf/consent';
import { cameraYaw, faceCamera, lookBy, settleCamera } from '../../../src/core/renderer';
import { loftSolids, STAIR_SIDE } from '../../../src/world/homeLoft';
import { stand, viewAs } from './houses';
import { loftFade } from './loftFade';
import { toVillage } from './village';
import { endFlight, flewFrom, flyTo, takeFlight, type Flown } from './perfFly';

/** `lab loft`'s options. */
export interface LoftOptions {
  canary: boolean;
}

/** What a part of the measure read: its lines and its problems. */
interface Read {
  lines: string[];
  problems: string[];
}

/** the frames a walk is given (at a walk's pace, 3 m and more), and one from one floor to the other by the stair */
const WALK = 240;
const LONG_WALK = 720;
/** how near the spot a walk to one must end (m: the walk slows over its last metre, and stops a stride short) */
const NEAR_SPOT = 0.45;
/** how near the floor under him his height must stay (m): the damped follow trails a step's rise by a frame or two */
const ON_FLOOR = 0.12;
/** how far the camera may move across the view in a frame against him, walking the stair (m): it jerked left and right
 *  up it, each step's edge taking the shoulder in and letting it out (from Victor's review of #1076, "also when walking
 *  up the stairs camera jerks left/right") */
const ACROSS_JERK = 0.05;
/** how far short of a keep-off's line he may stop (m, past his own radius) */
const SHORT_BY = 0.12;
/** the hour of the day and of the night the cottage is pictured at */
const HOURS = { day: 13, night: 23 };
/** the cottage's index (data/houses/home.ts) */
const HOME_COTTAGE = HOUSES.home.cottage!;
/** how much taller than the tallest other cottage its ridge must stand (m) */
const TALLER_BY = 0.5;
/** how low the camera must stay while the ceiling's drawn (m: its ridge beam's underside, world/rooms.ts; over it,
 *  a beam came between it and him and cut his head off, Victor's review) */
const UNDER_BEAMS = HOUSES.home.high - RIDGE_UNDER;
/** the loft's floor's underside, its joists' (m: world/homeLoft.ts
 * `FLOOR`), which the camera under it must stay under */
const UNDERSIDE = LOFT.top - 0.06 - 0.18;
/** how near the camera may come to the middle of his head over the shoulder (m: a head's half and a hand) */
const HEAD_CLEAR = 0.3;
/** how far under the top of his model his head's middle is (m) */
const HEAD_UNDER = 0.12;
/** how near a spot's height the furniture under it must be (m: `lab decor`'s `UNDER`) */
const SPOT_ON = 0.004;
/** how far the mouse is moved down to look down from the loft's edge (px: about 35 degrees) */
const LOOK_DOWN = 260;
/** how far the mouse is moved down to look at the bed (px) */
const LOOK_AT_BED = 120;

const [HX, HZ] = HOUSES.home.half;
const { top: TOP, front: FRONT } = LOFT;
const { x0: X0, x1: X1, foot: FOOT } = LOFT.stair;
const RISE = TOP / LOFT.stair.steps;
const RUN = (FOOT - FRONT) / LOFT.stair.steps;
const KEPT = HERO_RADIUS - SHORT_BY;
/** the middle of the stair across */
const STAIR_X = (X0 + X1) / 2;
/** where he stands on the loft before its front */
const ON_LOFT = FRONT - 0.6;
/** before the window seat under the loft, on its rug (the settle's footprint ends 0.48 off the back wall) */
const SEAT = [2.65, -2.38] as const;
/** the back corner west of the loft, by the open shelf */
const CORNER = [-3.3, -2.85] as const;
/** under the loft by the stair's head, east of the Homestead's chess board (chess/villagers.ts `TABLES.home`, its
 *  east chair at x -0.88): the stair's middle (-1.35, -2.3) was this spot until #1378 stood the board on it, and
 *  5 cm east of here till what stands by it was stood round as drawn (#1637: 6.9 cm off its circle, of 8 asked) */
const STAIR_HEAD_UNDER = [-1.05, -2.08] as const;
/** between the round table and the stair */
const TABLE_GAP = [(HOME_TABLE.x + HOME_TABLE.radius + X0) / 2, HOME_TABLE.z] as const;

/** A walk: its name, where he starts (on the loft's floor, `up`) and which way he faces, where he's sent (on a floor
 *  `toFloor` high), what must hold at its end, and whether he walks straight at it (`straight`: at an edge, as a
 *  walking key takes him, not round by the walk planner) and for how many frames. */
interface Walk {
  name: string;
  from: [number, number];
  up?: boolean;
  facing: number;
  to: [number, number];
  toFloor?: number;
  straight?: boolean;
  frames?: number;
  /** whether it walks the stair (the camera's jerks across the view read) */
  stair?: boolean;
  ends: (at: Vec3) => string | null;
}

/** Whether `at` stands on the loft's floor, or on the room's. */
const onLoft = (at: Vec3): boolean => Math.abs(at.y - TOP) < ON_FLOOR;
const onRoom = (at: Vec3): boolean => Math.abs(at.y) < ON_FLOOR;
/** Whether `at` ended near (x, z). */
const near = (at: Vec3, [x, z]: readonly [number, number]): boolean => Math.hypot(at.x - x, at.z - z) < NEAR_SPOT;

/** the walks, from the room up onto the loft and along it, and at each edge */
const WALKS: readonly Walk[] = [
  {
    name: 'up the stair from the room',
    from: [STAIR_X, FOOT + 0.9],
    facing: Math.PI,
    to: [STAIR_X, ON_LOFT],
    toFloor: TOP,
    stair: true,
    ends: at => (at.z < FRONT - 0.2 && onLoft(at) ? null : 'never came up onto the loft'),
  },
  {
    name: 'along the loft to its middle', from: [STAIR_X, ON_LOFT], up: true, facing: Math.PI / 2, to: [1.2, ON_LOFT],
    toFloor: TOP, ends: (at) => (at.x > 0.9 && onLoft(at) ? null : 'never came along the loft'),
  },
  {
    name: 'off the loft\'s front edge', from: [0.6, FRONT - 0.7], up: true, facing: 0, to: [0.6, 1.0], straight: true,
    ends: (at) => (at.z <= FRONT - KEPT && at.y > TOP - ON_FLOOR ? null : 'went over the edge'),
  },
  {
    name: 'off the loft\'s west edge', from: [X0 + 0.7, -2.4], up: true, facing: -Math.PI / 2, to: [-4.3, -2.4],
    straight: true, ends: (at) => (at.x >= X0 + KEPT && !onRoom(at) ? null : 'went over the edge'),
  },
  {
    name: 'under the loft to the window seat', from: [0.6, -0.4], facing: Math.PI, to: [...SEAT],
    ends: (at) => (near(at, SEAT) && onRoom(at) ? null : 'never came under the loft to the window seat'),
  },
  {
    name: 'under the loft to the back corner', from: [0.6, -0.4], facing: Math.PI, to: [...CORNER], frames: LONG_WALK,
    ends: (at) => (near(at, CORNER) && onRoom(at) ? null : 'never came to the back corner'),
  },
  {
    name: 'between the round table and the stair', from: [-2.6, 2.3], facing: Math.PI, to: [TABLE_GAP[0], -0.5],
    ends: (at) => (near(at, [TABLE_GAP[0], -0.5]) && onRoom(at) ? null : 'never came between the table and the stair'),
  },
  {
    name: "onto the stair's head from under the loft",
    from: [STAIR_X, -2.4],
    facing: 0,
    to: [STAIR_X, 0.5],
    straight: true,
    ends: at => (at.z <= FRONT - KEPT && onRoom(at) ? null : 'came up onto the stair from under it'),
  },
  {
    name: 'off the stair\'s west side', from: [STAIR_X, -0.2], facing: -Math.PI / 2, to: [-4.3, -0.2], straight: true,
    ends: (at) => (at.x >= X0 + KEPT ? null : 'came off the stair'),
  },
  {
    name: 'off the stair\'s east side', from: [STAIR_X, -0.2], facing: Math.PI / 2, to: [0.8, -0.2], straight: true,
    ends: (at) => (at.x <= X1 - KEPT ? null : 'came off the stair'),
  },
  {
    name: 'from the room to the loft by the planner', from: [1.4, 0.4], facing: Math.PI, to: [1.0, -2.0], toFloor: TOP,
    frames: LONG_WALK, ends: (at) => (near(at, [1.0, -2.0]) && onLoft(at) ? null : 'never came up to the loft'),
  },
  {
    name: 'from the loft to the window seat by the planner', from: [1.0, -2.0], up: true, facing: -Math.PI / 2,
    to: [...SEAT], frames: LONG_WALK, stair: true,
    ends: (at) => (near(at, SEAT) && onRoom(at) ? null : 'never came down and under the loft'),
  },
];

/** The open floor Victor pointed at, each where a body stands with the walk planner's margin (`stands`), on the
 *  room's floor. */
const OPEN: readonly { name: string; at: readonly [number, number] }[] = [
  { name: 'between the round table and the stair', at: TABLE_GAP },
  { name: 'in the back corner by the open shelf', at: CORNER },
  { name: 'under the loft before the window seat', at: SEAT },
  { name: 'under the loft behind the stash\'s chest', at: [0, -2.82] },
  { name: 'under the loft by the stair\'s head', at: STAIR_HEAD_UNDER },
];

/** The stands the camera is read at over his shoulder: where he stands (on the loft's floor, `up`) and which way he
 *  faces. */
const STANDS: readonly { name: string; at: [number, number]; up?: boolean; facing: number }[] = [
  { name: 'in the loft facing the bed', at: [1.2, ON_LOFT], up: true, facing: Math.PI / 2 },
  { name: 'in the loft facing the room', at: [1.2, ON_LOFT], up: true, facing: 0 },
  { name: 'in the loft by the back wall facing the room', at: [0.9, -2.85], up: true, facing: 0 },
  { name: 'in the loft facing the back wall', at: [1.2, ON_LOFT], up: true, facing: Math.PI },
  { name: 'in the loft at the stair\'s head facing the bed', at: [STAIR_X, -1.9], up: true, facing: Math.PI / 2 },
  { name: 'before the nook facing the door', at: [0.6, FRONT + 0.6], facing: 0 },
  { name: 'under the loft before the window seat facing it', at: [...SEAT], facing: Math.PI },
  { name: 'under the loft before the window seat facing the room', at: [...SEAT], facing: 0 },
  { name: 'under the loft behind the chest facing the stair', at: [0, -2.82], facing: -Math.PI / 2 },
  { name: 'on the stair facing up', at: [STAIR_X, 0.0], facing: Math.PI },
  { name: 'on the stair facing down', at: [STAIR_X, -0.8], facing: 0 },
];

/** A length (m) as the report says it, to the centimetre. */
const m = (value: number): string => value.toFixed(2);

/** What's wrong with the camera at `eye`, the room's sides cut away `cut`, him on the loft's floor (`up`) or under
 *  it: from on it, under its floor; from under it, in its floor (over it, what of it hides him thins: it's never cut
 *  away whole, world/homeLoft.ts `thinnedForHim`); among the ceiling's beams while they're drawn; or within
 *  `HEAD_CLEAR` of `head`'s middle. */
function cameraWrong(eye: Vec3, cut: readonly string[], head: Vec3 | null, up: boolean): string | null {
  const overLoft = eye.x > X0 && eye.x < HX && eye.z < FRONT && eye.z > -HZ;
  const where = `${m(eye.y)} m up at z ${m(eye.z)}`;
  if (up && overLoft && eye.y < TOP + 0.02) return `under the loft's floor (${where})`;
  const inFloor = eye.y > UNDERSIDE && eye.y < TOP + 0.02;
  if (!up && overLoft && inFloor) return `in the loft's floor from under it (${where})`;
  if (!cut.includes('ceiling') && eye.y > UNDER_BEAMS) return `among the ceiling's beams, drawn (${where})`;
  if (head && eye.distanceTo(head) < HEAD_CLEAR) return `in his head (${m(eye.distanceTo(head))} m from its middle)`;
  return null;
}

/** The hero stood at `at` facing `facing`, on the loft's floor (`up`) or the room's. */
async function standOn(lab: Lab, at: readonly [number, number], facing: number, up = false): Promise<void> {
  setAloft(up);
  await stand(lab, [at[0], at[1]], facing);
}

/** The loft's curio spots read against what's under them: a ray down at each one's middle meets furniture at its
 *  height (`lift` raises them all, the canary's fault). */
function loftSpots(lift: number): Read {
  const room = G.arena.shownGroup();
  room.updateMatrixWorld(true);
  const read: Read = { lines: [], problems: [] };
  for (const id of SPOT_IDS.filter((spot) => DISPLAY_SPOTS[spot].on === 'loft')) {
    const [x, y, z] = DISPLAY_SPOTS[id].at;
    const from = room.localToWorld(new Vec3(x, y + lift + 0.05, z));
    const hit = new Raycaster(from, new Vec3(0, -1, 0), 0, 1).intersectObject(room, true)[0];
    const under = hit ? room.worldToLocal(hit.point.clone()).y : -Infinity;
    const spotAt = (y + lift).toFixed(3);
    read.lines.push(`the spot ${id}: its furniture's top ${under.toFixed(3)} m up, the spot's ${spotAt}`);
    if (Math.abs(under - y - lift) > SPOT_ON) read.problems.push(`the spot ${id} stands off its furniture`);
  }
  if (!read.lines.length) read.problems.push('the house has no loft spots');
  return read;
}

/** The floor's heights at `points` (x, z). */
const heightsAt = (points: readonly (readonly [number, number])[]): number[] =>
  points.map(([x, z]) => groundHeight(x, z));

/** The floors' heights read against the loft's: up there, under it, before it, and at each step's middle on both. */
function floorRead(): Read {
  const problems: string[] = [];
  const loftAt: [number, number][] = [[0, -2.5], [3.5, -3.3], [X0 + 0.2, -3.4], [HX - 0.2, FRONT - 0.1]];
  const up = onStorey(true, () => heightsAt(loftAt));
  const under = onStorey(false, () => heightsAt(loftAt));
  const down = heightsAt([
    [0, 0],
    [0, FRONT + 0.15],
    [X0 - 0.3, -2.5],
    [X1 + 0.3, 0.5],
  ]);
  const stepsOn = (aloft: boolean): number[] =>
    onStorey(aloft, () =>
      Array.from({ length: LOFT.stair.steps }, (_, k) => groundHeight(STAIR_X, FOOT - (k + 0.5) * RUN))
    );
  const steps = stepsOn(false),
    stepsUp = stepsOn(true);
  if (up.some(h => Math.abs(h - TOP) > 1e-3))
    problems.push(`the loft's floor reads ${up.map(m)} where it's ${TOP}`);
  if (under.some(h => Math.abs(h) > 1e-3))
    problems.push(`the floor under the loft reads ${under.map(m)} where it's 0`);
  if (down.some(h => Math.abs(h) > 1e-3)) problems.push(`the room's floor reads ${down.map(m)} where it's 0`);
  [steps, stepsUp].forEach((list, floor) =>
    list.forEach((h, k) => {
      const should = (k + 1) * RISE;
      if (Math.abs(h - should) > 1e-3)
        problems.push(
          `step ${k + 1} reads ${m(h)} m where it's ${m(should)} (${floor ? 'from the loft' : 'from the room'})`
        );
    })
  );
  const line =
    `the floor: the loft's ${up.map(m).join(', ')}, under it ${under.map(m).join(', ')}, ` +
    `the room's ${down.map(m).join(', ')}, the steps ${steps.map(m).join(' ')}`;
  return { lines: [line], problems };
}

/** What stands nearest a body at (x, z) on the room's floor: how far off his skin (cm, under nought: into him), its
 *  circle and where. */
function nearestThing([x, z]: readonly [number, number]): string {
  let off = Infinity;
  let what = 'nothing';
  for (const thing of G.arena.obstacles) {
    if (thing.aloft || thing.h < 0.3) continue;
    const gap = Math.hypot(thing.x - x, thing.z - z) - thing.r - HERO_RADIUS;
    if (gap >= off) continue;
    off = gap;
    what = `a circle of ${m(thing.r)} m at ${m(thing.x)}, ${m(thing.z)}`;
  }
  return `${(off * 100).toFixed(1)} cm off ${what}`;
}

/** The open floor Victor pointed at, each place read as a body stands there with the walk planner's margin, on the
 *  room's floor (`blocked`: a circle dropped there first, the canary's fault). */
function openRead(blocked?: Obstacle): Read {
  const read: Read = { lines: [], problems: [] };
  if (blocked) G.arena.obstacles.push(blocked);
  try {
    for (const o of OPEN) {
      const open = standsThere(o.at[0], o.at[1], HERO_RADIUS, false);
      read.lines.push(
        `the open floor ${o.name} (${m(o.at[0])}, ${m(o.at[1])}): ${open ? 'a body stands there' : 'blocked'}`
      );
      if (!open)
        read.problems.push(
          `the open floor ${o.name} is blocked to a body with the walk planner's margin: ` + nearestThing(o.at)
        );
    }
  } finally {
    if (blocked) G.arena.obstacles.splice(G.arena.obstacles.indexOf(blocked), 1);
  }
  return read;
}

/** Walk `w`: where he ended, his height off the floor under him at its worst, and what's wrong (`pushOff`, the
 *  canary's fault: he's put out over the loft's front edge halfway, as a missing keep-off would let him walk). */
async function walked(lab: Lab, w: Walk, pushOff: boolean): Promise<Read> {
  await standOn(lab, w.from, w.facing, w.up);
  let off = 0;
  let worstAt = 0;
  // (the camera across the view against him, a frame to the next, while he's on the stair)
  let across: number | null = null, jerk = 0;
  const frames = w.frames ?? WALK;
  G.player.walkTo = new Vec3(w.to[0], w.toFloor ?? 0, w.to[1]);
  routing.on = !w.straight;
  try {
    for (let f = 0; f < frames; f++) {
      if (pushOff && f === frames / 2) {
        G.player.place(new Vec3(G.player.pos.x, G.player.obj.position.y, FRONT + 0.6), w.facing);
      }
      await lab.step(1);
      const p = G.player.obj.position;
      const gap = Math.abs(p.y - groundHeight(p.x, p.z));
      if (gap > off) {
        off = gap;
        worstAt = p.z;
      }
      const eye = G.camera.position, yaw = cameraYaw();
      const now = (eye.x - p.x) * Math.cos(yaw) - (eye.z - p.z) * Math.sin(yaw);
      const onStair = p.x > X0 && p.x < X1 && p.z > FRONT && p.z < FOOT;
      if (across !== null && w.stair && onStair) jerk = Math.max(jerk, Math.abs(now - across));
      across = now;
    }
  } finally {
    routing.on = true;
  }
  G.player.walkTo = null;
  await lab.step(20);
  const at = G.player.obj.position.clone();
  const problems: string[] = [];
  const wrong = w.ends(at);
  if (wrong) problems.push(`${w.name}: ${wrong} (at ${m(at.x)}, ${m(at.y)}, ${m(at.z)})`);
  const settledOff = Math.abs(at.y - groundHeight(at.x, at.z));
  if (settledOff > 0.02) problems.push(`${w.name}: stood ${m(settledOff)} m off the floor under him at its end`);
  if (w.stair && jerk > ACROSS_JERK)
    problems.push(`${w.name}: the camera jerked ${m(jerk)} m across the view in a frame`);
  const line =
    `${w.name}: ended at ${m(at.x)}, ${m(at.y)} up, ${m(at.z)}; at worst ${m(off)} m ` +
    `off the floor under him on the way (at z ${m(worstAt)})` +
    `${w.stair ? `; the camera across the view ${m(jerk)} m a frame at most` : ''}`;
  return { lines: [line], problems };
}

/** The hero stood at `at` facing `facing` (on the loft's floor, `up`), the camera turned behind him (and `down` px
 *  of mouse look down). */
async function standSeen(lab: Lab, at: readonly [number, number], facing: number, down = 0, up = false): Promise<void> {
  await standOn(lab, at, facing, up);
  faceCamera(facing);
  settleCamera(G.player.pos);
  if (down) lookBy(0, down);
  await lab.step(40);
}

/** The camera over his shoulder at each of `STANDS`, read. */
async function cameraRead(lab: Lab): Promise<Read> {
  const read: Read = { lines: [], problems: [] };
  for (const s of STANDS) {
    await standSeen(lab, s.at, s.facing, 0, s.up);
    const eye = G.camera.getWorldPosition(new Vec3());
    const feet = G.player.obj.position;
    const head = feet.clone().setY(feet.y + G.player.model.height - HEAD_UNDER);
    const wrong = cameraWrong(eye, ownCutNow('home'), head, standsAloft());
    read.lines.push(`the camera ${s.name}: at ${m(eye.x)}, ${m(eye.y)}, ${m(eye.z)}${wrong ? `: ${wrong}` : ''}`);
    if (wrong) read.problems.push(`the camera ${s.name}: ${wrong}`);
  }
  return read;
}

/** The screen as the player sees it, the performance report's ask put away (the walks' long frames raise it). */
async function shot(lab: Lab, label: string): Promise<Pictured> {
  putAway();
  await lab.step(2);
  return lab.screen(label);
}

/** The free camera at `from` looking at `to`. */
function looking(from: Vec3, to: Vec3): Flown {
  const d = to.clone().sub(from);
  return { pos: from, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}

/** A cottage's ridge's height over its floor (m). */
const ridgeOf = (c: Cottage): number => (cottageHigh(c).h + cottageHigh(c).rise) * c.size;

/** Compare the cottage ridge to the other single-storey houses. */
function heightRead(): Read {
  const tallest = Math.max(...COTTAGES.filter((_, i) => i !== HOME_COTTAGE && i !== HOUSES.tavern.cottage)
    .map(ridgeOf));
  const own = ridgeOf(COTTAGES[HOME_COTTAGE]);
  const lines = [`its cottage's ridge ${m(own)} m up, the tallest of the others' ${m(tallest)}`];
  const problems = own < tallest + TALLER_BY ? [`its cottage stands ${m(own)} m to its neighbours' ${m(tallest)}`] : [];
  return { lines, problems };
}

/** The cottage pictured from its road by day and by night beside the hall, its front by day and its gable by night. */
async function outside(lab: Lab): Promise<Pictured[]> {
  const c = COTTAGES[HOME_COTTAGE];
  const front = new Vec3(Math.sin(c.facing), 0, Math.cos(c.facing));
  const side = new Vec3(front.z, 0, -front.x);
  const middle = new Vec3(c.x, 2.6, c.z);
  const from = (out: number, aside: number, high: number): Flown =>
    looking(middle.clone().addScaledVector(front, out).addScaledVector(side, aside).setY(high), middle);
  const views: [string, number, Flown][] = [
    ['outside by day, beside its neighbours', HOURS.day, from(20, -9, 9)],
    ['outside by night, beside its neighbours', HOURS.night, from(20, -9, 9)],
    ['its front by day', HOURS.day, from(10, -4, 3)],
    ['its gable by night', HOURS.night, from(4, 11, 5)],
  ];
  const moments: Pictured[] = [];
  takeFlight();
  try {
    for (const [label, hour, flown] of views) {
      holdHour(hour);
      flyTo(flown);
      await lab.step(30);
      if (!flewFrom(flown)) throw new Error('lab: loft: the free camera never flew where it was put');
      moments.push(await shot(lab, `loft: ${label}`));
    }
  } finally {
    endFlight();
    holdHour(null);
  }
  return moments;
}

/** Inside, pictured as the player sees it: the stair, the loft (over his shoulder each way, from across the stair),
 *  the bed, the room seen down from it, and the floor under it (Victor's three views: the floor between the round table
 *  and the stair, under the loft from the stash's chest's side, the loft over his shoulder). */
async function inside(lab: Lab): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  await viewAs(lab, 'third');
  await standSeen(lab, [STAIR_X, FOOT + 1.4], Math.PI);
  moments.push(await shot(lab, 'loft: the stair over his shoulder'));
  await standSeen(lab, [STAIR_X, -0.2], Math.PI);
  moments.push(await shot(lab, 'loft: halfway up the stair'));
  await standSeen(lab, [TABLE_GAP[0], 0.9], Math.PI, LOOK_AT_BED);
  moments.push(await shot(lab, 'loft: between the round table and the stair, over his shoulder'));
  // (at the stash's chest, its lid up beside the stair's rail and the posts,
  // as Kenneth saw it: "it goes through a wood beam")
  await standSeen(lab, HOME_CHEST.stand, Math.PI, LOOK_AT_BED);
  moments.push(await shot(lab, 'loft: at the stash chest, lid open, over his shoulder'));
  await standSeen(lab, [-1.0, -2.45], -Math.PI / 2);
  moments.push(await shot(lab, 'loft: under the loft from the stash chest\'s side, over his shoulder'));
  await standSeen(lab, [SEAT[0], SEAT[1] + 0.2], -Math.PI * 0.8);
  moments.push(await shot(lab, 'loft: under the loft by the window seat, over his shoulder'));
  await viewAs(lab, 'first');
  await standSeen(lab, [1.0, -0.9], Math.PI * 0.85, LOOK_AT_BED / 2);
  moments.push(await shot(lab, 'loft: under the loft, through his eyes'));
  await viewAs(lab, 'top');
  await standOn(lab, [SEAT[0], SEAT[1]], 0);
  moments.push(await shot(lab, 'loft: under the loft, from above (the loft cut away)'));
  await standOn(lab, [0.6, ON_LOFT], Math.PI / 2, true);
  moments.push(await shot(lab, 'loft: standing in the loft, from above'));
  await viewAs(lab, 'third');
  await standSeen(lab, [0.6, ON_LOFT], Math.PI / 2, 0, true);
  moments.push(await shot(lab, 'loft: standing in the loft, over his shoulder'));
  await standSeen(lab, [STAIR_X, -1.9], Math.PI / 2, 0, true);
  moments.push(await shot(lab, 'loft: at the stair\'s head facing the bed, over his shoulder'));
  await standSeen(lab, [1.2, ON_LOFT], 0, 0, true);
  moments.push(await shot(lab, 'loft: in the loft facing the room, over his shoulder'));
  await standSeen(lab, [1.2, ON_LOFT], Math.PI, 0, true);
  moments.push(await shot(lab, 'loft: in the loft facing the back wall, over his shoulder'));
  await standSeen(lab, [3.4, -1.95], -Math.PI / 2, 0, true);
  moments.push(await shot(lab, 'loft: by the bed facing the stair, over his shoulder'));
  await standSeen(lab, [X1 + 0.9, FOOT + 0.6], Math.PI * 0.85, LOOK_AT_BED);
  moments.push(await shot(lab, 'loft: the loft from across the stair, over his shoulder'));
  await viewAs(lab, 'first');
  await standSeen(lab, [1.3, -2.0], Math.PI / 2, LOOK_AT_BED, true);
  moments.push(await shot(lab, 'loft: the bed, through his eyes'));
  await standSeen(lab, [0.6, -2.0], Math.PI, LOOK_AT_BED / 2, true);
  moments.push(await shot(lab, 'loft: the back wall and its window, through his eyes'));
  await standSeen(lab, [0.2, FRONT - 0.5], 0, LOOK_DOWN, true);
  moments.push(await shot(lab, 'loft: the room seen down from the loft, through his eyes'));
  await viewAs(lab, 'third');
  await standSeen(lab, [0.2, FRONT - 0.5], 0, LOOK_DOWN / 2, true);
  moments.push(await shot(lab, 'loft: the room seen down from the loft, over his shoulder'));
  await viewAs(lab, 'top');
  return moments;
}

/** how far the stash's chest, lid open, must stand off every post, beam and
 * the stair's cheek and rail (m): a hand's width
 *  that shows as air from the camera, where 0.03 read as touching */
const CHEST_AIR = 0.08;

/** The stash's chest and what's round it: its whole box with the lid swung
 * open (`HOME_CHEST_BOX`: the box, and the lid back
 *  over its hinge and up) read against every post and the stair's cheek and rail of the loft (`loftSolids`): no solid's
 *  box may meet it or come within `CHEST_AIR` of it (from Kenneth, twice: its end through the wood beam on its left).
 *  `shift` moves the chest along x, the canary's fault (back where it was, through the stair's rail). */
function stashClear(shift: number): Read {
  const lines: string[] = [];
  const problems: string[] = [];
  const { w, d, h, lidBack, lidUp } = HOME_CHEST_BOX;
  const cx = HOME_CHEST.x + shift, cz = HOME_CHEST.z;
  const box = { x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2 - lidBack, z1: cz + d / 2, y0: 0, y1: h + lidUp };
  let least = Infinity;
  for (const solid of loftSolids()) {
    const overlapY = Math.min(box.y1, solid.y1) - Math.max(box.y0, solid.y0);
    const overlapZ = Math.min(box.z1, solid.z1) - Math.max(box.z0, solid.z0);
    if (overlapY <= 0 || overlapZ <= 0) continue;
    // (the gap along x between the two boxes, negative where they meet)
    const gap = Math.max(solid.x0 - box.x1, box.x0 - solid.x1);
    least = Math.min(least, gap);
    if (gap < CHEST_AIR)
      problems.push(
        `stash chest, lid open, ${gap < 0 ? 'in' : 'only ' + gap.toFixed(2) + ' m off'} the ${solid.name}`
      );
  }
  lines.push(
    `stash chest, lid open: ${
      least === Infinity
        ? 'clear of every post and the stair'
        : least.toFixed(2) + ' m off the nearest post, cheek or rail'
    }`
  );
  return { lines, problems };
}

/** The canaries' faults, each of which must be found. */
async function canaries(lab: Lab): Promise<boolean[]> {
  const caught = [loftSpots(0.03).problems.length > 0, stashClear(-0.23).problems.length > 0];
  const was = reliefNow();
  setRelief(null);
  caught.push(floorRead().problems.length > 0);
  setRelief(was);
  await viewAs(lab, 'third');
  caught.push((await walked(lab, WALKS[2], true)).problems.length > 0);
  // (the stair's sides walls to the boom again, as they were: the camera jerks across the view up the stair)
  const sides = G.arena.wall.named(STAIR_SIDE);
  for (const part of sides) part.use = 'wall';
  try {
    caught.push((await walked(lab, WALKS[0], false)).problems.length > 0);
  } finally {
    for (const part of sides) part.use = 'keep';
  }
  // (a circle on the window seat's rug: the open floor and the walk there must both find it)
  const block: Obstacle = { x: SEAT[0], z: SEAT[1], r: 0.5, h: 1, aloft: false };
  caught.push(openRead(block).problems.length > 0);
  G.arena.obstacles.push(block);
  try {
    caught.push((await walked(lab, WALKS[4], false)).problems.length > 0);
  } finally {
    G.arena.obstacles.splice(G.arena.obstacles.indexOf(block), 1);
  }
  // (the loft thinned at once, as it was)
  await viewAs(lab, 'top');
  caught.push((await loftFade(lab, TABLE_GAP, SEAT, () => null, true)).problems.length > 0);
  await viewAs(lab, 'third');
  caught.push(cameraWrong(new Vec3(0.6, 1.6, FRONT - 0.8), [], null, true) !== null);
  caught.push(cameraWrong(new Vec3(0.6, 4.9, FRONT - 0.8), [], null, true) !== null);
  caught.push(cameraWrong(new Vec3(0.6, 2.3, FRONT - 0.8), [], null, false) !== null);
  return caught;
}

/** `lab loft`: Homestead's loft read, walked and pictured, inside and out. */
export async function loft(lab: Lab, options: LoftOptions): Promise<Report> {
  await toVillage(lab);
  lab.drawing = true;
  const reads: Read[] = [heightRead()];
  const moments = await outside(lab);
  enterRoom('home');
  await lab.until(() => G.arena.room === 'home', 600, 'loft: the house never opened');
  await viewAs(lab, 'top');
  await standOn(lab, [0, HZ - 1.9], Math.PI);
  moments.push(await shot(lab, 'loft: inside from the door'));
  reads.push(floorRead(), loftSpots(0), openRead(), stashClear(0));
  // (the walks over the shoulder, as a player walks)
  await viewAs(lab, 'third');
  for (const w of WALKS) reads.push(await walked(lab, w, false));
  reads.push(await cameraRead(lab));
  // (the loft thinning as he walks under it, from above, eased in and out)
  await viewAs(lab, 'top');
  const fade = await loftFade(lab, TABLE_GAP, SEAT, (at) => shot(at, 'loft: halfway thinned as he walks under it'));
  reads.push(fade);
  moments.push(...fade.moments);
  await viewAs(lab, 'third');
  moments.push(...await inside(lab));
  const lines = reads.flatMap((read) => read.lines);
  const problems = reads.flatMap((read) => read.problems);
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  const caught = await canaries(lab);
  lines.push(
    `canaries: ${caught.filter(Boolean).length} of ${caught.length} caught (` +
    `${caught.map(c => (c ? 'yes' : 'NO')).join(' ')})`
  );
  const missed = caught.includes(false) ? ['canary: a planted fault went unseen'] : [];
  return { text: lines.join('\n'), problems: missed, moments };
}
