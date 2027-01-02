// The AI heroes of a Versus run (data/aiHeroes.ts; from the owner: "should be possible to play as mobs against AI
// playing characters... Easy, Medium, Hard, Expert", "should be possible to put 4 human mob players against 1 AI
// controlled character"). The room's host makes them as it arranges the departure (`aiHeroSpecs`: a class in turn,
// gear of the level's rarity at the run's wave), and every game of the group builds them with its other heroes,
// each in a slot after the human heroes' (`startAiHeroes`). The game that simulates the fight drives them
// (`Player.driveBy`, `entities/heroBrain.ts`): they walk, cast, are struck and fall there as a player's hero does on
// his own game, and it says so to the group as a player's game does (`aip` their state at the send rate, `aie` their
// actions as they come), each game playing them out on a timeline of their own as it plays a partner
// (`net/timeline.ts`). They choose Continue after every wave, and find no loot.
import { G } from '../state';
import { Player, type PlayerAction } from '../entities/player';
import { HeroBrain } from '../entities/heroBrain';
import { CLASSES, CLASS_IDS } from '../data/classes';
import { SLOTS } from '../data/items';
import { COOP } from '../data/balance';
import { AI_HERO, AI_LEVELS, aiLevelOf, type AiLevelId } from '../data/aiHeroes';
import { makeItem, isTwoHanded } from '../loot/items';
import { mulberry } from '../util';
import { onMessages } from '../net/messages';
import { versusNetNow } from '../net/versus';
import { Timeline, Track, Smoother, Playout, type Pose } from '../net/timeline';
import { stepNow } from '../core/steadySteps';
import { playerOut, vote } from './run';
import type { Item, Slot } from '../types';

/** An AI hero as the departure says it: his class, what he wears and his name. */
export interface AiHeroSpec { cls: string; eq: Partial<Record<Slot, Item>>; tag: string }

/** A run's AI hero on this game: driven here (`brain`), or a copy played out from the simulator's reports. */
interface AiHero {
  player: Player;
  brain: HeroBrain | null;
  /** what he did since the last frame, for the group (the simulator's) */
  said: PlayerAction[];
  playback: Playback | null;
  placed: boolean;
}

interface Playback {
  clock: Timeline;
  track: Track<AiState>;
  smooth: Smoother;
  actions: Playout<PlayerAction>;
}

/** Only a game receiving the simulator's reports needs to play them back. */
function playback(): Playback {
  return {
    clock: new Timeline(1000 / COOP.sendRate), track: new Track(), smooth: new Smoother(), actions: new Playout(),
  };
}

/** An AI hero's state as the simulator reports it: its clock (ms), place, way, facing, aim, energy's share, life. */
interface AiState { t: number; x: number; z: number; vx: number; vz: number; f: number; ax: number; az: number; e: number; l: number }

const heroes: AiHero[] = [];
let level: AiLevelId = AI_HERO.level;
let sendIn = 0;

/** The AI heroes of the run this game is in (none out of one). */
export const aiHeroes = (): readonly Player[] => heroes.map((h) => h.player);
/** Whether `p` is one of the run's AI heroes. */
export const isAiHero = (p: Player): boolean => heroes.some((h) => h.player === p);
/** What its brain pursues, including while a shot leads or deliberately misses the body. */
export const aiHeroTarget = (p: Player) => heroes.find(h => h.player === p)?.brain?.foe ?? null;
/** The level the run's AI heroes play at. */
export const aiLevelNow = (): AiLevelId => level;

/** The room's host makes `n` AI heroes for a run at wave `wave`: a class in turn from a seeded start, gear of the
 *  level's rarity at the wave's item level in every slot the class wears, a name each. */
