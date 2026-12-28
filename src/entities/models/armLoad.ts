// Effective masses and balance points of the game's held props.
// Distance along the model's local Y axis, from the fist.
const payloads: Record<string, { mass: number; balance: number; span: number }> = {
  Sword: { mass: 1.1, balance: 0.22, span: 1.12 },
  Axe: { mass: 1.45, balance: 0.49, span: 0.69 },
  Mace: { mass: 1.6, balance: 0.52, span: 0.67 },
  Greatsword: { mass: 2.15, balance: 0.33, span: 1.62 },
  Greataxe: { mass: 2.95, balance: 0.74, span: 1.1 },
  Maul: { mass: 3.75, balance: 0.83, span: 0.99 },
};

type Point = { x: number; y: number; z: number };
export const payloadOf = (name: string) => payloads[name] ?? payloads.Sword;

/** Sum the first moments before taking the magnitude. A load across the
 *  joint can counterbalance the limb. Inertia, in contrast, always adds.
 *  Only the horizontal offset contributes to the moment from gravity. */
export function jointLoad(joint: Point, payload: Point, mass: number, wrist?: Point, elbow?: Point) {
  let x = 0, z = 0, inertia = 0;
  const add = (p: Point, m: number) => {
    const dx = p.x - joint.x, dy = p.y - joint.y, dz = p.z - joint.z;
    x += dx * m;
    z += dz * m;
    inertia += m * (dx * dx + dy * dy + dz * dz);
  };
  const half = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
  add(payload, mass);
  if (wrist) {
    add(wrist, 0.45);
    add(half(wrist, elbow ?? joint), 1.25);
  }
  if (elbow) add(half(elbow, joint), 2.1);
  return { torque: 9.81 * Math.hypot(x, z), inertia };
}

/** A supported grip shares the weight with the second arm. These are
 *  animation budgets. Preserve the distinction between a heavy prop
 *  held close and the same prop at full extension. */
export function armLoad(name: string, supported: boolean, shoulder: Point, elbow: Point, wrist: Point, centre: Point) {
  const mass = payloadOf(name).mass * (supported ? 0.5 : 1);
  const a = jointLoad(shoulder, centre, mass, wrist, elbow);
  const b = jointLoad(elbow, centre, mass, wrist);
  const c = jointLoad(wrist, centre, mass);
  const strain = Math.max(a.torque / 44, b.torque / 31, c.torque / (supported ? 23 : 13));
  const lift = Math.sqrt(1 - Math.min(0.84, strain));
  return {
    shoulder: a, elbow: b, wrist: c, strain,
    handSpeed: Math.min(12, Math.sqrt(158 / (0.64 + a.inertia))) * lift,
    swingSpeed: Math.min(33, Math.sqrt(251 / (0.12 + c.inertia))) * lift,
  };
}

export type ArmLoad = ReturnType<typeof armLoad>;

/** The muscle holds part of the static moment. The rest settles the
 *  arm through a critically damped response, even during a held combo. */
export class Yield {
  angle = 0;
  velocity = 0;

  advance(moment: number, dt: number) {
    if (dt <= 0) return;
    const goal = Math.min(1, moment);
    const rate = 18;
    const offset = this.angle - goal;
    const k = this.velocity + offset * rate;
    const decay = Math.exp(-rate * dt);
    this.angle = goal + (offset + k * dt) * decay;
    this.velocity = (this.velocity - rate * k * dt) * decay;
  }
}
