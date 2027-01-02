// The old woodcutter works a grindstone outside his door. Clamp the
// chisel to its rest so his stronger hand can stay on his cane.
import { ELDER, GRINDER, STAFF } from '../data/wagonStops';
import { LitMaterial, Vec3, type Node } from '../engine/api/index.ts';
import { sphere, torus } from '../engine/api/shapes/index.ts';
import { socialActor } from '../game/social';
import { G } from '../state';
import { folkSteps } from './castle/folk';
import { framed } from './castle/joinery';
import { drum } from './castle/kit';
import { put } from './castle/wallwork';
import { greeting } from './neighbourFace';
import { keepApart } from './rooms';
import { grindstone, RIM } from './wagonGrinder';
import { crankGrip, elderGrip, Sharpening, STICK_RADIUS } from './wagonStick';

export function* roadElder(parent: Node) {
  const man = yield* folkSteps('woodcutter');
  const { root, hands } = man;
  root.name = 'Old woodcutter';
  root.position.set(ELDER.x, 0, ELDER.z);
  root.rotation.y = Math.PI / 2;
  man.head?.setHair([0.78, 0.75, 0.69]);
  parent.add(root);
  keepApart(root);
  root.traverse(child => { child.userData.noBake = true; });
  const cane = framed(parent, STAFF.x, 0, STAFF.z);
  cane.name = 'Ash walking stick';
  const wood = new LitMaterial({ color: 0x81512d, roughness: 0.67 });
  const brass = new LitMaterial({ color: 0xb9853c, metalness: 0.58, roughness: 0.54 });
  drum(cane, STICK_RADIUS, STICK_RADIUS, 1.224, 0, 0.022, 0, wood, 9);
  drum(cane, 0.027, 0.021, 0.078, 0, 0, 0, brass, 9);
  for (const y of [1.039, 1.213]) drum(cane, 0.026, 0.026, 0.022, 0, y, 0, brass, 9);
  // A turned acorn above the fingers, with the same brass lip as the collar.
  drum(cane, 0.043, 0.022, 0.029, 0, 1.235, 0, wood, 12);
  put(cane, torus(0.041, 0.004, 5, 16).rotateX(Math.PI / 2), brass, 0, 1.263, 0);
  put(cane, sphere(0.039, 12, 8), wood, 0, 1.278, 0).scale.y = 1.28;
  drum(cane, 0.005, 0.014, 0.016, 0, 1.323, 0, brass, 8);
  for (const y of [0.86, 0.89, 0.95]) drum(cane, 0.023, 0.023, 0.011, 0, y, 0, brass, 10);
  const wheel = grindstone(parent, wood, brass), work = new Sharpening();
  keepApart(wheel);
  wheel.traverse(child => { child.userData.noBake = true; });
  const grip = elderGrip(man.j, hands.R), crank = crankGrip(man.j, hands.L);
  const gaze = new Vec3(), visitor = new Vec3();
  const face = greeting(man, 'woodcutter', false);
  const host = socialActor({ id: 'wagon:elder', role: 'elder', room: 'wagon', root, head: man.j.head, named: false });
  function visit(dt: number, t: number, peaceful = false) {
    const hero = G.player?.pos;
    const dx = hero ? hero.x - ELDER.x : 0, dz = hero ? hero.z - ELDER.z : 0;
    const distance = dx > 0 ? Math.hypot(dx, dz) : Infinity;
    const cue = host.step(dt, peaceful && distance < 4 && G.arena.room === 'wagon', false);
    work.step(dt, distance, Math.atan2(-dz, Math.max(0, dx)), !!cue);
    face(cue);
    // A visitor or a cut to the porch wakes the pose on this frame. Test
    // in world space as the road can stand beside a translated room.
    const gapSq = distance > 13 && !cue && G.camera ? G.camera.position.distanceToSquared(root.getWorldPosition(visitor)) : 0;
    const frame = work.poseStep(dt, gapSq);
    if (dt && !frame) return;
    wheel.rotation.z = work.angle;
    // Eyes on the cutting edge between visitors. Only pause for someone on the porch.
    parent.localToWorld(gaze.set(GRINDER.x, GRINDER.y + RIM, GRINDER.z));
    if (hero && work.glance) gaze.lerp(visitor.set(hero.x, 1.57, hero.z), work.glance);
    man.pose(frame, t, { speed: 0, goal: null, lean: work.lean, turn: work.turn, roll: work.roll,
      nod: work.nod, right: null, left: null, gripped: true, look: gaze });
    grip();
    crank(work.angle);
  }
  visit(0, 0);
  return visit;
}
