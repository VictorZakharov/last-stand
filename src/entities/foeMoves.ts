// Every move a foe a Versus player possesses can make (net/versus.ts, possessed.ts), each on a key of its own (from the
// owner: "player need to have full control over their mob... including all possible attacks they can launch at any
// given time", "with reasonable cooldown ofc, no skill spamming", "attacks should reflect on the skill bar too, with
// descriptions"). A move is one of the foe's own attacks as its AI makes it, started now where the player aims, and
// held to its own cooldown, never shorter than its AI keeps it to. The core ways of fighting's are here; a boss's own
// file registers its kit's (`foeMoves`), as it registers its AI.
import { G } from '../state';
import { BOSS_AI } from '../data/enemies';
import { fx, CORE_ATTACKS as A } from './enemyAI';
import { EVADE_HOW } from './evade';
import { inObstacle } from '../world/collision';
import { lineClear } from '../world/navigation';
import { rand } from '../util';
import type { Enemy } from './enemy';
import type { Player } from './player';

/** how far from the aim a hero may stand and still be the one attacked (m, past his body) */
const AIM_NEAR = 6;

/** The hero in the fight nearest the aim (x, z), within `AIM_NEAR` past his body, or null. */
export function aimedHero(x: number, z: number): Player | null {
  let best: Player | null = null, bd = Infinity;
  for (const p of G.players) {
    if (!p.active) continue;
    const d = Math.hypot(p.pos.x - x, p.pos.z - z) - p.radius;
    if (d < bd) { bd = d; best = p; }
  }
  return bd <= AIM_NEAR ? best : null;
}

/** Where the player aims a move: the floor's point, and the hero there if one stands near it. */
export interface MoveAim { x: number; z: number; hero: Player | null }

/** One move: its name and words for the bar, how long before it may come again (s, by the foe), and its start. */
export interface FoeMove {
  name: string;
  about: string;
  /** its cooldown for this foe (s) */
  every: (e: Enemy) => number;
  /** whether it can be made now (a foe with no projectile shoots nothing); none: always */
  can?: (e: Enemy) => boolean;
  /** start it at `aim`, where the fight is simulated; false if it couldn't (its cooldown then isn't spent) */
  go: (e: Enemy, aim: MoveAim) => boolean;
}

/** every way of fighting's moves, by its `ai` kind */
const MOVES = new Map<string, FoeMove[]>();

/** A way of fighting's moves given (a boss's file, as it loads). */
export function foeMoves(kinds: Record<string, FoeMove[]>): void {
  for (const [kind, list] of Object.entries(kinds)) MOVES.set(kind, list);
}

/**
 * a way of fighting's own work each frame while played (a charge run on, a phase's own event: the Stag's), true while it
 * holds the foe so its player's steering waits; registered by a boss's file, as its moves are
 */
const FRAMES = new Map<string, (e: Enemy, dt: number) => boolean>();
export function foeFrames(kinds: Record<string, (e: Enemy, dt: number) => boolean>): void {
  for (const [kind, step] of Object.entries(kinds)) FRAMES.set(kind, step);
}
/** Foe `e`'s own frame while played (false: nothing holds it). */
export const ownFrame = (e: Enemy, dt: number): boolean => FRAMES.get(e.def.ai)?.(e, dt) ?? false;

/** Foe `e`'s moves, those it can make. */
export const movesOf = (e: Enemy): FoeMove[] => (MOVES.get(e.def.ai) ?? []).filter((m) => !m.can || m.can(e));

/**
 * A played foe's energy (from the owner: "for mobs, do we need energy at all ? we need to find use for it"): a pool
 * that starts full as it's possessed and fills again at `perSecond`, each move past its first (its plain blow, free)
 * costing it by how heavy the move is, its cooldown's seconds times `perCooldown`, from `least` to `most`. Off
 * cooldown, a foe still can't fire every special back to back: its player chooses, as a hero chooses with his. Kept
 * where the fight is simulated, in the foe's brain; its player's bar is told it with each move (`vsm`).
 */
export const FOE_ENERGY = { pool: 100, perSecond: 6, perCooldown: 6, least: 15, most: 60 } as const;
/** the brain's keys the energy is kept under: what it was, and when */
const ENERGY = 'vsEnergy', ENERGY_AT = 'vsEnergyAt';

/** Energy foe `e`'s move `i` costs (its first, none). */
export function moveCost(e: Enemy, move: FoeMove, i: number): number {
  if (i === 0) return 0;
  const cost = Math.round(move.every(e) * FOE_ENERGY.perCooldown);
  return Math.max(FOE_ENERGY.least, Math.min(FOE_ENERGY.most, cost));
}
/** Energy `had` at `at` (game time), filled since to now. */
export const energyFilled = (had: number, at: number): number =>
  Math.min(FOE_ENERGY.pool, had + Math.max(0, G.time - at) * FOE_ENERGY.perSecond);
