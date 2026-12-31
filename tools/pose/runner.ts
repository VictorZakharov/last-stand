// A run on the studio floor. Track his travel, leaving the camera free of his yaw and the rise of his hips.
import { Color, Mesh, UnlitMaterial, Vec3, type World } from '../../src/engine/api/index.ts';
import { plane } from '../../src/engine/api/shapes/index.ts';
import { radialDecal } from '../../src/core/textures';
import { WEIGHTY } from '../../src/entities/movement';
import { footShape, gaitRate, legLength, type LegIK } from '../../src/entities/models/ik';
import type { Joints } from '../../src/entities/models/rig';
import { heroHead } from '../../src/entities/models/person/heroHead';
import { buildWarrior } from '../../src/entities/models/warrior';
import { HZ, runCourse, SPEED } from './runCourse';
import { swordRunOn } from '../../src/entities/models/swordRun';
import { courseCaption, runFloor } from './runView';
import type { Lab } from '../lab/page/lab';
import { studio, studioPicture } from '../lab/page/studio';
import { cameraOf, jpegOf, type WalkerAsked, type WalkerPlayed } from './walker';

const FRAME = { half: 0.90, low: -0.04, high: 2.08 };
// Give the start, scabbard grip and springs time to settle before the first picture.
const LEAD = 2 * HZ;

/** A shadow at the heel and ball of each boot. The gap under a raised heel is hard to see on stripes alone. */
function shadows(scene: World, joints: Joints) {
  const map = radialDecal('rgba(255,255,255,1)', 'rgba(255,255,255,0)', false);
  const tile = plane(1, 1).rotateX(-Math.PI / 2);
  const contacts = [joints.ankleL, joints.ankleR].flatMap((ankle) => {
    const { sole, heel, toe } = footShape(ankle, joints.root);
    return [-heel * 0.6, toe * 0.75].map((along) => {
      const shade = new UnlitMaterial({ color: 0x15121b, map, transparent: true, depthWrite: false });
      const patch = new Mesh(tile, shade);
      scene.add(patch);
      const spot = new Vec3();
      const update = () => {
        ankle.localToWorld(spot.set(0, -sole, along));
        const gap = Math.max(0, spot.y);
        shade.opacity = 0.48 / (1 + gap * 18);
        patch.position.set(spot.x, 0.005, spot.z);
        patch.scale.set(0.24 + gap, 1, 0.3 + gap);
        patch.updateMatrixWorld(true);
      };
      return { update, shade };
    });
  });
  return {
    update: () => contacts.forEach((contact) => contact.update()),
    dispose() {
      for (const { shade } of contacts) shade.dispose();
      tile.dispose();
      map.dispose();
    },
  };
}

/** One Warrior, with a single Sword at his belt, steering on the studio floor. */
export async function runWarrior(asked: WalkerAsked): Promise<WalkerPlayed> {
  if (!Number.isFinite(asked.seconds) || asked.seconds <= 0) throw new Error('give the run a duration in seconds');
  const were = asked.sets.map(({ path }) => ({ path, value: window.__tuned!(path) }));
  try {
    for (const { path, value } of asked.sets) window.__tune!(path, value);
    return await take(asked);
  } finally {
    for (const { path, value } of were) window.__tune!(path, value);
  }
}

async function take({ from, seconds, views, moments, film }: WalkerAsked): Promise<WalkerPlayed> {
  const frames = film
    ? Array.from({ length: Math.round(seconds * film) }, (_, i) => Math.round(i * HZ / film))
    : (moments ?? []).map((at) => Math.round(at * HZ));
  if (!frames.length || frames.some((at) => !Number.isFinite(at) || at < 0 || at > Math.round(seconds * HZ))) {
    throw new Error('choose picture times within the run');
  }
  frames.sort((a, b) => a - b);
  const { name, steps } = runCourse(from, seconds);
  // His hand reaches farthest on the first long step after he turns back.
  const bounds = from === 'reverse' || from === 'stop' ? { ...FRAME, half: 1.13 } : FRAME;
  const caption = courseCaption(name, steps, swordRunOn());
  const scene = studio(true);
  const hero = buildWarrior();
  hero.setGear!({ weapon: 'Sword', offWeapon: null, twoHanded: false, shield: false,
    chest: true, hands: true, helm: false, rarity: {} });
  const { root } = hero;
  const head = heroHead(hero)!;
  const joints = hero.joints!;
  const legs = joints.root.userData.legs as LegIK;
  const halt = new Vec3();
  const lead = { ...steps[0], position: new Vec3() };
  const length = legLength(hero);
  const rate = (speed: number) => speed * gaitRate(speed, length, legs.runner);
  const floor = runFloor(steps);
  scene.background = new Color(0x717d8e);
  scene.add(root, floor.mesh);
  const shade = shadows(scene, joints);
  const pictures: WalkerPlayed['pictures'] = Object.fromEntries(views.map((view) => [view, []]));
  let phase = 0;
  let next = 0;
  try {
    await head.ready;
    if (!head.who) throw new Error('the Warrior’s head did not load');
    head.atRest = true;
    for (let frame = -LEAD; frame <= Math.round(seconds * HZ); frame++) {
      const step = frame < 0 ? lead : steps[frame];
      if (frame < 0) lead.position.z = frame / HZ * SPEED;
      root.position.copy(step.position);
      root.rotation.y = step.yaw;
      phase = legs.setOff(phase);
      phase += Math.max(rate(step.speed), rate(step.goal.length())) * legs.cadence / HZ;
      joints.root.userData.headed = step.goal;
      legs.intend(step.braking ? halt : step.goal, step.facesWay, WEIGHTY, true);
      hero.animate({
        t: (frame + LEAD) / HZ, dt: 1 / HZ, phase, move: step.speed / SPEED, moveDir: 1, lean: step.aside / SPEED,
        action: null, dead: -1, hit: 0, swordDraw: 0,
      });
      hero.finishPose?.();
      if (frame !== frames[next]) continue;
      scene.updateMatrixWorld(true);
      shade.update();
      const first = next;
      while (frame === frames[next]) next++;
      for (const view of views) {
        const camera = cameraOf(view, root, bounds);
        const image = await studioPicture({ drawing: false } as Lab, scene, camera, 0.8);
        const picture = jpegOf(image, film ? caption(frame) : undefined);
        for (let i = first; i < next; i++) pictures[view].push(picture);
      }
      if (next === frames.length) break;
    }
    return { pictures, steps: [], read: [] };
  } finally {
    scene.remove(root);
    shade.dispose();
    floor.dispose();
    head.dispose();
    hero.dispose();
  }
}
