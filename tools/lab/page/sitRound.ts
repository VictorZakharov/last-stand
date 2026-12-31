// tools/lab `sit --round`: E sits him on every seat from all round it. From play: "sit on stone no longer works at
// some angles, here press Sit, nothing happens, he runs up to the stone but does not sit". `lab sit` tries E from one
// side of one seat a kind; this sets him off from every side of every seat of its kind, points at it until it's
// outlined, presses E and follows him: sat whole, or where he stopped and why (his sit given up, got no nearer the
// spot he walks to, never let close enough to it).
import { G } from '../../../src/state';
import { measureBody, ROM } from '../../../src/entities/models/anatomy';
import { SIT } from '../../../src/entities/sitting';
import { outlinedLook } from '../../../src/ui/overlay/outline';
import { seatSpot, seatSpotAt, SIT_REACH, type Seat, type SeatSpot } from '../../../src/world/seats';
import type { Fixture, Lab, Report } from './lab';
import type { Node } from './sceneApi.ts';
import {
  clearOfProps, satWhole, seatLit, seatMiddle, showPlace, standAt, whyUnlit, within, type SeatCase,
} from './sit';
import { undrawn } from './unposed';

const RATE = 60;
/** the ways round a seat he's set off from */
const WAYS = 12;
/** how far off its middle (m), the last this far inside the reach it's outlined from: from 4, 8 and 11 m, out of
 *  the reach a seat has now, nothing was outlined and every start failed */
const BESIDE_INSIDE = 0.1;
const OFFS = [1.4, 1.8, SIT_REACH - BESIDE_INSIDE];
/** how long he has to have sat by (s), and how often his way there is noted for a start he didn't sit from (frames) */
const SAT_BY = 15;
const PATH_EVERY = 30;

/** What the sit's private state reads, for saying why he didn't sit. */
interface SitInside {
  phase: string | null;
  spot: SeatSpot | null;
  best: number;
  noNearer: number;
  heldFor: number;
  towards: { x: number; z: number };
}

/** One start round a seat, and how it went. */
interface Tried {
  seat: number;
  way: number;
  off: number;
  sat: boolean;
  said: string;
}

type WatchHip = (angle: number, where: string) => void;

/** Every seat of each kind asked, from all round it (`canary`: past flames that count as solid, a log must be lost). */
export async function sitRound(lab: Lab, cases: readonly SeatCase[], fixture: Fixture, canary: boolean)
  : Promise<Report> {
  if (canary) return solidFlames(lab, cases[0], fixture);
  const text: string[] = [`the ${lab.player.cls.id} sat by E from all round each seat`];
  const problems: string[] = [];
  for (const c of cases) {
    await showPlace(lab, c, fixture);
    const picked = c.pick(G.arena.seats);
    // Backed benches have an individual case for each placement. Don't also run them
    // as two-way campfire logs, or repeat each other when both cases are selected.
    const seats = G.arena.seats.filter((seat) => kindOf(picked) === 'backed'
      ? seat === picked : kindOf(seat) === kindOf(picked));
    const tried: Tried[] = [];
    let inward = 0, worst = '';
    for (const [i, seat] of seats.entries()) {
      for (let way = 0; way < WAYS; way++) {
        for (const off of offsOf(seat)) {
          // (nothing is read off a frame: drawn, the three logs' 71 starts took over eight minutes)
          const result = await undrawn(() => tryFrom(lab, c, seat, way, off, fixture, (angle, where) => {
            if (angle >= inward) return;
            inward = angle;
            worst = `${where} from ${way * 360 / WAYS}° at ${off} m`;
          }));
          if (result) tried.push({ seat: i, way, off, ...result });
        }
      }
    }
    const failed = tried.filter((t) => !t.sat);
    if (worst) {
      const hip = `${c.name} hip adduction ${(-inward).toFixed(1)}° at ${worst}`;
      text.push(hip);
      if (inward < ROM['hip.abduction'][0] - (kindOf(picked) === 'backed' ? 0 : 5)) problems.push(hip);
    }
    text.push(`  ${c.name}: ${seats.length} seats, sat from ${tried.length - failed.length} of ${tried.length} starts`);
    for (const t of failed) {
      const where = `${c.name} ${t.seat + 1}, from ${(t.way * 360 / WAYS).toFixed(0)}° ${t.off} m off`;
      text.push(`    ${where}: ${t.said}`);
      problems.push(`sit: E by the ${where} didn't sit him (${t.said})`);
    }
  }
  return { text: text.join('\n'), problems, moments: [] };
}