/** Foe `e`'s energy now (full if it has spent none). */
export const energyOf = (e: Enemy): number =>
  e.brain[ENERGY_AT] === undefined ? FOE_ENERGY.pool : energyFilled(e.brain[ENERGY], e.brain[ENERGY_AT]);
/** Foe `e`'s energy set to `energy` now (a lab's plant). */
export function setEnergy(e: Enemy, energy: number): void {
  e.brain[ENERGY] = energy;
  e.brain[ENERGY_AT] = G.time;
}
/** Foe `e`'s energy filled again (its possession begun). */
export function fillEnergy(e: Enemy): void {
  delete e.brain[ENERGY];
  delete e.brain[ENERGY_AT];
}

/** the brain's key a move's next time is kept under */
const readyKey = (i: number): string => `vsMove${i}`;
/** Seconds till foe `e`'s move `i` may come again (0: now). */
export const moveIn = (e: Enemy, i: number): number => Math.max(0, (e.brain[readyKey(i)] ?? 0) - G.time);

/**
 * Foe `e`'s move `i` made at `aim`, where the fight is simulated, if it's ready and the foe is free: its cooldown spent,
 * and the seconds till it's ready again returned (null: not made).
 */
export function makeMove(e: Enemy, i: number, target: MoveAim | { ax: number; az: number }): number | null {
  const move = movesOf(e)[i];
  if (!move || e.action || moveIn(e, i) > 0 || e.dazed > 0 || e.frozen > 0 || e.spawning > 0) return null;
  const cost = moveCost(e, move, i);
  const energy = energyOf(e);
  if (energy < cost) return null;
  // A held key can reach here every tick. Only resolve the controller's target for a usable move.
  const aim = 'hero' in target ? target : { x: target.ax, z: target.az, hero: aimedHero(target.ax, target.az) };
  e.faceTo(aim.x, aim.z);
  if (!move.go(e, aim)) return null;
  e.brain[ENERGY] = energy - cost;
  e.brain[ENERGY_AT] = G.time;
  const every = move.every(e);
  e.brain[readyKey(i)] = G.time + every;
  return every;
}

/** what a move's target is where no hero stands at the aim: the floor's point, still */
interface Mark { pos: { x: number; y: number; z: number }; vel: { x: number; y: number; z: number }; radius: number; slot: number }
const mark: Mark = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, radius: 0, slot: -1 };

/** `then` run with foe `e`'s target the hero aimed at, or the floor's point (its own target given back after). */
function at(e: Enemy, aim: MoveAim, then: () => void): void {
  const own = e.target;
  mark.pos.x = aim.x;
  mark.pos.z = aim.z;
  e.target = aim.hero ?? (mark as unknown as Player);
  then();
  e.target = own;
}

/** The aim held to `reach` m off the foe's middle, its way kept. */
function within(e: Enemy, aim: MoveAim, reach: number): MoveAim {
  const dx = aim.x - e.pos.x, dz = aim.z - e.pos.z, d = Math.hypot(dx, dz);
  if (d <= reach || d < 1e-3) return aim;
  return { x: e.pos.x + (dx / d) * reach, z: e.pos.z + (dz / d) * reach, hero: aim.hero };
}

/** The action's share of its time at which its blow lands (the data's one clock). */
const hitShare = (e: Enemy): number => e.def.windup / (e.def.windup + e.def.recover);
const actionTime = (e: Enemy): number => e.def.windup + e.def.recover;

/** A swing at whoever stands in reach before it as it lands (none: a swing at the air). */
const swing: FoeMove = {
  name: 'Strike', about: 'A blow at the hero before you, if he is in reach as it lands.',
  every: (e) => e.def.cooldown,
  go(e, aim) {
    e.startAction('attack', actionTime(e), [[hitShare(e), () => {
      const hero = aim.hero;
      if (hero?.active && Math.hypot(hero.pos.x - e.pos.x, hero.pos.z - e.pos.z) < e.def.range + hero.radius + 0.5) {
        at(e, aim, () => A.meleeStrike(e));
      }
    }]]);
    return true;
  },
};

/** A bolt at the aim. */
const bolt: FoeMove = {
  name: 'Bolt', about: 'A bolt at where you aim, led ahead of a hero who moves.',
  every: (e) => e.def.cooldown,
  can: (e) => !!e.def.projectile,
  go(e, aim) {
    fx('cast');
    e.startAction('attack', actionTime(e), [[hitShare(e), () => at(e, aim, () => A.fireBolt(e))]]);
    return true;
  },
};

