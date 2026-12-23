// Powderhead: the crossbow's own skill on the bow's fan's key (from Victor's review of #1685: "I think we need to
// replace 5 arrow shot on crossbows, it doesn't make sense"). One heavy bolt with a powder charge for a head, at full
// power on a tap: it lodges in the first foe it meets, or where its flight ends, fizzes `blast.fuse` s (riding the foe
// it's in), then goes off, the whole blast at its middle easing to `edge` of it at `radius`.
// Every game plays the charge where its own copy of the bolt ended; the damage is the archer's own game's (`hitEnemy`).
import { LitMaterial, Mesh, Vec3 } from '../../engine/api/index.ts';
import { sphere } from '../../engine/api/shapes/index.ts';
import { G } from '../../state';
import { hitEnemy } from '../damage';
import { blastCorpses } from '../../entities/corpse';
import { addEffect, groundFlash, shockwave } from '../../fx/effects';
import { burst, debris, smokePuff } from '../../fx/particles';
import { flash } from '../../fx/lights';
import { addShake } from '../../core/renderer';
import { sfx } from '../../core/audio';
import { crossbowSounds } from '../../core/sounds/crossbow';
import { groundHeight } from '../../world/arena';
import { hurtPropsIn, PROP_DAMAGE } from '../../world/destructible';
import { queryFoeRadius } from '../../world/foeGrid';
import { bowShot, chargingShot, looseArrow, loosing, reloadSound, type BowDef } from './ranger';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import type { InstantSkill, Needs } from './types';

type Def = BowDef & Needs<'radius' | 'edge' | 'blast'>;

/** the fuse's and the blast's violet, and what it cools to */
const POWDER = 0xb06bff, SMOULDER = 0x4a1c86;
const TRAIL = { color: 0xd3a6ff, colorEnd: SMOULDER, intensity: 1.1, size: 0.1, rate: 70, life: 0.26 };
/** the charge's ball (m), and how low it may lie over the floor */
const BALL = 0.075, REST = 0.1;
/** sparks off the fuse a second */
const SPIT = 34;

const ball = sphere(BALL, 14, 10);
const casing = new LitMaterial({ color: 0x2b2831, roughness: 0.55, metalness: 0.7, emissive: SMOULDER, emissiveIntensity: 0.5 });

/** The charge goes off at `at`. */
function goOff(player: Player, def: Def, at: Vec3): void {
  const floor = groundHeight(at.x, at.z), foot = { x: at.x, y: floor, z: at.z };
  shockwave(foot, { color: POWDER, intensity: 1.8, from: 0.4, to: def.radius, life: 0.35 });
  groundFlash(foot, { color: POWDER, intensity: 1.4, radius: def.radius, life: 0.35 });
  burst(at, { count: 26, color: 0xf1ddff, colorEnd: POWDER, speed: 6.5, life: 0.32, size: 0.26, gravity: 2 });
  burst(at, { count: 18, color: POWDER, colorEnd: SMOULDER, speed: 3.4, life: 0.5, size: 0.34, gravity: 0 });
  smokePuff(at, { count: 7, color: 0x241d2c, size: 0.7, sizeEnd: 2.1, speed: 1.6, life: 0.9 });
  debris(foot, { count: 12, speed: 4.2 });
  flash({ color: POWDER, intensity: 13, distance: 8, life: 0.3, pos: { x: at.x, y: Math.max(at.y, floor + 0.8), z: at.z } });
  addShake(0.1);
  crossbowSounds.blast();
  hurtPropsIn(player, at.x, at.z, def.radius * 0.8, PROP_DAMAGE.blast);
  const foes: Enemy[] = [];
  queryFoeRadius(at.x, at.z, def.radius, foes);
  for (const e of foes) {
    if (!e.alive) continue;
    const d = Math.max(0, Math.hypot(e.pos.x - at.x, e.pos.z - at.z) - e.radius);
    if (d >= def.radius) continue;
    const x = d / def.radius, k = 1 - (1 - def.edge) * x * x * (3 - 2 * x);
    hitEnemy(e, def.blast.damage * k, { by: player, skill: def, tags: def.tags, type: 'physical', knock: 2.4 * k, from: at, blow: { lift: 0.6 } });
  }
  blastCorpses(at, def.radius, 4, { lift: 0.7 });
}

const powderhead: InstantSkill = {
  anim: 'bow', pitch: bowShot.pitch, cutsVines: true,
  warm: () => [...(bowShot.warm?.() ?? []), new Mesh(ball, casing)],
  hits(rawDef) {
    const def = rawDef as Def;
    return [
      { per: 'bolt', base: def.damage, type: 'physical', note: 'to the foe it lodges in, full power on a tap' },
      { per: 'foe in the blast', base: def.blast.damage, least: def.edge, type: 'physical', note: `least at the blast's edge, ${def.radius} m out` },
    ];
  },
  charging(player, def, k) { chargingShot(player, def as Def, k, undefined, false, (def as Def).radius); },
  cast(player, rawDef, target, power) {
    const def = rawDef as Def, from = loosing(player, def, target, power);
    let host: Enemy | null = null;
    const at = from.origin.clone(), off = new Vec3(), way = new Vec3();
    const bolt = looseArrow(player, def, from, def.damage, def.knock ?? 0, from.pull, new Set<Enemy>(), {
      tint: POWDER, trail: TRAIL,
      onHit(enemy) { host = enemy; },
    });
    const charge = new Mesh(ball, casing);
    charge.name = 'powder charge';
    charge.castShadow = false;
    G.scene.add(charge);
    let lit = -1, spit = 0;
    addEffect({
      update(dt) {
        if (bolt.alive) {
          at.copy(bolt.pos).addScaledVector(way.copy(bolt.vel).normalize(), bolt.tip);
          charge.position.copy(at);
          return true;
        }
        if (lit < 0) {
          lit = 0;
          at.y = Math.max(at.y, groundHeight(at.x, at.z) + REST);
          if (host) off.set(at.x - host.pos.x, at.y - host.worldY, at.z - host.pos.z);
          crossbowSounds.fuse(def.blast.fuse);
        }
        lit += dt;
        // (it rides the foe it's lodged in; one that falls leaves it where it fell)
        if (host?.alive) at.set(host.pos.x + off.x, host.worldY + off.y, host.pos.z + off.z);
        charge.position.copy(at);
        for (spit += SPIT * dt; spit >= 1; spit--)
          burst(at, { count: 1, color: 0xf6e6ff, colorEnd: POWDER, speed: 2.6, life: 0.24, size: 0.1, gravity: 4 });
        if (lit < def.blast.fuse) return true;
        goOff(player, def, at);
        return false;
      },
      dispose() { G.scene.remove(charge); },
    });
    sfx.crossbow();
    reloadSound(player, def.castTime);
  },
};

export default powderhead;
