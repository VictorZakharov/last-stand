// From a seated pose, bring the feet up, pivot on the quilt, then ease the
// shoulders and head down. The same motion in reverse can start at any point.
import { CanvasTexture, LitMaterial, Mesh, Quat, SRGBColorSpace, Vec3, type Node } from '../../engine/api/index.ts';
import type { Model, SitState } from '../../types';
import { poseHand } from '../../entities/models/hands';
import { clampWrist } from '../../entities/models/anatomy';
import { SEAT } from '../../world/seatKit';

function beat(t: number, start: number, end: number) {
  const u = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return u * u * (3 - 2 * u);
}

// The eye spheres have planar UVs. Paint the meeting edges of the lids on
// them while shut, using the hero's own complexion and leaving shared faces intact.
let lashes: CanvasTexture | undefined;
function lidMap() {
  if (lashes) return lashes;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  const shade = c.createLinearGradient(0, 26, 0, 94);
  shade.addColorStop(0, '#b9a7a2');
  shade.addColorStop(.47, '#fffaf6');
  shade.addColorStop(1, '#ddc4ba');
  c.fillStyle = shade;
  c.fillRect(0, 0, 128, 128);
  c.strokeStyle = '#4a3029';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(0, 61);
  c.quadraticCurveTo(64, 84, 128, 61);
  c.stroke();
  lashes = new CanvasTexture(canvas);
  lashes.colorSpace = SRGBColorSpace;
  return lashes;
}

const lids = new WeakMap<Node, () => void>();
function closeEyes(head: Node) {
  if (lids.has(head)) return;
  const eyes: Mesh[] = [];
  const lid = new LitMaterial({ map: lidMap(), roughness: .86 });
  head.traverse(node => {
    if (!(node instanceof Mesh)) return;
    if (node.name === 'eye') eyes.push(node);
    if (node.name === 'ear' && node.material instanceof LitMaterial) lid.color.copy(node.material.color);
  });
  const open = eyes.map(eye => eye.material);
  for (const eye of eyes) eye.material = lid;
  lids.set(head, () => {
    eyes.forEach((eye, i) => eye.material = open[i]);
    lid.dispose();
    lids.delete(head);
  });
}

const x = new Vec3(1, 0, 0), y = new Vec3(0, 1, 0), palm = new Vec3();
const tilt = new Quat(), turn = new Quat();
const half = Math.PI / 2;

function bend(joint: Node, weight: number, pitch: number, yaw = 0, roll = 0) {
  turn.copy(joint.quaternion);
  joint.rotation.set(pitch, yaw, roll);
  if (weight < 1) joint.quaternion.slerp(turn, 1 - weight);
}

