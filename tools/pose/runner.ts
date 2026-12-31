// A run on the studio floor. Track his travel, leaving the camera free of his yaw and the rise of his hips.
import { Color, Mesh, UnlitMaterial, Vec3, type World } from '../../src/engine/api/index.ts';
import { plane } from '../../src/engine/api/shapes/index.ts';
import { radialDecal } from '../../src/core/textures';
import warrior from '../../src/data/classes/warrior';
import { WEIGHTY } from '../../src/entities/movement';
import { footShape, gaitRate, legLength, type LegIK } from '../../src/entities/models/ik';
import type { Joints } from '../../src/entities/models/rig';
import { heroHead } from '../../src/entities/models/person/heroHead';
import { buildWarrior } from '../../src/entities/models/warrior';
import { HZ, runCourse, SPEED } from './runCourse';
import { swordRunOn } from '../../src/entities/models/swordRun';
import { courseCaption, runFloor } from './runView';
import { runFlight, stairFloor, stairHeight, stairTime } from './stairRun';
import { readStop } from './stopBalance';
import { checkStop } from './quickStop';
import type { Lab } from '../lab/page/lab';
import { studio, studioPicture } from '../lab/page/studio';
import { cameraOf, jpegOf, type WalkerAsked, type WalkerPlayed } from './walker';

const FRAME = { half: 0.90, low: -0.04, high: 2.08 };
// Give the start, scabbard grip and springs time to settle before the first picture.
const LEAD = 2 * HZ;