export function aiHeroSpecs(n: number, wave: number, at: AiLevelId, seed: number, classes?: readonly string[]): AiHeroSpec[] {
  const rand = mulberry(seed);
  const first = Math.floor(rand() * CLASS_IDS.length);
  const rarity = AI_LEVELS[at].gear;
  return Array.from({ length: Math.min(n, AI_HERO.most) }, (_, i) => {
    const pick = classes?.[i];
    const cls = CLASSES[pick && CLASS_IDS.includes(pick) ? pick : CLASS_IDS[(first + i) % CLASS_IDS.length]];
    const eq: AiHeroSpec['eq'] = {};
    const offhand = cls.starterGear.some((g) => g.slot === 'offhand');
    for (const slot of SLOTS) {
      if (slot === 'offhand' && !offhand) continue;
      let it = makeItem({ slot, rarity, ilvl: Math.max(1, wave), cls, school: cls.schools?.roll[0] });
      for (let k = 0; k < 20 && slot === 'weapon' && offhand && isTwoHanded(it, cls); k++) it = makeItem({ slot, rarity, ilvl: wave, cls });
      eq[slot] = it;
    }
    return { cls: cls.id, eq, tag: `${AI_HERO.names[(first + i) % AI_HERO.names.length]} (AI)` };
  });
}

/** A departure's AI heroes made on this game, in slots from `slot`, driven here where this game simulates the fight
 *  (`drives`), their brains seeded by the departure's seed. */
export function startAiHeroes(specs: unknown, at: unknown, slot: number, seed: number, drives: boolean): void {
  endAiHeroes();
  if (!Array.isArray(specs)) return;
  level = aiLevelOf(at);
  specs.slice(0, AI_HERO.most).forEach((spec: Partial<AiHeroSpec>, i) => {
    if (!spec || typeof spec.cls !== 'string' || !CLASSES[spec.cls]) return;
    const player = new Player(spec.cls, spec.eq ?? {}, false);
    player.slot = slot + i;
    player.tag = typeof spec.tag === 'string' ? spec.tag.slice(0, 32) : `AI ${i + 1}`;
    const hero: AiHero = {
      player, brain: null, said: [], playback: drives || import.meta.env.SSR ? null : playback(), placed: drives,
    };
    if (drives) {
      const brain = new HeroBrain(player, AI_LEVELS[level], mulberry(seed + 7919 * (i + 1)));
      hero.brain = brain;
      player.driveBy({ keys: brain.keys, tell: (a) => { if (!G.run?.duel) hero.said.push(a); } });
    }
    player.reset();
    player.show(drives);
    heroes.push(hero);
    G.players.push(player);
  });
}

/** The run's fight handed on, its simulator gone (`aiFightHandedOn` in net/session.ts): this game drives the AI
 *  heroes from where its copies of them stand (`ours`), their brains seeded afresh from the departure's, or plays out
 *  the new simulator's reports of them, each copy's timeline begun again (its clock is another game's). */
export function aiHeroesHandedOn(ours: boolean, seed: number): void {
  heroes.forEach((h, i) => {
    h.playback = ours || h.brain ? null : playback();
    h.said = [];
    if (!ours || h.brain) return;
    const p = h.player;
    const brain = new HeroBrain(p, AI_LEVELS[level], mulberry(seed + 7919 * (i + 1) + 1));
    h.brain = brain;
    p.driveBy({ keys: brain.keys, tell: (a) => h.said.push(a) });
    p.vel.set(0, 0, 0);
    if (!h.placed) p.show(true);
    h.placed = true;
  });
}

/** The server's fight taken up again from a save up to a second old (`serverTakenUp` in net/fightTakeover.ts), `down`
 *  the slots lying down there: its heroes' reports begin afresh by its clock of then, and one who fell here since
 *  stands. */
export function aiHeroesTakenUp(down: readonly number[]): void {
  aiHeroesHandedOn(false, 0);
  for (const { player } of heroes) if (player.downed && !player.out && !down.includes(player.slot)) player.raise();
}

/** The mob player whose game drives the run's AI heroes leaves it with no other mob player in it to take their
 *  fight on (`aiFightHandedOn` in net/session.ts): they leave the field with him, and with no hero left the run is
 *  over for the whole mob team, every game back in the village. Returns whether there were any to take. */
export function aiHeroesLeave(): boolean {
  const driven = heroes.filter((h) => h.brain && h.player.inRun && !h.player.out);
  for (const h of driven) playerOut(h.player, 'banked');
  return driven.length > 0;
}

/** The run left: its AI heroes gone from this game. */
export function endAiHeroes(): void {
  for (const h of heroes) {
    h.brain?.letAll();
    const at = G.players.indexOf(h.player);
    if (at >= 0) G.players.splice(at, 1);
    for (const e of G.enemies) if (e.target === h.player) e.target = null;
    h.player.dispose();
  }
  heroes.length = 0;
}

