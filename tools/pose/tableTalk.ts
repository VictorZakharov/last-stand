// Run the village arms at the real long table. Exercise the full gestures first, then the sip,
// settling onto the bench and getting up. Use both skinned hands, including all ten fingertips.
import { LitMaterial, Mesh, SkinnedMesh, Vec3 } from '../../src/engine/api/index.ts';
import * as shapes from '../../src/engine/api/shapes/index.ts';
import { part } from '../../src/entities/models/rig';
import { drawnSkin, type Hand } from '../../src/entities/models/hands';
import { TABLES } from '../../src/data/tavern';
import { conversations, SUPPER_SECONDS, TO_BENCH } from '../../src/data/farmConversation';
import { supperAt } from '../../src/data/farmSupper';
import type { FarmBody } from '../../src/entities/models/farmWorker';
import { placeVertices } from '../lab/page/geometry';
import { PLAIN, wristOf } from '../../src/entities/models/build';

// The farm workers have a separate skinned forearm. Keep this check local
// now that the keeper uses one continuous skin for his arm and hand.
const MAX_WRIST_GAP_MM = 1.5;

/** How far his forearm's skin is from his hand's own section where they meet (mm), each as it's drawn. */
class Rim {
  private readonly at: number[] = [];

  constructor(private readonly skin: SkinnedMesh, private readonly hand: Hand) {
    const place = skin.geometry.attributes.position;
    let lowest = Infinity;
    const heights = Array.from({ length: place.count }, (_, i) => place.getY(i));
    // (the ring at the wrist itself: the lowest whose radius is the section's, the heel's below it drawn in)
    const [half, deep] = wristOf(PLAIN, hand.vis.scale.x);
    const onSection = (i: number) => Math.abs(Math.hypot(place.getX(i) / half, place.getZ(i) / deep) - 1) < 0.02;
    heights.forEach((y, i) => { if (onSection(i)) lowest = Math.min(lowest, y); });
    heights.forEach((y, i) => { if (onSection(i) && y - lowest < 1e-4) this.at.push(i); });
    if (this.at.length < 8) throw new Error('tableTalk: no ring of his forearm lies on his hand\'s section');
  }

  apart(): number {
    const { skin, hand, at } = this;
    const [half, deep] = wristOf(PLAIN, hand.vis.scale.x);
    skin.skeleton!.bones.forEach((bone) => bone.updateWorldMatrix(true, false));
    hand.vis.updateWorldMatrix(true, false);
    let most = 0;
    for (const i of at) {
      const point = skin.applyBoneTransform(i, new Vec3().fromBufferAttribute(skin.geometry.attributes.position, i));
      const local = hand.vis.worldToLocal(skin.localToWorld(point)).multiplyScalar(hand.vis.scale.x);
      const round = Math.atan2(local.x / half, local.z / deep);
      const own = new Vec3(Math.sin(round) * half, 0, Math.cos(round) * deep);
      most = Math.max(most, Math.hypot(local.x - own.x, local.z - own.z));
    }
    return most * 1000;
  }
}