/** The fires' flames made solid to the cursor again: a log seen past the campfire's must go unoffered from somewhere
 *  round it. Nobody is sat, only pointed for. */
async function solidFlames(lab: Lab, c: SeatCase, fixture: Fixture): Promise<Report> {
  await showPlace(lab, c, fixture);
  const flames: Node[] = [];
  for (const { root } of G.arena.seats.flatMap((seat) => seat.outline)) {
    root.traverse((node) => {
      if (node.userData.fireFlames) flames.push(node);
    });
  }
  const picked = c.pick(G.arena.seats);
  const seats = G.arena.seats.filter((seat) => kindOf(seat) === kindOf(picked));
  for (const node of flames) node.userData.fireFlames = false;
  let unlit = 0, starts = 0;
  try {
    for (const seat of seats) {
      for (let way = 0; way < WAYS; way++) {
        const lit = await undrawn(() => pointedFrom(lab, c, seat, way, OFFS[0], fixture));
        if (lit === null) continue;
        starts++;
        if (!lit) unlit++;
      }
    }
  } finally {
    for (const node of flames) node.userData.fireFlames = true;
  }
  const said = `canary, ${flames.length} fires' flames solid: ${unlit} of ${starts} starts not offered a ${c.name}`;
  const problems = unlit ? [] : [`sit --round: the canary (${c.name} past solid flames) was missed`];
  return { text: `${said}, ${unlit ? 'caught' : 'MISSED'}`, problems, moments: [] };
}

/** How far off its middle he's set off for a seat (m): a seat sat on from beside it alone (`Seat.reach`) just
 *  within its reach. */
function offsOf(seat: Seat): readonly number[] {
  if (seat.reach === undefined) return OFFS;
  return [seat.circles[0].r + seat.reach - BESIDE_INSIDE];
}

/** The kind of seat: along a line, round a point, or by a fire. */
function kindOf(seat: Seat | undefined): string {
  if (!seat) return 'none';
  if (seat.ground) return 'fire';
  if (seat.faces && (seat.ax !== seat.bx || seat.az !== seat.bz)) return 'backed';
  return Math.hypot(seat.bx - seat.ax, seat.bz - seat.az) > 1e-3 ? 'length' : 'point';
}

/** Set off `off` from the seat's middle on its `way`'th side, facing it, and asked to sit by E: none where he can't
 *  stand there or the seat has no spot at all. Where his own side has none (another prop or the wall in the way), E
 *  sits him on its far side, and he has to go round it. */
async function tryFrom(lab: Lab, c: SeatCase, seat: Seat, way: number, off: number, fixture: Fixture, hip: WatchHip)
  : Promise<{ sat: boolean; said: string } | null> {
  const lit = await pointedFrom(lab, c, seat, way, off, fixture);
  if (lit === null) return null;
  if (!lit) {
    const { x, z } = lab.player.pos;
    const where = `${x.toFixed(2)},${z.toFixed(2)}`;
    const said = `never outlined, ${outlinedInstead()}, ${whyUnlit(lab.player, seat)} at ${where}`;
    return { sat: false, said };
  }
  const { player } = lab;
  const farSide = !seatSpot(seat, player.pos.x, player.pos.z, player.radius);
  await lab.step(1, () => ({ keys: ['e'] }));
  // (as long as the game holds the press, `SIT.asked`: outlined at once, E came as he settled from the set-up, before
  // he was free to sit)
  const going = await within(lab, () => player.sitting.walking || player.sitting.placed, Math.round(SIT.asked * RATE));
  if (!going) return { sat: false, said: 'E set him off to nothing' };
  const result = await followed(lab, hip);
  return farSide ? { ...result, said: `${result.said}, his own side taken` } : result;
}

/** Set off so and the seat pointed at: whether it's outlined, or null where he can't stand or it has no spot. */
async function pointedFrom(lab: Lab, c: SeatCase, seat: Seat, way: number, off: number, fixture: Fixture)
  : Promise<boolean | null> {
  const mx = (seat.ax + seat.bx) / 2, mz = (seat.az + seat.bz) / 2;
  const angle = way / WAYS * Math.PI * 2;
  let x = mx + Math.sin(angle) * off, z = mz + Math.cos(angle) * off;
  if (!clearOfProps(x, z)) return null;
  // roomOut tests the outer boundary of a free layout. A start inside
  // furniture with a polygon outline gets pushed out of reach on frame
  // one. Keep the same bearing, standing just short of the obstruction.
  const fits = () => G.arena.wall.standsIn(x, z, lab.player.radius, 0.001);
  if (!fits()) {
    for (let d = off - 0.05; d > 1 && !fits(); d -= 0.05) {
      x = mx + Math.sin(angle) * d;
      z = mz + Math.cos(angle) * d;
    }
    if (!fits() || !clearOfProps(x, z)) return null;
  }
  await standAt(lab, c, fixture, [x, z], Math.atan2(mx - x, mz - z));
  const { player } = lab;
  if (!seatSpotAt(seat, mx, mz, player.pos, player.radius)) return null;
  player.sits = true;
  lab.aim = seatMiddle(seat);
  return within(lab, () => seatLit(seat), Math.round((SIT.look + 0.5) * RATE));
}

