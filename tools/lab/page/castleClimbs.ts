// `lab castleclimbs`: the hero ordered up and down Highwarden's turrets and timber steps, from above and over the
// shoulder. From play: "top down order to go up or down via spiral stairs looks odd in motion", "character can briefly
// get stuck in door frame upstairs of the spiral staircase, for like 2sec, when ordered to come down", "when character
// is moving up or down in some way, there is lots unnecessary rerender of geometry", "this roof should be thinned
// according to our village rules, but it just disappears". Each ride is a click's order (or a held button's, given
// again as he goes): he must keep going, turn no more than the way does, and end where he was sent; and what's cut
// away round him must fade, never blink. `canary` holds him half a second on his way and takes a part out at a
// stroke for as long: he must read as stood, the part as popped and as blinked.
import { G } from '../../../src/state';
import { byWall, FLIGHTS, inFrame, SPIRALS, TURRET, walkAt, WALLS } from '../../../src/data/castlePlan';
import { Mesh, Vec3, type Node } from './sceneApi.ts';
import { goTo } from '../../../src/game/village';
import { aloftAt, groundHeight, setAloft } from '../../../src/world/ground';
import { reaches, walkPath } from '../../../src/world/walkPath';
import { viewMode, type ViewMode } from '../../../src/core/renderer';
import { screenArea, type Lab, type Pictured, type Report } from './lab';
import { asFrame } from './clipFrame';
import { goInto, placeAt } from './roomsEntered';
import { unposed } from './unposed';
import { viewBy } from './villageHallCull';

/** how tall a film's frame is */
const FILM_TALL = 720;
/** how long a ride is filmed (s): one stuck at a door is stuck to its end, minutes of pictures of him standing there */
const FILM_MOST = 9;

/** What `lab castleclimbs` takes: only the rides whose name has `only` in it, all pictured with `pictures`, each other
 *  frame of them the whole screen with `film`. */
export interface CastleClimbsOptions { canary: boolean; only: string | null; pictures: boolean; film: boolean }

type Spot = readonly [number, number];

/** A ride: from where to where, each on a floor `floor` high (m). */
interface Ride { name: string; from: Spot; to: Spot; floorFrom: number; floorTo: number; held: boolean; view: ViewMode }

const FPS = 60;
/** the longest a ride may take (s), and how near its end he's there (m) */
const RIDE_MOST = 26;
const THERE = 0.35;
/** slower than this he's standing (m/s); the longest he may stand on his way (s), once he's under way */
const STANDING = 0.35;
const STAND_MOST = 0.25;
const UNDER_WAY = 0.4;
/** the most he may turn against his turning past what his way itself does, all told (rad): a spiral turns one way,
 * but for the
 *  bends on and off it, each of which he runs round a little wide and back (some 25 degrees there and as many back) */
const WOBBLE_MOST = 2.4;
/** how often a held button's order is given again (s), and how far the pointer strays between (m) */
const AGAIN = 0.2;
const STRAY = 0.34;
/** the most of a part that may come or go in one frame (a share), and how soon one gone may not be back (s) */
const POP = 0.25;
const BLINK = 0.8;
/** thinned to less than this share before it's whole again, it's seen to blink */
const BLINKED = 0.75;
/** how far off a planned end open floor is looked for, and how near it the walk's grid must be open (m) */
const OPEN_WITHIN = 2;
const OPEN_CELL = 0.2;
/** how often he's pictured on his way (s) */
const PICTURED_EACH = 0.7;
/** the canary's: when he's held where he is and a part of the castle is taken out at a stroke, and till when (s) */
const PLANTED = { from: 1, till: 1.5 };

/** The open floor nearest `spot`, on the floor he's told to be on: a cart may stand where the plan has a ride end. */
function openBy([x, z]: Spot, aloft: boolean): Spot {
  setAloft(aloft);
  const { radius } = G.player;
  for (let out = 0; out <= OPEN_WITHIN; out += 0.25) {
    for (let k = 0; k < (out ? 12 : 1); k++) {
      const at: Spot = [x + Math.sin((k * Math.PI) / 6) * out, z + Math.cos((k * Math.PI) / 6) * out];
      if (reaches(at[0], at[1], at[0], at[1], radius, OPEN_CELL)) return at;
    }
  }
  throw new Error(`lab: castleclimbs: no open floor by ${x.toFixed(1)}, ${z.toFixed(1)}`);
}

