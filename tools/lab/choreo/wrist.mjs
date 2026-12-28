// The sword arm as the game poses it, with the game's own limits on a gripping wrist: a figure may only hold a sword
// as he could. (Keyed without them, the backhand's end asked for the blade in line with his forearm, 4 degrees off it,
// and in the game the limited wrist swung the sword round the other way, past his face.)

/** how far round the grip his palm may sit from square to it (rad, src/entities/models/warrior.ts `SLANT`) */
const SLANT = 0.44;
/** the turns about the blade tried for a hand that holds it within its range (degrees apart) */
const ROLLS = 10;

/** Reads his sword arm: `hold(held, chest)` poses it, and says how far past its range the wrist is. */
export async function swordArm(load, joints, blade, { search = true } = {}) {
  const { reachArm } = await load('/src/entities/models/rig.ts');
  const { clampWrist, GRIPPED_FLEXION } = await load('/src/entities/models/anatomy.ts');
  const { Mat4, Quat, Vec3 } = await load('/src/engine/api/index.ts');
  const inHand = new Vec3(...blade).normalize();
  const along = new Vec3(0, 1, 0).addScaledVector(inHand, -inHand.y).normalize();
  const basis = (x, y) => new Quat().setFromRotationMatrix(new Mat4().makeBasis(x, y, new Vec3().crossVectors(x, y)));
  // The fist as it's drawn on the hand's joint, the handle across its palm.
  const fist = basis(inHand, along);
  const flatInHand = new Vec3(1, 0, 0);
  const square = basis(inHand, flatInHand);
  const slants = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((share) => (
    new Quat().setFromAxisAngle(new Vec3(0, 0, 1), share * SLANT)));

  /** How far (degrees) the wrist is past its range with the hand turned `hand` in the world: the least of any slant. */
  const past = (hand) => {
    const onForearm = joints.elbowR.getWorldQuaternion(new Quat()).invert().multiply(hand).multiply(fist);
    return Math.min(...slants.map((slant) => (
      clampWrist(onForearm.clone().multiply(slant), false, new Quat(), GRIPPED_FLEXION))));
  };

  /** The hand's turn in the world with the sword along `way` and its flat towards `palm`. */
  const handFor = (way, palm) => {
    const flat = palm.clone().addScaledVector(way, -palm.dot(way)).normalize();
    return basis(way, flat).multiply(square.clone().invert());
  };

  return (held, chest) => {
    const { shoulderR, elbowR, P } = joints;
    const place = joints.chest.worldToLocal(held.at.clone().add(chest));
    reachArm(shoulderR, elbowR, P.upperL, P.foreL, place, held.elbow);
    joints.root.updateMatrixWorld(true);
    const way = held.blade.clone().normalize();
    const asked = past(handFor(way, held.palm));
    // The palm nearest the one asked for that his wrist can hold the sword with, and the least any palm is past it.
    let nearest = { past: asked, turn: 0, palm: held.palm };
    let least = asked;
    for (let turn = ROLLS; search && turn <= 180 && nearest.past > 0.5; turn += ROLLS) {
      for (const by of [turn, -turn]) {
        const palm = held.palm.clone().applyAxisAngle(way, by * Math.PI / 180);
        const over = past(handFor(way, palm));
        least = Math.min(least, over);
        if (over < nearest.past - 0.5) nearest = { past: over, turn: by, palm };
      }
    }
    const elbow = elbowR.getWorldPosition(new Vec3());
    const hand = joints.handR.getWorldPosition(new Vec3());
    const forearm = hand.clone().sub(elbow).normalize();
    return { elbow, hand, asked, least, nearest, bent: forearm.angleTo(way) * 180 / Math.PI };
  };
}
