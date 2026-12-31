// Measure the thumb, index and middle pads around the pen shaft in the pen's own frame.
import { Vec3, type Mesh, type Node } from '../../src/engine/api/index.ts';
import type { Hand } from '../../src/entities/models/hands';

/** Compare newly exposed triangles to the rendered nib. The last sample
 * in a frame may be a short lift on the way to the next letter. */
export function writtenWords(ink: Mesh, pen: Node) {
  const point = new Vec3(), end = new Vec3();
  // The keep pre-roll can end in the middle of a letter.
  let previous = ink.geometry.drawRange.count, marks = 0, gap = 0, bad = 0, turned = 0, dry = 0, full = 0;
  const start = new Vec3(), stroke = new Vec3(), delta = new Vec3();
  pen.localToWorld(start.set(0, 0.16, 0));
  let pathGap = 0;
  let worst = '';
  const { geometry } = ink;
  const { position } = geometry.attributes;
  if (geometry.index || position.count % 6) throw Error('Ink strokes must retain their ordered triangles');
  return {
    sample(action: string, phase: number) {
      const { count } = geometry.drawRange;
      if (ink.geometry !== geometry || count > position.count || count % 6) bad++;
      if (count > previous) {
        if (action !== 'write' || !ink.visible || !pen.visible) bad++;
        // The last two vertices of the first triangle straddle the new stroke end.
        end.fromBufferAttribute(position, count - 5).lerp(point.fromBufferAttribute(position, count - 4), 0.5);
        ink.localToWorld(end);
        pen.localToWorld(point.set(0, 0.16, 0));
        // The last mark may precede an uninked part of this very step.
        // Compare its end with the path between the two actual nib positions.
        stroke.subVectors(point, start);
        const along = delta.subVectors(end, start).dot(stroke) / (stroke.lengthSq() || 1);
        pathGap = Math.max(pathGap, delta.addScaledVector(stroke, -Math.max(0, Math.min(1, along))).length());
        if (gap < point.distanceTo(end)) {
          gap = point.distanceTo(end);
          worst = phase.toFixed(4) + ' step ' + (count - previous) / 6 + ' delta ' +
            [point.x - end.x, point.y - end.y, point.z - end.z].map(v => v.toFixed(4)).join(',');
        }
        marks++;
      }
      if (count < previous && (action !== 'turnPage' || ink.visible || count)) bad++;
      if (count && action === 'turnPage' && phase > 0.27 && phase < 0.46) {
        if (ink.visible && ink.rotation.z > 0) turned++;
        else bad++;
      }
      if (count && count === position.count && action !== 'write' && action !== 'turnPage') {
        if (ink.visible) full++;
        else bad++;
      }
      if (action === 'write' && phase > 0.44 && phase < 0.56) {
        if (previous === count && count > 0 && ink.visible) dry++;
        else bad++;
      }
      pen.localToWorld(start.set(0, 0.16, 0));
      previous = count;
    },
    report(measured: string[], faults: string[], hz = 30) {
      measured.push(`Written words ${ink.userData.lines.join(' / ')}: ${marks} strokes, gap ${gap.toFixed(
        4)} m at ${worst}, dry ${dry}, complete ${full}, turn ${turned}, errors ${bad}`);
      // A dry lift may have crossed part of a letter space by the end of
      // this frame. Cap that travel at 27 cm/s and keep ink contact absolute.
      measured.push(`Last ink to nib path ${pathGap.toFixed(4)} m`);
      if (marks < 60 || pathGap > 0.009 || gap * hz > 0.27 || dry < 5 || full < 5 || !turned
        || bad) faults.push('Ink detached from nib or page');
    },
  };
}

/** Measure contact between the writing fingers and the quill. */
export function writingGrip(writer: Node, pen: Node) {
  const hand: Hand = writer.userData.motionRig.hands.R;
  const fingers = [hand.thumb, hand.f[0], hand.f[1]];
  const point = new Vec3(), last = new Vec3(), scale = new Vec3();
  let frames = 0, gap = 0, where = '', step = 0, when = '', count = 0;
  return {
    sample(held: boolean) {
      const { action, phase } = writer.userData;
      pen.localToWorld(point.set(0, -0.27, 0));
      const move = point.distanceTo(last);
      if (frames++ && move > step) {
        step = move;
        when = action + '@' + phase.toFixed(3);
      }
      last.copy(point);
      if (!held) return;
      count++;
      for (const [i, finger] of fingers.entries()) {
        const joint = finger.j[2];
        pen.worldToLocal(joint.localToWorld(point.set(0, -finger.len[2], 0)));
        const error = Math.abs(Math.hypot(point.x, point.z) - finger.r
          * scale.setFromMatrixScale(joint.matrixWorld).x / pen.scale.x - 0.003);
        const miss = Math.max(error, 0.045 - point.y, point.y - 0.12);
        if (miss > gap) {
          gap = miss;
          where = ['thumb', 'index', 'middle'][i] + ' ' + action + '@' + phase.toFixed(3);
        }
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Quill tripod ${count} frames, pad error ${gap.toFixed(4)} at ${where}, feather step ${
        step.toFixed(3)} at ${when}`);
      if (count < 90 || gap > 0.004 || !isFinite(gap)) faults.push('Loose quill grip');
      if (['castle castellan', 'castle quartermaster'].includes(writer.name) && step > 0.055)
        faults.push('Quill jumped during pickup or return');
    },
  };
}
