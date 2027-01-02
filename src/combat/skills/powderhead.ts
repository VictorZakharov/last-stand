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
import { addEffect } from '../../fx/effects';
import { POWDER, powderBlast, powderFuse, powderSinged } from '../../fx/boltFire';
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

/** what the charge's violet cools to */
const SMOULDER = 0x4a1c86;
const TRAIL = { color: 0xd3a6ff, colorEnd: SMOULDER, intensity: 1.3, size: 0.13, rate: 70, life: 0.3 };
/** the charge's ball (m), and how low it may lie over the floor */
const BALL = 0.085, REST = 0.1;
/** the foes seen singed by one blast (the nearest it finds): a swarm's worth of smoke hid the blast itself */
const SINGED = 8;
const _middle = new Vec3();

const ball = sphere(BALL, 14, 10);
const casing = new LitMaterial({ color: 0x2b2831, roughness: 0.55, metalness: 0.7, emissive: SMOULDER, emissiveIntensity: 0.5 });

/** The charge goes off at `at`. */
function goOff(player: Player, def: Def, at: Vec3): void {
  powderBlast(at, def.radius);
  addShake(0.16);
  crossbowSounds.blast();
  hurtPropsIn(player, at.x, at.z, def.radius * 0.8, PROP_DAMAGE.blast);
  const foes: Enemy[] = [];
  queryFoeRadius(at.x, at.z, def.radius, foes);
  let singed = 0;
  for (const e of foes) {
    if (!e.alive || !e.struckBy(player)) continue;
    const d = Math.max(0, Math.hypot(e.pos.x - at.x, e.pos.z - at.z) - e.radius);
    if (d >= def.radius) continue;
    const x = d / def.radius, k = 1 - (1 - def.edge) * x * x * (3 - 2 * x);
    if (singed++ < SINGED) powderSinged(_middle.set(e.pos.x, e.worldY + e.height * 0.55, e.pos.z), at);
    hitEnemy(e, def.blast.damage * k, { by: player, skill: def, tags: def.tags, type: 'physical', knock: 2.4 * k, from: at, blow: { lift: 0.9, force: 1.35 } });
  }
  blastCorpses(at, def.radius, 5, { lift: 0.9 });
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
    const at = from.origin.clone(), off = new Vec3(), way = new Vec3(), struckAt = new Vec3();
    const bolt = looseArrow(player, def, from, def.damage, def.knock ?? 0, from.pull, new Set<Enemy>(), {
      tint: POWDER, trail: TRAIL,
      onHit(enemy, proj) {
        host = enemy;
        // (where its head struck, no deeper than halfway into him: left where the frame before had it, it hung up to a
        // metre short of him)
        way.copy(proj.vel).normalize();
        at.copy(proj.pos).addScaledVector(way, proj.tip);
        const in_ = (at.x - enemy.pos.x) * way.x + (at.z - enemy.pos.z) * way.z + enemy.radius * 0.5;
        if (in_ > 0) at.addScaledVector(way, -in_);
        struckAt.copy(at);
      },
    });
    const charge = new Mesh(ball, casing);
    charge.name = 'powder charge';
    charge.castShadow = false;
    G.scene.add(charge);
    const fuse = powderFuse();
    let lit = -1;
    addEffect({
      update(dt) {
        if (bolt.alive) {
          at.copy(bolt.pos).addScaledVector(way.copy(bolt.vel).normalize(), bolt.tip);
          charge.position.copy(at);
          fuse.flying(at, bolt.vel, dt);
          return true;
        }
        if (lit < 0) {
          lit = 0;
          if (host) at.copy(struckAt);
          else if (bolt.pos.distanceToSquared(at) < 4) at.copy(bolt.pos);
          at.y = Math.max(at.y, groundHeight(at.x, at.z) + REST);
          if (host) off.set(at.x - host.pos.x, at.y - host.worldY, at.z - host.pos.z);
          crossbowSounds.fuse(def.blast.fuse);
        }
        lit += dt;
        // (it rides the foe it's lodged in; one that falls leaves it where it fell)
        if (host?.alive) at.set(host.pos.x + off.x, host.worldY + off.y, host.pos.z + off.z);
        charge.position.copy(at);
        fuse.burning(at, Math.min(1, lit / def.blast.fuse), def.radius, dt);
        if (lit < def.blast.fuse) return true;
        goOff(player, def, at);
        return false;
      },
      dispose() { G.scene.remove(charge); fuse.out(); },
    });
    sfx.crossbow();
    reloadSound(player, def.castTime);
  },
};

export default powderhead;
