// Temporary attacks under Colossus Form. Neither enters a loadout or consumes a
// charge of the skill normally on that key. Replays resolve them by their own ids.
import type { KnownSkill, Player } from '../../entities/player';
import type { Enemy } from '../../entities/enemy';
import type { SkillKey } from '../../types';
import { G } from '../../state';
import { lineClear } from '../../world/navigation';
import { yardAimBlocked } from '../../game/yardBounds';
import { carryEnemy, hitEnemy } from '../damage';
import { addEffect, crackDecal } from '../../fx/effects';
import { eruption } from '../../fx/colossus';
import { burst, debris } from '../../fx/particles';
import { addShake } from '../../core/renderer';
import { colossusSounds } from '../../core/sounds/colossusForm';
import { blastCorpses } from '../../entities/corpse';
import { unshaken } from '../colossusState';
import { dealsDamage } from '../../net/role';

function inReach(p: Player, e: Enemy, reach: number): boolean {
  return e.alive && !e.spawning && !e.invulnerable && !e.buried && e.foeOf(p)
    && !e.carried && !e.tossed && !yardAimBlocked(e.pos.x, e.pos.z)
    && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) <= reach + e.radius
    && lineClear(p.pos.x, p.pos.z, e.pos.x, e.pos.z, 0, 1);
}

function light(e: Enemy): boolean {
  return !e.hero && !e.boss && !e.guard && !e.standIn && !e.def.dummy && (e.def.heft ?? 1) <= 1;
}

/** The nearest foe under his fist. A little forgiveness at arm's length. */
function before(p: Player, reach: number): Enemy | undefined {
  const x = Math.sin(p.facing), z = Math.cos(p.facing);
  let pick: Enemy | undefined, best = Infinity;
  for (const e of G.enemies) {
    const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z;
    const along = dx * x + dz * z, across = Math.abs(dx * z - dz * x);
    const score = along + across * 1.6;
    if (along < 0 || across > 0.8 + e.radius + along * 0.34 || score >= best || !inReach(p, e, reach)) continue;
    pick = e;
    best = score;
  }
  return pick;
}

const grip: KnownSkill = {
  def: {
    impl: 'colossusGrip', key: 'mouse0', name: 'Molten Grip',
    desc: 'Grab a small foe and hurl it forward. Punch heavier foes back. Bosses resist the push.',
    cost: 0, cooldown: 0, castTime: 0.83, fireAt: 0.39, range: 3.8, damage: 160,
    tags: ['physical'], icon: { glyph: '✊', color: '#ff8942' },
  },
  impl: {
    anim: 'punch',
    hits: (d) => [{ base: d.damage!, type: 'physical', per: 'hit' }],
    pose(_p, _d, a) {
      // Reach, draw back with the captive, then drive the fist forward to release.
      const t = a.t;
      a.t = t < 0.39 ? t * 0.5 / 0.39 : t < 0.6 ? 0.5 - (t - 0.39) * 0.3
        : t < 0.73 ? 0.437 + (t - 0.6) * 0.56 : 0.51 + (t - 0.73) * 0.49 / 0.27;
      a.form = 3;
    },
    cast(p, d) {
      if (!unshaken(p) || !p.armed || !dealsDamage(p)) return;
      const e = before(p, d.range!);
      if (!e) return;
      const dir = { x: Math.sin(p.facing), z: Math.cos(p.facing) };
      if (!light(e)) {
        hitEnemy(e, d.damage!, { by: p, skill: d, type: 'physical', from: p.pos, knock: 21, blow: { lift: 0.3 } });
        burst({ x: e.pos.x, y: e.obj.position.y + 1, z: e.pos.z }, { count: 18, color: 0xffb738, colorEnd: 0xff3905, life: 0.38, size: 0.16 });
        colossusSounds.step();
        if (p.local) addShake(0.18);
        return;
      }
      const hold = Math.max(0.08, (p.casting?.dur ?? d.castTime) * 0.34);
      carryEnemy(e, p, dir, hold, 'grip');
      // Deal the hit after release so that a frail foe still leaves his hand.
      // A killing blow carries the body's momentum on through the ragdoll.
      let age = 0;
      addEffect({ update(dt) {
        age += dt;
        if (!e.alive || !p.active || !p.armed) return false;
        if (age < hold + 0.09) return true;
        burst({ x: e.pos.x, y: e.obj.position.y + 0.6, z: e.pos.z }, { count: 15, color: 0xffb738, colorEnd: 0xff3905, life: 0.32, size: 0.15 });
        hitEnemy(e, d.damage!, { by: p, skill: d, type: 'physical', from: p.pos,
          blow: { dir, lift: 0.65, force: 1.55 } });
        colossusSounds.step();
        return false;
      } });
    },
  },
};

const quake: KnownSkill = {
  def: {
    impl: 'colossusQuake', key: 'mouse2', name: 'Faultbreaker',
    desc: 'Slam both fists down. Small enemies fly outwards and are stunned when they land.',
    cost: 0, cooldown: 0, castTime: 1.05, fireAt: 0.65, radius: 5, damage: 105,
    tags: ['physical'], icon: { glyph: '✹', color: '#ff672c' },
  },
  impl: {
    anim: 'wrath',
    pose(_p, _d, a) { a.form = 2; },
    hits: (d) => [{ base: d.damage!, type: 'physical', per: 'foe' }],
    cast(p, d) {
      if (!unshaken(p) || !p.armed) return;
      const at = { x: p.pos.x, y: p.obj.position.y, z: p.pos.z }, radius = d.radius!;
      eruption(at, radius);
      crackDecal(at, { size: radius * 0.82, color: 0xff7827, intensity: 1.35, life: 1.3 });
      debris(at, { count: 22, color: 0x584135, speed: 7 });
      blastCorpses(at, radius, 7, { lift: 0.6 });
      colossusSounds.slam();
      if (p.local) addShake(0.31);
      if (!dealsDamage(p)) return;
      for (const e of G.enemies) {
        if (!inReach(p, e, radius)) continue;
        const angle = Math.atan2(e.pos.x - at.x, e.pos.z - at.z);
        hitEnemy(e, d.damage!, { by: p, skill: d, type: 'physical', from: at, blow: { lift: 0.7, force: 1.4 } });
        if (e.alive && light(e)) carryEnemy(e, p, { x: Math.sin(angle), z: Math.cos(angle) }, 0.01, 'quake');
      }
    },
  },
};

export function giantMove(id: string): KnownSkill | undefined {
  if (id === grip.def.impl) return grip;
  if (id === quake.def.impl) return quake;
}

/** Keep the toggle reachable even if the player bound the transformation to a mouse button. */
export function giantKey(p: Player, key: SkillKey): KnownSkill | undefined {
  if (!unshaken(p)) return;
  if (key === (p.loadout.mouse0 === 'colossusForm' ? '1' : 'mouse0')) return grip;
  if (key === (p.loadout.mouse2 === 'colossusForm' ? '2' : 'mouse2')) return quake;
}
