// A sit filmed whole (`lab sit --film`), as a player sees it beside him: he sets off from where he stands, sits for a
// moment, is asked to step and stands again, one camera throughout, its frames made into an mp4 by the command.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Lab, Pictured, Report, Tile } from './lab';
import { G } from '../../../src/state';
import { setRootClass } from './rootShown';
import type { Seat } from '../../../src/world/seats';
import { tunable } from '../../../src/core/tuning';
import { filmFrame, type Aim } from './decorShots';
import { FootTrails } from './footTrails';
import { holdingsAsked, type Holding } from './sitHoldings';
import { putsBy } from './sitHung';
import { CASES, letSitIdle, satWhole, seatMiddle, showPlace, standAt, startOff, within, type SeatCase } from './sit';

/** the game's frames to one of the film's: 30 a second */
const EVERY = 2;
const RATE = 60;
/** how long he may wait before he sets off, and take to sit (s) */
const OFF_BY = 12;
const SAT_BY = 8;
/** how long he's filmed sat, and from the step he's asked for (s) */
const SITS = 1.2;
const RISES = 2.4;
/** how much longer where he takes up again what he put by (s), and what's filmed after he's done */
const TAKES_BACK = 6;
const AFTER = 0.6;
/** where the camera stands: round from ahead of him as he sits (rad), looking how far over the seat and
 *  before it, where he stands as he goes down (m), how far off (m), how wide */
const VIEW = tunable('sitFilm', { round: 0.75, up: 0.3, before: 0.4, distance: 4.3, fov: 40 });
/** how much nearer the seat than `startOff` he sets off from (m): it changes which foot he comes in on, and so which
 *  trails as he goes round a chess chair (40 cm behind its hip from some places, 25 from others) */
const FROM = tunable('sitFrom', { nearer: 0 });
/** by a fire, from before him past its flames (from the owner: "when you show near fire, you need to show from front,
 *  so I can see"): how far round from straight ahead (rad), how high (a
 * share of its distance), looking how high over the
 *  ground where he sits, how far off (m) */
const FIRE_VIEW = { round: -0.8, high: 0.4, up: 0.35, distance: 3.6 };

/** The camera by a fire: before him and to one side, looking at where he sits. */
function fireAim(seat: Seat, at: readonly [number, number]): Aim {
  const out = new Vec3(at[0] - seat.ax, 0, at[1] - seat.az).normalize();
  const ahead = Math.atan2(-out.x, -out.z) + FIRE_VIEW.round;
  const spot = new Vec3(seat.ax, seatMiddle(seat).y + FIRE_VIEW.up, seat.az).addScaledVector(out, seat.sit);
  return {
    at: spot,
    from: new Vec3(Math.sin(ahead), FIRE_VIEW.high, Math.cos(ahead)).normalize(),
    distance: FIRE_VIEW.distance,
    fov: VIEW.fov,
  };
}

/** The spot of `seat` nearest `at`, where he sits. */
function nearestOn(seat: Seat, at: readonly [number, number]): Vec3 {
  const along = new Vec3(seat.bx - seat.ax, 0, seat.bz - seat.az);
  const to = new Vec3(at[0] - seat.ax, 0, at[1] - seat.az);
  const share = Math.min(1, Math.max(0, to.dot(along) / Math.max(1e-6, along.lengthSq())));
  const spot = seatMiddle(seat);
  return spot.set(seat.ax, spot.y, seat.az).addScaledVector(along, share);
}

/** The chess board kept from opening over a seat at it as he sits: open, he's looked at through his own eyes, his body
 *  out of the picture. (A window of the page's own is open, as the board sees it, till it's taken away.) */
export function boardHeldShut(): HTMLElement {
  const held = document.createElement('div');
  held.className = 'modal';
  held.style.display = 'none';
  document.body.append(held);
  return held;
}

/** One seat's sit, frame by frame, and how far a foot trailed on his way in. */
async function filmed(lab: Lab, c: SeatCase, fixture: Fixture): Promise<{ tiles: Tile[]; trails: string }> {
  await showPlace(lab, c, fixture);
  const seat = c.pick(G.arena.seats);
  if (!seat) throw new Error(`lab: sit: no ${c.name} to film`);
  const { at: [startX, startZ], facing } = startOff(seat);
  const at: [number, number] = [startX + Math.sin(facing) * FROM.nearer, startZ + Math.cos(facing) * FROM.nearer];
  await standAt(lab, c, fixture, at, facing);
  letSitIdle(lab, seat);
  const { player } = lab;
  if (!await within(lab, () => player.sitting.under, OFF_BY * RATE)) throw new Error('lab: sit: he never set off');
  const middle = nearestOn(seat, at);
  const ahead = Math.atan2(at[0] - middle.x, at[1] - middle.z) + VIEW.round;
  const before = new Vec3(at[0] - middle.x, 0, at[1] - middle.z).setLength(VIEW.before);
  const aim: Aim = seat.ground ? fireAim(seat, at) : {
    at: middle.clone().add(before).add(new Vec3(0, VIEW.up, 0)),
    from: new Vec3(Math.sin(ahead), 0.25, Math.cos(ahead)).normalize(),
    distance: VIEW.distance,
    fov: VIEW.fov,
  };
  const tiles: Tile[] = [];
  const trails = new FootTrails();
  const film = async (frames: number, keys: string[], done: () => boolean): Promise<void> => {
    for (let frame = 0; frame < frames && !done(); frame += EVERY) {
      // (tapped: a key held would walk him off)
      await lab.step(EVERY, () => ({ keys: frame === 0 ? keys : [] }));
      trails.observe(player, tiles.length);
      const png = `data:image/jpeg;base64,${filmFrame(lab, aim, true)}`;
      tiles.push({ view: String(tiles.length), png, width: 0, height: 0 });
    }
  };
  const shut = c.atBoard ? boardHeldShut() : null;
  await film(SAT_BY * RATE, [], () => satWhole(player.sitting.pose));
  await film(SITS * RATE, [], () => false);
  if (shut) {
    // (what closing the board does)
    player.sitting.stand();
    await film(SAT_BY * RATE, [], () => !player.sitting.under);
    await film(AFTER * RATE, [], () => false);
    shut.remove();
    return { tiles, trails: trails.summary };
  }
  const hung = putsBy(lab);
  await film((RISES + (hung ? TAKES_BACK : 0)) * RATE, ['w'], () => hung && !player.sitting.under);
  if (hung) await film(AFTER * RATE, [], () => false);
  return { tiles, trails: trails.summary };
}

/** Every seat asked for, with each way asked for of holding his weapons (his own as set up, none named), a moment each,
 *  its label the film's name. */
export async function sitClips(
  lab: Lab, seats: readonly string[] | undefined, fixture: Fixture = {}, asked: readonly string[] = [],
): Promise<Report> {
  const moments: Pictured[] = [];
  const lines: string[] = [];
  // (the run's bar stands over his legs)
  setRootClass('hud', 'hidden', true);
  for (const c of CASES.filter((each) => !seats?.length || seats.includes(each.name))) {
    const holdings: Holding[] = asked.length ? holdingsAsked(asked) : [{ name: '', fixture: {} }];
    for (const { name, fixture: held } of holdings) {
      const { tiles, trails } = await filmed(lab, c, { ...fixture, ...held, fresh: true });
      const label = [lab.player.cls.id, name, c.name].filter(Boolean).join(' ');
      moments.push({ label, notes: [], tiles });
      if (trails) lines.push(`${label}: ${trails}`);
    }
  }
  return { text: lines.join('\n'), problems: [], moments };
}
