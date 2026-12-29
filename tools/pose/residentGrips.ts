// A whole cast run, one actor at a time. Measure against the prop geometry in
// world space, including the extremes of a child's reach and the intervals
// immediately before and after a hand comes off a handle.
import { Mat4, Vec3, type World } from '../../src/engine/api/index.ts';
import { HOMES, PEOPLE, STREETS } from '../../src/data/neighbours';
import { BAR } from '../../src/data/tavern';
import { flowerpot } from '../../src/world/neighbourPlants';
import { fistAxisLocal } from '../../src/entities/models/hands';
import type { Resident } from '../../src/data/neighbourTalk';
import { makeNeighbour } from '../../src/world/neighbourModel';
import { moveNeighbour } from '../../src/world/neighbourMotion';
import { HANDLE } from '../../src/world/stew';
import { NEEDLE_POINT } from '../../src/world/embroidery';
import { CAKE_HALF, FIRST_BITE, LAST_BITE } from '../../src/world/honeyCake';
import { clips, poseClip } from './resident';

const metric = (n: number) => (1000 * n).toFixed(2);
/** Measure contact and hand motion across the household cast. */
export async function checkGrips(scene: World, only = 'walk') {
  if (only !== 'walk' && !Object.hasOwn(PEOPLE, only)) throw new Error('Unknown resident ' + only);
  const rows: string[] = [], failures: string[] = [], samples: number[] = [];
  let total = 0;
  for (const id of Object.keys(PEOPLE) as Resident[]) {
    if (only !== 'walk' && id !== only) continue;
    const body = await makeNeighbour(id), { j } = body;
    scene.add(j.root);
    const last = [new Vec3(), new Vec3()], point = new Vec3(), origin = new Vec3();
    let jump = 0, worst = '', pencil = 0, slide = 0, previous = 0, mouth = 0, radius = 0, paper = 0;
    let puncture = Infinity, drawn = 0, cloth = Infinity;
    let palmGap = -Infinity, palmSink = Infinity, worstPalm = '';
    let bites = 0, bend = 0, bentAt = 0, firstLift = 0, mouthBend = 0;
    const grips = new Map<string, number>();
    const digits = [...body.right.f, body.right.thumb];
    const edge = BAR.x - BAR.half - (j.root.scale.x < 0.8 ? 3.22 : 3.07);
    let counter = 0, counterAt = '';
    // Time the same animation code separately from setup, drawing and contact checks.
    let elapsed = 0, frames = 0;
    for (const [i, [task, seconds, cut]] of clips.entries()) {
      const duration = task === 'stir' ? 12 : task === 'sew' ? 17 : seconds;
      for (let k = 0; k < 60 * duration; k++) {
        const at = k / 60, fresh = !frames || (!!cut && k === 0);
        const before = performance.now();
        poseClip(body, i, at, frames / 60, fresh, duration);
        elapsed += performance.now() - before;
        frames++;
        if (frames % 60 === 0) {
          samples.push(elapsed / 60);
          elapsed = 0;
        }
        for (const side of [0, 1]) {
          (side ? j.handR : j.handL).getWorldPosition(point);
          const d = point.distanceTo(last[side]);
          if (!fresh && d > jump) {
            jump = d;
            worst = task + '@' + at.toFixed(2);
          }
          last[side].copy(point);
        }
        const gap = (key: string, d: number) => grips.set(key, Math.max(grips.get(key) ?? 0, d));
        if (task === 'snack') {
          const { root, outer, fracture } = body.biscuit;
          if (root.visible !== (at >= 0.56 && at < LAST_BITE) || outer.visible !== (at < FIRST_BITE)
            || fracture.visible === outer.visible) throw new Error(id + ' bite order');
          const wrist = body.right.vis.getWorldPosition(origin);
          const fore = j.elbowR.getWorldPosition(point).sub(wrist);
          const palm = origin.set(0, 1, 0).transformDirection(body.right.vis.matrixWorld);
          const angle = fore.angleTo(palm) * 180 / Math.PI;
          if (root.visible && at < 1.4) firstLift = Math.max(firstLift, angle);
          if (root.visible && at > 1.9) mouthBend = Math.max(mouthBend, angle);
          if (root.visible && angle > bend) {
            bend = angle;
            bentAt = at;
          }
          for (const moment of [FIRST_BITE, LAST_BITE]) {
            if (at < moment - 0.085 || at >= moment) continue;
            if (!root.visible || !body.mouth.visible) throw new Error(id + ' missed bite');
            root.localToWorld(point.set(CAKE_HALF * (outer.visible ? 3 : 1), 0, 0));
            gap('biscuit', point.distanceTo(body.mouth.getWorldPosition(origin)));
            bites |= moment === FIRST_BITE ? 1 : 2;
          }
          // The rig's endpoint includes a tapered fingertip. Its capsule can
          // touch while the drawn skin still leaves daylight above the crust.
          if (k === 48 || k === 135 || k === 315) {
            const skin = body.right.bareSkin ?? body.right.skin;
            skin.skeleton!.bones.forEach(b => b.updateWorldMatrix(true, false));
            skin.updateWorldMatrix(true, false);
            root.updateWorldMatrix(true, false);
            const toCake = new Mat4().copy(root.matrixWorld).invert().multiply(skin.matrixWorld);
            let top = Infinity, bottom = Infinity;
            for (let v = 0; v < skin.geometry.attributes.position.count; v++) {
              skin.getVertexPosition(v, point).applyMatrix4(toCake);
              if (Math.abs(point.x) > 0.011 || Math.abs(point.z) > 0.017) continue;
              if (point.y < 0) top = Math.min(top, -point.y - 0.008);
              else bottom = Math.min(bottom, point.y - 0.007);
            }
            const unit = body.right.vis.scale.x * j.root.scale.x;
            if (k === 135) rows.push(id + ' biscuit pads mm ' + metric(top * unit) + ' / ' + metric(bottom * unit));
            gap('biscuit', Math.max(Math.abs(top), Math.abs(bottom)) * unit);
          }
        }
        if (task === 'sew' && at > 1.26 && at < duration - 1.26) {
          const { work, hoop, needle } = body.sewing;
          if (!work.visible) throw new Error(id + ' missing embroidery');
          for (const digit of [body.right.f[0], body.right.thumb]) {
            needle.worldToLocal(digit.j[2].localToWorld(point.set(0, -digit.len[2], 0)));
            const contact = digit.r * body.right.vis.scale.x + 0.0016;
            gap('needle', Math.abs(Math.hypot(point.x, point.z) - contact) * j.root.scale.x);
            if (point.y < -NEEDLE_POINT || point.y > 0.022) throw new Error(id + ' missed the shaft');
          }
          for (const digit of body.right.f) for (let i = 0; i <= 3; i++) {
            const joint = digit.j[Math.min(2, i)];
            hoop.worldToLocal(joint.localToWorld(point.set(0, i === 3 ? -digit.len[2] : 0, 0)));
            if (Math.hypot(point.x, point.z) < 0.126)
              cloth = Math.min(cloth, (point.y - digit.r * body.right.vis.scale.x - 0.005) * j.root.scale.x);
          }
          hoop.worldToLocal(needle.localToWorld(point.set(0, -NEEDLE_POINT, 0)));
          if (Math.hypot(point.x, point.z) < 0.103) puncture = Math.min(puncture, point.y);
          drawn = Math.max(drawn, point.y);
        }
        if (task === 'carry' || task === 'fill' || task === 'check') {
          if (!body.pail.visible) throw new Error(id + ' missing pail');
          body.left.vis.localToWorld(fistAxisLocal(body.left, 0.017, point));
          gap('pail', point.distanceTo(body.pail.getWorldPosition(origin)));
        }
        if (task === 'order' || task === 'toast' || task === 'drink') {
          for (const d of digits) for (let n = 0; n <= 3; n++) {
            const bone = d.j[Math.min(n, 2)];
            j.root.worldToLocal(bone.localToWorld(point.set(0, n === 3 ? -d.len[2] : 0,
              0))).multiplyScalar(j.root.scale.x);
            const depth = Math.min(point.z - edge, BAR.top - point.y) + d.r * body.right.vis.scale.x * j.root.scale.x;
            if (depth > counter) {
              counter = depth;
              counterAt = task + '@' + at.toFixed(2);
            }
          }
        }
        if (task === 'toast' || task === 'drink' && at <= 3.23) {
          if (!body.cup.visible) throw new Error(id + ' missing mug');
          body.right.vis.localToWorld(fistAxisLocal(body.right, 0.008, point));
          gap('mug', point.distanceTo(body.cup.getWorldPosition(origin)));
          // Test the outer foot on the counter side as well as the hand.
          j.root.worldToLocal(body.cup.localToWorld(point.set(0.108, -0.07, 0.059))).multiplyScalar(j.root.scale.x);
          if (point.z > edge && point.y < BAR.top - 0.001) failures.push(id + ' mug inside counter');
        }
        if (task === 'drink' && at >= 1.09 && at <= 2.12) {
          body.cup.localToWorld(point.set(0.108, 0.07, -0.059));
          mouth = Math.max(mouth, point.distanceTo(body.mouth.getWorldPosition(origin)));
        }
        if (task === 'stir') {
          // Both hands, through the entire approach and release. A wrist
          // can clear the edge while the last two fingertips cut through it.
          const edge = j.root.scale.x < 0.8 ? 0.315 : 0.415;
          for (const hand of [body.left, body.right]) {
            const skin = hand.bareSkin ?? hand.skin;
            skin.skeleton!.bones.forEach(b => b.updateWorldMatrix(true, false));
            skin.updateWorldMatrix(true, false);
            let distance = Infinity;
            for (let v = 0; v < skin.geometry.attributes.position.count; v++) {
              skin.getVertexPosition(v, point).applyMatrix4(skin.matrixWorld);
              if (point.z > edge) distance = Math.min(distance, point.y - 0.835);
            }
            if (distance < palmSink) {
              palmSink = distance;
              worstPalm = (hand === body.left ? 'L' : 'R') + at.toFixed(3);
            }
            if (hand === body.left && at > 1 && at < duration - 1) palmGap = Math.max(palmGap, distance);
          }
        }
        if (task === 'stir' && at >= 0.86 && at < duration - 0.86) {
          if (!body.spoon.visible) throw new Error(id + ' missing spoon');
          body.right.vis.localToWorld(fistAxisLocal(body.right, 0.009 / j.root.scale.x, point));
          gap('spoon', point.distanceTo(body.spoon.getWorldPosition(origin)));
          j.root.worldToLocal(body.spoon.localToWorld(point.set(0, -HANDLE, 0))).multiplyScalar(j.root.scale.x);
          radius = Math.max(radius, Math.hypot(point.x + 0.07, point.z - (j.root.scale.x < 0.8 ? 0.512 : 0.612)));
          if (point.y < 0.86 || point.y >= 0.98) throw new Error(id + ' missed bowl');
        }
        if ((task === 'draw' || task === 'arrange') && at >= 0.67 && at < duration - 0.67) {
          if (!body.note.visible) throw new Error(id + ' missing slip');
          for (const digit of [...body.left.f, body.left.thumb]) {
            body.note.worldToLocal(digit.j[2].localToWorld(point.set(0, -digit.len[2], 0)));
            const surface = (digit === body.left.thumb ? 1 : -1) * (0.006 + digit.r * body.left.vis.scale.x);
            paper = Math.max(paper, Math.abs(point.y - surface) * j.root.scale.x);
            if (Math.abs(point.x) > 0.11 || Math.abs(point.z) > 0.078) failures.push(id + ' missed note');
          }
        }
        if (task === 'draw' && at >= 1.1 && at < duration - 1.1) {
          if (!body.pencil.visible || !body.note.visible) throw new Error(id + ' missing writing props');
          for (const digit of digits) {
            const pad = digit.r * body.right.vis.scale.x + 0.005;
            for (let n = 0; n <= 6; n++) {
              const bone = Math.min(2, n >> 1);
              body.pencil.worldToLocal(digit.j[bone].localToWorld(point.set(0, -(n / 2 - bone) * digit.len[bone], 0)));
              if (Math.abs(point.y) > 0.066) continue;
              const space = Math.hypot(point.x, point.z) - pad;
              const contact = digit === body.right.f[1] ? n === 4 :
                (digit === body.right.f[0] || digit === body.right.thumb) && n === 6;
              gap('pencil', (contact ? Math.abs(space) : Math.max(0, -space)) * j.root.scale.x);
            }
          }
          body.note.worldToLocal(body.pencil.localToWorld(point.set(0, -0.0845, 0)));
          // Between strokes the nib lifts and the ink must stop growing.
          pencil = Math.max(pencil, point.distanceTo(body.sketch.nib) * j.root.scale.x);
          if (body.receipt.visible || at > 1.2 && !body.sketch.ink.visible) failures.push(id + ' missing sketch');
          if (Math.abs(point.x) > 0.11 || Math.abs(point.z) > 0.078) failures.push(id + ' wrote off page');
        }
        if (task === 'deliver' || task === 'unload' || task === 'arrange') {
          if (!body.bundle.visible) throw new Error(id + ' missing delivery');
          if (task === 'deliver' || task === 'unload' && at <= 1.78) {
            for (const side of [1, -1]) {
              const hand = side > 0 ? body.left : body.right;
              hand.vis.localToWorld(fistAxisLocal(hand, 0.013, point));
              body.bundle.localToWorld(origin.set(side * 0.266, 0.061, -0.023));
              gap('parcel', point.distanceTo(origin));
            }
          }
          const y = body.bundle.getWorldPosition(point).y;
          if (!fresh) slide = Math.max(slide, Math.abs(y - previous));
          previous = y;
        }
      }
    }
    const home = STREETS.find(h => HOMES[h].some(who => who === id))!;
    const plants = flowerpot(home), child = j.root.scale.x < 0.8;
    scene.add(plants.root);
    for (const task of ['water', 'trim'] as const) {
      const trim = task === 'trim', duration = trim ? 7 : 8;
      for (let k = 0; k < duration * 60; k++) {
        const at = k / 60, time = at + (trim ? 8 : 0);
        const e = { id, task, at, duration, speed: 0, seat: false,
          facing: plants.root.rotation.y, z: plants.root.position.z,
          x: plants.root.position.x + Math.sign(plants.root.position.x) * (child ? 0.168 : 0.039) };
        const handle = plants.update(time, e, child);
        moveNeighbour(body, e, 1 / 60, time, !time, handle);
        if (at >= 1 && at <= duration - 1) {
          const hand = trim ? body.left : body.right;
          hand.vis.localToWorld(fistAxisLocal(hand, 0.016 / j.root.scale.x, point));
          const gap = point.distanceTo(handle.getWorldPosition(origin));
          grips.set(task, Math.max(grips.get(task) ?? 0, gap));
        }
        for (const side of [0, 1]) {
          (side ? j.handR : j.handL).getWorldPosition(point);
          const d = point.distanceTo(last[side]);
          if (time && d > jump) {
            jump = d;
            worst = task + '@' + at.toFixed(2);
          }
          last[side].copy(point);
        }
      }
    }
    plants.root.removeFromParent();
    if (grips.size !== 9 || bites !== 3 || !Number.isFinite(jump + pencil + slide + radius + mouth
      + puncture)) throw new Error('Missing grip samples for ' + id);
    if (puncture > 0.0025 || puncture < -0.012 || drawn < 0.085 || !(cloth >= 0 && cloth < 0.06))
      failures.push(id + ' stitch ' + metric(puncture) + ' draw ' + metric(drawn) + ' cloth ' + metric(cloth));
    rows.push(id + ' mm ' + [...grips].map(([key, value]) => key + ' ' + metric(value)).join(', ') +
      ', note ' + metric(paper) + ', tip ' + metric(pencil) + ', lip ' + metric(mouth) + ', stir radius '
        + metric(radius) +
      ', cloth clearance ' + metric(cloth) + ', parcel step ' + metric(slide) + ', wrist ' + metric(jump) + ' '
        + worst + ', snack bend ' + bend.toFixed(1) + '@' + bentAt.toFixed(2)
        + ', lift ' + firstLift.toFixed(1) + ', eating ' + mouthBend.toFixed(1));
    if (!(bend < 46)) failures.push(id + ' biscuit wrist');
    rows.push(id + ' hands above wood mm ' + metric(palmSink) + ' at ' + worstPalm + ', brace ' + metric(palmGap));
    if (!(palmSink > -0.002 && palmGap < 0.003 && palmGap >= palmSink)) failures.push(id + ' kitchen hand');
    if (counter > 0) failures.push(id + ' fingers through counter ' + metric(counter) + ' mm ' + counterAt);
    if (jump > 0.055 || !(paper < 0.003) || pencil > 0.003 || mouth > 0.003 || radius >= 0.114 || slide > 0.025 ||
      [...grips.values()].some(d => !(d < 0.003))) failures.push(id);
    total += frames + 15 * 60;
    j.root.removeFromParent();
  }
  samples.sort((a, b) => a - b);
  rows.push(total + ' frames. CPU ms/pose across 60-frame batches, median '
    + samples[Math.floor(samples.length / 2)].toFixed(3)
    + ', p95 ' + samples[Math.floor(samples.length * 0.95)].toFixed(3));
  if (failures.length) throw new Error(rows.join('\n') + '\n' + [...new Set(failures)].join(', '));
  return { steps: [{ step: 'grips', at: 0 }], pose() {}, read: () => rows };
}
