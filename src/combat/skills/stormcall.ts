// Stormcall: the lightning staff's spell (#402). Held, the staff's orb gathers a charge for up to `draw` s; let go,
// lightning leaps from the orb to the aim and bursts there. The longer it was held the harder it strikes and the
// wider it reaches, and a quick tap still looses a spark. The foe at its middle is dazed for `duration` s, those
// round it for less the further out they stand; elites and bosses aren't dazed.
import { spellSeal, warmSeal } from '../../fx/mageSeals';
import { Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { hitEnemy, dazeEnemy } from '../damage';
import { blastCorpses } from '../../entities/corpse';
import { shockwave, groundFlash } from '../../fx/effects';
import { stormArc, stormImpact, stormLink } from '../../fx/stormArc';
import { stormCharge } from '../../fx/stormCharge';
import { FULL_DRAW } from '../../data/balance';
import { burst, particles, col } from '../../fx/particles';
import { flash } from '../../fx/lights';
import { addShake } from '../../core/renderer';
import { sfx } from '../../core/audio';
import { hurtPropsIn, PROP_DAMAGE } from '../../world/destructible';
import { rand } from '../../util';
import { addEffect } from '../../fx/effects';
import { yardAimBlocked } from '../../game/yardBounds';
import type { InstantSkill, Needs } from './types';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import { queryFoeRadius } from '../../world/foeGrid';

type Def = Needs<'damage' | 'range' | 'radius' | 'edge' | 'color' | 'duration' | 'draw' | 'least'>;

/** how near the aim a foe must stand to be the strike's middle (m, past its own size) */
const SNAP = 1.2;
/** the least charge whose strike lights the ground round it (a share of the full charge: a second's hold) */
const LIT_FROM = 0.33;
/** the height the bolt strikes a foe at, as a share of its own */
const CHEST = 0.55;

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
/** The strike's damage at its middle and its reach, drawn `power` of the way (0..1). */
export const stormAt = (def: Pick<Def, 'damage' | 'radius' | 'least'>, power: number): { damage: number; radius: number } =>
  ({ damage: def.damage * lerp(def.least, 1, power), radius: def.radius * lerp(def.least, 1, power) });

const _to = new Vec3(), _at = new Vec3();

/** casts whose charge already started (to play its sound once) */
const charged = new WeakSet<object>();

const skill: InstantSkill = {
  warm: () => [warmSeal('storm'), stormCharge().mesh],
  anim: 'point',
  pose(player, _def, action) {
    // A held draw has no finite cast duration until released.
    action.yaw = player.shotHeading(player.castPoint, player.aim);
    action.draw = player.charge?.share ?? 0;
  },
  hits(rawDef) {
    const def = rawDef as Def;
    return [{
      per: 'foe', base: def.damage, type: 'lightning', least: def.least * def.edge,
      note: `at full charge (${def.draw} s), least from a tap at the strike's edge`,
    }];
  },
  // (the yard's fence holds its strike: aimed outside it, nothing casts)
  canCast: (player, _def, target) => !yardAimBlocked(target.x, target.z),
  charging(player, rawDef, k, dt) {
    if (import.meta.env?.FIGHT_SERVER) return;
    const def = rawDef as Def;
    const cast = player.casting;
    if (cast && !charged.has(cast)) {
      charged.add(cast);
      const hush = player.quiet ? undefined : sfx.stormCharge((cast.drawT ?? def.draw) * FULL_DRAW);
      const forks = stormCharge();
      G.scene.add(forks.mesh);
      addEffect({
        update() {
          if (cast.fired || player.casting !== cast) return false;
          const power = player.charge?.share ?? 0;
          forks.update(cast.t, player.castPoint, power, player.eyes);
          return true;
        },
        dispose() { hush?.(); forks.dispose(); },
      });
    }
    // sparks drawn in round the orb, more the fuller the charge
    const tip = player.castPoint, want = (6 + 30 * k) * dt;
    const n = Math.floor(want) + (Math.random() < want % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, b = rand(-1, 1), r = 0.35 + 0.48 * k, c = Math.sqrt(1 - b * b);
      particles.glow.spawn({
        x: tip.x + Math.cos(a) * c * r, y: tip.y + b * r, z: tip.z + Math.sin(a) * c * r,
        vx: -Math.cos(a) * c * r * 4, vy: -b * r * 4, vz: -Math.sin(a) * c * r * 4,
        life: 0.22, size: rand(0.04, 0.085), sizeEnd: 0.01, color: col(0x88eaff, 3), colorEnd: col(def.color, 2), drag: 0,
      });
    }
  },
  cast(player, rawDef, target, power) {
    const def = rawDef as Def;
    const origin = player.castPoint;
    // where it strikes: the aim, no further than its range; the foe standing there is its middle, or a partner (his
    // stand-in stands only where friendly fire is on: snapped to foes alone, a tap aimed at him landed past him, from
    // play: "lightning taps have no friendly fire")
    _to.set(target.x - player.pos.x, 0, target.z - player.pos.z);
    const far = _to.length();
    if (far > def.range) _to.multiplyScalar(def.range / far);
    _at.set(player.pos.x + _to.x, 0, player.pos.z + _to.z);
    let middle: Enemy | null = null, nearest = SNAP;
    const snapFoes: Enemy[] = [];
    queryFoeRadius(_at.x, _at.z, SNAP, snapFoes);
    for (let i = 0; i < snapFoes.length; i++) {
      const e = snapFoes[i];
      if (!e.alive || e.invulnerable || !e.struckBy(player)) continue;
      const d = Math.hypot(e.pos.x - _at.x, e.pos.z - _at.z) - e.radius;
      if (d < nearest) { nearest = d; middle = e; }
    }
    if (middle) _at.set(middle.pos.x, 0, middle.pos.z);
    const at = _at.clone();
    const strike = at.clone().setY(middle ? middle.height * CHEST : 0.1);

    // the arc travels from the orb first; its strike lands as it arrives, and the arc stays a while after
    const flight = stormArc(origin, strike, power, player.eyes, hit => land(player, def, power, at, hit, middle));
    sfx.storm(power, flight);
    burst(origin, { count: 6 + Math.round(10 * power), color: 0x9eeaff, colorEnd: def.color, speed: 2.5, life: 0.25, size: 0.12, gravity: 0 });
  },
};

/** The strike landing at `at` as its arc arrives: its burst, and its damage and daze on the foes round it. */
function land(player: Player, def: Def, power: number, at: Vec3, strike: Vec3, middle: Enemy | null): void {
  const { damage, radius } = stormAt(def, power);
  if (power > LIT_FROM) spellSeal('storm', at, def.color, radius);
  stormImpact(strike, radius, power, power > LIT_FROM);
  {
    shockwave(at, { color: def.color, intensity: 1 + 0.3 * power, from: 0.2, to: radius, life: 0.25 });
    burst(strike, { count: 8 + Math.round(14 * power), color: 0xa9e3ff, colorEnd: def.color, speed: 5 + 4 * power, life: 0.3, size: 0.14 });
    // (a charged strike alone lights the ground: taps come two or three a second, and each one's flash across the
    // floor would flicker faster than anything large may, the root's Bright effects)
    if (power >= LIT_FROM) {
      groundFlash(at, { color: def.color, intensity: 0.52 * power, radius: radius * 0.8, life: 0.3 });
      flash({ color: def.color, intensity: 5 + 6 * power, distance: 5 + 2 * power, life: 0.2, pos: { x: at.x, y: 1.2, z: at.z } });
    }
    if (power > 0.4) addShake(0.12 * power);
    sfx.stormStrike(power);

    hurtPropsIn(player, at.x, at.z, radius * 0.8, PROP_DAMAGE.blast);
    const foes: Enemy[] = [];
    queryFoeRadius(at.x, at.z, radius, foes);
    if (middle && middle.alive && !foes.includes(middle)) foes.push(middle);
    for (let i = 0; i < foes.length; i++) {
      const e = foes[i];
      if (!e.alive || !e.struckBy(player)) continue;
      const d = e === middle ? 0 : Math.hypot(e.pos.x - at.x, e.pos.z - at.z) - e.radius * 0.5;
      if (d >= radius) continue;
      const x = Math.max(0, d) / radius, k = 1 - (1 - def.edge) * x * x * (3 - 2 * x);
      // (an arc from the middle to each other foe it reaches)
      if (e !== middle) stormLink(strike, new Vec3(e.pos.x, e.height * CHEST, e.pos.z), power);
      hitEnemy(e, damage * k, { by: player, skill: def, tags: def.tags, type: 'lightning', knock: 2 * k * power, from: at, blow: { lift: 0.5, style: 'shock' } });
      // (dazed by how near the middle it stands, an elite or a boss not at all)
      if (e.alive && !e.hero && !e.boss) dazeEnemy(e, def.duration * (1 - x), player);
    }
    blastCorpses(at, radius, 3 * power, { lift: 0.5 });
  }
}

export default skill;
