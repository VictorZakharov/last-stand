// The shopkeeper walks to the dispatch, introduces Rowan and sees them off.
// The same recordings animate his face in his shop and on the road.
import { rest } from '../audio/hollis/poses';
import { recording } from '../audio/odo/poses';
import type { Mood } from '../data/moods';
import { WAGON_LINES } from '../data/wagonSpeech';
import { Node } from '../engine/api/index.ts';
import { poseHand } from '../entities/models/hands';
import { odoFigure } from '../entities/models/merchant';
import { grownAhead, PuttingOn } from '../entities/models/person/puttingOn';
import { resetPose } from '../entities/models/rig';
import { clamp, damp, smooth } from '../util';
import { OdoWalkHome } from './odoWalkHome';
import { keepApart } from './rooms';

type Line = 'enter2' | 'leave2';

const friend = WAGON_LINES.find(line => line.take === 'friend')!;
const agreeAt = friend.at + (friend.end - friend.at) * 0.62;
const warningAt = WAGON_LINES.find(line => line.take === 'warning')!.at;
const requestAt = WAGON_LINES.find(line => line.take === 'ask')!.at;

/** A nod centred on a stressed word, easing into and out of it. */
const beat = (t: number, at: number, half: number) => smooth(clamp(1 - Math.abs(t - at) / half, 0, 1));

