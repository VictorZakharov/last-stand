// Backhand: the warrior with both hands empty (#982). A quick punch that opens a guard of `duration` s: every bolt a
// foe looses that comes within `radius` m of him in it is knocked back at whoever loosed it (on along his facing where
// that foe is gone), as his own shot, dealing `damage` to the first foe it meets. Light with no weapon to carry, he
// moves `pace` faster while it lasts.
// Co-op: every game flies its own copy of each foe's bolt (`fx('bolt')`) and replays each hero's cast, so every game
// turns its copy back as the hero's guard meets it (`Projectile.turnBack`); what the bolt then strikes is dealt by his
// own game alone (`hitEnemy`'s `by`).
import { Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { hitEnemy } from '../damage';
import { gainFrenzy } from '../frenzy';
import { addEffect } from '../../fx/effects';
import { burst, particles, col } from '../../fx/particles';
import { flashFree } from '../../fx/lights';
import { addShake } from '../../core/renderer';
import { sfx } from '../../core/audio';
import { FRENZY } from '../../data/balance';
import { rand } from '../../util';
import { heatOf } from './savageFists';
import type { Projectile } from '../projectiles';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import type { InstantSkill, Needs } from './types';

type Def = Needs<'damage' | 'duration' | 'radius' | 'speed' | 'pace'>;

/** how high over his feet a bolt is still within his fists' reach (m, past his height) */
const OVER = 0.4;
/** how long a bolt turned back flies at the most (s), and the least it's given to reach its foe */
const FLIGHT = { most: 2.5, least: 0.6 };

const _way = new Vec3();

/** Whether `proj` is a foe's bolt coming at `player` within his guard's reach (`reach` m from his middle). */
function meets(player: Player, proj: Projectile, reach: number): boolean {
  // (a foe's own bolt alone: a boss's spell that steers itself on its arc, the Twins' skulls, has no shooter and would
  // steer itself back at him)
  if (!proj.alive || !proj.hostile || !proj.shooter) return false;
  const dx = player.pos.x - proj.pos.x, dz = player.pos.z - proj.pos.z;
  if (dx * dx + dz * dz > (reach + player.radius) ** 2) return false;
  if (proj.pos.y > player.obj.position.y + player.model.height + OVER) return false;
  // (one already past him flies on)
  return dx * proj.vel.x + dz * proj.vel.z > 0;
}

/** Knock `proj` back: at its shooter where it still stands, else on along his facing. */
function knockBack(player: Player, def: Def, proj: Projectile): void {
  const foe = proj.shooter;
  const aimed = !!foe && foe.alive;
  if (aimed) _way.set(foe.pos.x - proj.pos.x, 0, foe.pos.z - proj.pos.z);
  if (!aimed || _way.lengthSq() < 1e-4) _way.set(Math.sin(player.facing), 0, Math.cos(player.facing));
  _way.normalize();
  const speed = Math.max(def.speed, proj.speed * 1.3);
  const far = aimed ? Math.hypot(foe.pos.x - proj.pos.x, foe.pos.z - proj.pos.z) : 0;
  const life = Math.min(FLIGHT.most, Math.max(FLIGHT.least, far / speed + 0.5));
  const color = proj.color;
  proj.turnBack(player, _way, speed, life, (target, shot) => {
    const e = target as Enemy;   // a hero's shot strikes foes alone
    hitEnemy(e, def.damage, {
      by: player, skill: def, tags: def.tags, type: 'physical', knock: 1.5, from: shot.pos, at: shot.pos, flight: shot.vel,
      blow: { dir: { x: shot.vel.x, z: shot.vel.z }, lift: 0.3, on: { x: shot.pos.x, z: shot.pos.z } },
    });
    burst(shot.pos, { count: 16, color, speed: 4.5, life: 0.4, size: 0.3 });
    flashFree({ color, intensity: 10, distance: 5, life: 0.15, pos: shot.pos });
  });
  // (the swat itself: dust off his knuckles and the bolt's own light thrown off it, and the smack of the blow)
  const heat = heatOf(player.frenzy);
  burst(proj.pos, { count: 14, color, speed: 5, life: 0.3, size: 0.24 });
  burst(proj.pos, { count: 8, color: heat, intensity: 1.2, speed: 3, life: 0.25, size: 0.12, gravity: 9 });
  flashFree({ color, intensity: 14, distance: 5, life: 0.12, pos: proj.pos });
  const side = Math.sin(player.facing) * (proj.pos.z - player.pos.z) - Math.cos(player.facing) * (proj.pos.x - player.pos.x);
  sfx.punchLand(side > 0 ? 1 : -1, player.frenzy / FRENZY.cap);
  if (player.local) addShake(0.12);
  gainFrenzy(player, def.frenzy ?? 0);
}

const skill: InstantSkill = {
  anim: 'punch',
  hits: (def) => [{ per: 'bolt', base: (def as Def).damage, type: 'physical', note: 'each bolt knocked back' }],
  cast(player, rawDef) {
    const def = rawDef as Def;
    const until = G.time + def.duration;
    player.quickUntil = until;
    player.quickShare = def.pace;
    sfx.punch(0, -(player.model.swing ?? 1));
    let owed = 0;
    addEffect({
      update(dt) {
        if (player.quickUntil !== until || G.time > until || !player.alive) return false;
        if (player.active) for (const proj of G.projectiles) if (meets(player, proj, def.radius)) knockBack(player, def, proj);
        // (a pale haze off his shoulders and arms while his guard is up, none through his own eyes: it would rise
        // through the view)
        if (player.eyes || !player.obj.visible) return true;
        for (owed += dt * 18; owed >= 1; owed--) {
          const a = Math.random() * Math.PI * 2, r = rand(0.2, 0.4);
          particles.glow.spawn({
            x: player.pos.x + Math.cos(a) * r, y: player.obj.position.y + rand(1, 1.5), z: player.pos.z + Math.sin(a) * r,
            vy: rand(0.4, 1), life: rand(0.3, 0.5), size: rand(0.03, 0.06), sizeEnd: 0,
            color: col(def.color ?? 0x9cf070, 1.2), colorEnd: col(0x1a3010, 0.1), drag: 1,
          });
        }
        return true;
      },
      dispose() {},
    });
  },
};

export default skill;
