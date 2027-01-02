// At the instant the meter takes damage, check the striking surface, not the trail
// or the dummy's much wider movement radius. Each hand must reach on its own.
import type { Player } from '../../../src/entities/player';
import type { Enemy } from '../../../src/entities/enemy';
import { partsOf } from '../../../src/combat/cleaveProfile';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { syncCrowdUnder } from '../../../src/entities/models/crowdSync';
import { nearestLink, silhouette } from '../../../src/entities/models/cleaveBody';
import { dummyLinks } from '../../../src/combat/edgeTouch';

/** The attacking hand, signed clearance in metres and closest position in the target's frame. */
export interface ContactReading { hand: string; gap: number; at: string }

/** Distance to the closest patch of the target under each attacking edge, signed in metres. */
export function atDamage(hero: Player, foe: Enemy, form: number): ContactReading[] {
  syncCrowdUnder(foe.model.root);
  const links = foe.model.joints ? silhouette(foe.model.joints) : dummyLinks(foe);
  const { weapon, offWeapon } = hero.gear;
  const hands = !offWeapon ? [0] : form === 2 ? [0, 1] : [form === 1 ? 1 : 0];
  return hands.map(i => {
    const name = i ? offWeapon : weapon;
    const hand = (i ? 'left ' : 'right ') + name;
    const mesh = hero.model.swung?.[i]?.to.parent?.children.find(c => c.visible && c.name === name);
    if (!mesh || !name) return { hand, gap: Infinity, at: 'missing' };
    let gap = Infinity, at = '';
    // The left grip is reflected in X. Lengths stay positive in either hand.
    const edge = new Vec3(), body = new Vec3(), scale = Math.abs(mesh.getWorldScale(new Vec3()).x);
    for (const part of partsOf(name)) {
      if (part.kind === 'solid' || name === 'Axe' && part.kind !== 'slice') continue;
      const a = mesh.localToWorld(new Vec3(part.a.x, part.a.y, part.a.z));
      const b = mesh.localToWorld(new Vec3(part.b.x, part.b.y, part.b.z));
      for (const link of links) {
        nearestLink(a, b, link, edge, body);
        const distance = body.distanceTo(edge) - link.r - part.radius * scale;
        if (distance >= gap) continue;
        gap = distance;
        const dx = edge.x - body.x, dz = edge.z - body.z, c = Math.cos(hero.facing), s = Math.sin(hero.facing);
        const xyz = [dx * c - dz * s, edge.y - foe.worldY, dx * s + dz * c].map(m => Math.round(m * 100));
        at = link.name + ' ' + xyz.join('/');
      }
    }
    return { hand, gap, at };
  });
}
