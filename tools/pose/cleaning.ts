// A palm can reach the right height and miss the cloth altogether. Read
// skinned vertices over the cloth, and watch it while the arm is away.
import { Vec3, type World } from '../../src/engine/api/index.ts';
import { HOMES } from '../../src/data/neighbours';
import { makeNeighbour } from '../../src/world/neighbourModel';
import { moveNeighbour } from '../../src/world/neighbourMotion';
import { WORK_STEP } from '../../src/world/neighbourDay';
import { CLOTH_H, CLOTH_REACH, clothCues } from '../../src/world/clothStroke';

const mm = (v: number) => (1000 * v).toFixed(1);
/** Read each resident's skinned contact with the folded cloth and both table edges. */
export async function cleaningStudy(scene: World, from: string) {
  const rows: string[] = [], failures: string[] = [];
  const p = new Vec3(), prev = new Vec3(), pen = new Vec3();
  for (const pair of Object.values(HOMES)) for (const id of pair) {
    if (from && !['walk', 'wipe', 'scrub', id].includes(from)) continue;
    const body = await makeNeighbour(id), root = body.j.root;
    scene.add(root);
    const scale = root.scale.x, child = scale < 0.8, fruit = id === 'orrin' || id === 'lark';
    for (const task of ['scrub', 'wipe'] as const) {
      if ((from === 'wipe' || from === 'scrub') && task !== from) continue;
      const duration = task === 'scrub' ? 9 : 5;
      const beats: number[] = [];
      const near = task === 'scrub' ? (child ? 0.315 : 0.415) : 0.425 - (child ? 0.09 : fruit ? 0 : WORK_STEP);
      let sink = Infinity, gap = -Infinity, touch = 0, drift = 0, travel = 0, table = Infinity;
      let worst = 0, deep = '', brace = '';
      for (let k = 0; k <= duration * 60; k++) {
        const at = k / 60;
        clothCues((k - 1) / 60, at, duration, task === 'scrub', t => beats.push(t));
        const e = { id, task, at, duration, x: 0, z: 0, facing: 0, speed: 0, seat: false } as const;
        moveNeighbour(body, e, 1 / 60, at, k === 0);
        const rag = body.rag;
        if (!rag.visible) throw new Error(id + ' missing cloth');
        rag.getWorldPosition(pen);
        const end = Math.min(at, duration - at);
        if (k && end < CLOTH_REACH - 1 / 60) drift += pen.distanceTo(prev);
        if (k && end > 1) travel += pen.distanceTo(prev);
        prev.copy(pen);
        if (k % 6 && end > 1) continue;
        for (const h of [body.left, body.right]) {
          const skin = h.bareSkin ?? h.skin;
          skin.skeleton!.bones.forEach(b => b.updateWorldMatrix(true, false));
          skin.updateWorldMatrix(true, false);
          let nearest = Infinity;
          for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
            skin.getVertexPosition(i, p).applyMatrix4(skin.matrixWorld);
            if (p.z > near && p.y - 0.835 < table) {
              table = p.y - 0.835;
              brace = (h === body.left ? 'L' : 'R') + at.toFixed(2);
            }
            if (h === body.right && Math.abs(p.x - pen.x) < 0.065 * scale && Math.abs(p.z - pen.z) < 0.052 * scale)
              nearest = Math.min(nearest, p.y - pen.y - CLOTH_H / 2 * scale * rag.scale.y);
          }
          if (h === body.left) continue;
          if (nearest < sink) {
            sink = nearest;
            h.vis.getWorldPosition(p).sub(pen);
            deep = at.toFixed(2) + ' wrist ' + [p.x, p.y, p.z].map(mm).join('/');
          }
          if (end > 1) {
            touch++;
            if (nearest > gap) {
              gap = nearest;
              worst = at;
            }
          }
        }
      }
      rows.push(id + ' ' + task + ' lift ' + mm(gap) + ' at ' + worst.toFixed(2) + ' sink ' + mm(sink)
        + ' at ' + deep + ' wood ' + mm(table) + ' ' + brace + ' unattended ' + mm(drift) + ' stroke ' + mm(travel));
      if (beats.length !== (task === 'scrub' ? 16 : 4)
          || beats.some(t => t <= CLOTH_REACH || t > duration - CLOTH_REACH)) failures.push(id + ' rubbing');
      if (!(touch > 20 && gap < 0.002 && sink > -0.002 && drift < 0.001 && travel > 0.2 && table > -0.002))
        failures.push(id + ' ' + task);
    }
    root.removeFromParent();
  }
  if (!rows.length || failures.length) throw new Error(rows.join('\n') + '\nCheck ' + failures.join(', '));
  return { steps: [{ step: 'cleaning', at: 0 }], pose() {}, read: () => rows };
}
