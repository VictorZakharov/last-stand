// Follow the tender in the built keep. Read the actual hinge rotations,
// finger rig and moving sleeve independently of the mechanism's update.
import { type InstancedMesh, type Node, Vec3 } from '../../src/engine/api/index.ts';
import { fistOn } from '../../src/entities/models/hands';
import type { Body } from '../../src/world/castle/folk';
import { CASTLE_BOOT } from '../../src/world/castle/limbwear';
import { HANDLE_RADIUS } from '../../src/world/castle/porterCargo';
import type { Room } from '../../src/world/rooms';
import { bodyProbes } from './porterObstacles';

function shown(n: Node): boolean {
  return n.visible && (!n.parent || shown(n.parent));
}

/** The winding post stays on the floor when the overhead drive is cut with the leaves. */
export function hallWatchCheck(room: Room, west: Node, east: Node) {
  const find = (name: string) => room.group.getObjectByName('hall ' + name)!;
  const worker = find('door watch'), grip = find('crank'), rod = find('cross shaft'), spindle = find('spindle');
  const shade = find('sole contact') as InstancedMesh;
  const guard = bodyProbes(worker);
  const { hands, j } = worker.userData.motionRig as Body;
  const boots = [j.ankleL, j.ankleR];
  const edge = CASTLE_BOOT.profile.flatMap(([z, w]) => [-1, 1].map(s =>
    new Vec3(s * (w + 0.004) * 0.97, -CASTLE_BOOT.sole, 0.055 + 0.97 * (z - 0.055))));
  let low = Infinity, high = -Infinity;
  const radius = HANDLE_RADIUS / worker.scale.x;
  const suit = room.obstacles.find(o => !o.aloft && Math.hypot(o.x + 2.5, o.z - 11.45) < 0.2);
  const down = new Vec3(0, -1, 0), point = new Vec3(), end = new Vec3(), last = new Vec3();
  let gap = 0, drift = 0, curl = Infinity, bend = 0, spare = Infinity, motion = 0, twist = 0;
  let previous = 0, samples = 0, rising = 0, falling = 0, cuts = 0, lost = 0, closest = '';

  function sample(hour: number) {
    const angle = east.rotation.y;
    const check = fistOn(hands.L, grip, radius);
    gap = Math.max(gap, Math.hypot(check.off, check.along));
    curl = Math.min(curl, check.curl);
    bend = Math.max(bend, point.copy(down).applyQuaternion(hands.L.vis.quaternion).angleTo(down) * 180 / Math.PI);
    const c = 0.184 * Math.cos(angle), s = 0.184 * Math.sin(angle);
    grip.getWorldPosition(point);
    twist = Math.max(twist, Math.abs(rod.rotation.x - west.rotation.y), Math.abs(spindle.rotation.y - angle));
    drift = Math.max(drift, point.distanceTo(end.set(-1.6925, 1.13 + c - s, 11.47 - c - s)),
      rod.getWorldPosition(point).distanceTo(spindle.localToWorld(end.set(0, 1.59, 0))));
    hands.L.vis.getWorldPosition(point);
    if (samples++) motion = Math.max(motion, point.distanceTo(last));
    last.copy(point);
    if (angle > previous) rising++;
    if (angle < previous) falling++;
    previous = angle;
    if (!shade.visible || shade.count !== 4) lost++;
    for (const boot of boots) {
      boot.updateWorldMatrix(true, false);
      for (const v of edge) {
        const y = point.copy(v).applyMatrix4(boot.matrixWorld).y;
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    }
    for (const { joint, pos, local, radius, name } of guard) {
      joint.localToWorld(pos.copy(local));
      // Include the steel pauldrons and elbow cops over the ordinary carrier's clothing.
      const armour = name === 'shoulder' ? 0.14 : name === 'elbow' ? 0.085 : radius;
      const margin = Math.min(-1.175 - pos.x,
        suit ? Math.hypot(pos.x - suit.x, pos.z - suit.z) - suit.r : -Infinity,
        Math.hypot(pos.x + 1.41, pos.z - 11.47) - 0.155) - armour;
      if (margin < spare) {
        spare = margin;
        closest = name + ' at ' + hour;
      }
    }
  }

  function cut(wall: boolean) {
    cuts++;
    if (shown(rod) !== wall || !shown(worker) || !shown(grip) || !shown(spindle)) lost++;
  }

  function report(measured: string[], faults: string[]) {
    measured.push(`Hall crank ${rising} out / ${falling} back, grip ${gap.toFixed(5)} m, bend ${bend.toFixed(1)}°, `
      + `step ${motion.toFixed(3)} m, drive ${drift.toFixed(5)} m, spare ${spare.toFixed(3)} m ${closest}`);
    measured.push(`Hall tender both sole edges ${(low * 1000).toFixed(2)} to ${(high * 1000).toFixed(2)} mm`);
    if (!(low > -0.001 && high < 0.001)) faults.push('Hall watch boots off flags');
    if (!(gap < 0.003 && curl > 0.55 && bend < 40 && motion < 0.14)) faults.push('Hall crank grip');
    if (!(rising >= 40 && falling >= 40 && drift < 0.001 && twist < 0.001)) faults.push('Hall crank linkage');
    if (cuts !== 2 || lost || !suit || !(spare > 0)) faults.push('Hall watch clearance or cut');
  }

  return { sample, cut, report };
}
