// The fight after the Sentinels, with entry-level Rare equipment and no movement or potions.
import type { Enemy } from '../../../src/entities/enemy';
import { G } from '../../../src/state';
import { SLOTS } from '../../../src/data/items';
import { TRIALS_WAVE } from '../../../src/data/sunkenTrials';
import { DEEPSTONE } from '../../../src/data/foes/deepstone';
import { makeItem } from '../../../src/loot/items';
import { mulberry } from '../../../src/util';
import { Vec3 } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import { intoChamber } from './intoChamber';
import { toVillage } from './village';
import { begun, foesOf, standBefore, type Seen } from './trialFight';

const lane = new Vec3(-4, 0, 13);
const FPS = 60;

function equip(): void {
  const p = G.player, gear: typeof p.equipped = {};
  const random = Math.random;
  try {
    Math.random = mulberry(1286);
    for (const slot of SLOTS) {
      if (p.cls.excludeSlots?.includes(slot)) continue;
      gear[slot] = makeItem({ cls: p.cls, slot, rarity: 'rare', ilvl: TRIALS_WAVE,
        base: p.equipped[slot]?.base, school: p.equipped[slot]?.school });
    }
  } finally { Math.random = random; }
  p.recomputeStats(gear);
}

// Face a single live beam, turn away while still holding the shield and lower it.
// Its core must end before the chest only on the first hold. A passive block can still
// roll on a rear hit, so the unguarded control disables chance blocks.
async function shield(lab: Lab, boss: Enemy, seen: Seen): Promise<void> {
  const p = G.player;
  await standBefore(lab, lane, 8, 'top', Math.PI / 2);
  boss.pos.copy(lane);
  boss.cancelAction();
  Object.assign(boss.brain, { close: 2, turn: 0 });
  boss.cd = 0;
  const front = () => ({ m2: true, aim: boss.pos });
  const beam = () => G.scene.children.find(m => m.name === 'deepstone beam');
  await lab.until(() => !!beam(), 240, 'Guardian did not fire', front);
  const core = beam()!;
  const chest = p.pos.clone().setY(1);
  const heldAt = G.time;
  await lab.step(26, front);
  const reach = () => core.scale.z - core.position.distanceTo(chest);
  const guarded = reach();
  if (!p.shieldRaised || p.lastBlock < heldAt || p.life < p.stats.maxLife || guarded >= 0) {
    seen.problems.push('Raised shield failed to stop the beam at the Warrior');
  }
  seen.moments.push(await lab.screenNow('beam-guarded'));
  const away = p.pos.clone().add(new Vec3(5, 0, 0));
  await lab.step(36, () => ({ m2: true, aim: away }));
  const rear = reach();
  if (!p.shieldRaised || rear <= 0) seen.problems.push('Shield stopped the beam from behind');
  const chance = p.stats.block;
  try {
    p.stats.block = 0;
    const before = p.life;
    await lab.step(26, () => ({ aim: boss.pos }));
    if (p.shieldRaised || !beam() || reach() <= 0 || p.life >= before)
      seen.problems.push('Lowered shield still protected the Warrior');
    seen.moments.push(await lab.screenNow('beam-lowered'));
    seen.lines.push(
      `Beam past chest: raised ${guarded.toFixed(2)} m, back turned ${rear.toFixed(2)} m, lowered ` +
      `${reach().toFixed(2)} m`
    );
  } finally {
    p.stats.block = chance;
  }
  await lab.until(() => !beam(), 180, 'Beam did not finish');
  p.life = p.stats.maxLife;
  p.energy = p.stats.maxEnergy;
  boss.weak = 0;
  Object.assign(boss.brain, { close: 0, turn: -1, blows: 0 });
}

/** Measure combat pressure after the Sentinels with entry-level gear. */
export async function trialPressure(lab: Lab, canary: boolean): Promise<Report> {
  const seen: Seen = { lines: [], problems: [], moments: [] };
  const { lines, problems, moments } = seen;
  await toVillage(lab);
  await intoChamber(lab);
  equip();
  if (!await begun(lab, seen)) return { text: lines.join('\n'), problems, moments };
  for (const e of foesOf('sentinel')) e.brain.wakeAt = Infinity;
  const boss = foesOf('deepstone')[0], p = G.player;
  if (!boss) throw new Error('No Guardian in the Deep');
  boss.pos.copy(lane);
  await standBefore(lab, lane, 2.3, 'top', Math.PI / 2);
  await lab.until(() => !boss.brain.dormant && !boss.invulnerable, 300, 'Guardian did not rise');
  if (p.cls.id === 'warrior') {
    await shield(lab, boss, seen);
    await standBefore(lab, lane, 2.3, 'top', Math.PI / 2);
  }
  boss.cd = 0;
  const attacks = p.cls.id === 'warrior' ? ['3', '2', '1', 'mouse0'] as const
    : p.cls.id === 'ranger' ? ['mouse2', '1', '3', 'mouse0'] as const
    : ['1', '2', '3', 'mouse0'] as const;
  const moves = new Set<string>(), casts = new Set<string>();
  const start = G.time;
  const seconds = 40;
  if (canary) p.guardUntil = G.time + seconds + 1;
  let near = 0, frames = 0;
  for (; frames < seconds * FPS && p.alive && boss.alive && p.life > 0 && boss.life > 0; frames++) {
    if (p.pos.distanceTo(boss.pos) < DEEPSTONE.swipe.reach) near++;
    if (boss.action) moves.add(boss.action.name);
    const active = p.casting ?? p.channel;
    if (active) casts.add(active.skill.def.impl);
    const key = p.drawnFull || p.aiming ? undefined : p.charge ? p.casting?.key : attacks.find(k => {
      const skill = p.skillAt(k);
      return skill && p.cooldownLeft(skill.def.impl) <= 0 && p.energy >= p.costOf(skill.def);
    });
    await lab.step(1, () => ({ aim: boss.pos, m0: key === 'mouse0', m2: key === 'mouse2', keys: key ? [key] : [] }));
  }
  lines.push(
    `${p.cls.id} after ${(G.time - start).toFixed(1)} s, ${near}/${frames} frames close: ` +
      `hero ${Math.round(p.life)}/${p.stats.maxLife}, Guardian ${Math.round(boss.life)}/${Math.round(boss.maxLife)}; ` +
      `${[...casts].join(', ')} against ${[...moves].join(', ')}`
  );
  if (!casts.size || !moves.size || boss.life >= boss.maxLife || near < frames / 2)
    problems.push('Close fight not exercised');
  if (p.alive !== canary)
    problems.push(canary ? 'Guardian defeated the invulnerable hero' : 'Standing still survived the Guardian');
  return { text: lines.join('\n'), problems, moments };
}
