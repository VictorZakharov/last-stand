// Thunder Crescent: a great weapon driven into the ground looses a crackling arc of lightning along it, striking each foe
// it passes once.
import { warBurst, warLight } from '../../fx/warriorLight';
import { Node, Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { hitEnemy } from '../damage';
import { evades } from '../../entities/evade';
import { addEffect, lightning } from '../../fx/effects';
import { jet } from '../../fx/brokenFloor';
import { dustWall } from '../../fx/heavedFloor';
import { rentSmoulders, stormReach } from '../../fx/stormReach';
import { stormRent, stormSamples, stormWall } from '../../fx/stormWave';
import { throwAside } from '../powerStrike';
import { particles, col, burst } from '../../fx/particles';
import { flash, release } from '../../fx/lights';
import { sfx } from '../../core/audio';
import { rand } from '../../util';
import { slashMesh } from './slash';
import { sparks } from './cleave';
import { addShake } from '../../core/renderer';
import { groundHeight } from '../../world/ground';
import { hurtPropsIn, PROP_DAMAGE, type Prop } from '../../world/destructible';
import type { InstantSkill, Needs } from './types';
import type { Enemy } from '../../entities/enemy';
import { blastCorpses } from '../../entities/corpse';
import { yardBinds, yardClearance, yardFadeAt, YARD_FADE } from '../../game/yardBounds';
import { queryFoeRadius } from '../../world/foeGrid';

const _crescentFoes: Enemy[] = [];

type Def = Needs<'damage' | 'speed' | 'range' | 'width' | 'color'>;
const ARC = 1.9;
/** the crescent leans back from the ground so it reads from the camera, and runs this low along it (m) */
const TILT = -0.55, LOW = 0.4;
/** where the blade bites the ground through the eyes (m ahead), where the weapon is placed in the view and not there:
 *  about where it lands seen from outside (models/warrior.ts `holdAtFloor`) */
const BITE_AHEAD = 2;
/** its light's strength at its edge */
const LIGHT = 24;

const _v = new Vec3();
/** casts whose swing is already heard */
const swung = new WeakSet<object>();

/** How far the rent runs along `way` of the `most` it might: not out of the arena, nor past the yard's fence. */
function laneOf(from: Vec3, way: Vec3, most: number): number {
  let far = 0;
  while (far < most) {
    const x = from.x + way.x * (far + 0.5), z = from.z + way.z * (far + 0.5);
    if (Math.hypot(x, z) > G.arena.radius + 0.5 || (yardBinds() && yardClearance(x, z) < 0)) break;
    far += 0.5;
  }
  return far;
}

const skill: InstantSkill = {
  anim: 'smite',
  hits: (def) => [{ per: 'foe', base: (def as Def).damage, type: 'lightning' }],
  warm: () => [warLight('steel'), slashMesh(ARC, 0.45, 0xffffff, true).mesh, ...stormSamples()],
  charging(player) {
    const c = player.casting;
    if (c && !swung.has(c)) { swung.add(c); sfx.crescentSwing(c.fireAt - c.t); }
  },
  cast(player, rawDef) {
    const def = rawDef as Def;
    // the way the body (and so the swing) faces, which turned to the target during the cast
    const facing = player.facing;
    const dir = new Vec3(Math.sin(facing), 0, Math.cos(facing));
    // (cast as the blade bites the ground: where its tip is, from outside)
    const bite = player.eyes ? player.pos.clone().addScaledVector(dir, BITE_AHEAD) : player.castPoint;
    bite.y = groundHeight(bite.x, bite.z);
    // (torn from just ahead of his boots: the blade came down in it, and the wave sets off there)
    const far = laneOf(player.pos, dir, def.range + def.width * 0.8);
    stormRent({ x: player.pos.x + dir.x * 0.9, z: player.pos.z + dir.z * 0.9 }, dir, { far: Math.max(1, far - 0.9), half: def.width * 0.85, speed: def.speed, eyes: player.eyes });
    rentSmoulders({ x: player.pos.x + dir.x * 0.9, z: player.pos.z + dir.z * 0.9 }, dir, Math.max(1, far - 0.9), def.speed);
    dustWall(bite, 2.2, 14);
    for (let i = 0; i < 3; i++) jet(bite.x, bite.z, { x: rand(-1, 1), z: rand(-1, 1) }, 1.2, 'storm');
    sparks(bite.x, bite.y + 0.05, bite.z, 0xcfe4ff, 14);
    if (player.local) addShake(0.5);
    sfx.crescent();

    // a glowing body and a thin white-hot edge
    const R = def.width;
    const layers = [slashMesh(ARC, 0.45, def.color, true), slashMesh(ARC, 0.86, 0x9cc0ff, true)];
    const group = new Node();
    for (const l of layers) { l.mesh.rotation.x = TILT; group.add(l.mesh); }
    group.scale.setScalar(R);
    group.rotation.y = facing;
    const pos = player.pos.clone().addScaledVector(dir, 0.6);
    group.position.set(pos.x, groundHeight(pos.x, pos.z) + LOW, pos.z);
    G.scene.add(group);
    const light = flash({ color: def.color, intensity: LIGHT, distance: 12, life: 1, hold: 99, follow: () => new Vec3(pos.x + dir.x * R * 0.6, groundHeight(pos.x, pos.z) + 0.45, pos.z + dir.z * R * 0.6) });
    const hit = new Set<Enemy>(), struck = new Set<Prop>(), swept = new Set<object>();
    const life = def.range / def.speed;
    let t = 0, trail = 0;

    /** A world point on the crescent's edge, `u` from -1 (right tip) to 1 (left tip). */
    const edgePoint = (u: number, out: Vec3) => {
      const h = u * ARC / 2;
      return layers[0].mesh.localToWorld(out.set(Math.sin(h), 0, Math.cos(h)));
    };

    const wall = stormWall(dir, edgePoint), reach = stormReach(dir);
    addEffect({
      update(dt) {
        t += dt;
        pos.addScaledVector(dir, def.speed * dt);
        group.position.set(pos.x, groundHeight(pos.x, pos.z) + LOW, pos.z);
        group.updateMatrixWorld(true);
        // (the yard's fence holds its wave: it fades within the fade band past it, dealing nothing out there)
        let yardFade = 1;
        if (yardBinds()) {
          const fx0 = pos.x + dir.x * R * 0.8, fz0 = pos.z + dir.z * R * 0.8;
          const clear = yardClearance(fx0, fz0);
          if (clear <= -YARD_FADE) {
            layers[0].mat.uniforms.uFade.value = layers[1].mat.uniforms.uFade.value = 0;
            wall.run(dt, 0);
            return false;
          }
          yardFade = clear >= 0 ? 1 : (clear + YARD_FADE) / YARD_FADE;
          // (its light rides at its edge, ahead of where the wave's fade is judged: faded by its own place, as at full
          // till the wave was dropped it lit the ground 0.7 to 0.9 m past the fence, `lab yard`)
          light.peak = LIGHT * yardFadeAt(pos.x + dir.x * R, pos.z + dir.z * R);
        }
        const fade = Math.min(1, t / 0.08) * Math.min(1, (life - t) / 0.2) * yardFade;
        const flicker = 0.94 + 0.06 * Math.sin(t * 16);
        layers[0].mat.uniforms.uFade.value = fade * 0.5 * flicker;
        layers[1].mat.uniforms.uFade.value = fade * 0.85 * flicker;
        wall.run(dt, fade * (player.eyes ? 0.6 : 1));

        if (yardFade >= 1 && fade > 0.3) reach.pass(dt, edgePoint(0, _v));
        if (!import.meta.env?.FIGHT_SERVER) {
          // sparks shower off its edge
          for (let i = 0; i < 2; i++) {
            edgePoint(rand(-1, 1), _v);
            particles.glow.spawn({
              x: _v.x, y: _v.y, z: _v.z, vx: dir.x * 3 + rand(-1.5, 1.5), vy: rand(-1, 2), vz: dir.z * 3 + rand(-1.5, 1.5),
              life: rand(0.15, 0.4), size: rand(0.05, 0.12), sizeEnd: 0, color: col(0xa8c8ff, 1.5), colorEnd: col(0x3050ff, 0.4), gravity: 6, drag: 2,
            });
          }
          if ((trail -= dt) <= 0) { trail = 0.06; dustWall({ x: pos.x + dir.x * R * 0.5, z: pos.z + dir.z * R * 0.5 }, 1.3, 3, 2.6, facing); }
        }
        const fx = pos.x + dir.x * R * 0.8, fz = pos.z + dir.z * R * 0.8;
        hurtPropsIn(player, fx, fz, R * 0.85, PROP_DAMAGE.swing, struck);
        // (the bodies in its way swept on ahead of it, each once)
        blastCorpses({ x: fx, z: fz }, R * 0.85, 4.5, { dir, lift: 0.35, once: swept });
        queryFoeRadius(fx, fz, R * 0.85, _crescentFoes);
        for (let i = 0; i < _crescentFoes.length; i++) {
          const e = _crescentFoes[i];
          if (!e.alive || hit.has(e) || !e.struckBy(player)) continue;
          if (Math.hypot(e.pos.x - fx, e.pos.z - fz) > R * 0.85 + e.radius) continue;
          hit.add(e);
          // (one that sees it coming may blink out of its way: behind it, or off its sides)
          if (evades(e, player, { kind: 'wave', x: pos.x, z: pos.z, way: dir, half: R })) continue;
          hitEnemy(e, def.damage, { by: player, skill: def, tags: def.tags, type: 'lightning', knock: 1.5, from: pos,
            flight: dir, blow: { dir, lift: 0.25 } });
          e.struckAt = G.time;
          // (a body it killed is thrown by its blow, not swept on again)
          if (e.corpse) swept.add(e.corpse);
          const at = new Vec3(e.pos.x, e.height * 0.6, e.pos.z);
          lightning(new Vec3(fx, group.position.y + 0.4, fz), at, { color: def.color, intensity: 3, life: 0.14, branches: 2 });
          burst(at, { count: 12, color: 0xcfe4ff, speed: 5, life: 0.35, size: 0.2 });
          warBurst('steel', at, 0x92cdff, 1.4, facing, at.y);
          sfx.crescentArc();
          // (blasted off its feet, on and out to the side of the rent it stood on)
          if (e.alive) {
            const side = Math.sign((e.pos.x - pos.x) * dir.z - (e.pos.z - pos.z) * dir.x) || 1;
            throwAside(player, e, { x: dir.x * 0.75 + side * dir.z * 0.66, z: dir.z * 0.75 - side * dir.x * 0.66 });
          }
        }
        _crescentFoes.length = 0;
        return t < life && Math.hypot(fx, fz) < G.arena.radius + 0.5;
      },
      dispose() { wall.dispose(); G.scene.remove(group); for (const l of layers) l.dispose(); release(light); },
    });
  },
};

export default skill;
