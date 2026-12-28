// What a move's frames say in numbers.

/** each part's share of a body's weight, held at the middle of its two joints (Winter's tables, rounded) */
const WEIGHTS = [
  ['hips', 'chest', 0.36], ['chest', 'neck', 0.14], ['head', 'crown', 0.08],
  ['shoulderL', 'elbowL', 0.03], ['elbowL', 'handL', 0.02], ['shoulderR', 'elbowR', 0.03], ['elbowR', 'handR', 0.02],
  ['thighL', 'kneeL', 0.1], ['kneeL', 'ankleL', 0.06], ['thighR', 'kneeR', 0.1], ['kneeR', 'ankleR', 0.06],
];

/** Where his weight is in `frame`. */
export function balance(frame) {
  const sum = { x: 0, y: 0, z: 0 };
  for (const [a, b, share] of WEIGHTS) {
    for (const axis of ['x', 'y', 'z']) sum[axis] += (frame[a][axis] + frame[b][axis]) / 2 * share;
  }
  return sum;
}

const yaw = (left, right) => Math.atan2(-(left.z - right.z), left.x - right.x) * 180 / Math.PI;
const PARTS = {
  hips: (a, b, dt) => Math.abs(yaw(b.thighL, b.thighR) - yaw(a.thighL, a.thighR)) / dt,
  chest: (a, b, dt) => Math.abs(yaw(b.shoulderL, b.shoulderR) - yaw(a.shoulderL, a.shoulderR)) / dt,
  hand: (a, b, dt) => b.handR.distanceTo(a.handR) / dt,
  tip: (a, b, dt) => b.tip.distanceTo(a.tip) / dt,
};

/** When, in `frames`, each part of him is fastest, and how fast (degrees a second for the hips and chest, else m/s). */
export function fastest(frames) {
  return Object.entries(PARTS).map(([part, speed]) => {
    let best = { part, speed: 0, time: 0 };
    for (let i = 1; i < frames.length; i++) {
      const now = speed(frames[i - 1], frames[i], frames[i].time - frames[i - 1].time);
      if (now > best.speed) best = { part, speed: now, time: frames[i].time };
    }
    return best;
  });
}

/** A line for each cut: the parts in the order they peak, by how long before the tip (ms). */
export function cutLines(frames) {
  const links = [...new Set(frames.map((frame) => frame.link ?? 0))];
  return links.map((link) => {
    const own = frames.filter((frame) => (frame.link ?? 0) === link);
    const peaks = fastest(own);
    const tip = peaks.at(-1).time;
    const said = peaks.map((p) =>
      `${p.part} ${Math.round((p.time - tip) * 1000)} ms (${p.speed.toFixed(p.speed > 60 ? 0 : 1)})`);
    const short = (limb) => Math.max(...own.map((frame) => frame.short?.[limb] ?? 0)) * 100;
    const reach = own[0].short
      ? `; short of its spot: arm ${short('arm').toFixed(1)}, left leg ${short('legL').toFixed(1)}, `
      + `right leg ${short('legR').toFixed(1)} cm` : '';
    const hips = own.map((frame) => frame.hips.z);
    return `cut ${link + 1}: fastest, from the tip's: ${said.join(', ')}; hips travel ahead `
      + `${((Math.max(...hips) - Math.min(...hips)) * 100).toFixed(0)} cm${reach}`;
  });
}

/** A line for each run of frames whose wrist is more than `slack` degrees past what it can do with the sword gripped.
 * */
export function wristLines(frames, slack = 3) {
  const lines = [];
  for (const { wrist, link, beat, time } of frames) {
    if (!wrist || wrist.asked <= slack) continue;
    lines.push(`${time.toFixed(2)} s, cut ${link + 1} beat ${beat.toFixed(2)}: ${wrist.asked.toFixed(0)} degrees `
      + `past, blade `
      + `${wrist.bent.toFixed(0)} from the forearm; nearest palm ${wrist.nearest.turn} round, `
      + `${wrist.nearest.past.toFixed(0)} past`);
  }
  return lines;
}
