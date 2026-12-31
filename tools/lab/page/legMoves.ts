// The moves `lab legturns` follows a hero's legs through: each one where the pose has a leg for itself for a while and
// the leg IK takes it back after (`models/ik.ts`'s part blend): the Warrior's lunges, spin, charges and leap, the
// Ranger's Moonleap (retired, kept in its lab), and every hero's sit; and by name, the other bodies' whose legs are
// handed over (legMovesOthers.ts). Each is set up, begun and told frame by frame what the player presses; `lab
// legturns` reads or films it.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Frame, Lab } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { HeldStyle } from '../../../src/types';
import { G } from '../../../src/state';
import { seatSpot } from '../../../src/world/chessTable';
import type { Seat } from '../../../src/world/seats';
import { bindKnown, holdFor, pressing, skillNamed } from './cast';
import { closeDialogs } from '../../../src/ui/dialogs';
import { goInto } from './decorStand';
import type { LegBody } from './legShares';
import { CASES, letSitIdle, satWhole, showPlace, standAt, startOff, type SeatCase } from './sit';
import { toVillage } from './village';

/** frames a second of the lab's clock */
const RATE = 60;
/** where he casts from and the way he faces: 16 m of floor clear of props before him (`moonleap.ts`'s spot) */
const SPOT: [number, number] = [-11, -12];
const FACING = Math.PI / 2;
/** how far ahead the aim is, and the foe where a skill needs one to cast at (m) */
const AIM_AHEAD = 12;
const FOE_AHEAD = 5;
/** a foe's rise, and his walk to a seat and down onto it, at most (frames) */
const RISE_MOST = 300;
const SIT_MOST = 20 * RATE;
/** how long he's followed sat before he's asked up, how long the step's key is tapped, and how long after (frames) */
const SAT_FOR = 30;
const TAP = 3;
const UP_FOR = 240;

/** A move begun: how many frames it's followed, what's pressed in each, and whether a frame is part of it yet (his
 *  walk to a seat isn't). */
export interface Begun {
  frames: number;
  input: (frame: number) => Frame;
  /** the move over before its frames are (up again from a seat, his legs settled) */
  over: () => boolean;
  partOf: () => boolean;
  /** what never happened, once it's over: none if the move was the one meant */
  missed: () => string | null;
  /** whose legs are followed (the hero's when none is given) */
  body?: LegBody;
}

/** A move by its name: how he's set up and begins it. */
export interface LegMove {
  name: string;
  begin: (lab: Lab, fixture: Fixture) => Promise<Begun>;
}

/** A skill's cast: its behaviour's name, the way he holds his weapons for it, how long it's followed (frames), and
 *  what else it needs. */
interface CastMove {
  name: string;
  skill: string;
  gear?: HeldStyle;
  frames: number;
  /** a foe ahead to cast it at */
  foe?: boolean;
  /** its key held this long (frames), where not as `cast` holds it */
  held?: number;
  /** a skill taken out of play, given to him first */
  retired?: boolean;
}

/** how long the leg IK takes to have the legs whole again after a move (its weights' easing), with room (frames) */
export const EASED = 75;

const CASTS: Record<string, CastMove[]> = {
  warrior: [
    { name: 'fangs', skill: 'twinFangs', gear: 'dual', frames: 60 + EASED },
    { name: 'cleave', skill: 'cleave', gear: 'oneHanded', frames: 40 + EASED },
    { name: 'power', skill: 'powerStrike', gear: 'oneHanded', frames: 200 + EASED },
    { name: 'powerDual', skill: 'powerStrike', gear: 'dual', frames: 200 + EASED },
    { name: 'powerTwo', skill: 'powerStrike', gear: 'twoHanded', frames: 200 + EASED },
    { name: 'tempest', skill: 'tempest', gear: 'shield', frames: 120 + EASED, held: 90 },
    { name: 'tempestTwo', skill: 'tempest', gear: 'twoHanded', frames: 120 + EASED, held: 90 },
    { name: 'charge', skill: 'bullRush', gear: 'shield', frames: 90 + EASED },
    { name: 'chargeTwo', skill: 'bullRush', gear: 'twoHanded', frames: 90 + EASED },
    { name: 'pounce', skill: 'pounce', gear: 'bare', frames: 70 + EASED, foe: true },
    { name: 'bloodrush', skill: 'bloodrush', gear: 'bare', frames: 90 + EASED },
  ],
  ranger: [{ name: 'moonleap', skill: 'moonleap', frames: 260, retired: true }],
};

/** the seats every hero sits on for it: a log his feet hang from, a low stone, and the floor by a fire */
const SEATS = ['log', 'stone', 'fire'];
/** and the seats drawn up to a chessboard, which he steps back from as he
 * rises: the tavern's stool, which stands still,
 *  and the library's chair, which slides */
const AT_BOARDS = [
  { name: 'sitBoardStool', room: 'tavern', pick: (seat: Seat) => Boolean(seat.entry && !seat.entry.slide) },
  { name: 'sitBoardChair', room: 'library', pick: (seat: Seat) => Boolean(seat.entry?.slide) },
] as const;

