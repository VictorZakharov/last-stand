// The outlaw has one shaft on the string, no fan or release vibration.
// Keep the real hand path and projectile origin. Only the browser needs
// a flexing riser, limb surface, caps and inlay.
import { Mesh, Node, Vec3 } from '../../src/engine/api/index.ts';
import { ARROW, arrowGeometry, recurveBrace, REST_Y } from '../../src/entities/models/bow';
import type { roadBow as build } from '../../src/entities/models/highwayBow';

export const roadBow: typeof build = materials => {
  const group = new Node(), nock = new Vec3(), brace = recurveBrace();
  group.name = 'bow';
  const arrow = new Mesh(arrowGeometry(), materials.arrow);
  arrow.name = 'arrow';
  group.add(arrow);
  return {
    group, nock, brace, arrows: [arrow],
    set(pull) {
      nock.set(0, REST_Y, -brace - (pull > 1e-4 ? pull : 0));
    },
    nockArrows(n) {
      arrow.visible = n > 0;
      if (!arrow.visible) return;
      arrow.quaternion.identity();
      arrow.position.copy(nock);
      arrow.position.z += ARROW / 2 - 0.008;
    },
  };
};
