// Where a foe's head is: what a moon arrow seeks (skills/moonleap.ts) and an AI hero aims at (entities/heroAim.ts).
// Whether a shot met the head is strikes.ts's (`onHead`).
import type { Enemy } from '../entities/enemy';
import type { Vec3 } from '../engine/api/index.ts';

/** Where `e`'s head is now, into `out`: its head joint as drawn, or over its body where it has no rig of its own. */
export function headOf(e: Enemy, out: Vec3): Vec3 {
  const model = e.hasRig ? e.model : null;
  const head = import.meta.env?.FIGHT_SERVER ? model?.head : model?.joints?.head ?? model?.head;
  if (head) return head.getWorldPosition(out);
  return out.set(e.pos.x, e.obj.position.y + Math.max(0.5, e.height * 0.88), e.pos.z);
}
