import type { Enemy } from '../enemy';

type Step = (e: Enemy, dx: number, dz: number, distance: number, pace: number, reach: number) => void;
type Clear = (x: number, z: number, toX: number, toZ: number, radius: number) => boolean;
type Strike = (name: 'melee', id: number, slot: number, damage: number) => void;

// Keep the heading with the chop. A stun, lure, broken prop or change of orders
// must never turn the next action into the tail of an earlier running attack.
const chops = new WeakMap<NonNullable<Enemy['action']>, { x: number; z: number; drive: number }>();

/** Run in with a high chop, then circle out of the way of the next man.
 * Outside striking distance leave obstacle routing to the ordinary pursuit. */
export function pressAttack(e: Enemy, step: Step, clear: Clear, strike: Strike): boolean {
  const d = e.def;
  if (e.action) {
    const cut = chops.get(e.action);
    if (!cut) return false;
    const { x, z, drive } = cut, t = e.action.t / e.action.dur;
    e.faceTo(e.pos.x + x, e.pos.z + z);
    // The existing cleaver animation lands at the data's hit fraction.
    // Drive off the back foot as the blade comes down. Brake before contact.
    const wind = t * (d.windup + d.recover) / d.windup;
    if (drive && wind > 0.3 && wind < 0.95 && clear(e.pos.x, e.pos.z, e.pos.x + x * 0.5, e.pos.z + z * 0.5, e.radius)) {
      const speed = drive * Math.sin(Math.PI * (wind - 0.3) / 0.65);
      e.desired.set(x * speed, 0, z * speed);
    }
    return true;
  }
  const target = e.target!, p = target.pos;
  const dx = p.x - e.pos.x, dz = p.z - e.pos.z, dist = Math.hypot(dx, dz);
  if (dist > 2.63 || !dist || !clear(e.pos.x, e.pos.z, p.x, p.z, e.radius)) return false;
  e.faceTo(p.x, p.z);
  if (e.cd > 0) {
    const side = e.id % 2 ? 1 : -1;
    const along = Math.max(-0.55, Math.min(0.65, dist - 1.62));
    step(e, dx * along - dz * side, dz * along + dx * side, dist * Math.hypot(1, along), 0.44, 1.05);
    return true;
  }
  if (!e.inFront(p.x, p.z, 0.34)) return true;
  const rush = dist > 1.63;
  if (rush && e.rooted > 0) return true;
  const dur = (d.windup + d.recover) * (rush ? 1.16 : 1);
  e.cd = rush ? dur + 0.77 : d.cooldown;
  e.startAction('attack', dur, [[d.windup / (d.windup + d.recover), () => {
    if (!e.alive || !target.active || e.target !== target || !e.inFront(p.x, p.z, rush ? 0.59 : 0.86)) return;
    if (Math.hypot(p.x - e.pos.x, p.z - e.pos.z) > 1.28 + target.radius) return;
    if (clear(e.pos.x, e.pos.z, p.x, p.z, 0.06)) strike('melee', e.id, target.slot, e.damage * (rush ? 1.3 : 1));
  }]]);
  // Shorten the step for a nearer mark. The running start carries another
  // third of a metre as the foot plants. Never re-aim at a dodging hero.
  const drive = rush ? Math.min(e.speed * 1.22, (dist - 1.25) * 3.5) : 0;
  chops.set(e.action!, { x: dx / dist, z: dz / dist, drive });
  return true;
}
