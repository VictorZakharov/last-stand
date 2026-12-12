// The warrior's fists knock foes' bolts back (#982), always on while both his hands are empty: from review, not a
// skill of its own ("As discussed, this should not be a separate skill"), and from Kenneth's pick, "Always on when
// bare-handed". Every bolt a foe looses that comes within `BOLT_SWAT.reach` m of him is swatted back at whoever
// loosed it (on along his facing where that foe is gone) as his own shot, dealing `damage` to the first foe it meets
// and building a stack of Frenzy; one bolt each `every` s, so a volley still gets through. Light with no weapon to
// carry (the issue's "also increase speed since not carrying heavy weapons"), he walks `pace` faster.
// Co-op: every game flies its own copy of each foe's bolt (`fx('bolt')`) and ticks each hero's fists, so every game
// turns its copy back as his fists meet it (`Projectile.turnBack`); what the bolt then strikes is dealt by his own
// game alone (`hitEnemy`'s `by`).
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
import { heatOf } from './skills/savageFists';
import type { Projectile } from './projectiles';
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';
import type { SkillDef } from '../types';

/** The swat's numbers (working ones, the owner's to settle): its reach from his middle past his size (m), the least
 *  time between two swats (s), the damage a bolt turned back deals, its least speed back (m/s), the Frenzy each
 *  swat builds, and his pace's share added with empty hands. */
export const BOLT_SWAT = { reach: 2.2, every: 0.5, damage: 140, speed: 20, frenzy: 1, pace: 0.1 } as const;

/** what a bolt turned back strikes as, for the battle log and his damage stats (no key, no book: it's his fists') */
const KNOCKED_BACK: SkillDef = {
  key: '4', impl: 'boltSwat', name: 'Knocked back', desc: 'A foe\'s bolt swatted back by your fists.',
  tags: ['physical'], cost: 0, cooldown: 0, castTime: 0, color: 0x9cf070, icon: { glyph: '↩', color: '#8cf05a' },
};

/** how high over his feet a bolt is still within his fists' reach (m, past his height) */
const OVER = 0.4;
/** how long a bolt turned back flies at the most (s), and the least it's given to reach its foe */
const FLIGHT = { most: 2.5, least: 0.6 };

/** when each hero last swatted a bolt (game time) */
const swatted = new WeakMap<Player, number>();
const _way = new Vec3();

/** Whether `p` fights with his fists and swats bolts: the warrior, both hands empty. */
export const fistGuarded = (p: Player): boolean => p.cls.id === 'warrior' && emptyHanded(p.gear);

/** Whether `proj` is a foe's bolt coming at `player` within his fists' reach. */
function meets(player: Player, proj: Projectile): boolean {
  // (a foe's own bolt alone: a boss's spell that steers itself on its arc, the Twins' skulls, has no shooter and would
  // steer itself back at him)
  if (!proj.alive || !proj.hostile || !proj.shooter) return false;
  const dx = player.pos.x - proj.pos.x, dz = player.pos.z - proj.pos.z;
  if (dx * dx + dz * dz > (BOLT_SWAT.reach + player.radius) ** 2) return false;
  if (proj.pos.y > player.obj.position.y + player.model.height + OVER) return false;
  // (one already past him flies on)
  return dx * proj.vel.x + dz * proj.vel.z > 0;
}

/** Knock `proj` back: at its shooter where it still stands, else on along his facing. */
function knockBack(player: Player, proj: Projectile): void {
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
  burst(proj.pos, { count: 8, color: heatOf(player.frenzy), intensity: 1.2, speed: 3, life: 0.25, size: 0.12, gravity: 9 });
  flashFree({ color, intensity: 14, distance: 5, life: 0.12, pos: proj.pos });
  const side = Math.sin(player.facing) * (proj.pos.z - player.pos.z) - Math.cos(player.facing) * (proj.pos.x - player.pos.x);
  sfx.punchLand(side > 0 ? 1 : -1, player.frenzy / FRENZY.cap);
  if (player.local) addShake(0.12);
  gainFrenzy(player, BOLT_SWAT.frenzy);
}

/** A frame of `player`'s fists: with both hands empty, the nearest foe's bolt in reach swatted back, one each `every` s. */
export function tickFistGuard(player: Player): void {
  if (!player.alive || !player.active || !fistGuarded(player)) return;
  if (G.time - (swatted.get(player) ?? -Infinity) < BOLT_SWAT.every) return;
  for (const proj of G.projectiles) {
    if (!meets(player, proj)) continue;
    knockBack(player, proj);
    swatted.set(player, G.time);
    return;
  }
}
