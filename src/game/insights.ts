// Insights (#964): what the local hero has learnt of each foe in the library (data/insights.ts the table; game/study.ts
// the studying), kept in his profile (`Profile.insights`: a save from before it has none and starts with nothing
// learnt). A foe can be studied once he's met it in a run (struck it, or been struck by it), a boss once he's seen it
// fall. A learnt Insight is on at once (at most `INSIGHTS.mostOn` at a time), and while on, his own hits on that foe
// deal its bonus more (`insightShare`, read in combat/damage.ts `hitEnemy`, which only the striker's own game judges:
// net/role.ts `dealsDamage`, so each player's Insights are his alone in co-op). It lasts for an amount of damage dealt
// to that foe (its `budget`, from Kenneth: "not waves and not kills"): what his own hits deal it while it's on uses it
// up (`insightStruck`), and at its budget it runs out, to be studied again; switched off, it keeps what's left.
import { G } from '../state';
import { on, emit } from '../events';
import { saveProfile } from '../loot/profile';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { BIOMES, BIOME_IDS } from '../data/biomes';
import { INSIGHTS, INSIGHT_DEFS, insightOf, type InsightDef } from '../data/insights';
import type { Profile } from '../types';
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';

type Saved = NonNullable<Profile['insights']>;
type Known = Saved['known'][string];

/** a harness's planted faults (`lab insights --canary`): the bonus dealt against every foe, a hit on one foe using up
 *  every Insight on, one never running out, and no cap on how many are on */
export const insightsPlant = { everyFoe: false, everyKind: false, neverEnds: false, noCap: false };

/** the saves already moved to the damage budget this session */
const fromFightsDone = new WeakSet<Saved>();

/** A save's Insights counted in fights, before the damage budget, counted in damage: one with fights left starts its
 *  budget whole, one run out stays run out. Only PR previews saved them so. */
function fromFights(s: Saved): void {
  for (const [id, k] of Object.entries(s.known)) {
    if (typeof k.used === 'number') continue;
    const budget = INSIGHT_DEFS[id as EnemyId]?.budget ?? 0;
    k.used = (k.waves ?? 0) > 0 ? 0 : budget;
    delete k.waves;
  }
}

/** the local hero's Insights, made (and, for a save from before them, the foes of every battleground he's reached
 *  taken as met: a hero who has fought there has met its common foes) */
export function insightsOf(p: Profile = G.profile): Saved {
  if (p.insights) {
    if (!fromFightsDone.has(p.insights)) { fromFights(p.insights); fromFightsDone.add(p.insights); }
    return p.insights;
  }
  const met = new Set<string>();
  for (const biome of BIOME_IDS) {
    const reached = p.records.bestReached[biome] ?? 0;
    if (reached <= 0) continue;
    for (let w = 1; w <= reached; w++) for (const [id] of BIOMES[biome].pool(w)) met.add(id);
  }
  p.insights = { met: [...met].sort(), known: {} };
  return p.insights;
}

/** `id`'s Insight's table entry, or none */
export const insightDef = (id: EnemyId): InsightDef | undefined => INSIGHT_DEFS[id];

/** Whether the local hero may study `id`: it has an Insight, he's met it, and a boss has fallen to him. */
export function canStudy(id: EnemyId): boolean {
  const def = INSIGHT_DEFS[id];
  if (!def) return false;
  const s = insightsOf();
  if (ENEMIES[id].boss || def.beatenBy) {
    const fell = G.profile.records.chronicle?.bosses ?? {};
    return (def.beatenBy ?? [id]).some((b) => (fell[b] ?? 0) > 0) || (!ENEMIES[id].boss && s.met.includes(id));
  }
  return s.met.includes(id);
}

/** Every foe with an Insight, in the table's order, and whether he may study it now. */
export function studyList(): { id: EnemyId; open: boolean }[] {
  return (Object.keys(INSIGHT_DEFS) as EnemyId[]).map((id) => ({ id, open: canStudy(id) }));
}

/** `id`'s Insight as he has it (none: never studied) */
export const known = (id: EnemyId): Known | undefined => insightsOf().known[id];

/** Whether he's studied `id` before (its study is then quicker, and its facts are in the guide). */
export const studiedBefore = (id: EnemyId): boolean => (known(id)?.studied ?? 0) > 0;

/** How long studying `id` takes him (s of reading, all its books), and how many books. */
export function studyLength(id: EnemyId): { read: number; books: number } {
  const def = INSIGHT_DEFS[id]!;
  if (!studiedBefore(id)) return { read: def.read, books: def.books };
  return { read: def.read * INSIGHTS.again, books: Math.max(2, def.books - 1) };
}

/** Whether `id`'s Insight, as he has it, has some of its budget left. */
const lasts = (id: EnemyId, k: Known): boolean => k.used < (INSIGHT_DEFS[id]?.budget ?? 0);

/** `id`'s Insight's damage used and its whole budget (used 0 and the budget: never studied) */
export function insightUse(id: EnemyId): { used: number; budget: number } {
  const budget = INSIGHT_DEFS[id]?.budget ?? 0;
  return { used: Math.min(budget, known(id)?.used ?? 0), budget };
}

