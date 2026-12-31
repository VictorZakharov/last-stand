// Follow one actual Rift Witch projectile from the wind-up to the end of its flight.
import type { Lab } from './lab';
import type { BoltTake } from './commands/boltswat';
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { enemyById } from '../../../src/entities/enemyAI';
import { render, showPanels, showOverlays } from '../../../src/core/renderer';
import { canvasOf, readOpaque } from './pixels';

// Project ground positions with the same camera that drew this frame. A bolt leaves the
// Witch's staff off-centre, so its line of flight need not pass through her feet.
function floorPoint(x: number, z: number) {
  const p = new Vec3(x, 0, z).project(G.camera);
  return [(1 + p.x) * innerWidth / 2, (1 - p.y) * innerHeight / 2];
}

function shot(lab: Lab, { close, overhead }: BoltTake, onView: () => void): string {
  const c = G.camera, pos = c.position.clone(), q = c.quaternion.clone(), fov = c.fov;
  const drawing = lab.drawing;
  try {
    lab.drawing = true;
    if (overhead) c.position.set(-3.9, 12.9, 3.6);
    else c.position.set(close ? -4.4 : 0, close ? 2.15 : 4.1, close ? 5.6 : 11.4);
    c.fov = overhead ? 44 : close ? 52 : 37;
    c.updateProjectionMatrix();
    c.lookAt(overhead ? new Vec3(-0.45, 0.8, 0.15) : new Vec3(close ? -1.95 : 0, 1, 3));
    c.updateMatrixWorld(true);
    showPanels(false);
    showOverlays(false);
    render();
    if (overhead) onView();
    return canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight })).toDataURL(
      'image/jpeg',
      0.94
    );
  } finally {
    c.position.copy(pos);
    c.quaternion.copy(q);
    c.fov = fov;
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
    lab.drawing = drawing;
    showPanels(true);
    showOverlays(true);
  }
}

