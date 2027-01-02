// Maelstrom: a roaming firestorm that pulls enemies in and lashes them with lightning (its look: fx/firestorm.ts).
import { spellSeal, warmSeal } from '../../fx/mageSeals';
import { Maths, Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { hitEnemy } from '../damage';
import { hurtPropsIn, PROP_DAMAGE } from '../../world/destructible';
import { addEffect, lightning } from '../../fx/effects';
import { Firestorm, warmFirestorm } from '../../fx/firestorm';
import { mark, scorchMark } from '../../fx/marks';
import { flash, release } from '../../fx/lights';
import { sfx } from '../../core/audio';
import type { InstantSkill, Needs } from './types';
import { pickSome, rand } from '../../util';
import { addField } from '../../entities/corpse';
import { GRAVITY, type Field } from '../../entities/ragdoll';
import { groundHeight } from '../../world/ground';
import { queryFoeRadius } from '../../world/foeGrid';
import { radialPulse } from '../../engine/crowd';
import { swingWay } from '../fling';
import { yardBinds, yardHarmAt, yardFadeAt } from '../../game/yardBounds';
import { yardClamp } from '../../data/village';
import type { Enemy } from '../../entities/enemy';

const _pullFoes: Enemy[] = [];
let rows = new Float64Array();
const directions: { x: number; z: number }[] = [];
const _inside: Enemy[] = [];

const FIRE = 0xff8a3c, LASH = 0xffc070;
/** its light's peak, coming and going with its fade (at full from the first frame, it lit the scene at once), and its
 *  height over the ground: up in the funnel's wide top, above the head (at 2.5 m, just ahead of the eyes as it rose,
 *  it lit what stood before them orange) */
const LIGHT = 16, LIGHT_Y = 3.8;
/** the damage's ticks (s); the lashes of lightning at the foes in it, at most this often (s) and at most this many at once:
 *  a lash at every tick flashed 3 to 4 times a second, and 3 a second is a photosensitivity hazard */
const TICK = 0.25, LASH_EVERY = 0.7, LASHED = 2;
/** it rises out of the ground and sinks back into it over these (s) */
const RISE = 0.35, SINK = 0.45;
/** the fallen it whirls round it as its ribbons turn (from +z towards +x): this fast (m/s), drawn in to a ring this
 *  share of its radius, held up its funnel this high over the floor (m) and higher nearer its middle, gripped this
 *  hard (/s) with this much of their weight borne, out to this share of its radius. When it sinks they fly off. */
const WHIRL = 6.5, RING = 0.55, LIFT = 1.1, LIFT_MID = 1.6, GRIP = 3, BEAR = 0.92, REACH = 1.5;

/** The whirl of a storm at `pos` going `vel`, as strong as `strength` says (its fade), on the fallen. */
function whirl(pos: Vec3, vel: Vec3, radius: number, strength: () => number): Field {
  return {
    accel(p, v, out) {
      const k = strength(), dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz), reach = radius * REACH;
      if (k <= 0.01 || d > reach) return false;
      const ox = d > 1e-3 ? dx / d : 1, oz = d > 1e-3 ? dz / d : 0;
      // round it (and with it as it goes), drawn to its ring, the turn's own pull inwards given as it goes round
      const inward = (d - radius * RING) * 2.5, round = v.x * oz - v.z * ox;
      const wantX = vel.x + oz * WHIRL - ox * inward, wantZ = vel.z - ox * WHIRL - oz * inward;
      const height = groundHeight(pos.x, pos.z) + LIFT + LIFT_MID * (1 - d / reach);
      const centre = (round * round) / Math.max(0.5, d);
      out.x += ((wantX - v.x) * GRIP - ox * centre) * k;
      out.z += ((wantZ - v.z) * GRIP - oz * centre) * k;
      out.y += (GRAVITY * BEAR + ((height - p.y) * 2.5 - v.y) * GRIP) * k;
      return true;
    },
  };
}

