// Follow the carrier's hands and both pails in the isolated workshop and the ward.
import { PLACES } from '../../src/data/castle';
import { COURT } from '../../src/data/castlePlan';
import { type Mesh, type Node, Vec3 } from '../../src/engine/api/index.ts';
import { SPOUT } from '../../src/world/castle/pailWater';

// Read the middle of a drawn ring, excluding its duplicated seam.
function streamPoint(mesh: Mesh, row: number, to: Vec3) {
  const p = mesh.geometry.attributes.position;
  to.set(0, 0, 0);
  for (let v = row * 8; v < row * 8 + 7; v++) {
    to.x += p.getX(v);
    to.y += p.getY(v);
    to.z += p.getZ(v);
  }
  return mesh.localToWorld(to.multiplyScalar(1 / 7));
}

export function waterRound(actor: Node) {
  const beam = actor.getObjectByName('yoke beam')!;
  const fists: Node[] = [], pails: Node[] = [], jets: Mesh[] = [];
  actor.traverse(n => {
    if (n.name === 'yoke fist') fists.push(n);
    if (n.name === 'bucket water') pails.push(n);
    if (n.name === 'well stream') jets.push(n as Mesh);
  });
  if (!beam || fists.length !== 2 || pails.length !== 2 || jets.length !== 2) throw Error('Incomplete yoke');
  const at = new Vec3();
  const sites = pails.map(() => [0, 1].map(() => ({
    lo: new Vec3(10, 10, 10), hi: new Vec3(-10, -10, -10), frames: 0,
  })));
  let miss = 0, poses = 0;
  const last = new Vec3(), lip = new Vec3(), centre = new Vec3();
  let source = 0, outer = 0, bail = Infinity, surface = 0, dry = 0;
  const rising = [0, 0], previous = [0.016, 0.016];
  function sample() {
    for (const fist of fists) {
      beam.worldToLocal(fist.getWorldPosition(at));
      miss = Math.max(miss, Math.hypot(at.y, at.z));
    }
    poses++;
    pails.forEach((water, i) => {
      const jet = jets[i], bucket = water.parent!;
      const fills = water.position.y > previous[i] + 0.0001;
      previous[i] = water.position.y;
      if (!fills) return;
      if (!jet.visible) { dry++; return; }
      rising[i]++;
      streamPoint(jet, 0, last);
      // The tail is already in free fall during the last part of filling.
      if (actor.userData.phase < 0.73) source = Math.max(source, last.distanceTo(lip.set(PLACES.well.x + SPOUT.x, COURT + SPOUT.y,
        PLACES.well.z + (i ? 1 : -1) * SPOUT.z)));
      bucket.worldToLocal(last);
      for (let row = 1; row <= 12; row++) {
        bucket.worldToLocal(streamPoint(jet, row, at));
        if (at.y <= 0.27 && last.y > 0.27) {
          lip.copy(last).lerp(at, (last.y - 0.27) / (last.y - at.y));
          outer = Math.max(outer, Math.hypot(lip.x, lip.z));
        }
        if (at.y > 0.27) bail = Math.min(bail, Math.hypot(Math.hypot(at.x, at.y - 0.285) - 0.157, at.z));
        last.copy(at);
      }
      bucket.worldToLocal(water.getWorldPosition(centre));
      surface = Math.max(surface, Math.abs(centre.y - at.y));
    });
    const { action, phase } = actor.userData;
    if (action !== 'lift' && action !== 'tip' || phase < 0.1 || phase > 0.7) return;
    pails.forEach((water, i) => {
      const site = action === 'lift' ? 0 : 1;
      const point = site === 0 ? PLACES.well : PLACES.cauldron;
      water.parent!.localToWorld(at.set(0, 0.27, 0));
      at.x -= point.x;
      at.y -= COURT;
      at.z -= point.z;
      const { lo, hi } = sites[i][site];
      lo.set(Math.min(lo.x, at.x), Math.min(lo.y, at.y), Math.min(lo.z, at.z));
      hi.set(Math.max(hi.x, at.x), Math.max(hi.y, at.y), Math.max(hi.z, at.z));
      sites[i][site].frames++;
    });
  }
  function report(measured: string[], faults: string[]) {
    const show = (p: Vec3) => [p.x,p.y,p.z].map(v => v.toFixed(3)).join('/');
    measured.push('Yoke grip ' + miss.toFixed(4) + ' over ' + poses);
    measured.push('Yoke fills ' + rising + ' source ' + source.toFixed(3) + ' rim ' + outer.toFixed(3)
      + ' bail ' + bail.toFixed(3) + ' surface ' + surface.toFixed(3) + ' dry ' + dry);
    if (dry || rising.some(n => n < 30) || source > 0.003 || outer > 0.123 || bail < 0.03 || surface > 0.006)
      faults.push('Pail filled without water passing through its opening');
    if (!poses || !(miss < 0.012)) faults.push('Lost grip on yoke');
    for (const [i, pair] of sites.entries()) for (const [j, site] of pair.entries()) {
      measured.push('Yoke ' + i + ' at ' + j + ' ' + show(site.lo) + ' to ' + show(site.hi));
      if (!site.frames) faults.push('Incomplete pail route');
    }
  }
  return { sample, report };
}