/** Follow a Rift Witch bolt from wind-up through the attempted swat. */
export async function recordBolt(lab: Lab, options: BoltTake) {
  const { timing, film } = options;
  const equipped = timing === 'equipped', charged = timing === 'charged';
  // Independent fixtures. Positive is to the Warrior's right, negative to his left.
  const targets: Partial<Record<typeof timing, number>> = {
    idle: 0, equipped: 0, turnIn: 4.9, turnOut: 5.1, diagonal: -35, side: -90, away: 180,
    leftIn: -4.9, leftEdge: -5, leftOut: -5.1, rightIn: 4.9, rightEdge: 5, rightOut: 5.1,
  };
  const degrees = targets[timing];
  const succeeds = !equipped && degrees !== undefined && Math.abs(degrees) <= 5;
  const initial = timing === 'turnIn' ? 5.1 : timing === 'turnOut' ? 4.9 : degrees ?? 0;
  // Keep the Warrior facing +X. Move the actual caster around him at a constant distance.
  const facing = Math.PI / 2, angle = initial * Math.PI / 180;
  // Clear the obelisks at the four corners. At (-3.8, 3) one pushed the side caster to 86.65°.
  const x = -2.8, z = 2.5;
  await lab.setup({ gear: equipped ? 'oneHanded' : 'bare', at: [x, z], facing });
  window.__labSeed(982);
  const caster = lab.spawnFoe('witch', new Vec3(x + 7.6 * Math.cos(angle), 0, z + 7.6 * Math.sin(angle)));
  // setup resets the clock. Two casts on the same frame with one foe otherwise share
  // enemyById's cached shooter from the previous case. Read the new one at spawn.
  if (enemyById(caster.id) !== caster) throw new Error('Witch missing from the bolt shooter lookup');
  caster.cd = 0;
  caster.rooted = 5;  // Hold the bearing fixed. The Witch can still cast.
  await lab.until(() => !caster.spawning, 120, 'witch never appeared');
  const hero = lab.player, life = caster.life;
  const aim = lab.aim.clone(), hp = hero.life;
  let lowest = hp;
  const track: { hp: number; witchHp: number; warrior: number[]; witch: number[]; facing: number[][] }[] = [];
  if (equipped && !hero.gear.weapon) throw new Error('Missing weapon in equipped control');
  let bearing = NaN, attacking = false;
  let bolt: (typeof G.projectiles)[number] | undefined;
  let cast = -1, press = -1, release = -1, turn = -1, hit = -1, hurt = -1;
  let drew = false, flurry = false;
  const frames: string[] = [], problems: string[] = [];
  for (let i = 0; i < 175; i++) {
    // A tap has a short wind-up. A charged punch only needs time for the fist to travel after release.
    const gap = bolt ? bolt.pos.distanceTo(hero.pos) : Infinity;
    const at = timing === 'early' ? 5.8 : timing === 'late' ? 2 : 3.7;
    if (press < 0 && degrees === undefined && (charged || gap <= at)) press = i;
    const down = press >= 0 && (timing === 'held' || (charged ? release < 0 && gap > 2.25 : i === press));
    const right = timing === 'rampage' && press >= 0 && i < press + 30;
    // Turn across the edge late in the flight, after a guard jab could already have begun.
    if (i === 70 && initial !== degrees && degrees !== undefined) {
      if (!bolt?.hostile || Math.abs(hero.facing - facing) > 1e-6) problems.push(timing + ': missed initial bearing');
      hero.facing = facing + (degrees - initial) * Math.PI / 180;
    }
    await lab.step(1, () => ({ aim, m0: down && timing !== 'rampage', m2: right }));
    if (hero.casting?.skill.def.impl === 'savageFists') {
      drew = true;
      if (hero.casting.fired && release < 0) release = i;
    }
    if (hero.channel?.skill.def.impl === 'rampage') flurry = true;
    if (!bolt) {
      bolt = G.projectiles.find(p => p.shooter === caster && p.hostile);
      if (bolt) cast = i;
    }
    if (bolt && turn < 0 && hurt < 0) {
      const delta = hero.facing - Math.atan2(caster.pos.x - hero.pos.x, caster.pos.z - hero.pos.z);
      bearing = Math.atan2(Math.sin(delta), Math.cos(delta)) * 180 / Math.PI;
      attacking = !!(hero.casting || hero.channel);
    }
    if (bolt && !bolt.hostile && turn < 0) turn = i;
    if (caster.life < life && hit < 0) hit = i;
    if (hero.hitT > 0 && hurt < 0) hurt = i;
    lowest = Math.min(lowest, hero.life);
    if (film) frames.push(shot(lab, options, () => {
      const { x, z } = hero.pos;
      const rays = [-5, 0, 5].map(d => {
        const a = hero.facing - d * Math.PI / 180;
        return floorPoint(x + 8.8 * Math.sin(a), z + 8.8 * Math.cos(a));
      });
      track.push({ hp: hero.life, witchHp: caster.life, warrior: floorPoint(x, z),
        witch: floorPoint(caster.pos.x, caster.pos.z), facing: rays });
    }));
  }
  if (succeeds ? lowest < hp : lowest >= hp) problems.push(timing + ': unexpected Warrior health');
  if (!bolt) problems.push(timing + ': no hostile bolt');
  if (timing === 'rampage' && !flurry) problems.push('Rampage never started');
  if (!Number.isFinite(bearing)) problems.push(timing + ': missing contact bearing');
  if (
    degrees !== undefined &&
    (attacking ||
      Math.abs(Math.abs(bearing) - Math.abs(degrees)) > 0.001 ||
      (timing !== 'away' && Math.abs(bearing - degrees) > 0.001))
  )
    problems.push(timing + ': missed facing fixture');
  if (degrees === undefined && (!attacking || Math.abs(bearing) > 0.01))
    problems.push(timing + ': missing head-on attack');
  if (
    degrees === undefined &&
    timing !== 'rampage' &&
    (!drew || (timing === 'held' ? release >= 0 : release < 0))
  ) {
    problems.push(timing + ': missing punch or wrong release');
  }
  if (
    succeeds
      ? turn <= release || turn <= cast || hit <= turn || hurt >= 0 || hero.frenzy < 1
      : turn >= 0 || hit >= 0 || hurt < 0
  )
    problems.push(timing + ': unexpected return or impact');
  const text = JSON.stringify({
    timing,
    degrees: +bearing.toFixed(9),
    attacking,
    cast,
    press,
    release,
    turn,
    hit,
    hurt,
    hp,
    lowest,
    remaining: caster.life,
    frenzy: hero.frenzy,
  });
  return { text, frames, track, problems };
}
