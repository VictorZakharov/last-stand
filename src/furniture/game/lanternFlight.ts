// The lights pass through the open top in waves. Work in room coordinates
// outside the lantern so their orbits don't follow the two spinning cages.
import { Vec3, type Node } from '../../engine/api/index.ts';
import { sceneBounds } from '../../data/houses';
import type { VillageObject } from '../../data/village';
import { HOME_LOFT } from '../../data/decor';
import { clamp } from '../../util';
import { fireflies } from '../../core/sounds/fireflies';

function ease(t: number) {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

/** The lights let out (`since` s ago, to be called in at `until`: one who came in later). */
export function releaseLights(owner: Node, object: VillageObject, since = 0, until = 9) {
  const original = object.verb;
  object.verb = 'Recall fireflies';
  const hinge = owner.getObjectByName('Lantern hinge')!;
  const flies: { node: Node; rest: Vec3 }[] = [];
  owner.traverse(node => {
    if (node.name === 'Firefly') flies.push({ node, rest: node.position.clone() });
  });
  const start = owner.position.clone(), yaw = owner.rotation.y, bounds = sceneBounds('home');
  const from = owner.getWorldPosition(new Vec3()), point = new Vec3(), outside = new Vec3();
  const exit = owner.localToWorld(new Vec3(0, 1.48, .13));
  let time = since, end = until;
  let gathering = false;
  let wings = fireflies.open(), closing: (() => void) | undefined;
  function recall() { end = Math.min(end, Math.max(3.6, time)); }
  /** All of them back in the lantern at once (`cut`: before they were gathered). */
  function stop(cut = true) {
    wings?.();
    wings = undefined;
    if (cut) closing?.();
    for (const { node, rest } of flies) {
      node.position.copy(rest);
      node.scale.setScalar(1);
    }
    hinge.rotation.x = 0;
    object.verb = original;
  }
  function step(inside: boolean) {
    const cancelled = !inside || owner.userData.stored || !owner.position.equals(start) || yaw !== owner.rotation.y;
    if (cancelled || time >= end + 3.5) {
      stop(cancelled);
      return true;
    }
    if (!gathering && time >= end) {
      gathering = true;
      closing = fireflies.gather();
    }
    if (wings && time >= end + 2.8) {
      wings();
      wings = undefined;
    }
    hinge.rotation.x = -1.26 * ease(time / .69) * ease((end + 3.5 - time) / .68);
    for (let i = 0; i < flies.length; i++) {
      const { node, rest } = flies[i];
      const delay = (i * 17 % flies.length) / flies.length;
      const age = Math.min(time - .58 - delay * 1.23, end + 2.8 - time - (1 - delay) * .96);
      const out = ease((age - .47) / 1.23);
      const phase = 2.4 * i + time * (.44 + delay * .57);
      const reach = .85 + delay * 1.68 + .23 * Math.sin(i + time * 1.45);
      const x = clamp(from.x + reach * Math.sin(phase), bounds.x0 + .38, bounds.x1 - .38);
      const z = clamp(from.z + reach * Math.cos(phase), bounds.z0 + .38, bounds.z1 - .38);
      const y = from.y + 1.39 + .52 * Math.sin(i * 3.7 + time * 1.65) + .16 * Math.sin(3 * phase);
      outside.set(x, y, from.y > 1 ? Math.min(z, HOME_LOFT.front - .13) : z);
      node.parent!.localToWorld(point.copy(rest)).lerp(exit, ease(age / .54)).lerp(outside, out);
      point.y += .31 * Math.sin(out * Math.PI);
      node.position.copy(node.parent!.worldToLocal(point));
      node.scale.setScalar(1 + out * (.31 + .57 * Math.sin(time * (2.57 + delay) + i)));
    }
    return false;
  }
  return { step, stop, recall, live(dt: number) { time += dt; }, get at() { return [time, end] as const; } };
}
