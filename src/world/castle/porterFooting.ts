// The loaded carrier cannot lengthen his stride by turning his body into
// the bend. Settle his weight on the lower boot as his partner turns the box.
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { reachArm } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';
import type { Body } from './folk';
import { CASTLE_BOOT } from './limbwear';

const pole = new Vec3(), local = new Vec3(), ankleAt = new Vec3(), hips = new Quat(), boot = new Quat();

/** Ease the unloaded foot off the paving before swinging round a planted
 * foot. Both the receiving yard and the storage floors are level. */
export function porterFooting({ j }: Body) {
  const legs = [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]].map(([thigh, knee, ankle]) =>
    ({ thigh, knee, ankle, heel: new Vec3(), toe: new Vec3(), clearance: 0, low: 0 }));
  let settle = 0;
  return (dt: number, reset: boolean) => {
    const floor = j.root.getWorldPosition(local).y;
    const scale = j.root.scale.y;
    let lowest = Infinity;
    for (const leg of legs) {
      const { ankle, heel, toe } = leg;
      ankle.updateWorldMatrix(true, false);
      let speed = 0;
      function sole(last: Vec3, z: number) {
        local.set(0, -CASTLE_BOOT.sole, z).applyMatrix4(ankle.matrixWorld);
        if (!reset) speed = Math.max(speed, Math.hypot(local.x - last.x, local.z - last.z) / dt);
        last.copy(local);
        return local.y - floor;
      }
      leg.low = Math.min(sole(heel, -0.074), sole(toe, 0.182));
      // Scuffing the toe as he sets off reads as sliding. Lift it a little
      // earlier, following the same knee and the same landing as the walk.
      leg.clearance = 0.006 * smooth(clamp((speed - 0.025) / 0.19, 0, 1));
      lowest = Math.min(lowest, leg.low);
    }
    // Follow the normal rise of the hips, taking up only the distance
    // needed when the inside leg has nearly straightened on a tight turn.
    const drop = Math.max(0, lowest - 0.001);
    settle = reset ? drop : settle + clamp(drop - settle, -0.34 * dt, 0.34 * dt);
    for (const { ankle, knee, thigh, clearance, low } of legs) {
      const raise = Math.max(0, clearance + settle - low);
      if (raise < 0.0001) continue;
      ankleAt.setFromMatrixPosition(ankle.matrixWorld);
      ankleAt.y += raise;
      j.hips.worldToLocal(ankleAt);
      ankle.getWorldQuaternion(boot);
      j.hips.getWorldQuaternion(hips).invert();
      pole.set(0, 0, 1).applyQuaternion(thigh.quaternion);
      reachArm(thigh, knee, j.P.thighL, j.P.shinL, ankleAt, pole, -1, 0.001);
      ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(hips).multiply(boot);
    }
    j.body.position.y -= settle / scale;
  };
}