/** The moves of `hero`'s, the casts first. */
export function legMovesOf(hero: string): LegMove[] {
  const casts = (CASTS[hero] ?? []).map((cast) => ({
    name: cast.name,
    begin: (lab: Lab, fixture: Fixture) => beginCast(lab, cast, fixture),
  }));
  const sits = CASES.filter((seat) => SEATS.includes(seat.name)).map((seat) => ({
    name: `sit${seat.name[0].toUpperCase()}${seat.name.slice(1)}`,
    begin: (lab: Lab, fixture: Fixture) => beginSit(lab, seat, fixture),
  }));
  const atBoards = AT_BOARDS.map((board) => ({
    name: board.name,
    begin: (lab: Lab, fixture: Fixture) => beginAtBoard(lab, board, fixture),
  }));
  return [...casts, ...sits, ...atBoards];
}

/** The point `ahead` m before his spot. */
const before = (ahead: number): Vec3 =>
  new Vec3(SPOT[0] + Math.sin(FACING) * ahead, 0, SPOT[1] + Math.cos(FACING) * ahead);

/** A husk risen ahead of him, kept where it stands from then on by `holdFoe`. */
async function standFoe(lab: Lab): Promise<Enemy> {
  const foe = lab.spawnFoe('husk', before(FOE_AHEAD));
  await lab.until(() => foe.spawning <= 0, RISE_MOST, 'the foe never rose');
  return foe;
}

function holdFoe(foe: Enemy): void {
  const spot = before(FOE_AHEAD);
  foe.pos.set(spot.x, foe.pos.y, spot.z);
  foe.cd = 99;
}

/** A skill taken out of play given back to him, as its own lab gives it. */
async function giveRetired(skill: string): Promise<void> {
  const { MOONLEAP } = await import('../../../src/data/retired');
  const { SKILL_IMPLS } = await import('../../../src/combat/skills/index');
  G.player.known.set(skill, { def: MOONLEAP, impl: SKILL_IMPLS.moonleap });
}

/** The skill cast as the player casts it: its key held over the aim ahead, then let go, and he's followed on. */
async function beginCast(lab: Lab, cast: CastMove, fixture: Fixture): Promise<Begun> {
  G.arena.restoreProps();
  const gear = cast.gear ?? fixture.gear;
  await lab.setup({ ...fixture, gear, at: SPOT, facing: FACING, fresh: true });
  if (cast.retired) await giveRetired(cast.skill);
  bindKnown(cast.skill);
  const { key, def } = skillNamed(cast.skill);
  const hero = G.player;
  hero.cooldowns.clear();
  hero.energy = hero.stats.maxEnergy;
  const foe = cast.foe ? await standFoe(lab) : null;
  const aim = before(foe ? FOE_AHEAD : AIM_AHEAD);
  const held = cast.held ?? Math.max(TAP, Math.round(holdFor(def) * RATE));
  let acted = false;
  return {
    frames: cast.frames,
    input: (frame) => {
      if (foe?.alive) holdFoe(foe);
      // (a charged skill has come only once the strike it's gathered in has all his strength)
      const going = Boolean(hero.casting || hero.channel || hero.dash);
      acted ||= def.charged ? Boolean(hero.casting?.motion?.peak) : going;
      return pressing(key, aim, frame < held);
    },
    over: () => false,
    partOf: () => true,
    missed: () => (acted ? null : `${def.name} was never cast`),
  };
}

/** Him sat on the seat and got up from it by a step's key tapped, followed from where he begins to go down. */
async function beginSit(lab: Lab, seat: SeatCase, fixture: Fixture): Promise<Begun> {
  await showPlace(lab, seat, fixture);
  const picked = seat.pick(G.arena.seats);
  if (!picked) throw new Error(`lab: legturns: the ${seat.place} has no ${seat.name} to sit on`);
  const { at, facing } = startOff(picked);
  await standAt(lab, seat, fixture, at, facing);
  letSitIdle(lab, picked);
  const { sitting } = lab.player;
  let satFor = 0;
  let upFor = 0;
  return {
    frames: SIT_MOST,
    input: () => {
      if (satWhole(sitting.pose) || satFor > SAT_FOR) satFor++;
      if (satFor > SAT_FOR && !sitting.pose) upFor++;
      return satFor > SAT_FOR && satFor <= SAT_FOR + TAP ? { keys: ['w'] } : {};
    },
    over: () => upFor > Math.min(UP_FOR, EASED),
    partOf: () => Boolean(sitting.pose) || upFor > 0,
    missed: () => (satFor === 0 ? 'he never sat' : upFor === 0 ? 'he never got up' : null),
  };
}

/** Him sent to a seat at a chessboard, as a game's start sends him, and got up from it as the board's panel, which
 *  opens as he sits, is closed. */
async function beginAtBoard(lab: Lab, board: (typeof AT_BOARDS)[number], fixture: Fixture): Promise<Begun> {
  await toVillage(lab);
  await goInto(lab, board.room);
  lab.wield(fixture);
  const seat = G.arena.seats.find(board.pick);
  const spot = seat && seatSpot(seat);
  if (!spot) throw new Error(`lab: legturns: the ${board.room} has no seat at a board`);
  const { player } = lab;
  const { sitting } = player;
  // (a set-up holds him off every seat: getting up from this one, he'd be put standing in a frame)
  player.sits = true;
  sitting.takeSeat(player, spot);
  let satFor = 0;
  let upFor = 0;
  return {
    frames: SIT_MOST,
    input: () => {
      if (satWhole(sitting.pose) && ++satFor === SAT_FOR) closeDialogs();
      if (satFor >= SAT_FOR && !sitting.pose) upFor++;
      return {};
    },
    over: () => upFor > EASED,
    partOf: () => Boolean(sitting.pose) || upFor > 0,
    missed: () => (satFor === 0 ? 'he never sat' : upFor === 0 ? 'he never got up' : null),
  };
}
