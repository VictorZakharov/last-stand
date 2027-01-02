// At the instant the meter takes damage, check the striking surface, not the trail
// or the dummy's much wider movement radius. Each hand must reach on its own.
import type { Player } from '../../../src/entities/player';
import type { Enemy } from '../../../src/entities/enemy';
import { partsOf } from '../../../src/combat/cleaveProfile';
import { Vec3 } from '../../../src/engine/api';
import { syncCrowdUnder } from '../../../src/engine/crowd';
import { nearestLink, type Link } from '../../../src/entities/models/cleaveBody';

/** The two stuffed volumes on the moving post in models/dummy.ts. */
function sack(foe: Enemy): Link[] {
  syncCrowdUnder(foe.model.root);
  const head = foe.model.head!, sway = head.parent!;
  const centre = head.getWorldPosition(new Vec3());
  const scale = head.getWorldScale(new Vec3()).x;
  return [
    { name: 'head', a: centre, b: centre, r: 0.19 * scale },
    { name: 'sack', a: sway.localToWorld(new Vec3(0, 0.98, 0)),
      b: sway.localToWorld(new Vec3(0, 1.15, 0)), r: 0.29 * scale },
  ];
}

export interface ContactReading { hand: string; gap: number; at: string }

/** Distance to the closest patch of the dummy under each attacking edge, signed in metres. */
export function atDamage(hero: Player, foe: Enemy, form: number): ContactReading[] {
  const links = sack(foe), { weapon, offWeapon } = hero.gear;
  const hands = !offWeapon ? [0] : form === 2 ? [0, 1] : [form === 1 ? 1 : 0];
  return hands.map(i => {
    const name = i ? offWeapon : weapon;
    const hand = (i ? 'left ' : 'right ') + name;
    const mesh = hero.model.swung?.[i]?.to.parent?.children.find(c => c.visible && c.name === name);
    if (!mesh || !name) return { hand, gap: Infinity, at: 'missing' };
    let gap = Infinity, at = '';
    const edge = new Vec3(), body = new Vec3(), scale = mesh.getWorldScale(new Vec3()).x;
    for (const part of partsOf(name)) {
      if (part.kind === 'solid' || name === 'Axe' && part.kind !== 'slice') continue;
      const a = mesh.localToWorld(new Vec3().copy(part.a)), b = mesh.localToWorld(new Vec3().copy(part.b));
      for (const link of links) {
        nearestLink(a, b, link, edge, body);
        const distance = body.distanceTo(edge) - link.r - part.radius * scale;
        if (distance >= gap) continue;
        gap = distance;
        const dx = edge.x - foe.pos.x, dz = edge.z - foe.pos.z, c = Math.cos(hero.facing), s = Math.sin(hero.facing);
        const xyz = [dx * c - dz * s, edge.y - foe.worldY, dx * s + dz * c].map(m => Math.round(m * 100));
        at = link.name + ' ' + xyz.join('/');
      }
    }
    return { hand, gap, at };
  });
}
