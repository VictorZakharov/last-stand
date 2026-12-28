// Sunlight misses the shaded ground beside the scale. Give the heel and
// forefoot separate patches of contact so the shadow rolls off with the toe.
import { radialDecal } from '../../core/textures';
import { InstancedMesh, Mat4, type Node, Quat, UnlitMaterial, Vec3 } from '../../engine/api/index.ts';
import { plane } from '../../engine/api/shapes/index.ts';
import { clamp, smooth } from '../../util';
import { keepApart } from '../rooms';
import { CASTLE_BOOT } from './limbwear';

type Boots = { root: Node; ankles: Node[] };

/** Both carriers share a single draw. Their three transfer floors are level. */
export function porterContact(parent: Node, pair: Boots[], outside: boolean) {
  const tint = new UnlitMaterial({
    color: 0x130d09, map: radialDecal('rgba(255,255,255,1)', 'rgba(255,255,255,0)', false),
    transparent: true, opacity: 0.39, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const shade = new InstancedMesh(plane(1, 1).rotateX(-Math.PI / 2), tint, 4 * pair.length);
  shade.name = 'porter sole contact';
  shade.frustumCulled = false;
  shade.castShadow = false;
  shade.renderOrder = -1;
  keepApart(shade);
  parent.add(shade);
  const p = new Vec3(), scale = new Vec3(), up = new Vec3(0, 1, 0);
  const rot = new Quat(), local = new Mat4(), frame = new Mat4(), m = new Mat4();
  return () => {
    let count = 0;
    parent.updateWorldMatrix(true, false);
    local.copy(parent.matrixWorld).invert();
    for (const { root, ankles } of pair) {
      // On the turret stairs the two boots land on different treads.
      // Never project a horizontal patch across the gap between them.
      if (!root.visible || root.userData.householdStair) continue;
      const floor = root.position.y;
      for (const ankle of ankles) {
        ankle.updateWorldMatrix(true, false);
        frame.multiplyMatrices(local, ankle.matrixWorld);
        rot.setFromAxisAngle(up, Math.atan2(frame.elements[8], frame.elements[10]));
        for (const toe of [false, true]) {
          p.set(0, -CASTLE_BOOT.sole, toe ? 0.108 : -0.024).applyMatrix4(frame);
          const near = 1 - smooth(clamp((p.y - floor) / 0.075, 0, 1));
          if (near <= 0) continue;
          // The loading apron has a second layer of cobbles above the lane.
          p.y = floor + (outside && p.z > -26.5 ? 0.014 : 0.005);
          scale.set((toe ? 0.204 : 0.18) * near, 1, (toe ? 0.274 : 0.232) * near);
          shade.setMatrixAt(count++, m.compose(p, rot, scale));
        }
      }
    }
    shade.count = count;
    shade.visible = count > 0;
    shade.instanceMatrix.needsUpdate = true;
  };
}
