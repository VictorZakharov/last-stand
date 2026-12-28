import { Vec3, type InstancedMesh } from '../../src/engine/api/index.ts';
import { TURRETS } from '../../src/data/castleStairs';
import type { Obstacle } from '../../src/types';
import { arch, going } from '../../src/world/castle/cellarDeliveryRoute';
import type { Body } from '../../src/world/castle/folk';
import { CASTLE_BOOT } from '../../src/world/castle/limbwear';
import type { Porters } from '../../src/world/castle/porter';
import { bodyProbes } from './porterObstacles';
import { clearance, larder, pantry } from './shiftRoom';
import { stairHands } from './stairHands';

/** The visible stone under an actual boot, independent of the step
 * intended by the walker. Higher stone wins in the overlap at the nose. */
function height(x: number, z: number, sign: number) {
  const way = Math.atan2(x + TURRETS.x, z - TURRETS.z) - arch.turn;
  const angle = Math.atan2(Math.sin(way), Math.cos(way)) * sign;
  const edge = sign === 1 ? 0.38 : 0.42;
  return angle < edge ? 0.004 : sign * (1 + Math.floor((angle - edge) / going)) * 0.19;
}

/** Walk both shifts under the same arch. An absent person must leave
 * neither a collision circle nor soles projected on the ground below. */
export function shiftCheck(team: Porters, stops: Obstacle[], kitchen: boolean, hz: number,
  step: (dt: number, clock: number, leaving: boolean) => void, measured: string[], faults: string[]) {
  const name = kitchen ? 'Kitchen' : 'Cellar';
  const shade = team.crew[0].parent!.getObjectByName('porter sole contact') as InstancedMesh;
  const point = new Vec3();
  const probes = team.crew.map(bodyProbes);
  const left = new Vec3(), right = new Vec3();
  let penetration = 0, flying = 0, underground = '', airborne = '', shadows = 0, blocked = 0;
  let narrowest = Infinity, width = Infinity, near = '', tight = '';
  let walkway = Infinity, passing = '';
  const steps = new Set<number>();
  let starts = 0, missed = 0;
  for (const leaving of [false, true]) {
    const arms = team.crew.map(stairHands);
    const start = (kitchen === leaving ? 0 : 54);
    let count = leaving ? 2 : 0;
    for (let i = 0; i <= 54 * hz; i++) {
      const t = start + i / hz;
      step(i ? 1 / hz : 0, t, leaving);
      const visible = team.crew.filter(person => person.visible);
      const here = visible.filter(person => !person.userData.householdStair);
      if (visible.length !== count) starts++;
      count = visible.length;
      if (here.length !== stops.filter(stop => stop.moves).length) blocked++;
      if (!here.length && shade.visible) shadows++;
      for (const person of here) {
        for (const { joint, local, radius, name: part } of probes[team.crew.indexOf(person)]) {
          const free = clearance(joint.localToWorld(point.copy(local)), kitchen ? pantry : larder) - radius;
          if (free < walkway) {
            walkway = free;
            passing = part + '@' + t.toFixed(2);
          }
        }
      }
      for (const person of visible) {
        if (!person.userData.householdStair) continue;
        if (Math.abs(person.position.y) > 0.08) arms[team.crew.indexOf(person)].sample();
        const { j } = person.userData.motionRig as Body;
        for (const { joint, local, name: part, radius } of probes[team.crew.indexOf(person)]) {
          joint.localToWorld(point.copy(local));
          const r = Math.hypot(point.x + TURRETS.x, point.z - TURRETS.z);
          const x = (point.x - arch.x) * Math.cos(arch.turn) - (point.z - arch.z) * Math.sin(arch.turn);
          const z = (point.x - arch.x) * Math.sin(arch.turn) + (point.z - arch.z) * Math.cos(arch.turn);
          const jamb = Math.hypot(Math.max(0, 0.6 - Math.abs(x)), Math.max(0, -1.15 - z, z));
          const shell = Math.abs(Math.atan2(x, z + 3.323)) > 0.53 ? TURRETS.room - r : Infinity;
          const room = Math.min(jamb, shell, r - TURRETS.newel) - radius;
          if (room < narrowest) {
            narrowest = room;
            near = part + '@' + t.toFixed(2);
          }
        }
        j.ankleL.getWorldPosition(left).sub(j.ankleR.getWorldPosition(right));
        const lateral = left.x * Math.cos(person.rotation.y) - left.z * Math.sin(person.rotation.y);
        if (lateral < width) {
          width = lateral;
          tight = person.name + '@' + t.toFixed(2);
        }
        let low = Infinity;
        for (const ankle of [j.ankleL, j.ankleR]) for (const d of [-CASTLE_BOOT.heel, 0, 0.12, CASTLE_BOOT.toe]) {
          ankle.localToWorld(point.set(0, -CASTLE_BOOT.sole, d));
          const floor = height(point.x, point.z, kitchen ? -1 : 1);
          const gap = point.y - floor;
          if (-gap > penetration) {
            penetration = -gap;
            underground = `${t.toFixed(2)} ${leaving} ${person.name} at ${d} on ${floor}`;
          }
          if (Math.abs(gap) < 0.008) steps.add(floor);
          low = Math.min(low, gap);
        }
        if (low > flying) {
          flying = low;
          airborne = `${t.toFixed(2)} ${leaving} ${person.name}`;
        }
      }
    }
    if (count !== (leaving ? 0 : 2)) missed++;
    arms.forEach((a, i) => a.report(name + (leaving ? ' closing ' : ' dawn ') + i, measured, faults));
  }
  measured.push(`${name} shifts, ${starts} changes, ${steps.size} treads, ${blocked} wrong blocks, ${shadows} shadows`,
    `Sink ${penetration.toFixed(4)} m ${underground}, lift ${flying.toFixed(4)} m ${airborne}`,
    `Turret ${narrowest.toFixed(4)} m ${near}, boot separation ${width.toFixed(4)} m ${tight}, ` +
    `aisle ${walkway.toFixed(4)} m ${passing}`);
  if (!(narrowest > 0 && width > 0.08 && walkway > 0)) faults.push(name + ' crowded stair');
  if (starts !== 4 || missed || blocked || shadows || steps.size < 9 || penetration > 0.011 || flying > 0.015)
    faults.push(name + ' household stair');
}