/** The rides: each way up taken both ways, clicked from above and over the shoulder, and held from above. */
function ridesOf(): Ride[] {
  const rides: Ride[] = [];
  const both = (name: string, below: Spot, above: Spot): void => {
    const [ground, walk] = [openBy(below, false), openBy(above, true)];
    const foot = groundHeight(ground[0], ground[1]);
    // (higher than the walls' walk by a tower, whose steps begin along it)
    const head = walkAt(walk[0], walk[1]) ?? WALLS.walk;
    const add = (how: string, view: ViewMode, held: boolean): void => {
      rides.push(
        { name: `${name} up, ${how}`, from: ground, to: walk, floorFrom: foot, floorTo: head, held, view },
        { name: `${name} down, ${how}`, from: walk, to: ground, floorFrom: head, floorTo: foot, held, view },
      );
    };
    add('clicked from above', 'top', false);
    add('held from above', 'top', true);
    add('over the shoulder', 'third', false);
  };
  const onWalk = (nth: number, along: number): Spot => {
    const { x, z } = byWall(nth, along);
    return [x, z];
  };
  for (const { at, nth, along } of SPIRALS) {
    both(`turret ${nth}`, inFrame(at, 1.6, TURRET.r + 3), onWalk(nth, along + 3.6));
    both(`turret ${nth} from the other side`, inFrame(at, -2.4, TURRET.r + 1.4), onWalk(nth, along - 3.6));
    both(`turret ${nth} straight`, inFrame(at, 0, TURRET.r + 2.4), onWalk(nth, along));
  }
  for (const { nth, along } of FLIGHTS) both(`steps ${nth}`, onWalkFoot(nth, along - 2.6), onWalk(nth, along + 9));
  return rides;
}

/** the ground before a timber flight's foot, off the wall */
function onWalkFoot(nth: number, along: number): Spot {
  const { x, z } = byWall(nth, along, 3.4);
  return [x, z];
}

/** What of a ride was read. */
interface Read {
  /** how long it took (s) and how far he walked (m) */
  took: number; walked: number;
  arrived: boolean;
  /** the longest he stood on his way (s), and where */
  stood: number; stoodAt: string;
  /** how much he turned against his turning, and how much the way he was given does (rad) */
  wobble: number; planned: number;
  /** where he turned back and forth the most, and how much of it (rad) */
  wobbledAt: string;
  /** what came or went at a stroke, and what blinked, each by its name */
  pops: string[]; blinks: string[];
  cuts: number;
  pictures: Pictured[];
}

/** A part that's cut away for him: its own meshes, and what it's seen through as (`fadeTwin`, core/cutFade.ts). */
interface Part { solid: Node; ghost: Node | null }

/** The parts of the castle that are cut away for him, by name. */
function cuttableParts(): Map<string, Part> {
  const parts = new Map<string, Part>();
  const group = G.arena.roomOf('castle').group;
  group.traverse((node) => {
    if (!/^castle (?!.*( mesh| fade$))/.test(node.name) || node instanceof Mesh) return;
    parts.set(node.name, { solid: node, ghost: group.getObjectByName(`${node.name} fade`) ?? null });
  });
  if (!parts.size) throw new Error('lab: castleclimbs: nothing of the castle to be cut away was found');
  return parts;
}

