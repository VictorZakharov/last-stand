// The studio's two-handed grip track, evaluated before both arms take hold of the haft.
import { Quat, Vec3 } from '../../src/engine/api/index.ts';
import { kindOf, isGreat } from '../../src/combat/chainLinks';
import { ownWay as normal } from '../../src/entities/models/greatOwn';
import { heldBetween } from '../../src/entities/models/swordReadyPose';
import { activeWeapon } from './strikeBody';

export { handsFor, heaved, hungLow, ownBody } from '../../src/entities/models/greatOwn';

/** Pose his lead fist and the haft together. Keep the roll from the original grip unless keyed. */
export const ownWay: typeof normal = (held, weapon, link, beat, share) => {
  const base = normal(held, weapon, link, beat, share);
  const keys = isGreat(link) && activeWeapon(kindOf(link), beat);
  if (!keys) return base;
  const [weight, x, y, z, dx, dy, dz] = keys.grip;
  if (weight <= 0) return base;
  const blade = new Vec3(dx, dy, dz).normalize();
  const at = new Vec3(x, y, z).multiplyScalar(0.01);
  if (keys.chest) {
    at.applyQuaternion(keys.chest);
    blade.applyQuaternion(keys.chest);
  }
  const palm = keys.arm ? new Vec3().fromArray(keys.arm).projectOnPlane(blade).normalize()
    : base.palm.clone().applyQuaternion(new Quat().setFromUnitVectors(base.blade, blade));
  const elbow = keys.arm ? new Vec3().fromArray(keys.arm, 3).normalize() : base.elbow;
  return heldBetween(base, { at, blade, palm, elbow }, weight);
};
