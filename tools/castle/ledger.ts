import { INSIDE } from '../../src/data/castleKeep';
import { Raycaster, Vec3, type Mesh, type Node } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';
import { writingGrip, writtenWords } from './quill';

/** Follow the nib against the page triangles, including a return to the next line. */
export function ledger(desk: Node, pen: Node, paper: Node, book: Mesh, ink: Mesh) {
  const words = writtenWords(ink, pen);
  const tripod = writingGrip(desk, pen);
  const at = new Vec3(), down = new Vec3(0, -1, 0), ray = new Raycaster();
  let low = Infinity, high = -Infinity, written = 0, touched = 0, lift = 0;
  let dipped = 0, first = Infinity, second = Infinity, inkHeight = Infinity;
  const leaf = desk.getObjectByName('turning leaf')! as Mesh;
  const vertices = leaf.geometry.attributes.position;
  let corner = -1;
  for (let i = 0; i < vertices.count; i++) {
    if (Math.abs(vertices.getX(i) - 0.15) < 0.001 && vertices.getZ(i) < -0.209) corner = i;
  }
  if (corner < 0) throw new Error('Missing grip point along edge of leaf');
  const pinch = ['index', 'thumb'].map(digit => desk.getObjectByName('left ' + digit + ' fingertip')!);
  const edge = new Vec3(), size = new Vec3();
  let miss = 0, missedAt = '', carried = 0, pageLift = 0, start = 0, finish = 0;
  let traced = 0, smooth = 0, traceMiss = 0, smoothMiss = 0, seated = 0, height = 0;
  const middle = desk.getObjectByName('left middle fingertip')!;
  book.geometry.computeBoundingBox();
  const { min, max } = book.geometry.boundingBox!;
  let pull = 0, final = 0, through = 0, worst = '';
  const left: Node = desk.userData.motionRig.hands.L.vis;
  const hand = (desk.userData.motionRig as Body).hands.R;
  const skin = hand.bareSkin!;
  // The bookcase uprights project 0.36 m from the east wall (casework.ts).
  const frontEdge = INSIDE.x - 0.36;
  let penGap = Infinity, handGap = Infinity;
  const direction = new Vec3(), fore = new Vec3();
  let bend = 0, bentAt = '', extended = 0;
  const front = new Vec3(1, 0, 0);
  const contact = ['measure', 'shelve'].map(action => ({ action, count: 0, hit: 0, low: Infinity, high: -Infinity }));
  const last = new Vec3();
  let carriedPen = 0, step = 0, when = '', examined = 0, absent = 0;
  const wrist = desk.getObjectByName('right wrist')!;
  const arm = new Vec3(), base = new Vec3(), plume = new Vec3();
  let clearance = Infinity, nearest = '';
  function sample() {
    const { action, phase } = desk.userData;
    tripod.sample(true);
    words.sample(action, phase);
    if (action === 'measure' || action === 'shelve') {
      hand.vis.updateWorldMatrix(true, true);
      const pose = skin.poser();
      for (let k = 0; k < skin.geometry.attributes.position.count; k++) {
        handGap = Math.min(handGap, frontEdge - pose(k, at).applyMatrix4(skin.matrixWorld).x);
      }
      penGap = Math.min(penGap, frontEdge - pen.localToWorld(at.set(0, 0.16, 0)).x - 0.003,
        frontEdge - pen.localToWorld(at.set(0.052, -0.27, 0)).x - 0.017);
      left.getWorldPosition(edge);
      direction.copy(down).transformDirection(left.matrixWorld);
      fore.subVectors(edge, left.parent!.parent!.getWorldPosition(base));
      const angle = fore.angleTo(direction) * 180 / Math.PI;
      if (angle > bend) {
        bend = angle;
        bentAt = action + '@' + phase.toFixed(3);
      }
      if (direction.y > 0 && direction.x > 0.8) extended++;
      pull = Math.max(pull, -book.position.x);
      final = book.position.x;
      for (const finger of [pinch[0], middle]) {
        book.worldToLocal(finger.localToWorld(at.set(0, -finger.userData.length, 0)));
        const depth = Math.min(at.x - min.x, max.y - at.y, at.z - min.z, max.z - at.z, at.y - min.y, max.x - at.x);
        if (depth > through) {
          through = depth;
          worst = finger.name + ' ' + action + ' ' + phase.toFixed(2);
        }
      }
      const drawing = action === 'measure';
      if (drawing ? phase > 0.37 && phase < 0.79 : phase > 0.26 && phase < 0.63) {
        const stats = contact[drawing ? 0 : 1];
        stats.count++;
        const finger = drawing ? pinch[0] : middle;
        finger.localToWorld(at.set(0, -finger.userData.length, 0));
        const normal = drawing ? down : front;
        ray.set(at.addScaledVector(normal, -0.15), normal);
        const gap = (ray.intersectObject(book)[0]?.distance ?? Infinity) - 0.15 - finger.userData.radius
          * size.setFromMatrixScale(finger.matrixWorld).x;
        stats.low = Math.min(stats.low, gap);
        stats.high = Math.max(stats.high, gap);
        if (Math.abs(gap) < 0.008) stats.hit++;
      }
    }
    pen.localToWorld(at.set(0, 0.16, 0));
    if (!pen.visible) absent++;
    desk.worldToLocal(edge.copy(at));
    if (carriedPen && last.distanceTo(edge) > step) {
      step = last.distanceTo(edge);
      when = action + ' at ' + phase.toFixed(3);
    }
    if (action === 'inspect' && phase > 0.38 && phase < 0.62 && edge.y > 1.42 && edge.z > 0.27) examined++;
    last.copy(edge);
    carriedPen++;
    wrist.getWorldPosition(base);
    wrist.parent!.getWorldPosition(arm).sub(base);
    for (const point of [0.14, 0.20, 0.27]) {
      const curve = point === 0.14 ? 0.012 : point === 0.20 ? 0.028 : 0.052;
      pen.localToWorld(plume.set(curve, -point, 0)).sub(base);
      const along = Math.min(1, Math.max(0, plume.dot(arm) / arm.lengthSq()));
      const distance = plume.addScaledVector(arm, -along).length();
      if (distance < clearance) {
        clearance = distance;
        nearest = action + ' at ' + phase.toFixed(3) + ', ' + point;
      }
    }
    if (action === 'write') {
      ray.set(at.addScaledVector(down, -0.1), down);
      const gap = (ray.intersectObject(paper)[0]?.distance ?? Infinity) - 0.1;
      if (phase > 0.45 && phase < 0.55) lift = Math.max(lift, gap);
      if ((phase > 0.1 && phase < 0.41) || (phase > 0.6 && phase < 0.91)) {
        written++;
        if (Math.abs(gap) < 0.004 && pen.visible) touched++;
        low = Math.min(low, gap);
        high = Math.max(high, gap);
        if (phase < 0.5) first = Math.min(first, at.z);
        else second = Math.min(second, at.z);
      }
    }
    if (action === 'dip' && Math.hypot(at.x - 11.77, at.z - 6.69) < 0.021) {
      inkHeight = Math.min(inkHeight, at.y);
      if (at.y <= 0.964 && at.y > 0.943) dipped++;
    }
    if (action === 'turnPage' && phase >= 0.23 && phase <= 0.77 && leaf.visible) {
      carried++;
      leaf.localToWorld(edge.set(vertices.getX(corner), vertices.getY(corner), vertices.getZ(corner)));
      if (phase < 0.25) start = edge.x;
      if (phase > 0.75) finish = edge.x;
      pageLift = Math.max(pageLift, edge.y);
      for (const finger of pinch) {
        finger.localToWorld(at.set(0, -finger.userData.length, 0));
        const error = Math.abs(at.distanceTo(edge) - finger.userData.radius
          * size.setFromMatrixScale(finger.matrixWorld).x);
        if (error > miss) {
          miss = error;
          missedAt = finger.name + ' at ' + phase.toFixed(2);
        }
      }
    }
    if (action === 'turnPage' && (phase < 0.2 || phase > 0.8) && leaf.visible) {
      // Cast just inside the last triangle, avoiding roundoff on its boundary.
      leaf.localToWorld(edge.set(vertices.getX(corner), vertices.getY(corner), vertices.getZ(corner) + 0.002));
      ray.set(edge.addScaledVector(down, -0.1), down);
      height = Math.max(height, Math.abs((ray.intersectObject(paper)[0]?.distance ?? Infinity) - 0.1));
      seated++;
    }
    if (action === 'trace' || action === 'smooth') {
      const tip = action === 'trace' ? pinch[0] : middle;
      tip.localToWorld(at.set(0, -tip.userData.length, 0));
      ray.set(at.addScaledVector(down, -0.1), down);
      const gap = Math.abs((ray.intersectObject(paper)[0]?.distance ?? Infinity) - 0.1 - tip.userData.radius
        * size.setFromMatrixScale(tip.matrixWorld).x);
      if (action === 'trace') {
        traced++;
        traceMiss = Math.max(traceMiss, gap);
      } else {
        smooth++;
        smoothMiss = Math.max(smoothMiss, gap);
      }
    }
  }
  function report(measured: string[], faults: string[], hz = 30) {
    tripod.report(measured, faults);
    words.report(measured, faults, hz);
    measured.push(`Ledger nib ${touched}/${written}, gap ${low.toFixed(3)} to ${high.toFixed(3)}, lift ${
      lift.toFixed(3)}, lines ${(second - first).toFixed(3)}, dip ${dipped} at ${inkHeight.toFixed(3)}`);
    if (written < 80 || written !== touched || lift < 0.018 || !Number.isFinite(lift) || second - first < 0.012
      || dipped < 10) faults.push('Nib missed line or ink');
    measured.push(`Ledger page ${carried} frames, ${start.toFixed(3)} to ${finish.toFixed(3)}, high ${
      pageLift.toFixed(3)}, miss ${miss.toFixed(3)} ${missedAt}`);
    if (carried < 60 || start < 11.53 || finish < 11.2 || finish > 11.27 || pageLift < 1.049
      || miss > 0.01) faults.push('Page slipped from left hand');
    measured.push(`Ledger flat ${seated} gap ${height.toFixed(3)}, smooth ${smooth} gap ${smoothMiss.toFixed(
      3)}, trace ${traced} gap ${traceMiss.toFixed(3)}`);
    if (seated / hz < 50 / 30 || height > 0.004 || traced / hz < 4 || smooth / hz < 4 || smoothMiss > 0.007
      || traceMiss > 0.007) faults.push('Page not flat against hand or book');
    measured.push(`Ledger pen hidden ${absent}, nib lifted ${examined}, largest step ${step.toFixed(3)} ${when}`);
    if (absent || examined < 20 || step > 0.12) faults.push('Quill lost on way to window');
    measured.push(`Ledger feather clearance ${clearance.toFixed(3)} ${nearest}`);
    if (!Number.isFinite(clearance) || clearance < 0.077) faults.push('Quill intersects sleeve');
    measured.push(`Ledger volume travel ${pull.toFixed(3)}, penetration ${through.toFixed(3)} ${worst}`);
    measured.push(`Shelf wrist ${bend.toFixed(1)}° at ${bentAt}, ${extended} reaching`);
    measured.push(`Shelf clearance, pen ${penGap.toFixed(4)} m, right hand ${handGap.toFixed(4)} m`);
    if (!(penGap > 0.002 && handGap > 0.002)) faults.push('Writing hand intersects the shelf');
    if (!(bend < 60 && extended > 0)) faults.push('Unnatural wrist at the shelf');
    if (pull < 0.061 || through > 0.002 || Math.abs(final) > 0.001) faults.push('Volume missed the hand or stayed out');
    for (const { action, count, hit, low, high } of contact) {
      measured.push(`Ledger ${action} ${hit}/${count}, gap ${low.toFixed(3)} to ${high.toFixed(3)}`);
      if (count < 20 || hit !== count) faults.push('Volume lost fingertip during ' + action);
    }
  }
  return { sample, report };
}