/** A shadow at the heel and ball of each boot. The gap under a raised heel is hard to see on stripes alone. */
function shadows(scene: World, joints: Joints, height = (_z: number) => 0) {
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
        const level = height(spot.z);
        const gap = Math.max(0, spot.y - level);
        shade.opacity = 0.48 / (1 + gap * 18);
        patch.position.set(spot.x, level + 0.005, spot.z);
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

/** One Warrior steering on the studio floor with the chosen weapon. */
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

async function take(asked: WalkerAsked): Promise<WalkerPlayed> {
  const { from, weapon = 'Sword', shield = false, after, seconds, views, moments, film } = asked;
  const weapons = warrior.bases?.weapon ?? [];
  const bare = weapon === 'bare';
  if (!bare && !weapons.includes(weapon)) throw new Error(`choose a weapon with --weapon bare, ${weapons.join(', ')}`);
  const twoHanded = warrior.twoHanded?.includes(weapon) ?? false;
  if (shield && (bare || twoHanded)) throw new Error('choose a one-handed weapon to carry with --shield');
  const frames = film
    ? Array.from({ length: Math.round(seconds * film) }, (_, i) => Math.round(i * HZ / film))
    : (moments ?? []).map((at) => Math.round(at * HZ));
  if (!frames.length || frames.some((at) => !Number.isFinite(at) || at < 0 || at > Math.round(seconds * HZ))) {
    throw new Error('choose picture times within the run');
  }
  frames.sort((a, b) => a - b);
  const stairs = from === 'stairs';
  const { name, steps } = runCourse(stairs ? 'run' : from, seconds);
  if (stairs) steps.forEach((step, i) => {
    const at = stairTime(i / HZ);
    step.position.set(0, at.y, at.z);
    step.speed = at.speed;
  });
  // His hand reaches farthest on the first long step after he turns back.
  const study = from === 'stop';
  const bounds = study ? { ...FRAME, half: twoHanded ? 1.04 : 0.84, high: 2.28 } :
    from === 'reverse' || from === 'stop' ? { ...FRAME, half: 1.13 } : FRAME;
  const quick = study && !!window.__tuned!('warriorStop.on')[0];
  const held = shield ? `${weapon} + shield` : bare ? 'Bare hands' : weapon;
  const caption = courseCaption(`${held} · ${stairs ? 'Hall steps' : name}`, steps, study ? quick : swordRunOn(),
    stairs ? 'Stair run' : study ? (quick ? 'Forward catch' : 'Previous stop') : undefined);
  const scene = studio(true);
  const hero = buildWarrior();
  hero.setGear!({ weapon: bare ? null : weapon, offWeapon: null, twoHanded, shield,
    chest: !study && !stairs, hands: !study && !stairs, helm: false, rarity: {} });
  const { root } = hero;
  const head = heroHead(hero)!;
  const joints = hero.joints!;
  const legs = joints.root.userData.legs as LegIK;
  const halt = new Vec3();
  const lead = { ...steps[0], position: new Vec3() };
  const length = legLength(hero);
  const rate = (speed: number) => speed * gaitRate(speed, length, legs.runner);
  const floor = stairs ? stairFloor() : runFloor(steps);
  scene.background = new Color(0x717d8e);
  scene.add(root, floor.mesh);
  const shade = shadows(scene, joints, stairs ? stairHeight : undefined);
  const soles = stairs ? legs.measureFeet() : [];
  const pictures: WalkerPlayed['pictures'] = Object.fromEntries(views.map((view) => [view, []]));
  let phase = 0;
  let next = 0;
  const read: string[] = [];
  const lean: number[] = [];
  const contacts = study && readStop(joints, read);
  let slide = 0;
  try {
    await head.ready;
    if (!head.who) throw new Error('the Warrior’s head did not load');
    head.atRest = true;
    if (!Number.isInteger(after) || after < 0 || after > HZ) throw new Error('choose 0 to 60 frames with --after');
    for (let frame = -LEAD - after; frame <= Math.round(seconds * HZ); frame++) {
      const step = frame < 0 ? lead : steps[frame];
      if (study && frame > 0 && !step.goal.lengthSq() && steps[frame - 1].goal.lengthSq()) {
        const guard = shield ? hero.carried![2] : undefined;
        if (shield && !guard?.visible) throw new Error('shield was not equipped');
      }
      const flight = stairs && stairTime(frame / HZ);
      if (frame < 0) lead.position.z = frame / HZ * SPEED;
      root.position.copy(step.position);
      root.rotation.y = step.yaw;
      if (flight) {
        // Run the arm and load pass on level ground, then solve the actual contacts.
        root.position.set(0, 0, frame * 4.2 / HZ);
        phase = flight.phase;
        step.goal.z = 4.2;
      } else {
        phase = legs.setOff(phase);
        phase += Math.max(rate(step.speed), rate(step.goal.length())) * legs.cadence / HZ;
      }
      joints.root.userData.headed = step.goal;
      legs.intend(step.braking ? halt : step.goal, step.facesWay, WEIGHTY, true);
      hero.animate({
        t: (frame + LEAD + after) / HZ, dt: 1 / HZ, phase, move: (stairs ? 4.2 : step.speed) / SPEED,
        moveDir: 1, lean: step.aside / SPEED,
        action: null, dead: -1, hit: 0, swordDraw: 0,
      });
      if (flight) runFlight(joints, soles, flight);
      hero.finishPose?.();
      if (study && !step.goal.lengthSq()) {
        const spine = joints.neck.getWorldPosition(new Vec3()).sub(joints.hips.getWorldPosition(new Vec3()));
        lean.push(Math.atan2(spine.z, spine.y) * 180 / Math.PI);
        if (contacts) slide = contacts(lean.length - 1, step.speed, lean[lean.length - 1]);
      }
      if (frame !== frames[next]) continue;
      scene.updateMatrixWorld(true);
      shade.update();
      const first = next;
      while (frame === frames[next]) next++;
      for (const view of views) {
        const framing = flight ? { half: 0.94, low: flight.y - 0.22, high: flight.y + 2.2 } : bounds;
        const camera = cameraOf(view, root, framing);
        if (flight && (view === 'front' || view === 'track')) {
          camera.position.y = flight.y + 1.0 + Math.abs(camera.position.z - flight.z) * 0.68;
          camera.lookAt(new Vec3(0, flight.y + 0.94, flight.z));
          camera.updateMatrixWorld(true);
        }
        const image = await studioPicture({ drawing: false } as Lab, scene, camera, 0.8);
        const picture = jpegOf(image, film ? caption(frame) : undefined);
        for (let i = first; i < next; i++) pictures[view].push(picture);
      }
      if (next === frames.length) break;
    }
    if (quick && lean.length) checkStop(lean, slide, read);
    if (lean.length) read.push(`after release (${lean.length} frames), forward lean from `
      + `${Math.min(...lean).toFixed(1)}° to ${Math.max(...lean).toFixed(1)}°, `
      + `planted drift up to ${(100 * slide).toFixed(1)} cm`);
    return { pictures, steps: [], read };
  } finally {
    scene.remove(root);
    shade.dispose();
    floor.dispose();
    head.dispose();
    hero.dispose();
  }
}