/** Pose the seated worker through a conversation at the table. */
export function tableStudy(body: FarmBody) {
  const j = body.joints, root = body.root, sc = root.scale.x;
  const id = root.name === 'marketGardener' ? 'marketGardener' : 'stockman';
  const table = TABLES.longTable, wood = new LitMaterial({ color: 0x865835 });
  const board = part(shapes.box(1.4, 0.06, 2 * table.hx / sc), wood, root, 0, table.top / sc - 0.03, 0);
  part(shapes.box(1.4, 0.064, 0.32), wood, root, 0, 0.42 / sc, 0);
  const weight = (x: number) => {
    const k = Math.max(0, Math.min(1, x));
    return k * k * (3 - 2 * k);
  };
  const minima = { left: Infinity, right: Infinity, forearm: Infinity }, when = { left: 0, right: 0, forearm: 0 };
  const rest = { left: 0, right: 0 }, worst = { left: 0, right: 0 }, peak = { left: 0, right: 0 };
  const fore = new Vec3(), palm = new Vec3();
  let parted = 0;
  function check(hand: Hand, side: 'left' | 'right') {
    const skin = drawnSkin(hand);
    const elbow = side === 'left' ? j.elbowL : j.elbowR;
    const arm = [...elbow.children, ...hand.vis.parent!.children].filter((node): node is Mesh => node instanceof Mesh);
    const sleeve = arm.find(node => node instanceof SkinnedMesh);
    if (!(sleeve instanceof SkinnedMesh)) throw new Error('No skinned forearm to check');
    const rim = new Rim(sleeve, hand);
    const parts = [skin, ...arm].map(mesh => ({ mesh,
      points: new Float32Array(3 * mesh.geometry.attributes.position.count) }));
    return (t: number, edge: number) => {
      elbow.updateWorldMatrix(true, true);
      fore.set(0, -1, 0).transformDirection(elbow.matrixWorld);
      palm.set(0, -1, 0).transformDirection(hand.vis.matrixWorld);
      const bend = fore.angleTo(palm) * 180 / Math.PI;
      if (t === 0) rest[side] = bend;
      if (bend > worst[side]) {
        worst[side] = bend;
        peak[side] = t;
      }
      skin.bindInverseNow();
      sleeve.bindInverseNow();
      parted = Math.max(parted, rim.apart());
      for (const { mesh, points } of parts) {
        const name = mesh === skin ? side : 'forearm';
        placeVertices(mesh, points);
        for (let i = 0; i < points.length; i += 3) {
          if (points[i + 2] < edge) continue;
          const y = points[i + 1] - table.top;
          if (y < minima[name]) {
            minima[name] = y;
            when[name] = t;
          }
        }
      }
    };
  }
  const left = check(body.left, 'left'), right = check(body.cup.right, 'right');
  const offset = id === 'stockman' ? 5.5 : 0;
  return {
    cup: body.cup.mug,
    focus: new Vec3(0, 1.01, 0.19),
    steps: [{ at: 0, step: 'hear' }, { at: 1, step: 'measure' }, { at: 3, step: 'indicate' },
      { at: 4.6, step: 'listen' }, { at: 5.8, step: 'laugh' }, { at: 7.4, step: 'shrug' },
      { at: 9, step: 'drink' }, { at: 14, step: 'sit' }, { at: 18, step: 'rise' }, { at: 22, step: 'other hand' }],
    pose(t: number) {
      const seconds = t < 9 || t >= 22 ? 34.99 : t < 14 ? TO_BENCH + conversations[0][id][0] + t - 9
        : t < 18 ? 25.4 + offset + t - 14 : SUPPER_SECONDS - (id === 'stockman' ? 0 : 5.5) - 24 + (t - 18) * 0.89;
      const v = supperAt(id, seconds, SUPPER_SECONDS)!;
      if (t < 9 || t >= 22) {
        const at = t < 9 ? t : t - 22;
        const wave = (a: number, b: number, c: number,
          d: number) => weight((at - a) / (b - a)) - weight((at - c) / (d - c));
        v.wide = wave(0.66, 1.48, 2, 2.79);
        v.point = wave(2.54, 3.03, 3.43, 4.28);
        v.lean = wave(4.07, 4.83, 5.1, 5.56);
        v.laugh = wave(5.35, 5.87, 6.35, 6.99);
        v.shrug = wave(7.04, 7.62, 8.02, 8.83);
        v.nod = wave(0, 0.31, 0.36, 0.75) + wave(4.68, 4.88, 4.96, 5.3);
        v.say = Math.max(v.wide, v.point, v.laugh, v.shrug);
        v.side = t < 9 ? 1 : -1;
        v.shy = wave(9, 9.41, 9.8, 10.4);
        v.stress = wave(10.6, 11, 11.24, 11.77);
        v.age = t;
      }
      const across = Math.abs(v.at[0] - table.x);
      board.position.z = across / sc;
      body.pose(1 / 60, t, 0, 'talk', 0, t === 0, v);
      body.hat.visible = false;
      left(t, across - table.hx);
      right(t, across - table.hx);
    },
    read() {
      const report = (['left', 'right', 'forearm'] as const).map(side =>
        side + ' clearance ' + (1000 * minima[side]).toFixed(1) + ' mm at ' + when[side].toFixed(2) + ' s');
      if (Object.values(minima).some(m => !Number.isFinite(m) || m < -0.001)) throw new Error(report.join(', '));
      for (const side of ['left', 'right'] as const)
        report.push(side + ' wrist bend at rest ' + rest[side].toFixed(1) + ' deg, peak ' + worst[side].toFixed(1)
          + ' deg at ' + peak[side].toFixed(2) + ' s');
      report.push('wrist seam ' + parted.toFixed(2) + ' mm');
      if (!Number.isFinite(parted) || parted > MAX_WRIST_GAP_MM || Math.max(rest.left, rest.right) > 18)
        throw new Error(report.join(', '));
      return report;
    },
  };
}
