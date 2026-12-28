// A free, bare-handed Warrior automatically returns bolts from a caster he faces (#982).
// Each game guards its own copy of the bolt. Only the owner deals the return damage.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { hitEnemy } from './damage';
import { gainFrenzy } from './frenzy';
import { burst } from '../fx/particles';
import { flashFree } from '../fx/lights';
import { addShake } from '../core/renderer';
import { sfx } from '../core/audio';
import { FRENZY } from '../data/balance';
import { emptyHanded } from '../loot/loadoutFit';
import { heatOf } from './fistMark';
import type { Projectile } from './projectiles';
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';
import type { ActionState, SkillDef } from '../types';

/** Full horizontal angle in degrees, contact distance in metres and minimum interval in seconds. */
export const BOLT_SWAT = { cone: 10, reach: 1.15, every: 0.5, damage: 140, speed: 20, frenzy: 1, pace: 0.1 } as const;

/** what a bolt turned back strikes as, for the battle log and his damage stats (no key, no book: it's his fists') */
const KNOCKED_BACK: SkillDef = {
  key: '4', impl: 'boltSwat', name: 'Knocked back', desc: 'A foe\'s bolt swatted back by your fists.',
  tags: ['physical'], cost: 0, cooldown: 0, castTime: 0, color: 0x9cf070, icon: { glyph: '↩', color: '#8cf05a' },
};

/** how long a bolt turned back flies at the most (s), and the least it's given to reach its foe */
const FLIGHT = { most: 2.5, least: 0.6 };

// Caster positions round to float32. At the left edge this measured -5.000000339°.
// Allow one float32 epsilon in the slope (less than 0.000007°) so both edges count.
const HALF_TAN = Math.tan(BOLT_SWAT.cone * Math.PI / 360) + 2 ** -23;
const LEAD = 0.11, RECOVER = 0.23;  // seconds for the jab to go out and come home
const swatted = new WeakMap<Player, { at: number; y: number }>();
const _way = new Vec3();

/** Empty hands give the Warrior his pace bonus even while attacking. */
export const bareWarrior = (p: Player): boolean => p.cls.id === 'warrior' && emptyHanded(p.gear);

/** The caster's current bearing, measured from the hero's facing in the ground plane.
 * Include both edges. A bolt can leave a staff well off the line between the two actors. */
function facingCaster(player: Player, caster: Enemy, fx: number, fz: number): boolean {
  const x = caster.pos.x - player.pos.x, z = caster.pos.z - player.pos.z;
  const forward = fx * x + fz * z;
  return forward > 0 && Math.abs(fz * x - fx * z) <= forward * HALF_TAN;
}

/** The jab is just a pose. Check eligibility afresh on contact, even if the fist has begun to move.
 * A cast (including its wind-up and recovery), channel or dash always takes priority. */
export function tickFistGuard(player: Player): ActionState | null {
  if (!player.active || !bareWarrior(player) || player.casting || player.channel || player.dash
    || player.staggered || player.held || player.aiming || !player.armed) return null;
  const last = swatted.get(player);
  if (last && G.time - last.at < BOLT_SWAT.every) {
    const elapsed = G.time - last.at;
    return elapsed < RECOVER ? jab(0.52 + 0.48 * elapsed / RECOVER, last.y) : null;
  }
  if (!G.projectiles.length) return null;
  const fx = Math.sin(player.facing), fz = Math.cos(player.facing);
  let bolt: Projectile | undefined, soonest = Infinity;
  for (const p of G.projectiles) {
    if (!p.alive || !p.hostile || !p.shooter?.alive) continue;
    const x = p.pos.x - player.pos.x, z = p.pos.z - player.pos.z;
    const closing = -(x * p.vel.x + z * p.vel.z);
    if (closing <= 0 || x * fx + z * fz <= 0) continue;
    const height = p.pos.y - player.obj.position.y;
    if (height < -p.radius || height > player.model.height + p.radius) continue;
    // Ignore passing shots. Only anticipate one on course to hit this Warrior.
    const speedSq = p.vel.x ** 2 + p.vel.z ** 2;
    if ((x * p.vel.z - z * p.vel.x) ** 2 > (player.radius + p.radius) ** 2 * speedSq) continue;
    const distance = Math.hypot(x, z);
    const until = (distance - BOLT_SWAT.reach) * distance / closing;
    if (until > LEAD || until >= soonest || !facingCaster(player, p.shooter, fx, fz)) continue;
    bolt = p;
    soonest = until;
  }
  if (!bolt) return null;
  if (soonest > 0) return jab(0.52 - 0.22 * soonest / LEAD, bolt.pos.y);
  swatted.set(player, { at: G.time, y: bolt.pos.y });
  knockBack(player, bolt, heatOf(player.frenzy));
  return jab(0.52, bolt.pos.y);
}

function jab(t: number, boltY: number): ActionState {
  return { name: 'punch', hand: 1, t, boltY };
}

/** Knock `proj` back: at its shooter where it still stands, else on along his facing. */
function knockBack(player: Player, proj: Projectile, heat: number): void {
  const foe = proj.shooter;
  const aimed = !!foe && foe.alive;
  if (aimed) _way.set(foe.pos.x - proj.pos.x, 0, foe.pos.z - proj.pos.z);
  if (!aimed || _way.lengthSq() < 1e-4) _way.set(Math.sin(player.facing), 0, Math.cos(player.facing));
  _way.normalize();
  const speed = Math.max(BOLT_SWAT.speed, proj.speed * 1.3);
  const far = aimed ? Math.hypot(foe.pos.x - proj.pos.x, foe.pos.z - proj.pos.z) : 0;
  const life = Math.min(FLIGHT.most, Math.max(FLIGHT.least, far / speed + 0.5));
  const color = proj.color;
  proj.turnBack(player, _way, speed, life, (target, shot) => {
    const e = target as Enemy;   // a hero's shot strikes foes alone
    hitEnemy(e, BOLT_SWAT.damage, {
      by: player, skill: KNOCKED_BACK, tags: KNOCKED_BACK.tags, type: 'physical', knock: 1.5, from: shot.pos, at: shot.pos,
      flight: shot.vel, blow: { dir: { x: shot.vel.x, z: shot.vel.z }, lift: 0.3, on: { x: shot.pos.x, z: shot.pos.z } },
    });
    burst(shot.pos, { count: 16, color, speed: 4.5, life: 0.4, size: 0.3 });
    flashFree({ color, intensity: 10, distance: 5, life: 0.15, pos: shot.pos });
  });
  // (the swat itself: dust off his knuckles and the bolt's own light thrown off it, and the smack of the blow)
  burst(proj.pos, { count: 14, color, speed: 5, life: 0.3, size: 0.24 });
  burst(proj.pos, { count: 8, color: heat, intensity: 1.2, speed: 3, life: 0.25, size: 0.12, gravity: 9 });
  flashFree({ color, intensity: 14, distance: 5, life: 0.12, pos: proj.pos });
  const side = Math.sin(player.facing) * (proj.pos.z - player.pos.z) - Math.cos(player.facing) * (proj.pos.x - player.pos.x);
  sfx.punchLand(side > 0 ? 1 : -1, player.frenzy / FRENZY.cap);
  if (player.local) addShake(0.12);
  gainFrenzy(player, BOLT_SWAT.frenzy);
}
