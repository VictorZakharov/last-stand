// The equipped cutting surfaces in world space, shared by the swept pass
// and the instantaneous contact of a short weapon with a moving body.
import { Vec3 } from '../engine/api/index.ts';
import { syncCrowdUnder } from '../entities/models/crowdSync';
import { nearestLink, silhouette, type Link } from '../entities/models/cleaveBody';
import type { Enemy } from '../entities/enemy';
import type { Blade } from '../types';
import { partsOf } from './cleaveProfile';

export function edgeOf(blade: Blade) {
  const mesh = blade.to.parent?.children.find(c => c.visible && partsOf(c.name).length);
  if (!mesh) return;
  mesh.updateWorldMatrix(true, false);
  return { name: mesh.name, parts: partsOf(mesh.name).map(part => ({
    ...part, a: new Vec3().set(part.a.x, part.a.y, part.a.z).applyMatrix4(mesh.matrixWorld),
    b: new Vec3().set(part.b.x, part.b.y, part.b.z).applyMatrix4(mesh.matrixWorld),
  })) };
}

/** The training post pivots 16 cm above the ground. Both stuffed volumes move
 *  with it, including while the next strike is coming down. */
export function dummyLinks(foe: Enemy): Link[] {
  const head = foe.model.head!, sway = head.parent!;
  const centre = head.getWorldPosition(new Vec3());
  const scale = head.getWorldScale(new Vec3()).x;
  return [
    { name: 'head', a: centre, b: centre, r: 0.19 * scale },
    { name: 'sack', a: sway.localToWorld(new Vec3(0, 0.98, 0)),
      b: sway.localToWorld(new Vec3(0, 1.15, 0)), r: 0.29 * scale },
  ];
}

/** The working edge against the moving body. A haft passing near an
 *  upright navigation circle is too early to start the hit reaction. */
export function edgeTouch(foe: Enemy, blade?: Blade) {
  if (!blade || !foe.model.joints && !(foe.def.dummy && foe.model.head?.parent)) return;
  const weapon = edgeOf(blade);
  if (!weapon) return;
  syncCrowdUnder(foe.model.root);
  const links = foe.model.joints ? silhouette(foe.model.joints) : dummyLinks(foe);
  const edge = new Vec3(), axis = new Vec3(), point = new Vec3();
  let gap = Infinity;
  for (const part of weapon.parts) {
    if (part.kind === 'solid' || weapon.name === 'Axe' && part.kind !== 'slice') continue;
    for (const link of links) {
      nearestLink(part.a, part.b, link, edge, axis);
      const distance = axis.distanceTo(edge) - link.r - part.radius;
      if (distance >= gap) continue;
      gap = distance;
      point.copy(edge);
    }
  }
  return { gap, point };
}