/** What the mouse is over in the seat's place. */
function outlinedInstead(): string {
  const look = outlinedLook();
  return look ? `${look.root.name || 'something unnamed'} was` : 'nor anything else';
}

/** Where he was walking to sit, last seen. */
interface LastSeen {
  phase: string | null;
  d: number;
  best: number;
  noNearer: number;
  heldFor: number;
  x: number;
  z: number;
}

/** Followed from E until he's sat whole, gives up or runs out of time. */
async function followed(lab: Lab, hip: WatchHip): Promise<{ sat: boolean; said: string }> {
  const sitting = lab.player.sitting as unknown as SitInside;
  let last: LastSeen | null = null;
  const path: string[] = [];
  const asked = sitting.spot;
  for (let frame = 0; frame < SAT_BY * RATE; frame++) {
    // The hero can cut across his planted foot rounding the end of a bench.
    const rig = lab.player.model.joints;
    if (rig && (sitting.phase === 'walk' || sitting.phase === 'turn')) {
      const angles = measureBody(rig);
      for (const side of ['L', 'R']) hip(angles[`hip${side}.abduction`], `${sitting.phase} ${side} frame ${frame}`);
    }
    if (satWhole(lab.player.sitting.pose)) return { sat: true, said: `sat in ${(frame / RATE).toFixed(1)} s` };
    if (sitting.phase === null) return { sat: false, said: `gave up ${stoppedAt(last)}; ${wayOf(path, asked)}` };
    last = seen(lab, sitting);
    if (frame % PATH_EVERY === 0) path.push(`${last.x.toFixed(2)},${last.z.toFixed(2)}${headed(sitting)}`);
    await lab.step(1);
  }
  return { sat: false, said: `not sat after ${SAT_BY} s, ${stoppedAt(last)}; ${wayOf(path, asked)}` };
}

/** Where he headed for then, said after where he was. */
function headed(sitting: SitInside): string {
  return ` (to ${sitting.towards.x.toFixed(2)},${sitting.towards.z.toFixed(2)})`;
}

/** His way there every half second, the spot he walked to and the seat's circles. */
function wayOf(path: readonly string[], spot: SeatSpot | null): string {
  const circles = spot?.seat.circles.map((o) => `${o.x.toFixed(2)},${o.z.toFixed(2)} r ${o.r.toFixed(2)}`) ?? [];
  const to = spot ? `${spot.fx.toFixed(2)},${spot.fz.toFixed(2)}` : 'none';
  return `went ${path.join(' ')}; to ${to}; the seat ${circles.join(', ')}`;
}

/** Where he is now on his way to sit. */
function seen(lab: Lab, sitting: SitInside): LastSeen {
  const spot = sitting.spot!;
  const { x, z } = lab.player.pos;
  const d = Math.hypot(spot.fx - x, spot.fz - z);
  return { phase: sitting.phase, d, best: sitting.best, noNearer: sitting.noNearer, heldFor: sitting.heldFor, x, z };
}

/** Where he was last seen walking, and what stood in his way: the props he touches there. */
function stoppedAt(last: LastSeen | null): string {
  if (!last) return 'at once';
  const touching = G.arena.obstacles
    .map((o) => ({ o, gap: Math.hypot(last.x - o.x, last.z - o.z) - o.r }))
    .filter(({ gap }) => gap < 0.7)
    .map(({ o, gap }) => `a circle r ${o.r.toFixed(2)} ${gap.toFixed(2)} m off`);
  const near = touching.length ? `, by ${touching.join(', ')}` : '';
  return `in ${last.phase}, ${last.d.toFixed(2)} m from where he stands to sit (nearest ${last.best.toFixed(2)}, `
    + `no nearer for ${last.noNearer.toFixed(2)} s, held ${last.heldFor.toFixed(2)} s)${near}`;
}