export function* wagonOdo(parent: Node) {
  // The head puts itself on when it arrives. Its own visibility must not
  // make Odo appear on an ordinary journey without an escort.
  const place = new Node();
  place.name = 'Odo at the dispatch';
  place.visible = false;
  parent.add(place);
  grownAhead('odo');
  const { j, gait, handL, handR, worn, spot, height } = yield* odoFigure();
  place.add(j.root);
  yield* new PuttingOn('odo').beforeShown(worn);
  keepApart(place);
  place.traverse(child => { child.userData.noBake = true; });
  const lines = { enter2: recording('enter2'), leave2: recording('leave2') };
  const face = worn.scene();
  const goal = { x: 0, z: 0 };
  let glance = 0, eyes = 0, welcome = 0, farewell = 0;
  let home: OdoWalkHome | undefined;
  let clock = 0, breathing = 0;
  let resting = 0, weight = 0, chest = 0;

  function meet(x: number, z: number, yaw: number, dt: number, time: number,
    line?: Line, seconds = 0, towards = 0) {
    const fresh = !place.visible;
    clock = time;
    place.visible = true;
    const bearing = Math.atan2(Math.sin(towards), Math.cos(towards));
    const target = clamp(bearing, -1.18, 1.18);
    if (fresh) {
      gait.place();
      gait.speed = welcome = farewell = 0;
      glance = eyes = target;
      resting = 1;
      weight = -0.044;
      chest = target;
      breathing = 0;
      // Seed the same hip-width stance Odo uses at his counter. Asking
      // for a stagger before his first solved frame makes a foot take
      // a corrective step from an ankle that has never been placed.
      gait.standOrWalk(true);
    }
    const rate = fresh || dt <= 0 ? 0 : 1 / dt;
    goal.x = (x - j.root.position.x) * rate;
    goal.z = (z - j.root.position.z) * rate;
    const speed = Math.hypot(goal.x, goal.z);
    j.root.position.set(x, 0, z);
    j.root.rotation.y = yaw;
    resetPose(j);
    // The leg solver seeds both boots from this height on first sight.
    j.body.position.y = height - 0.014;
    gait.advance(dt, speed);
    breathing += dt;
    const breath = Math.sin(breathing * 1.61 + 0.18 * Math.sin(breathing * 0.87));
    // Start over the back boot. As the traveller draws level, lean into
    // the greeting. Settle again to listen, feet still planted.
    const idle = !home && gait.stands(speed);
    resting = damp(resting, idle ? 1 : 0, idle ? 4 : 10, dt);
    const crossing = smooth(clamp((target + 0.85) / 1.35, 0, 1));
    const settle = time < 0 ? -0.044 + crossing * 0.077
      : 0.028 - 0.064 * beat(time, 7.25, 4.9) + 0.014 * beat(time, 16.2, 1.6);
    weight = damp(weight, settle + 0.006 * Math.sin(breathing * 0.83), 2.85, dt);
    const shift = weight * resting;
    // He starts with a raised brow, listens to the news of the ambush,
    // then gives his friend a small, concerned nod before he leaves.
    const take = line && lines[line];
    const mood: Mood = home ? 'thoughtful' : time < friend.at ? 'warm' : time < warningAt ? 'amused'
      : time < requestAt ? 'grave' : 'worried';
    face.pose(take ? take.said.pose(seconds) : rest, take?.mood ?? mood);
    welcome = damp(welcome, line === 'enter2' ? beat(seconds, 0.93, 0.92) : 0, 10, dt);
    farewell = damp(farewell, line === 'leave2' ? beat(seconds, 1.12, 0.58) : 0, 11, dt);
    const nod = (home ? 0 : 0.09 * beat(time, agreeAt, 0.45)) + 0.135 * farewell;
    // His eyes lead his head, then the torso catches up. Keep the legs
    // under the actual direction of travel as he looks over at the cart.
    eyes = damp(eyes, target, 17, dt);
    glance = damp(glance, target, 6.5, dt);
    chest = damp(chest, glance, 4.3, dt);
    j.body.position.set(shift, height - 0.04 * Math.min(1, gait.speed / 0.5)
      - resting * (0.014 - 0.0025 * breath), 0.28 * shift);
    j.hips.rotation.z = shift * 0.84;
    j.spine.rotation.set(0.04 + 0.008 * breath + nod * 0.28, chest * 0.09, shift * 0.64);
    j.chest.rotation.set(0.02 - 0.016 * breath, chest * 0.2, shift * 0.47 - 0.022 * resting);
    j.neck.rotation.set(-0.02 + nod * 0.23, glance * 0.25, 0);
    j.head.rotation.set(-0.04 + nod * 0.5 - welcome * 0.065, glance * 0.46, -0.09 * welcome - shift * 0.58);
    for (const eye of spot.eyes) eye.rotation.set(0.03 - nod * 0.45, clamp(eyes - glance, -0.21, 0.21), 0);

    // The walk to his chess table already leaves room for his coat.
    // Extend just the free hand to welcome the traveller, elbow low.
    const loose = resting * (1 - welcome);
    j.shoulderL.rotation.set(0.075 * resting - shift, -0.16 * resting, 0.2 - shift * 0.8);
    j.shoulderR.rotation.set(-0.17 * welcome + 0.028 * loose, 0, -0.2 - 0.1 * welcome - shift * 0.7);
    j.elbowL.rotation.x = -0.28 - resting * (0.59 + 0.025 * breath) - shift * 1.6;
    j.elbowR.rotation.x = -0.28 - 0.93 * welcome + 0.07 * loose;
    j.handL.rotation.y = 1.25;
    j.handR.rotation.y = -1.25 - 0.83 * welcome;
    poseHand(handL, 0.18 + 0.14 * resting, 0.15, 0, breathing);
    poseHand(handR, 0.18 + 0.13 * loose - 0.1 * welcome, 0.15 + 0.15 * welcome, 0, breathing);
    gait.cycle();
    gait.standOrWalk(idle);
    gait.plant(dt, goal);
    j.root.updateMatrixWorld(true);
    worn.frame(dt);
  }
  function hide() {
    home = undefined;
    place.visible = false;
  }

  return Object.assign(meet, {
    hide,
    dismiss() { if (!home) hide(); },
    leave(town: { x: number; z: number }) {
      // Skip can arrive before his first shot, mid-stride, or after he has
      // already set off. Never plant a new pair of feet for the handoff.
      if (place.visible && !home) {
        home = new OdoWalkHome(j.root.position.x, j.root.position.z, j.root.rotation.y, town);
      }
    },
    stepHome(dt: number) {
      if (!home) return;
      if (home.step(dt)) return hide();
      meet(home.x, home.z, home.yaw, dt, clock + dt, undefined, 0, home.glance);
    },
  });
}
