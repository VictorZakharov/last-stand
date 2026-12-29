// The hips of a hero who strikes on the move kept over the boot he stands on. A strike's keys throw his hips as its
// blow needs, up to 38 cm back in three frames as one winds up out of the last one's lunge, whatever his feet are
// doing. On the move the boot under him came down where the lunge had him, the leg ran out, and the boot was dragged
// after his hips: 39 cm over the ground (a sword and shield as he stops, a lone sword changing sides). A body can't
// leave the foot it stands on: the strike throws the hips as far as the leg reaches, and the rest as the next foot
// comes down.
import { Vec3, type Node } from '../../engine/api/index.ts';

/** (registered as the Warrior's `overBoot` for the lab: `most=0`, his hips where the strike has them) */
export const OVER_BOOT = {
  /** how much of the leg's length its hip may be from the ankle before the hips are held */
  leg: 0.97,
  /** how high the ankle of a boot is with its heel a little off the ground, and how much further than last frame his
   *  hips sink onto a boot in this one (m, a man's) */
  ankle: 0.13,
  sinks: 0.015,
  /** how far his hips are held back from where the strike has them, at most (m) */
  most: 0.3,
  /** how quickly they go on to it once the boot is off the ground (1/s) */
  goes: 8,
};

/** A foot as the leg IK has it: whether it stands, for how long (s), and where its ankle does. */
interface Boot { state: string; stance: number; P: Vec3 }
/** The joints it reads and the one it moves. */
interface Legs { root: Node; body: Node; hips: [Node, Node]; leg: number }

const _hip = new Vec3(), _thrown = new Vec3(), _held = new Vec3();
const UP = new Vec3(0, 1, 0);

export class OverBoot {
  /** how far the hips are held from where the strike has them, and where it had them last frame and as the boot he
   *  stands on came down (the root's frame) */
  private readonly held = new Vec3();
  private readonly posed = new Vec3();
  private readonly landed = new Vec3();
  private boot = -1;
  /** how far the leg IK sank the hips onto his boots, and how high they were before it */
  private sank = 0;
  private high = 0;
  private readonly legs: Legs;

  constructor(legs: Legs) { this.legs = legs; }

  /** Moves the body so the boot he stands on is in reach, before the legs are solved; only lets go if not `on`. */
  keep(boots: readonly Boot[], dt: number, on: boolean): void {
    const { body } = this.legs;
    const boot = on ? bearing(boots) : -1;
    if (boot !== this.boot && boot >= 0) this.landed.copy(this.posed);
    this.boot = boot;
    this.posed.copy(body.position);
    const kept = Math.exp(-OVER_BOOT.goes * dt);
    this.held.multiplyScalar(kept);
    if (boot >= 0) {
      const short = this.shortOf(boots[boot].P, boot);
      // (what is still let go of from the last boot counts towards it)
      const along = this.held.dot(short) / (short.length() || 1);
      if (short.length() > along) this.held.addScaledVector(short, 1 - along / short.length());
    }
    body.position.x += this.held.x;
    body.position.z += this.held.z;
    this.high = body.position.y;
  }

  /** Reads how far the legs, now solved, have sunk his hips. */
  solved(): void { this.sank = Math.max(0, this.high - this.legs.body.position.y); }

  reset(): void {
    this.held.set(0, 0, 0);
    this.boot = -1;
    this.sank = 0;
  }

  /** How far and which way the hips have to be held for the hip over `ankle` to reach it: no further than the strike
   *  has thrown them since the boot came down, as his run may leave a boot behind (the root's frame). */
  private shortOf(ankle: Vec3, side: number): Vec3 {
    const { root, body, hips, leg } = this.legs;
    const scale = root.scale.x;
    const hip = hips[side].getWorldPosition(_hip);
    const high = Math.max(0, hip.y - ankle.y - (OVER_BOOT.ankle + this.sank + OVER_BOOT.sinks) * scale);
    const reach = Math.sqrt(Math.max(0, (OVER_BOOT.leg * leg * scale) ** 2 - high * high));
    const away = _held.set(hip.x - ankle.x, 0, hip.z - ankle.z);
    const far = away.length();
    if (far <= reach) return _held.set(0, 0, 0);
    away.multiplyScalar(1 / far).applyAxisAngle(UP, -root.rotation.y);
    const thrown = _thrown.copy(body.position).sub(this.landed).dot(away);
    const back = Math.min((far - reach) / scale, thrown, OVER_BOOT.most);
    return away.multiplyScalar(-Math.max(0, back));
  }
}

/** The boot that bears him: of two on the ground, the one that came down last, as the other is about to go. */
function bearing(boots: readonly Boot[]): number {
  const down = [0, 1].filter((side) => boots[side].state === 'plant');
  if (down.length < 2) return down[0] ?? -1;
  return boots[0].stance <= boots[1].stance ? 0 : 1;
}
