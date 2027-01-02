import { Mat4, type Node, type SkinnedMesh, Vec3 } from '../../src/engine/api/index.ts';
import { LEAD_LENGTH } from '../../src/world/castle/freightDriver';

/** Sample the full length of every span, including the tail below the fist,
 * in board coordinates. Subtract the rope radius and half a sample step. */
export function leadClearance(group: Node) {
  const face = group.getObjectByName('receipt board')!;
  const coat = group.getObjectByName('provisions drover')!.getObjectByName('castle cloth') as SkinnedMesh;
  const { position } = coat.geometry.attributes;
  const front = [...new Set(coat.geometry.index!.array)].filter(i =>
    position.getZ(i) > 0 && position.getY(i) > 0.36 && position.getY(i) < 0.99 && position.getX(i) < 0.08);
  let closest = Infinity, when = 0, at = '';
  const rope: Node[] = [];
  group.traverse(p => {
    if (['halter lead', 'drover grip', 'lead end', 'lead stopper', 'hitch loop'].includes(p.name)) rope.push(p);
  });
  const p = new Vec3(), inverse = new Mat4(), matrix = new Mat4();
  let count = 0, error = 0, tail = Infinity;
  const gaps = new Map<string, { gap: number; at: number; part: string }>();
  function sample(t: number) {
    if (!face.parent!.visible) return;
    count++;
    face.updateWorldMatrix(true, false);
    inverse.copy(face.matrixWorld).invert();
    // The right knee can lift the tunic straight through the writing.
    if (t < 52 || t > 326) {
      coat.updateWorldMatrix(true, false);
      matrix.multiplyMatrices(inverse, coat.matrixWorld);
      const pose = coat.poser();
      for (const i of front) {
        pose(i, p).applyMatrix4(matrix);
        if (Math.abs(p.x) > 0.14 || Math.abs(p.z) > 0.15 || -p.y >= closest) continue;
        closest = -p.y;
        when = t;
        at = [p.x, p.z, position.getX(i), position.getY(i), position.getZ(i)].map(x => x.toFixed(3)).join(',');
      }
    }
    const key = t < 50.75 ? 'road' : t < 53 ? 'tie' : t < 305 ? 'give' : t < 324 ? 'return' : t < 328 ? 'free' : 'home';
    let length = 0;
    for (const link of rope) {
      const loop = link.name === 'hitch loop', ball = link.name === 'lead stopper';
      if (!loop && !ball) length += link.scale.y - 0.002;
      if (link.name === 'lead end') tail = Math.min(tail, link.scale.y - 0.002);
      const n = loop ? 96 : ball ? 0 : Math.ceil(link.scale.y / 0.004);
      link.updateWorldMatrix(true, false);
      matrix.multiplyMatrices(inverse, link.matrixWorld);
      for (let i = 0; i <= n; i++) {
        const a = n ? i / n : 0.5;
        if (loop) p.set(0.046 * Math.cos(a * 6.283185), 0, 0.046 * Math.sin(a * 6.283185));
        else p.set(0, a - 0.5, 0);
        p.applyMatrix4(matrix);
        const gap = Math.hypot(Math.max(0, Math.abs(p.x) - 0.14), Math.max(0, -0.052 - p.y, p.y - 0.025),
          Math.max(0, Math.abs(p.z) - 0.15)) - (loop ? 0.011 : ball ? 0.015 : 0.013);
        if (gap < (gaps.get(key)?.gap ?? Infinity)) {
          const where = [a, p.x, p.y, p.z].map(q => q.toFixed(3)).join(',');
          gaps.set(key, { gap, at: t, part: link.name + (gap < 0.003 ? ' (' + where + ')' : '') });
        }
      }
    }
    error = Math.max(error, Math.abs(length - LEAD_LENGTH));
  }
  function report(measured: string[], faults: string[]) {
    if (rope.length !== 12 || !count || gaps.size !== 6) faults.push('Missing lead or board samples');
    measured.push(`Tunic to board ${(closest * 1000).toFixed(1)} mm at ${when.toFixed(3)} (${front.length} vertices)`);
    if (closest < 0.01) measured.push('Board x,z and cloth vertex ' + at);
    if (!Number.isFinite(closest) || closest < 0.01) faults.push('Tunic through writing board');
    measured.push(`${count} frames, length error ${error.toFixed(5)} m, free end ≥ ${tail.toFixed(3)} m`);
    if (!(error < 0.001 && tail > 0.1)) faults.push('Lead stretched or stopper inside grip');
    for (const [phase, hit] of gaps) {
      measured.push(`${phase} ${hit.part} to board ${(hit.gap * 1000).toFixed(1)} mm at ${hit.at.toFixed(3)}`);
      if (hit.gap < 0.003) faults.push('Lead across waybill during ' + phase);
    }
  }
  return { sample, report };
}
