// Local time on the river bucket's lift and pour. Keep sound, the waterline and
// the impact on the same clock, including the flight from the rim to the ground.
// Stand back from the last board. Only the bucket goes over its edge.
export const DRAW_STEP = { back: -38.15, x: -36.25, z: -27.35, edge: -35.89, half: 1.03, lane: 0.43, freeboard: 0.065 };
export const BAIL = 0.36;
export const SCOOP = 1.05;
export const FILL_TIME = 0.93;
export const SPILL = 4.3;
export const EMPTY = 5.45;
export const LAST_DROPS = [0.014, 0.079, 0.221, 0.327];
export const SET_DOWN = 7;
export const ease = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };

export function pailPose(t: number) {
  const tip = ease((t - 3.83) / 1.67) - ease((t - 5.64) / 0.92);
  const reach = ease((t - 3.52) / 0.95) - ease((t - 5.72) / 0.97);
  return { y: 1.04 + 0.036 * reach - 0.062 * tip, z: 0.36 + 0.166 * reach, angle: 1.57 * tip, reach };
}

export const flow = (t: number) => ease((t - SPILL) / 0.16) * ease((EMPTY - t) / 0.5);
export const landing = (garden: boolean) => garden ? 0.21 : 0.429;

/** Where a section of the stream released at this instant will touch down. */
export function release(t: number, garden: boolean) {
  const p = pailPose(t), c = Math.cos(p.angle), s = Math.sin(p.angle);
  const y = p.y + 0.144 * c - 0.139 * s, z = p.z + 0.144 * s + 0.139 * c;
  const speed = (garden ? 0.63 : 0.75) + 0.095 * flow(t) + 0.018 * Math.sin(39 * t);
  const flight = Math.sqrt((y - landing(garden)) / 4.9);
  return { y, z, speed, flight, hit: z + speed * flight };
}