const skill: InstantSkill = {
  anim: 'cast',
  hits: (def) => [{ per: 'tick', base: (def.damage ?? 0) * TICK, rate: 1 / TICK, type: 'lightning', note: `for ${def.duration} s` }],
  warm: () => [...warmFirestorm(), warmSeal('vortex')],
  cast(player, rawDef, target) {
    const def = rawDef as Needs<'damage' | 'radius' | 'duration' | 'speed' | 'pull'>;
    const dir = new Vec3(target.x - player.pos.x, 0, target.z - player.pos.z);
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
    dir.normalize();
    const pos = player.pos.clone().addScaledVector(dir, 1.8);
    // (its straight way in the yard, which the fence's bound lays it onto frame by frame)
    const way = pos.clone();
    const storm = new Firestorm(def.radius, G.scene);
    const light = flash({ color: FIRE, intensity: 0, distance: 10, life: 1, hold: def.duration, follow: () => new Vec3(pos.x, storm.group.position.y + LIGHT_Y, pos.z) });
    const hush = sfx.maelstrom(def.duration);
    storm.burst(pos.x, pos.z);
    spellSeal('vortex', pos, FIRE, def.radius * 0.85);

    // Stamp the trail by distance, after the yard and arena have constrained the
    // centre. A storm pinned against a fence leaves just one patch there.
    const spacing = def.radius * 0.58;
    let ashX = 0, ashZ = 0, burnt = false;
    let t = 0, tick = 0, lash = LASH_EVERY, strength = 0;
    const vel = dir.clone().multiplyScalar(def.speed);
    const calm = addField(whirl(pos, vel, def.radius, () => strength));
    addEffect({
      update(dt) {
        t += dt;
        const left = def.duration - t;
        const grow = Maths.smoothstep(Math.min(t / RISE, left / SINK + 0.4), 0, 1);
        const fade = Math.min(1, t / 0.3) * Maths.clamp(left / SINK, 0, 1);
        pos.addScaledVector(dir, def.speed * dt);
        const R = G.arena.radius - 1, r = Math.hypot(pos.x, pos.z);
        if (r > R) { pos.x *= R / r; pos.z *= R / r; }
        // (the yard's fence holds its roam: it never leaves the fence, sinking as it reaches it. It stands where its
        // straight way is laid onto the bound, so it passes where its aim is laid: laid on where it stood, cast within
        // its radius of the fence it went on beside its line and passed the aim 1.3 to 2.5 m off, `lab yard`)
        let yardFade = 1;
        if (yardBinds()) {
          way.addScaledVector(dir, def.speed * dt);
          const [cx, cz] = yardClamp(way.x, way.z, def.radius);
          pos.x = cx; pos.z = cz;
          yardFade = yardFadeAt(pos.x, pos.z);
        }
        storm.update(dt, pos.x, pos.z, Math.max(0.15, grow), fade * yardFade);
        light.peak = LIGHT * fade * yardFade;
        strength = fade * yardFade;
        if (strength > 0.6 && (!burnt || Math.hypot(pos.x - ashX, pos.z - ashZ) >= spacing)) {
          burnt = true;
          ashX = pos.x;
          ashZ = pos.z;
          const floor = { x: ashX, z: ashZ };
          scorchMark(floor, { size: def.radius * 1.9, opacity: 0.93, life: 8, fade: 3 });
          mark(floor, { kind: 'crack', size: def.radius * 0.8, colour: 0xd74514,
            strength: 0.52, glow: 0.52, life: 2.3, fade: 1.9 });
        }

        // One ordered candidate list for both the moving pull and the damage pulse.
        tick += dt;
        lash += dt;
        const hit = tick >= TICK && t < def.duration - 0.2;
        const reach = def.radius * 1.6, yard = yardBinds();
        const n = queryFoeRadius(pos.x, pos.z, reach, _pullFoes);
        if (rows.length < n * 6) rows = new Float64Array(Math.max(n * 6, rows.length * 2));
        for (let i = 0, k = 0; i < n; i++, k += 6) {
          const e = _pullFoes[i];
          rows[k] = e.pos.x - pos.x;
          rows[k + 1] = e.pos.z - pos.z;
          rows[k + 2] = e.radius;
          rows[k + 3] = !e.alive || e.boss || (yard && !yardHarmAt(e.pos.x, e.pos.z)) ? 0 : 1 - (e.def.knockbackResist || 0);
        }
        if (import.meta.env?.FIGHT_SERVER) {
          // Headless fights only load navigation. Keep their existing scalar combat math.
          for (let i = 0, k = 0; i < n; i++, k += 6) {
            const e = _pullFoes[i], dx = rows[k], dz = rows[k + 1], d = Math.hypot(dx, dz);
            if (d < reach && d > 0.3) {
              e.knock.x -= (dx / d) * def.pull * dt * 4 * rows[k + 3];
              e.knock.z -= (dz / d) * def.pull * dt * 4 * rows[k + 3];
            }
            if (hit && e.alive && d < def.radius + e.radius) _inside.push(e);
          }
        } else if (n) {
          radialPulse(rows.subarray(0, n * 6), hit ? def.radius : -1, 0.3, reach, def.pull * dt * 4, 1, -0.3);
          for (let i = 0, k = 0; i < n; i++, k += 6) {
            const e = _pullFoes[i];
            e.knock.x += rows[k];
            e.knock.z += rows[k + 1];
            if (rows[k + 2] && e.alive) {
              const dir = directions[_inside.length] ??= { x: 0, z: 0 };
              dir.x = rows[k + 3]; dir.z = rows[k + 4];
              _inside.push(e);
            }
          }
        }
        _pullFoes.length = 0;
        if (hit) {
          tick -= TICK;
          hurtPropsIn(player, pos.x, pos.z, def.radius, PROP_DAMAGE.zone * TICK);
          // (what it kills burns, and goes round with it)
          for (let i = 0; i < _inside.length; i++) {
            const e = _inside[i];
            const dir = import.meta.env?.FIGHT_SERVER ? swingWay(pos, e.pos, 1, 1, -0.3) : directions[i];
            const blow = { dir, lift: 0.6, style: 'burn' as const };
            hitEnemy(e, def.damage * TICK, { by: player, skill: def, tags: def.tags, type: 'lightning', silent: true,
              from: pos, blow });
          }
          if (_inside.length && lash >= LASH_EVERY) {
            lash = 0;
            const ground = storm.group.position.y;
            for (const e of pickSome(_inside, LASHED)) {
              const from = storm.pointOn(pos.x, ground, pos.z, rand(1.8, 3), Math.atan2(e.pos.z - pos.z, e.pos.x - pos.x));
              const to = new Vec3(e.pos.x, e.pos.y + e.height * 0.6, e.pos.z);
              lightning(from, to, { color: LASH, intensity: 3.5, width: 0.05, branches: 1 });
            }
            sfx.zap();
          }
          _inside.length = 0;
        }
        return t < def.duration;
      },
      dispose() {
        hush?.();
        calm();
        storm.dispose(G.scene);
        release(light);
      },
    });
  },
};

export default skill;
