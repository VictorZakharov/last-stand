/** A physical tip in the travelling root frame at each simulation step. */
export interface HandPoint { x: number; y: number; z: number }

/** Read each arm independently, even when the other arm is moving.
 *  Use equal time differences on the slow and real-time clocks. */
export function handMotion(points: HandPoint[], factor: number) {
  let peak = 0, accel = 0, slow = 0, longest = 0, spike = 0;
  for (let i = factor; i < points.length; i++) {
    const p = points[i], q = points[i - factor];
    const v = 60 * Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
    peak = Math.max(peak, v);
    slow = v < 1 ? slow + 1 : 0;
    longest = Math.max(longest, slow);
    if (i < 2 * factor) continue;
    const r = points[i - 2 * factor];
    const a = 3600 * Math.hypot(p.x - 2 * q.x + r.x, p.y - 2 * q.y + r.y, p.z - 2 * q.z + r.z);
    if (a > accel) { accel = a; spike = i - factor; }
  }
  const still = longest / (60 * factor);
  return { peak, accel, still, spike, ok: peak > 1 && peak < 65 && still < 0.10 && accel < 4000 };
}
