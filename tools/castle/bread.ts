import { Mat4, Raycaster, Vec3, type InstancedMesh, type Mesh, type Node } from '../../src/engine/api/index.ts';
import { fistAxisLocal, type Hand } from '../../src/entities/models/hands';

/** Height above the top of the moving ellipsoid. A finger beside the loaf misses too. */
export function breadWork(baker: Node, dough: Node, roller: Node) {
  const point = new Vec3(), size = new Vec3();
  const tips = ['left', 'right'].map(side => baker.getObjectByName(side + ' middle fingertip')!);
  const sieve = dough.parent!.getObjectByName('sieved flour')!;
  const dust = dough.parent!.getObjectByName('flour dust')! as InstancedMesh;
  const take = ['left index', 'left thumb'].map(side => baker.getObjectByName(side + ' fingertip')!);
  let flour = 0, closestFlour = Infinity, falls = 0, fall = 0;
  const place = new Mat4();
  const ray = new Raycaster(), down = new Vec3(0, -1, 0);
  const doughMesh = dough as Mesh;
  const position = doughMesh.geometry.attributes.position;
  const start = position.array.slice();
  let raised = 0, pressed = 0, touching = 0, checks = 0, low = Infinity, high = -Infinity;
  const readings = ['knead', 'press', 'roll', 'flour'].map(action => ({
    action, checked: 0, missed: 0, lowest: Infinity, highest: -Infinity,
  }));
  let near = Infinity, far = -Infinity, tilt = 0;
  let error = 0, gapAt = 0, skipped = false, last = roller.position.clone(), step = 0, parked = 0;
  let clearance = Infinity, closest = '';
  function sample() {
    const { action, phase } = baker.userData;
    if (action === 'pin' && phase > 0.18 && phase < 0.96 && Math.abs(((phase - 0.18) / 0.26) % 1 - 0.5) < 0.09) {
      for (const hand of baker.userData.bakerHands as Hand[]) {
        for (const digit of [hand.f[0], hand.thumb]) {
          const end = digit.j[2];
          end.localToWorld(point.set(0, -digit.len[2], 0));
          ray.set(point.addScaledVector(down, -0.1), down);
          const distance = ray.intersectObject(doughMesh)[0]?.distance ?? Infinity;
          const gap = distance - 0.1 - digit.r * size.setFromMatrixScale(end.matrixWorld).x;
          low = Math.min(low, gap);
          high = Math.max(high, gap);
          checks++;
          if (gap > -0.012 && gap < 0.01) touching++;
        }
      }
    }
    if ((action === 'pin' || action === 'press') && phase > 0.95) {
      let height = 0;
      for (let i = 0; i < position.count; i++) height = Math.max(height, Math.abs(position.getY(i) - start[i * 3
        + 1]) * dough.scale.y);
      if (action === 'pin') raised = Math.max(raised, height);
      else pressed = Math.max(pressed, height);
    }
    if (action === 'flour' && phase > 0.2 && phase < 0.28) {
      let furthest = 0;
      for (const tip of take) {
        tip.localToWorld(point.set(0, -tip.userData.length, 0));
        sieve.localToWorld(size.set(0, 0.082, 0));
        furthest = Math.max(furthest, point.distanceTo(size));
      }
      if (furthest < 0.025) flour++;
      closestFlour = Math.min(closestFlour, furthest);
    }
    if (dust.visible) {
      if (action !== 'flour' || phase >= 0.8) skipped = true;
      dust.getMatrixAt(0, place);
      point.setFromMatrixPosition(place);
      fall = Math.max(fall, point.y - dough.position.y);
      if (point.y < dough.position.y + 0.09) falls++;
    }
    step = Math.max(step, last.distanceTo(roller.position));
    last.copy(roller.position);
    if (!roller.visible) skipped = true;
    if (action === 'roll') {
      if (Math.hypot(Math.max(0, -0.525 - roller.position.z), Math.max(0, roller.position.y
        - 0.92)) < 0.042) skipped = true;
      for (const hand of baker.userData.bakerHands as Hand[]) {
        hand.vis.localToWorld(fistAxisLocal(hand, 0.015 / baker.scale.x, point));
        roller.worldToLocal(point);
        const gap = Math.hypot(point.x, point.z, point.y - hand.s * 0.205);
        if (gap > error) {
          error = gap;
          gapAt = phase;
        }
      }
    } else if (Math.abs(roller.position.y - 0.74) < 0.001) {
      parked++;
      for (const hand of baker.userData.bakerHands as Hand[]) {
        roller.worldToLocal(hand.vis.getWorldPosition(point));
        // A 34 mm radius around the wrist, with the barrel ending at each gold band.
        const off = Math.hypot(point.x, point.z, Math.max(0, Math.abs(point.y) - 0.152)) - 0.042 - 0.034;
        if (off < clearance) {
          clearance = off;
          closest = (hand === baker.userData.bakerHands[0] ? 'L ' : 'R ') + (action || 'walk') + ' at '
            + phase.toFixed(2)
            + ', hand height ' + (roller.position.y - point.x).toFixed(3) + ', baker '
              + baker.position.x.toFixed(3) + ',' + baker.position.z.toFixed(3);
        }
      }
    } else skipped = true;
    const reading = readings.find(r => r.action === action);
    if (!reading || phase < 0.16 || phase > (action === 'flour' ? 0.79 : 0.84)) return;
    function compare(radius: number) {
      dough.worldToLocal(point);
      const inside = 0.17 ** 2 - point.x ** 2 - point.z ** 2;
      const gap = (point.y - Math.sqrt(Math.max(0, inside))) * dough.scale.y - radius;
      reading!.checked++;
      if (inside < 0 || gap < -0.014 || gap > 0.01) reading!.missed++;
      reading!.lowest = Math.min(reading!.lowest, gap);
      reading!.highest = Math.max(reading!.highest, gap);
    }
    if (action === 'roll') {
      roller.getWorldPosition(point);
      near = Math.min(near, point.z);
      far = Math.max(far, point.z);
      compare(0.042 * size.setFromMatrixScale(roller.matrixWorld).x);
      tilt = Math.max(tilt, Math.abs(point.set(0, 1, 0).transformDirection(roller.matrixWorld).y));
    } else for (const tip of tips) {
      if (action === 'flour' && tip === tips[0]) continue;
      tip.localToWorld(point.set(0, -tip.userData.length, 0));
      compare(tip.userData.radius * size.setFromMatrixScale(tip.matrixWorld).x);
    }
  }
  function report(measured: string[], faults: string[]) {
    measured.push(`Bread seam ${touching}/${checks}, gap ${low.toFixed(3)} to ${high.toFixed(3)} m, rose ${
      raised.toFixed(3)}, pressed ${pressed.toFixed(3)} m`);
    if (touching !== checks || !checks || raised < 0.012 || pressed > 0.001) faults.push('Missed seam');
    for (const { action, checked, missed, lowest, highest } of readings) {
      measured.push(`Bread ${action} ${checked
        - missed}/${checked}, gap ${lowest.toFixed(3)} to ${highest.toFixed(3)} m`);
      if (checked < 40 || missed) faults.push('Poor contact with dough during ' + action);
    }
    measured.push(`Bread roller travel ${(far - near).toFixed(3)} m, tilt ${tilt.toFixed(3)}`);
    measured.push(`Bread sieve ${flour} samples, closest pair ${closestFlour.toFixed(3)} m, fall ${fall.toFixed(
      3)} m, ${falls} landed`);
    if (flour < 10 || falls < 20 || fall < 0.25) faults.push('Flour missed');
    measured.push(`Bread grips miss ${error.toFixed(3)} m at ${gapAt.toFixed(3)}, step ${step.toFixed(
      3)}, parked ${parked}`);
    measured.push(`Bread roller to wrist ${clearance.toFixed(3)} m, ${closest}`);
    if (clearance < 0) faults.push('Wrist through resting roller');
    if (error > 0.012 || step > 0.04 || !parked || skipped) faults.push('Rolling pin detached or missing');
    if (far - near < 0.12 || tilt > 0.05) faults.push('Uneven rolling strokes');
  }
  return { sample, report };
}
