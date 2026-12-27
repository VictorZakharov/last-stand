// The keep's linen table through repeated visits and an interruption in mid-transfer.
import { Vec3, type Node } from '../../src/engine/api/index.ts';
import { UPPER } from '../../src/data/castleKeep';
import { castleTalk } from '../../src/world/castle/talking';

/** Follow both hands through the fold and release of the linen. */
export function followLinen(linen: Node, nell: Node, named: (name: string, parent?: Node) => Node) {
  const point = new Vec3(), target = new Vec3();
  const incorrect = new Set<string>();
  const fingers = ['left', 'right'].map(side => named(side + ' middle fingertip', nell));
  const pin = named('linen pin');
  const gripping = ['index', 'thumb'].map(side => named('left ' + side + ' fingertip', nell));
  let carries = 0, returns = 0, miss = 0, missedAt = '';
  let pinned = 0, unpinned = 0;
  let lifting = 0, touching = 0, pressed = 0, flat = 0, gap = 0;
  let tableClearance = Infinity;
  let closest = '';
  let speaking = 0;
  let folding = 0;

  function sample() {
    const job = nell.userData.action, phase = nell.userData.phase;
    const angle = linen.rotation.z;
    if (job === 'fold' || job === 'pin') {
      pin.localToWorld(point.set(0, 0.05, 0));
      if (job === 'pin' && phase > 0.9) {
        pinned++;
        const at = linen.worldToLocal(target.copy(point));
        if (at.x < 0 || at.x > 0.285 || Math.abs(at.z) > 0.23 || at.y < -0.06
          || at.y > -0.02) incorrect.add('Pin missed folded sheet');
      }
      if (job === 'fold' && phase > 0.4) {
        unpinned++;
        if (pin.position.distanceTo(target.set(0, 0.018, 0)) > 0.001) incorrect.add('Pin missing from cushion');
      }
      if (point.y > UPPER.top + 0.98 || (job === 'pin' && phase > 0.23 && phase < 0.77)) {
        if (job === 'pin') carries++;
        else returns++;
        for (const finger of gripping) {
          const { length, radius } = finger.userData;
          const distance = finger.localToWorld(target.set(0, -length, 0)).distanceTo(point);
          const off = Math.abs(distance - radius * target.setFromMatrixScale(finger.matrixWorld).x - 0.005);
          if (off > miss) {
            miss = off;
            missedAt = finger.name + ' during ' + job + ' at ' + phase.toFixed(2);
          }
        }
      }
    }
    if (job === 'fold' || job === 'press' || job === 'dust' || job === 'smooth' || job === 'pin') {
      for (const finger of fingers) {
        const { length, radius } = finger.userData;
        const tip = linen.parent!.worldToLocal(finger.localToWorld(point.set(0, -length, 0)));
        const clearance = tip.y - radius * target.setFromMatrixScale(finger.matrixWorld).x - 0.86;
        if (tip.z > -0.4 && clearance < tableClearance) {
          tableClearance = clearance;
          closest = finger.name + ' during ' + job + ' at ' + phase.toFixed(2);
        }
      }
    }
    const liftingEdge = job === 'fold' && angle > 0.42 && angle < 2.85;
    const pressing = (job === 'press' || job === 'smooth') && phase > 0.25 && phase < 0.75;
    if (['press', 'smooth', 'pin', 'dust'].includes(job) && angle < 3.12) incorrect.add('Linen opened before pinning');
    if (liftingEdge || pressing) {
      for (const finger of liftingEdge ? [fingers[0]] : fingers) {
        const { length, radius } = finger.userData;
        const tip = linen.worldToLocal(finger.localToWorld(point.set(0, -length, 0)));
        const off = Math.abs(tip.y + 0.014 + radius * target.setFromMatrixScale(finger.matrixWorld).x);
        const contact = off < 0.013 && tip.x > 0 && tip.x < 0.286 && Math.abs(tip.z) < 0.23;
        gap = Math.max(gap, off);
        if (liftingEdge) {
          lifting++;
          if (contact) touching++;
        }
        else {
          pressed++;
          if (contact) flat++;
        }
      }
    }
  }

  let pausedAt = 0, resumed = false;
  function interrupt(run: (seconds: number) => void, step: number) {
    if (!folding && nell.userData.action === 'fold' && linen.rotation.z > 1.1 && linen.rotation.z < 1.5) folding = 30;
    if (folding > 0) {
      const previous = castleTalk.with;
      try {
        castleTalk.with = 'housekeeper';
        run(step);
        if (!--folding) {
          if (linen.rotation.z > 0.015) incorrect.add('Linen hanging in the air during talk');
          folding = -1;
        }
      } finally {
        castleTalk.with = previous;
      }
      return;
    }
    if (!speaking && nell.userData.action === 'pin' && nell.userData.phase >= 0.46) pausedAt = nell.userData.phase;
    if (!pausedAt || speaking >= 30) {
      run(step);
      if (speaking && !resumed && nell.userData.action === 'pin') {
        resumed = true;
        if (Math.abs(nell.userData.phase - pausedAt) > 0.02) incorrect.add('Pinning skipped after talk');
      }
      return;
    }
    const previous = castleTalk.with;
    try {
      castleTalk.with = 'housekeeper';
      run(step);
      speaking++;
      pin.localToWorld(point.set(0, 0.05, 0));
      for (const finger of gripping) {
        const { length } = finger.userData;
        if (finger.localToWorld(target.set(0, -length,
          0)).distanceTo(point) > 0.03) incorrect.add('Floating linen pin during talk');
      }
    } finally {
      castleTalk.with = previous;
    }
  }

  function report(measured: string[], faults: string[]) {
    faults.push(...incorrect);
    if (folding !== -1) faults.push('Missed conversation while folding');
    if (!resumed) faults.push('Pinning failed to resume');
    measured.push(`Linen edge ${touching}/${lifting}, pressing ${flat}/${pressed}, largest gap ${gap.toFixed(3)} m`);
    if (lifting < 35 || touching !== lifting || pressed < 100 || flat !== pressed) faults.push('Hand off linen');
    measured.push('Linen table clearance ' + tableClearance.toFixed(3) + ' m, ' + closest);
    measured.push(`Linen pin ${carries} out, ${returns} back, gap ${miss.toFixed(3)} m, ${missedAt}`);
    if (!pinned || !unpinned || carries < 30 || returns < 10 || miss > 0.012) faults.push('Lost linen pin');
    if (!Number.isFinite(tableClearance) || tableClearance < -0.002) faults.push('Fingers through linen table');
  }
  return { sample, report, interrupt };
}