/** Whether `id` is learnt with some of its budget left, on or off. */
export const insightLasts = (id: EnemyId): boolean => {
  const k = known(id);
  return !!k && lasts(id, k);
};

/** the Insights on now (lasting, switched on), in his profile's order */
export const activeInsights = (): EnemyId[] =>
  (Object.entries(insightsOf().known) as [EnemyId, Known][]).filter(([id, k]) => k.on && lasts(id, k))
    .map(([id]) => id);

/** the Insights learnt and lasting, on or off */
export const lastingInsights = (): EnemyId[] =>
  (Object.entries(insightsOf().known) as [EnemyId, Known][]).filter(([id, k]) => lasts(id, k)).map(([id]) => id);

/** Whether another can be switched on now. */
export const roomForMore = (): boolean => insightsPlant.noCap || activeInsights().length < INSIGHTS.mostOn;

const save = (): void => { saveProfile(G.profile); emit('insightsChanged'); };

/** `id` learnt (its study done): its budget whole and it's on, `off` first switched off to make room for it when five are
 *  on (none given and no room: it's learnt but left off). */
export function learn(id: EnemyId, off?: EnemyId): void {
  const s = insightsOf(), def = INSIGHT_DEFS[id]!;
  const before = s.known[id];
  if (off && off !== id && s.known[off]) s.known[off].on = false;
  const wasOn = !!before?.on && lasts(id, before);
  const k: Known = { used: 0, on: false, studied: (before?.studied ?? 0) + 1 };
  s.known[id] = k;
  k.on = wasOn || roomForMore();
  save();
}

/** `id` switched on or off; whether it took (on is refused with five on already, or when it has run out). */
export function switchInsight(id: EnemyId, onNow: boolean): boolean {
  const k = known(id);
  if (!k || !lasts(id, k)) return false;
  if (onNow === k.on) return true;
  if (onNow && !roomForMore()) return false;
  k.on = onNow;
  save();
  return true;
}

/** The share of his damage hero `by` deals to `enemy` by his Insights (1: none): only the local hero's own, his game
 *  judging his hits (`dealsDamage`), against a foe of a run. */
export function insightShare(by: Player, enemy: Enemy): number {
  if (!by.local || enemy.training || enemy.ally || enemy.standIn || G.run?.duel) return 1;
  if (insightsPlant.everyFoe) {
    const any = activeInsights()[0];
    return any ? 1 + INSIGHT_DEFS[any]!.bonus : 1;
  }
  const id = insightOf(enemy.type as EnemyId);
  if (!id) return 1;
  const k = insightsOf().known[id];
  return k && k.on && lasts(id, k) ? 1 + INSIGHT_DEFS[id]!.bonus : 1;
}

/** some budget used since the profile was last saved (saved as the wave ends, not at every hit) */
let usedUnsaved = false;

/** The local hero dealt `enemy` `dealt` (combat/damage.ts, after the hit, the damage it took): it's met, and its
 *  Insight, on, has that much of its budget used, running out at its budget (off then, to be studied again). */
export function insightStruck(by: Player, enemy: Enemy, dealt: number): void {
  if (!by.local || enemy.training || enemy.ally || enemy.standIn || !G.run || G.run.training || G.run.duel) return;
  const id = insightOf(enemy.type as EnemyId);
  if (!id) return;
  met(id);
  const using = insightsPlant.everyKind ? activeInsights() : [id];
  for (const each of using) useUp(each, dealt);
}

/** `dealt` of `id`'s budget used, if it's on and lasting. */
function useUp(id: EnemyId, dealt: number): void {
  const k = known(id), budget = INSIGHT_DEFS[id]?.budget ?? 0;
  if (!k || !k.on || !lasts(id, k) || dealt <= 0) return;
  k.used += dealt;
  usedUnsaved = true;
  if (k.used < budget || insightsPlant.neverEnds) return;
  // (run out: off, and to be studied again)
  k.used = budget;
  k.on = false;
  usedUnsaved = false;
  save();
}

/** Whether the local hero has used the scroll shelf yet (its first-visit highlight shows until he has). */
export const shelfSeen = (): boolean => !!G.profile.insights?.shelfSeen;

/** The scroll shelf used: its highlight off for good, kept in his profile. */
export function markShelfSeen(): void {
  const s = insightsOf();
  if (s.shelfSeen) return;
  s.shelfSeen = true;
  saveProfile(G.profile);
}

/** `id` met in a run (struck, or striking him) */
export function met(id: EnemyId): void {
  const s = insightsOf();
  if (s.met.includes(id)) return;
  s.met.push(id);
  s.met.sort();
  saveProfile(G.profile);
}

/** The budget used since the last save kept, as a wave ends or he falls. */
function keepUsed(): void {
  if (!usedUnsaved) return;
  usedUnsaved = false;
  save();
}

on('waveCleared', keepUsed);
on('playerDied', (p) => { if (p.local) keepUsed(); });
// (a boss seen to fall is met, whoever dealt the blow)
on('enemyKilled', (e) => {
  if (!e.boss || e.training || !G.run || G.run.training || G.run.duel) return;
  const id = insightOf(e.type as EnemyId);
  if (id) met(id);
});
