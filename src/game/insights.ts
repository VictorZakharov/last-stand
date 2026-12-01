// Insights (#964): what the local hero has learnt of each foe in the library (data/insights.ts the table; game/study.ts
// the studying), kept in his profile (`Profile.insights`: a save from before it has none and starts with nothing
// learnt). A foe can be studied once he's met it in a run (struck it, or been struck by it), a boss once he's seen it
// fall. A learnt Insight is on at once (at most `INSIGHTS.mostOn` at a time), and while on, his own hits on that foe
// deal its bonus more (`insightShare`, read in combat/damage.ts `hitEnemy`, which only the striker's own game judges:
// net/role.ts `dealsDamage`, so each player's Insights are his alone in co-op). A wave uses one of its waves up only if
// he struck that foe in it; switched off, it keeps its waves; run out, it's studied again.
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

/** a harness's planted faults (`lab insights --canary`): the bonus dealt against every foe, a wave counted whether he
 *  struck the foe or not, and no cap on how many are on */
export const insightsPlant = { everyFoe: false, everyWave: false, noCap: false };

/** the local hero's Insights, made (and, for a save from before them, the foes of every battleground he's reached
 *  taken as met: a hero who has fought there has met its common foes) */
export function insightsOf(p: Profile = G.profile): Saved {
  if (p.insights) return p.insights;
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

/** the Insights on now (lasting, switched on), in his profile's order */
export const activeInsights = (): EnemyId[] =>
  (Object.entries(insightsOf().known) as [EnemyId, Known][]).filter(([, k]) => k.on && k.waves > 0).map(([id]) => id);

/** the Insights learnt and lasting, on or off */
export const lastingInsights = (): EnemyId[] =>
  (Object.entries(insightsOf().known) as [EnemyId, Known][]).filter(([, k]) => k.waves > 0).map(([id]) => id);

/** Whether another can be switched on now. */
export const roomForMore = (): boolean => insightsPlant.noCap || activeInsights().length < INSIGHTS.mostOn;

const save = (): void => { saveProfile(G.profile); emit('insightsChanged'); };

/** `id` learnt (its study done): its waves full and it's on, `off` first switched off to make room for it when five are
 *  on (none given and no room: it's learnt but left off). */
export function learn(id: EnemyId, off?: EnemyId): void {
  const s = insightsOf(), def = INSIGHT_DEFS[id]!;
  const before = s.known[id];
  if (off && off !== id && s.known[off]) s.known[off].on = false;
  const wasOn = !!before?.on && before.waves > 0;
  const k: Known = { waves: def.waves, on: false, studied: (before?.studied ?? 0) + 1 };
  s.known[id] = k;
  k.on = wasOn || roomForMore();
  save();
}

/** `id` switched on or off; whether it took (on is refused with five on already, or when it has run out). */
export function switchInsight(id: EnemyId, onNow: boolean): boolean {
  const k = known(id);
  if (!k || k.waves <= 0) return false;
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
  const k = G.profile.insights?.known[id];
  return k && k.on && k.waves > 0 ? 1 + INSIGHT_DEFS[id]!.bonus : 1;
}

/** the foes (by their Insight's id) the local hero has struck this wave */
const struck = new Set<EnemyId>();
/** the waves counted so far this session, by Insight (the lab reads it) */
export const insightWaves = { counted: 0 };

/** The local hero struck `enemy` (combat/damage.ts, after the hit): it's met, and its Insight's wave is used. */
export function insightStruck(by: Player, enemy: Enemy): void {
  if (!by.local || enemy.training || enemy.ally || enemy.standIn || !G.run || G.run.training || G.run.duel) return;
  const id = insightOf(enemy.type as EnemyId);
  if (!id) return;
  met(id);
  struck.add(id);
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

/** The wave over for the local hero: each Insight on and struck in it one wave fewer. */
function waveOver(): void {
  const s = G.profile.insights;
  if (!s) { struck.clear(); return; }
  let changed = false;
  for (const [id, k] of Object.entries(s.known) as [EnemyId, Known][]) {
    if (!k.on || k.waves <= 0) continue;
    if (!struck.has(id) && !insightsPlant.everyWave) continue;
    k.waves--;
    // (run out: off, and to be studied again)
    if (k.waves <= 0) { k.waves = 0; k.on = false; }
    changed = true;
  }
  struck.clear();
  insightWaves.counted++;
  if (changed) save();
}

on('waveStarted', () => struck.clear());
on('waveCleared', () => { if (G.run && !G.run.training && !G.run.duel) waveOver(); });
// (a wave he fell in counts too, if he struck its foe: he fought it)
on('playerDied', (p) => { if (p.local && G.run && !G.run.training && !G.run.duel && struck.size) waveOver(); });
// (a boss seen to fall is met, whoever dealt the blow)
on('enemyKilled', (e) => {
  if (!e.boss || e.training || !G.run || G.run.training || G.run.duel) return;
  const id = insightOf(e.type as EnemyId);
  if (id) met(id);
});