/** A blink a few metres the way it aims, to a spot it could walk to, clear of props and the wall. */
const blink: FoeMove = {
  name: 'Blink', about: 'Tear out of the air and form again a few metres the way you aim.',
  every: () => 4,
  can: (e) => e.def.evade?.how === 'blink',
  go(e, aim) {
    const reach = e.def.evade?.reach ?? [3, 5];
    const dx = aim.x - e.pos.x, dz = aim.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
    const edge = G.arena.radius - e.radius - 1.2;
    for (let far = Math.min(reach[1], Math.max(reach[0], d)); far >= 1.5; far -= 0.5) {
      const x = e.pos.x + (dx / d) * far, z = e.pos.z + (dz / d) * far;
      if (Math.hypot(x, z) > edge || inObstacle({ x, z }, e.radius) || !lineClear(e.pos.x, e.pos.z, x, z, e.radius)) continue;
      fx('evade', e.id, EVADE_HOW.blink, x, z);
      return true;
    }
    return false;
  },
};

/** Down into the ground, the cap alone left over it, as a shot comes. */
const duck: FoeMove = {
  name: 'Duck', about: 'Sink into the ground, your cap alone left showing: shots fly over you.',
  every: () => 3,
  can: (e) => e.def.evade?.how === 'duck',
  go(e) {
    fx('evade', e.id, EVADE_HOW.duck, e.pos.x, e.pos.z);
    return true;
  },
};

/** A slam on the floor ahead, towards the aim, ringed as it winds up. */
const slam: FoeMove = {
  name: 'Slam', about: 'Bring both fists down ahead of you: every hero in the ring is struck.',
  every: (e) => e.def.cooldown,
  go(e, aim) {
    const r = e.def.slamRadius ?? 3, to = within(e, aim, e.def.range * 0.6);
    A.slamRing(e, to.x, to.z, r, e.def.windup, 0xff3020);
    e.startAction('slam', actionTime(e), [[hitShare(e), () => A.slamAt(e, to.x, to.z, r)]]);
    return true;
  },
};

/** Its throw (a lava chunk, a vine) at the aim, within its reach. */
const thrown: FoeMove = {
  name: 'Throw', about: 'Throw at where you aim: a chunk of lava that bursts and burns, or a vine that holds a hero.',
  every: (e) => e.def.throws!.cooldown,
  can: (e) => !!e.def.throws,
  go(e, aim) {
    const th = e.def.throws!, to = within(e, aim, th.reach);
    e.startAction('throw', th.windup + th.recover, [[th.windup / (th.windup + th.recover), () => at(e, to, () => A.throwAt(e))]]);
    return true;
  },
};

/** A boss's slam round where it stands. */
const bossSlam: FoeMove = {
  name: 'Slam', about: 'Slam the ground round you: every hero in the ring is struck.',
  every: (e) => e.def.cooldown,
  go(e) {
    const r = e.def.slamRadius ?? 5, accent = e.def.accent ?? 0xb070ff, x = e.pos.x, z = e.pos.z;
    A.slamRing(e, x, z, r, e.def.windup, accent);
    e.startAction('slam', actionTime(e), [[hitShare(e), () => A.slamAt(e, x, z, r, accent)]]);
    return true;
  },
};

/** A boss's two volleys of bolts fanned about the aim. */
const bossVolley: FoeMove = {
  name: 'Volley', about: 'Two fans of bolts at where you aim, the second led ahead of a hero who moves.',
  every: (e) => e.def.cooldown * BOSS_AI.volleyCooldown,
  can: (e) => !!e.def.projectile,
  go(e, aim) {
    e.startAction('cast', 1.3, [
      [0.45, () => { at(e, aim, () => A.volley(e, BOSS_AI.volleys[0], 0, false)); fx('cast'); }],
      [BOSS_AI.lastVolleyShare, () => at(e, aim, () => A.volley(e, BOSS_AI.volleys[1], 0.07, true))],
    ]);
    return true;
  },
};

/** A boss's summons round it, while the arena isn't crowded. */
const bossSummon: FoeMove = {
  name: 'Summon', about: 'Roar, and call your minions up round you (not while the arena is crowded).',
  every: () => BOSS_AI.summonEvery,
  go(e) {
    if (G.enemies.filter((x) => x.alive && !x.ally).length >= BOSS_AI.crowd) return false;
    e.startAction('roar', 1.4, [[0.5, () => A.bossSummon(e)]]);
    return true;
  },
};

foeMoves({
  melee: [swing],
  ranged: [bolt, blink, duck],
  slam: [slam, thrown],
  boss: [bossSlam, bossVolley, bossSummon],
});

/** the core moves, for a boss's own list to take one of (the Sentinel's slam is the brute's) */
export const CORE_MOVES = { swing, slam, thrown, bossSlam, bossVolley, bossSummon };

/** (a move's time, rolled as the AI rolls it: for a boss's own kit) */
export const rolled = (s: number, by = 0.1): number => s * rand(1 - by, 1 + by);
