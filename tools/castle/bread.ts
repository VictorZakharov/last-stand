import { Vec3, type Node } from '../../src/engine/api/index.ts';

/** Height above the top of the moving ellipsoid. A finger beside the loaf misses too. */
export function breadWork(baker: Node, dough: Node, roller: Node) {
  const point = new Vec3(), size = new Vec3();
  const tips = ['left', 'right'].map(side => baker.getObjectByName(side + ' middle fingertip')!);
  const readings = ['knead', 'press', 'roll'].map(action => ({
    action, checked: 0, missed: 0, lowest: Infinity, highest: -Infinity,
  }));
  let near = Infinity, far = -Infinity, tilt = 0;
  function sample() {
    const { action, phase } = baker.userData;
    const reading = readings.find(r => r.action === action);
    if (!reading || phase < 0.16 || phase > 0.84) return;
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
      tip.localToWorld(point.set(0, -tip.userData.length, 0));
      compare(tip.userData.radius * size.setFromMatrixScale(tip.matrixWorld).x);
    }
  }
  function report(measured: string[], faults: string[]) {
    for (const { action, checked, missed, lowest, highest } of readings) {
      measured.push(`Bread ${action} ${checked - missed}/${checked}, gap ${lowest.toFixed(3)} to ${highest.toFixed(3)} m`);
      if (checked < 40 || missed) faults.push('Poor contact with dough during ' + action);
    }
    measured.push(`Bread roller travel ${(far - near).toFixed(3)} m, tilt ${tilt.toFixed(3)}`);
    if (far - near < 0.12 || tilt > 0.05) faults.push('Uneven rolling strokes');
  }
  return { sample, report };
}
