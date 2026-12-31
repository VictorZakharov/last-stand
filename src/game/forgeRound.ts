// The forge's round shared by the party (from Kenneth: "good to watch same scenery on both ... player can block odo";
// "ensure everything in synced for all people in party"): the smith at his work, the donkey, and the swords' way to
// Odo's shop go by one round (net/sharedRound.ts), so everybody in the village sees the same of them at the same moment
// and any of them can stand in their way. This is where it meets the room: who's in the village and where, what's sent
// (`forge`, how the leader's round goes, a few numbers eight times a second; `forge?`, what the others ask of it).
import { guiding, offDuty } from '../chess/villagers';
import { ROOM_IDS } from '../data/houses';
import type { Player } from '../entities/player';
import { onMessages } from '../net/messages';
import { isGuest } from '../net/role';
import { hostOf, selfId, sendTavern, session } from '../net/session';
import { type Party, type Round, type RoundSaid, SharedRound, STEP } from '../net/sharedRound';
import { G } from '../state';
import { inShop } from '../world/shopWay';
import type { PickupStands } from '../world/swordPickup';

/** How it all stands as the smith begins on another sword: where he is, how many hang by him and how many he's made; the
 *  donkey, the empty crate and the hay; how each sword in Odo's rack lies. */
export interface ForgeStands { at: [number, number, number]; hung: number; made: number; pickup: PickupStands; rack: (1 | -1)[] }

/** the forge's works, once they're built; and whether anything of it can be told to others yet */
let works: Round<ForgeStands> | null = null;
export const forgeRound = new SharedRound<ForgeStands>({
  tick: (last, time) => works?.tick(last, time),
  hears: (what, how) => works?.hears(what, how),
  put: (stands) => works?.put(stands),
});
export const forgeWorks = (built: Round<ForgeStands>): void => { works = built; };

const ALONE: Party<ForgeStands> = { self: '', host: '', others: [], say: () => {}, ask: () => {} };
let ready = false;
/** All of it is built here: it can be the party's. */
export function forgeReady(): void { ready = true; if (inVillage().length) forgeRound.joins(); }

const inVillage = (): string[] => [...session.peers.values()].filter((peer) => peer.player && !peer.inRun).map((peer) => peer.id);
function party(): Party<ForgeStands> {
  const others = ready ? inVillage() : [];
  if (!others.length) return ALONE;
  const self = selfId();
  return {
    self, others, host: isGuest() ? hostOf() : self,
    say: (said, to) => sendTavern({ t: 'forge', ...said }, to),
    ask: (of) => sendTavern({ t: 'forge?' }, of),
  };
}

let room = '';
/** A frame of it: how long of its own time went by (s), and whether it was run through unseen. */
export function stepForgeRound(dt: number): { gone: number; unseen: boolean } {
  // (come into a room as a guest, the round there is the one)
  const now = isGuest() ? hostOf() && session.code : '';
  if (now !== room) { room = now; if (now) forgeRound.joins(); }
  tellsOdo();
  const { steps, unseen } = forgeRound.frame(dt, party());
  return { gone: steps * STEP, unseen };
}

/** Begun afresh, as he's back from a run; what the others have of it is taken up, if they were here. */
export const beginForge = (stands: ForgeStands): void => forgeRound.begin(stands, ready && inVillage().length > 0);

// --- who's about ------------------------------------------------------------------------------------------------------

/** A hero in the village or in Odo's shop, where he is of the village (his place in the shop as it lies there). */
export interface About { x: number; z: number; slot: number; shop: boolean; here: boolean }
const SHOP = ROOM_IDS.indexOf('merchant') + 1;
function about(player: Player, where: number, here: boolean): About | null {
  if (where && where !== SHOP) return null;
  const { x, z } = player.pos, at = where ? inShop(x, z) : { x, z };
  return { x: at.x, z: at.z, slot: player.slot, shop: where === SHOP, here };
}
/** Every hero of the party who's about, this game's own first. */
export function heroesAbout(): About[] {
  const all: About[] = [], own = G.arena.hallShown ? null : about(G.player, G.arena.room ? ROOM_IDS.indexOf(G.arena.room) + 1 : 0, true);
  if (own) all.push(own);
  for (const peer of session.peers.values()) {
    const he = peer.player && !peer.inRun ? about(peer.player, peer.room, false) : null;
    if (he) all.push(he);
  }
  return all;
}
/** The nearest of `heroes` to (x, z) no further than `most`, or null. */
export function nearestTo(heroes: readonly About[], x: number, z: number, most: number): About | null {
  let near: About | null = null, best = most;
  for (const he of heroes) { const d = Math.hypot(he.x - x, he.z - z); if (d < best) { best = d; near = he; } }
  return near;
}