/** Every frame before the heroes move: the brains here decide, each copy is played out to the moment its timeline
 *  shows, and the simulator says what its heroes did. */
export function aiHeroesFrame(dt: number): void {
  if (!heroes.length) return;
  for (const h of heroes) {
    if (h.brain) drive(h, dt);
    else if (!import.meta.env.SSR && h.playback) playOut(h, h.playback, dt);
  }
  if (!G.run?.duel) tellGroup(dt);
}

function drive(h: AiHero, dt: number): void {
  h.brain!.frame(dt);
  const r = G.run, p = h.player;
  // (they always go on: Continue chosen as the wave is cleared, never Bank)
  if (r && r.phase === 'cleared' && p.inRun && p.active && !r.votes.has(p.slot)) vote(p);
}

const _pose: Pose = { x: 0, z: 0, vx: 0, vz: 0, f: 0 };
const _shown: Pose = { x: 0, z: 0, vx: 0, vz: 0, f: 0 };

/** A copy played out from the simulator's reports, as a partner is (`playSession` in `net/session.ts`). */
function playOut(h: AiHero, copy: Playback, dt: number): void {
  if (!copy.clock.started) return;
  const at = copy.clock.advance(stepNow());
  const p = h.player;
  if (copy.track.at(at, _pose)) {
    const shown = copy.smooth.follow(_pose, copy.track, dt, _shown), s = copy.track.dataAt(at)!;
    const r = p.remote;
    r.x = shown.x; r.z = shown.z; r.vx = shown.vx; r.vz = shown.vz; r.f = shown.f; r.ax = s.ax; r.az = s.az;
    p.energy = s.e * p.stats.maxEnergy;
    if (p.alive) p.life = s.l;
    if (!h.placed) {
      h.placed = true;
      p.show(true);
    }
  }
  for (const a of copy.actions.due(at)) p.replay(a);
}

const r2 = (v: number): number => Math.round(v * 100) / 100;

/** The simulator's word of its heroes to the group: their actions each frame, their state at the send rate. */
function tellGroup(dt: number): void {
  const net = versusNetNow();
  if (!net || !net.simulates()) {
    for (const h of heroes) h.said.length = 0;
    return;
  }
  const group = net.group(), t = Math.round(stepNow() * 10) / 10;
  sendIn -= dt;
  const due = sendIn <= 0;
  if (due) sendIn = 1 / COOP.sendRate;
  heroes.forEach((h, i) => {
    if (!h.brain) return;
    if (h.said.length) {
      if (group.length) net.send({ t: 'aie', k: net.key(), i, at: t, a: h.said }, group);
      h.said = [];
    }
    if (!due || !group.length) return;
    const p = h.player;
    const s: AiState = {
      t, x: r2(p.pos.x), z: r2(p.pos.z), vx: r2(p.vel.x), vz: r2(p.vel.z), f: r2(p.facing),
      ax: r2(p.aim.x), az: r2(p.aim.z), e: r2(p.energy / p.stats.maxEnergy), l: r2(p.life),
    };
    net.send({ t: 'aip', k: net.key(), i, s }, group);
  });
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

if (!import.meta.env?.SSR) onMessages(['aip', 'aie'], (m, from) => {
  const net = versusNetNow();
  if (!net || G.mode !== 'run' || m.k !== net.key() || from !== net.simulator()) return;
  const h = heroes[num(m.i)];
  const copy = h?.playback;
  if (!copy) return;
  if (m.t === 'aip') {
    const s = m.s as Record<string, unknown> | undefined;
    if (!s) return;
    const state: AiState = {
      t: num(s.t), x: num(s.x), z: num(s.z), vx: num(s.vx), vz: num(s.vz), f: num(s.f), ax: num(s.ax), az: num(s.az),
      e: Math.min(1, Math.max(0, num(s.e))), l: Math.max(0, num(s.l)),
    };
    copy.clock.heard(state.t);
    copy.track.add(state.t, { x: state.x, z: state.z, vx: state.vx, vz: state.vz, f: state.f }, state);
    return;
  }
  if (!Array.isArray(m.a)) return;
  const at = num(m.at);
  copy.clock.heard(at);
  for (const a of m.a.slice(0, 64)) copy.actions.push(at, a as PlayerAction);
});