export function bedPose(model: Model, sit: SitState | null, time: number) {
  const j = model.joints;
  if (!j) return;
  const r = sit?.recline ?? 0, t = Math.abs(r);
  if (t > .91) closeEyes(j.head);
  else lids.get(j.head)?.();
  if (!r || !sit) return;
  const side = Math.sign(r), k = j.root.scale.x;
  // Let the pelvis roll back as the knees come up, leaving room for
  // the coat between the belt and the thighs throughout the pivot.
  const tuck = beat(t, 0, .29), pivot = beat(t, .14, .65), settle = beat(t, .1, .94);
  // Cloth needs the actual legs before it drapes. In this frame the room's
  // vertical is across the hem, so a seated floor clamp would fold it into the belt.
  const legs = () => {
    const breath = Math.sin(time * 1.42) * settle;
    const back = half * settle;
    // Rotate about the pelvis. In the seated frame the
    // headboard is to the left when entering from the model's +Z side.
    const yaw = -side * half * pivot;
    j.body.quaternion.setFromAxisAngle(y, yaw).multiply(tilt.setFromAxisAngle(x, -back));
    const dy = j.P.hipY * Math.sin(back);
    j.body.position.set(Math.sin(yaw) * dy + side * .028 * settle / k,
      sit.hip / k + .02 - .012 * settle - j.P.hipY * Math.cos(back),
      Math.cos(yaw) * dy - .32 * beat(t, .22, .72) / k);
    bend(j.hips, tuck, 0);
    bend(j.spine, tuck, .17 * (1 - settle) + .046 + .01 * breath);
    bend(j.chest, tuck, .029 + .012 * breath);
    // Let the pillow support the neck as the shoulders land. Counter the
    // bend at the skull so the face stays relaxed. Scale for each rig.
    const support = .027 * beat(t, .55, .94) / (k * j.P.neckL);
    bend(j.neck, tuck, .07 + .11 * Math.sin(Math.PI * settle) + support);
    bend(j.head, tuck, .08 - .12 * settle - .85 * support, side * .24 * beat(t, .72, 1), -.038 * settle);
    for (const left of [true, false]) {
      const s = left ? 1 : -1;
      const lead = s === side;
      const stretch = beat(t, lead ? .48 : .56, lead ? .86 : .94);
      const knee = (lead ? .35 : .18) + (1 - stretch) * .58;
      const leg = beat(t, lead ? 0 : .04, lead ? .23 : .29);
      // Lower each heel to the same height despite the different knee bends.
      const { thighL: thigh, shinL: shin } = j.P;
      const drop = Math.atan2(shin * Math.sin(knee), thigh + shin * Math.cos(knee));
      const slope = .036 * settle;
      bend(left ? j.thighL : j.thighR, leg, -half + back - drop + slope, 0, s * .061);
      bend(left ? j.kneeL : j.kneeR, leg, knee);
      bend(left ? j.ankleL : j.ankleR, leg, .12 * stretch, s * (lead ? .39 : .29) * stretch);
    }
  };
  const arms = () => {
    // The carry pose can turn the upper body after the legs settle. Support the
    // head in the final pose, sharing the adjustment between the chest and neck
    // and keeping the face at the same angle. Leave a little motion for breathing.
    if (t > .84) {
      const height = j.root.worldToLocal(j.head.getWorldPosition(palm)).y * k;
      const above = height - (sit.hip - SEAT.hipOver);
      const delta = Math.max(.18, Math.min(.2, above)) - above;
      const span = (j.P.torsoL * .5 + j.P.neckL * 2) * k;
      const tilt = beat(t, .84, .97) * Math.max(-.1, Math.min(.1, delta / span));
      j.chest.rotation.x += tilt;
      j.neck.rotation.x += tilt;
      j.head.rotation.x -= 2 * tilt;
    }
    for (const left of [true, false]) {
      const s = left ? 1 : -1;
      // Balance the turn, then set both palms down beside the hips.
      const reach = Math.sin(Math.PI * pivot);
      const near = s === side;
      const shoulder = left ? j.shoulderL : j.shoulderR;
      bend(shoulder, tuck, (near ? .18 : .20) - .23 * reach,
        s * .34, s * ((near ? .18 : .24) + .31 * reach));
      bend(left ? j.elbowL : j.elbowR, tuck, (near ? -.205 : -.285) - .39 * (1 - settle));
      const hand = left ? j.handL : j.handR;
      bend(hand, tuck, near ? -.15 : -.11, -s * .22, -s * .09);
      clampWrist(hand.quaternion, left, hand.quaternion);
      // Let the shoulder give as the chest rises, keeping the palm on the
      // cover instead of driving it down through the cloth on every breath.
      if (settle > .8) {
        hand.localToWorld(palm.set(0, -.067, -.019));
        const height = j.root.worldToLocal(palm).y;
        const cover = (sit.hip - SEAT.hipOver + .009) / k;
        const span = j.P.upperL + j.P.foreL + .067;
        shoulder.rotation.x += beat(settle, .8, 1) * Math.asin(Math.max(-.18, Math.min(.18, (height - cover) / span)));
      }
      if (model.hands) poseHand(left ? model.hands.L : model.hands.R, .19, .22);
    }
  };
  return Object.assign(arms, { legs });
}