/** What's told of a hero stood in a man's way, `was` what was told last: where he is, told afresh as he shifts (a step of
 *  his, no oftener than this), and [] once he's out of it; null, nothing new. */
const SHIFTS = { by: 0.055, every: 0.1 };
export class InTheWay {
  was: readonly number[] = [];
  private at = 0;
  tells(he: About | null): number[] | null {
    const { was } = this, { n } = forgeRound;
    if (!he) return was.length ? [] : null;
    if (was.length && (Math.hypot(he.x - was[0], he.z - was[1]) < SHIFTS.by || (n - this.at) * STEP < SHIFTS.every)) return null;
    this.at = n;
    return [Math.round(he.x * 100) / 100, Math.round(he.z * 100) / 100];
  }
}

// --- Odo wanted elsewhere, and what he says -----------------------------------------------------------------------------

/** the partners at a game of chess with Odo, or led by him to the Hall: he can't be off to the forge meanwhile */
const playing = new Set<string>();
let played = false, toldTo = '';
function tellsOdo(): void {
  const plays = offDuty('odo') || guiding('odo'), others = inVillage(), who = others.join();
  if (plays !== played || (plays && who !== toldTo)) sendTavern({ t: 'forge?', plays }, others);
  played = plays;
  toldTo = who;
}
/** Nobody has Odo at a game or follows him, and nobody's in his shop. */
export const odoFree = (heroes: readonly About[]): boolean => !offDuty('odo') && !guiding('odo') && !heroes.some((he) => he.shop) && !inVillage().some((id) => playing.has(id));

/** a line he said to one hero, heard by the others too: told the rest of the party, `line` its place among his busy ones */
let overhears: (line: number, slot: number) => void = () => {};
export const onOdoSays = (heard: typeof overhears): void => { overhears = heard; };
export function odoSaid(line: number): void {
  const others = inVillage();
  if (others.length) sendTavern({ t: 'forge?', line }, others);
}

// --- the messages -------------------------------------------------------------------------------------------------------

const number = (v: unknown, most = 1e9): v is number => typeof v === 'number' && Math.abs(v) <= most;
const numbers = (v: unknown, from: number, to = from): v is number[] => Array.isArray(v) && v.length >= from && v.length <= to && v.every((n) => number(n));
function fairStands(v: unknown): v is ForgeStands {
  const s = v as ForgeStands | null;
  return !!s && numbers(s.at, 3) && number(s.hung, 12) && number(s.made) && numbers(s.rack, 0, 12) && !!s.pickup && number(s.pickup.trips)
    && (s.pickup.shop === null || numbers(s.pickup.shop, 4)) && (s.pickup.hay === null || numbers(s.pickup.hay, 5));
}
/** What a partner's game said of it, or null where it isn't as it should be. */
function fair(m: Record<string, unknown>): RoundSaid<ForgeStands> | null {
  const { id, n, k, i, lap, whole } = m as unknown as RoundSaid<ForgeStands>;
  if (!number(id) || !number(n) || !number(k)) return null;
  if (i !== undefined && !(Array.isArray(i) && i.length < 20000 && i.every((b) => Array.isArray(b) && number(b[0]) && typeof b[1] === 'string' && numbers(b.slice(2), 0, 4)))) return null;
  if (lap !== undefined && !(number(lap.id) && number(lap.at) && fairStands(lap.stands))) return null;
  return { id, n, k, i, lap, whole };
}
onMessages(['forge', 'forge?'], (m, from, by) => {
  if (!ready || G.mode !== 'menu') return;
  if (m.t === 'forge') { const said = fair(m); if (said) forgeRound.hear(said, from, party()); }
  else if (typeof m.plays === 'boolean') { if (m.plays) playing.add(from); else playing.delete(from); }
  else if (number(m.line, 9)) { if (by) overhears(m.line, by.slot); }
  else forgeRound.asks(from, party());
});
