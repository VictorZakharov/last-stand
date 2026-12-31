// A spliced eye slips over the pin at the end of the near shaft.
// Only once it bears the load can the merchant let go of the line.
import { Mat4, Node, Vec3 } from '../../engine/api/index.ts';
import { clamp, smooth } from '../../util';
import { framed } from './joinery';
import { drum, pole } from './kit';
import type { CastleMats } from './mats';

// Only the receiving team wears the writing board. Register its fixed
// belt cradle so the rope can see this frame's pose before the handoff.
export const billCradles = new WeakMap<Node, (stop: number) => Node>();

export function leadGuard(root: Node, driver: Node) {
  const local = new Mat4(), world = new Mat4(), p = new Vec3(), normal = new Vec3();
  let weight = 0;
  function ready(contact: number, stop: number) {
    const cradle = billCradles.get(driver);
    if (!cradle) return false;
    const mount = cradle(stop);
    if (!contact) return false;
    weight = contact;
    mount.updateWorldMatrix(true, false);
    world.copy(root.matrixWorld).invert().multiply(mount.matrixWorld);
    local.copy(world).invert();
    normal.set(0, 1, 0).transformDirection(world);
    return true;
  }
  // Roll off the ends rather than catching on a sharp corner.
  function lift() {
    const edge = Math.max(Math.abs(p.x) - 0.14, Math.abs(p.z) - 0.15);
    return weight * Math.max(0, 0.082 - p.y) * smooth(clamp((0.162 - edge) / 0.08, 0, 1));
  }
  function guide(at: Vec3) {
    p.copy(at).applyMatrix4(local);
    at.addScaledVector(normal, lift());
  }
  function tail(start: Vec3, end: Vec3, length: number) {
    // Keep the loose end a single hanging strand. Tip it away from
    // the board about his fist, keeping the stopper at the same radius.
    let out = 0;
    for (let i = 1; i <= 20; i++) {
      p.lerpVectors(start, end, i / 20).applyMatrix4(local);
      out = Math.max(out, lift() * 20 / i);
    }
    if (!out) return;
    end.sub(start);
    const projection = end.dot(normal);
    const lifted = Math.min(projection + out, length * 0.95);
    end.addScaledVector(normal, -projection).setLength(Math.sqrt(length * length - lifted * lifted))
      .addScaledVector(normal, lifted).add(start);
  }
  return { ready, guide, tail };
}

export function hitchAt(t: number) {
  // On leaving, close the fingers first, take the strain off the eye,
  // lift it clear of the cap and only then lower the hand.
  const u = t < 200 ? t : 52.5 - (t - 324.7) / 1.45;
  const step = (start: number, duration: number) => smooth(clamp((u - start) / duration, 0, 1));
  return { reach: step(50.75, 0.69), seat: step(51.45, 0.36),
    tug: step(51.81, 0.21), release: step(52.04, 0.4) };
}

export function hitchPin(bed: Node, m: CastleMats) {
  const pin = framed(bed, 0.34, 1.03, 0.445);
  pin.name = 'hitch pin';
  drum(pin, 0.052, 0.036, 0.021, 0, -0.03, 0, m.iron);
  drum(pin, 0.017, 0.018, 0.066, 0, -0.009, 0, m.iron);
  drum(pin, 0.026, 0.017, 0.012, 0, 0.048, 0, m.gold);
  drum(pin, 0.021, 0.026, 0.009, 0, 0.06, 0, m.iron);
  // The ferrule moves with the tug. Follow its actual pivot at the foot.
  const ferrule = bed.getObjectByName('near shaft cap')!;
  const top = new Vec3(0, -0.018, 0), foot = new Vec3(), up = new Vec3(0, 1, 0);
  const stem = pole(pin, new Vec3(), up, 0.017, m.iron, 10);
  return (at: Vec3) => {
    pin.worldToLocal(ferrule.getWorldPosition(foot));
    stem.position.lerpVectors(top, foot, 0.5);
    stem.scale.y = foot.sub(top).length();
    stem.quaternion.setFromUnitVectors(up, foot.normalize());
    return pin.getWorldPosition(at);
  };
}
