// Show both sides of the real dog and hand at the same scale as on the lane.
import { Mat4, Vec3, type World } from '../../src/engine/api/index.ts';
import { built } from '../../src/entities/models/steps';
import { creature, type Pose } from '../../src/world/animals';
import { dogSkin } from '../../src/world/beasts/dog';
import { coatMaterial } from '../../src/world/beasts/coat';
import { DOG_FORWARD, DOG_SIDE, stroke } from '../../src/world/dogGreeting';
import type { Neighbour } from '../../src/world/neighbourModel';
import { moveNeighbour } from '../../src/world/neighbourMotion';

/** Follow both hands while the sheepdog leans into the stroke. */
export function dogStudy(scene: World, b: Neighbour) {
  const dog = creature('dog', 0, built(dogSkin()), coatMaterial());
  scene.add(dog.root);
  dog.root.position.set(DOG_SIDE, 0, DOG_FORWARD);
  dog.root.rotation.y = Math.PI;
  const head = dog.root.getObjectByName('head')!;
  const p = new Vec3(), toSkull = new Mat4();
  const digits = [b.left, b.right].flatMap(h => [h.thumb, ...h.f]);
  const last = digits.map(() => new Vec3());
  let prior = -1, step = 0, stepAt = 0, gap = -Infinity, deep = Infinity, count = 0;
  const mm = (n: number) => (n * 1000).toFixed(2);
  function check(t: number) {
    for (const [i, d] of digits.entries()) {
      d.j[2].localToWorld(p.set(0, -d.len[2], 0));
      const travel = last[i].distanceTo(p);
      if (prior >= 0 && t > prior && t - prior < 0.035 && travel > step) {
        step = travel;
        stepAt = t;
      }
      last[i].copy(p);
    }
    prior = t;
    if (t < 0.99 || t > 7.4) return;
    const skin = b.right.bareSkin ?? b.right.skin;
    skin.skeleton!.bones.forEach(bone => bone.updateWorldMatrix(true, false));
    skin.updateWorldMatrix(true, false);
    head.updateWorldMatrix(true, false);
    toSkull.copy(head.matrixWorld).invert().multiply(skin.matrixWorld);
    let d = Infinity;
    for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
      skin.getVertexPosition(i, p).applyMatrix4(toSkull);
      // The ellipsoid under the coat in dog.ts, measured in head space.
      const radius = Math.hypot(p.x / 0.064, (p.y - 0.033) / 0.052, (p.z - 0.018) / 0.066);
      d = Math.min(d, (radius - 1) * 0.052);
    }
    deep = Math.min(d, deep);
    if (t >= 1.88 && t <= 5.84) {
      gap = Math.max(d, gap);
      count++;
    }
  }
  const pose: Pose = { lie: 0, round: 0, walk: 0, feed: 0, sit: 1, look: 0, wag: 15, t: 0 };
  return {
    focus: new Vec3(DOG_SIDE, 0.72, DOG_FORWARD - 0.095),
    steps: [{ step: 'look', at: 0 }, { step: 'stroke', at: 1.83 }, { step: 'release', at: 5.84 }],
    pose(t: number) {
      pose.t = t + 12;
      pose.stroke = stroke(t);
      dog.pose(pose);
      b.affection = Math.min(1, t * 0.91);
      moveNeighbour(b, { task: 'scratch', id: b.id, at: t, duration: 8, x: 0, z: 0, speed: 0, facing: 0,
        seat: false, visitDog: t, petHead: head }, 1 / 60, t, t === 0);
      check(t);
    },
    read() {
      if (!count) return ['No strokes sampled yet'];
      const row = count + ' crown contacts ' + mm(deep) + ' to ' + mm(gap) +
        ' mm, ten fingertips max step ' + mm(step) + ' mm at ' + stepAt.toFixed(3);
      if (count > 200 && (deep < -0.004 || gap > 0.004 || step > 0.057)) throw new Error(b.id + ' ' + row);
      return [row];
    },
  };
}
