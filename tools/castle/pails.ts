// Follow the carrier's hands and both pails in the isolated workshop and the ward.
import { PLACES } from '../../src/data/castle';
import { COURT } from '../../src/data/castlePlan';
import { type Node, Vec3 } from '../../src/engine/api/index.ts';

export function waterRound(actor: Node) {
  const beam = actor.getObjectByName('yoke beam')!;
  const fists: Node[] = [], pails: Node[] = [];
  actor.traverse(n => {
    if (n.name === 'yoke fist') fists.push(n);
    if (n.name === 'bucket water') pails.push(n);
  });
  if (!beam || fists.length !== 2 || pails.length !== 2) throw Error('Incomplete yoke');
  const at = new Vec3();
  const sites = pails.map(() => [0, 1].map(() => ({
    lo: new Vec3(10, 10, 10), hi: new Vec3(-10, -10, -10), frames: 0,
  })));
  let miss = 0, poses = 0;
  function sample() {
    for (const fist of fists) {
      beam.worldToLocal(fist.getWorldPosition(at));
      miss = Math.max(miss, Math.hypot(at.y, at.z));
    }
    poses++;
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
    if (!poses || !(miss < 0.012)) faults.push('Lost grip on yoke');
    for (const [i, pair] of sites.entries()) for (const [j, site] of pair.entries()) {
      measured.push('Yoke ' + i + ' at ' + j + ' ' + show(site.lo) + ' to ' + show(site.hi));
      if (!site.frames) faults.push('Incomplete pail route');
    }
  }
  return { sample, report };
}
