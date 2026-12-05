// `lab insights`'s budget (#964): an Insight lasts for an amount of damage dealt to its foe (`InsightDef.budget`, from
// Kenneth: "not waves and not kills"). Read on foes spawned in the set-up's run and struck by the game's own
// `hitEnemy`: what a hit on the imp dealt is what its Insight used, the husk's Insight, on and never struck, used
// nothing, and the imp's drained to its budget runs out (off, lasting no more, its bonus gone) at its budget exactly.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { emit } from '../../../src/events';
import { hitEnemy } from '../../../src/combat/damage';
import { INSIGHT_DEFS } from '../../../src/data/insights';
import { insightLasts, insightShare, known, switchInsight } from '../../../src/game/insights';
import type { Enemy } from '../../../src/entities/enemy';
import type { Lab } from './lab';

/** the blow struck at a foe (base damage: the imp at wave 1 has 70 life, so the first is all dealt) */
const BLOW = 40;
/** what's left of the imp's budget before the last blow, less than that blow deals */
const LAST_LEFT = 10;

/** A hit by the hero's basic attack, as his skills strike: what it dealt (the damage the foe took). */
function strike(foe: Enemy, base: number): number {
  const skill = G.player.skillAt('mouse0')!.def;
  return hitEnemy(foe, base, { by: G.player, skill, type: 'physical', from: G.player.pos });
}

/** The budget used, as `known` has it (none: not learnt). */
const usedOf = (id: 'imp' | 'husk'): number => known(id)?.used ?? NaN;

/** A foe of `kind` spawned well away from the hero, in the run the set-up started, kept by the set-up. */
function foeAway(lab: Lab, kind: 'imp' | 'husk', k: number): Enemy {
  return lab.spawnFoe(kind, new Vec3(18 + k * 2, 0, 14), { wave: 1 });
}

/** The imp's and the husk's Insights both learnt and on: a hit on the imp drains the imp's alone, by what it dealt,
 *  and the imp's drained to its budget runs out there. Leaves the foes it spawned gone. */
export async function budgetDrains(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  switchInsight('husk', true);
  const budget = INSIGHT_DEFS.imp!.budget;
  const first = foeAway(lab, 'imp', 0), second = foeAway(lab, 'imp', 1);
  // (a foe takes nothing while it rises)
  await lab.until(() => !first.spawning && !second.spawning, 240, 'the imps never rose to be struck');
  const before = { imp: usedOf('imp'), husk: usedOf('husk') };
  const dealt = strike(first, BLOW);
  const after = { imp: usedOf('imp'), husk: usedOf('husk') };
  lines.push(`the budget: a hit dealt the imp ${dealt.toFixed(1)}; its Insight used ${before.imp} → `
    + `${after.imp.toFixed(1)} of ${budget}; the husk's, on and never struck, ${before.husk} → ${after.husk}`);
  if (!(dealt > 0)) problems.push('the hit on the imp dealt nothing: the budget was never asked to drain');
  if (Math.abs(after.imp - before.imp - dealt) > 1e-6) {
    problems.push(`a hit that dealt ${dealt.toFixed(1)} used ${(after.imp - before.imp).toFixed(1)} of the imp's`);
  }
  if (after.husk !== before.husk) problems.push(`the husk's Insight, never struck, used ${after.husk - before.husk}`);
  // (drained to its budget: run out, off, its bonus gone)
  known('imp')!.used = budget - LAST_LEFT;
  const last = strike(second, BLOW);
  const imp = known('imp')!;
  const share = insightShare(G.player, second);
  lines.push(`run out: ${LAST_LEFT} left, a hit dealt ${last.toFixed(1)}; used ${imp.used.toFixed(1)} of ${budget}, `
    + `${imp.on ? 'on' : 'off'}, ${insightLasts('imp') ? 'lasting' : 'ended'}, its bonus ×${share.toFixed(2)}`);
  if (!(last > LAST_LEFT)) problems.push(`the last hit dealt ${last.toFixed(1)}, under the ${LAST_LEFT} left`);
  if (imp.used !== budget) problems.push(`drained past its budget, it reads ${imp.used.toFixed(1)} used of ${budget}`);
  if (imp.on || insightLasts('imp')) problems.push('the imp\'s Insight drained to its budget never ended');
  if (share !== 1) problems.push(`an Insight run out still gives ×${share}`);
  // (kept as the wave ends)
  emit('waveCleared', G.run?.wave ?? 1);
  for (const foe of [first, second]) {
    foe.alive = false;
    foe.obj.visible = false;
  }
  G.enemies = G.enemies.filter((foe) => foe !== first && foe !== second);
}