/** Whether `node` and all it's under are shown. */
function isShown(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** How much of `part` is drawn (0 to 1): whole while its own meshes are, else as much as its ghost lets through. */
function shareOf({ solid, ghost }: Part): number {
  if (isShown(solid)) return 1;
  if (!ghost || !isShown(ghost)) return 0;
  let share = 0;
  ghost.traverse((node) => {
    const material = node instanceof Mesh && !Array.isArray(node.material) ? node.material : null;
    if (material) share = Math.max(share, material.opacity);
  });
  return share;
}

const turnBetween = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** He's stood at `ride`'s start, in its view, and let settle. */
async function stoodFor(lab: Lab, { from, floorFrom, view, to }: Ride): Promise<void> {
  setAloft(aloftAt(floorFrom));
  if (viewMode() !== view) await viewBy(lab, view);
  setAloft(aloftAt(floorFrom));
  placeAt(from, view === 'top' ? Math.PI : Math.atan2(to[0] - from[0], to[1] - from[1]));
  await lab.step(30);
  const { y } = G.player.obj.position;
  if (Math.abs(y - floorFrom) > 0.4) {
    throw new Error(`lab: castleclimbs: he stands at ${y.toFixed(2)} m, not on the floor ${floorFrom.toFixed(2)}`);
  }
}

/** Where he is, as said of a fault. */
function placeNow(): string {
  const { x, y, z } = G.player.obj.position;
  const spiral = SPIRALS.find(({ at }) => Math.hypot(at.x - x, at.z - z) < TURRET.off + 0.4);
  if (!spiral) return `${x.toFixed(1)}, ${z.toFixed(1)}, ${y.toFixed(1)} m up`;
  const away = Math.hypot(spiral.at.x - x, spiral.at.z - z);
  const round = turnBetween(spiral.at.turn, Math.atan2(x - spiral.at.x, z - spiral.at.z));
  return `${y.toFixed(1)} m up turret ${spiral.nth}, ${away.toFixed(2)} m from its newel, `
    + `${Math.round((round * 180) / Math.PI)} degrees round`;
}

/** How much the way `ride` is given turns against its own turning (rad), from where he stands. */
function plannedWobble({ to, floorTo }: Ride): number {
  let [x, z, heading, turned, all] = [G.player.pos.x, G.player.pos.z, NaN, 0, 0];
  for (const [toX, toZ] of walkPath(x, z, to[0], to[1], G.player.radius, floorTo)) {
    if (Math.hypot(toX - x, toZ - z) < 0.1) continue;
    const next = Math.atan2(toX - x, toZ - z);
    const turn = Number.isNaN(heading) ? 0 : turnBetween(heading, next);
    turned += turn;
    all += Math.abs(turn);
    [x, z, heading] = [toX, toZ, next];
  }
  return all - Math.abs(turned);
}

/** A frame's turn of his (rad), where he was, as said and over the ground. */
interface Turn { turn: number; at: string; on: Spot }

/** The most he turned back and forth within half a second of his way, where, and the steps he took there. */
function worstWobble(turns: readonly Turn[]): string {
  let [most, where] = [0, ''];
  for (let first = 0; first < turns.length; first++) {
    const near = turns.slice(first, first + FPS / 2);
    const all = near.reduce((sum, { turn }) => sum + Math.abs(turn), 0);
    const back = all - Math.abs(near.reduce((sum, { turn }) => sum + turn, 0));
    if (back <= most) continue;
    const steps = near.filter((_, k) => k % 3 === 0).map(({ on }) => `${on[0].toFixed(2)},${on[1].toFixed(2)}`);
    [most, where] = [back, `${near[Math.floor(near.length / 2)].at} (${steps.join(' ')})`];
  }
  return `${most.toFixed(1)} of it at ${where}`;
}

/** One ride taken and read. */
async function taken(lab: Lab, ride: Ride, parts: Map<string, Part>, options: CastleClimbsOptions): Promise<Read> {
  const { pictures, film, canary } = options;
  await stoodFor(lab, ride);
  const [toX, toZ] = ride.to;
  const read: Read = {
    took: 0, walked: 0, arrived: false, stood: 0, stoodAt: '',
    wobble: 0, planned: plannedWobble(ride), wobbledAt: '', pops: [], blinks: [], cuts: 0,
    pictures: [],
  };
  const shares = new Map([...parts].map(([name, part]) => [name, shareOf(part)]));
  const wentAt = new Map<string, { at: number; least: number }>();
  const turns: Turn[] = [];
  const last = G.player.pos.clone();
  let [heading, turned, standing, orderedAt, picturedAt] = [NaN, 0, 0, -Infinity, -Infinity];
  goTo(toX, toZ, ride.floorTo);
  for (let frame = 0; frame < RIDE_MOST * FPS && !read.arrived; frame++) {
    const now = frame / FPS;
    if (ride.held && now - orderedAt >= AGAIN && G.player.walkTo) {
      const stray = (Math.round(now / AGAIN) % 3) - 1;
      goTo(toX + stray * STRAY * 0.5, toZ, ride.floorTo);
      orderedAt = now;
    }
    if (film && frame % 2 === 0 && now < FILM_MOST) {
      const shown = await lab.screenNow(`${ride.name}-${frame / 2}`, []);
      read.pictures.push(await asFrame(shown, FILM_TALL));
    }
    if (pictures && now - picturedAt >= PICTURED_EACH) {
      picturedAt = now;
      const feet = G.player.obj.position;
      const round = [[-3.6, -0.6, 0], [3.6, 3.4, 0]].map(([x, y, z]) => new Vec3(feet.x + x, feet.y + y, feet.z + z));
      const label = `${ride.name}, ${now.toFixed(1)} s`;
      read.pictures.push(ride.view === 'top'
        ? await lab.screenNow(label, [placeNow()], screenArea(round, 40)) : await lab.screenNow(label, [placeNow()]));
    }
    const planted = canary && now >= PLANTED.from && now < PLANTED.till;
    if (planted) G.player.place(new Vec3(last.x, G.player.pos.y, last.z), G.player.facing);
    await lab.step(1);
    if (canary) [...parts.values()][0].solid.visible = !planted;
    const { pos } = G.player;
    const moved = Math.hypot(pos.x - last.x, pos.z - last.z);
    read.walked += moved;
    if (now > UNDER_WAY) {
      standing = moved * FPS < STANDING ? standing + 1 / FPS : 0;
      if (standing > read.stood) [read.stood, read.stoodAt] = [standing, placeNow()];
    }
    if (moved * FPS > STANDING) {
      const next = Math.atan2(pos.x - last.x, pos.z - last.z);
      if (!Number.isNaN(heading)) {
        const turn = turnBetween(heading, next);
        turned += turn;
        read.wobble += Math.abs(turn);
        turns.push({ turn, at: `${now.toFixed(1)} s, ${placeNow()}`, on: [pos.x, pos.z] });
      }
      heading = next;
    }
    last.copy(pos);
    for (const [name, part] of parts) {
      const [was, is] = [shares.get(name)!, shareOf(part)];
      if (was === is) continue;
      shares.set(name, is);
      const said = `${name} ${was.toFixed(1)} to ${is.toFixed(1)} at ${now.toFixed(1)} s, ${placeNow()}`;
      if (Math.abs(is - was) > POP) read.pops.push(said);
      if (is < was && was > 0.99) {
        read.cuts++;
        wentAt.set(name, { at: now, least: is });
      }
      const went = wentAt.get(name);
      if (!went) continue;
      went.least = Math.min(went.least, is);
      // (one that has only begun to thin before it's whole again isn't seen to)
      if (is > 0.99 && was <= 0.99 && now - went.at < BLINK && went.least < BLINKED) read.blinks.push(said);
    }
    read.took = now;
    const off = Math.hypot(toX - pos.x, toZ - pos.z);
    read.arrived = off < THERE + (ride.held ? STRAY : 0) && Math.abs(G.player.obj.position.y - ride.floorTo) < 0.5;
    if (!read.arrived && !G.player.walkTo) break;
  }
  read.wobble -= Math.abs(turned);
  read.wobbledAt = worstWobble(turns);
  return read;
}

/** The faults of a ride. */
function faultsOf({ name }: Ride, { arrived, stood, stoodAt, wobble, wobbledAt, pops, blinks,
  planned }: Read): string[] {
  const faults: string[] = [];
  if (!arrived) faults.push(`${name}: he never got there, stopped at ${placeNow()}`);
  if (stood > STAND_MOST) faults.push(`${name}: he stood ${stood.toFixed(2)} s, ${stoodAt}`);
  if (wobble > planned + WOBBLE_MOST) {
    faults.push(`${name}: he turned back and forth ${wobble.toFixed(1)} rad, his way ${planned.toFixed(1)}, ${
      wobbledAt}`);
  }
  if (pops.length) {
    faults.push(`${name}: ${pops.length} parts came or went at a stroke: ${pops.slice(0, 4).join('; ')}`);
  }
  if (blinks.length) faults.push(`${name}: ${blinks.length} blinked: ${blinks.slice(0, 3).join('; ')}`);
  return faults;
}

const lineOf = ({ name }: Ride, read: Read): string => (
  `${name}: ${read.took.toFixed(1)} s, ${read.walked.toFixed(1)} m walked, stood ${read.stood.toFixed(2)} s at most, `
  + `turned back ${read.wobble.toFixed(1)} rad (his way ${read.planned.toFixed(1)}), ${read.cuts} parts cut, ${
    read.pops.length} at a stroke, `
  + `${read.blinks.length} blinked`
);

/** `lab castleclimbs`: every way up Highwarden's walls taken by an order, both ways. */
export async function castleClimbs(lab: Lab, options: CastleClimbsOptions): Promise<Report> {
  const { canary, only, pictures, film } = options;
  await goInto(lab, 'castle');
  const parts = cuttableParts();
  const lines: string[] = [`${parts.size} parts of the castle watched`];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  if (canary) {
    const ride = ridesOf()[0];
    const read = await unposed(() => taken(lab, ride, parts, { ...options, pictures: false, film: false }));
    const caught = read.stood > STAND_MOST && read.pops.length > 0 && read.blinks.length > 0;
    const verdict = `canary, him held and a part taken out at a stroke: ${caught ? 'caught' : 'NOT caught'}`;
    return { text: [lineOf(ride, read), verdict].join('\n'), problems: caught ? [] : [verdict], moments };
  }
  const asked = only?.split(';').map((words) => words.trim()) ?? [''];
  const rides = ridesOf().filter(({ name }) => asked.some((words) => name.includes(words)));
  if (!rides.length) problems.push(`no ride has "${only}" in its name`);
  for (const ride of rides) {
    const run = (): Promise<Read> => taken(lab, ride, parts, options);
    const read = pictures || film ? await run() : await unposed(run);
    lines.push(lineOf(ride, read));
    problems.push(...faultsOf(ride, read));
    moments.push(...read.pictures);
  }
  setAloft(false);
  return { text: lines.join('\n'), problems, moments };
}
