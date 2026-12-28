import { Color, type Geometry, type LitMaterial, type Mesh, Vec3 } from '../../src/engine/api/index.ts';
import type { Freight } from '../../src/world/castle/freight';
import { MERCHANTS } from '../../src/world/castle/freightOrigins';

// Read the actual garment, which is folded and shaded. A stripe of trim in
// the right shade must not stand in for the hundreds of points on a tunic.
function pointsOf(cloth: Geometry, tunic: number): number {
  const dye = new Color(tunic);
  const c = cloth.attributes.color;
  let found = 0;
  for (let i = 0; i < c.count; i++) {
    const shade = c.getX(i) / dye.r;
    if (shade < 0.1 || shade > 1.01) continue;
    if (Math.abs(c.getY(i) - shade * dye.g) + Math.abs(c.getZ(i) - shade * dye.b) < 1e-6) found++;
  }
  return found;
}

/** Seek each arrival at the same instant. Check what would draw and that
 * the hand, knot and wrist still occupy the exact recorded positions. */
export function checkMerchants(team: Freight, time: number, measured: string[], faults: string[]) {
  const { root, driver } = team;
  const cloth = (driver.root.getObjectByName('castle cloth') as Mesh).geometry;
  const animal = root.getObjectByName('donkey hide') as Mesh;
  const points = [driver.j.handL, root.getObjectByName('halter knot')!, root.getObjectByName('drover grip')!];
  const ref = points.map(p => p.getWorldPosition(new Vec3()));
  const faces = new Set<Geometry>(), coats = new Set<number>();
  let moved = 0, worst = Infinity;
  for (const [index, merchant] of MERCHANTS.entries()) {
    team.update(0, time, index);
    const head = driver.head!;
    const showing = driver.j.head.children.filter(c => c.visible && c.getObjectByName('face'));
    const necks = driver.j.neck.children.filter(c => c.name === 'neck' && c.visible);
    if (showing.length !== 1 || showing[0] !== head.group || necks.length !== 1) {
      faults.push('Missing or doubled portrait on ' + merchant.name);
    }
    faces.add(head.face.geometry);
    const coat = (animal.material as LitMaterial).color.getHex();
    coats.add(coat);
    if (coat !== merchant.hide) faults.push('Wrong donkey for ' + merchant.name);
    worst = Math.min(worst, pointsOf(cloth, merchant.tunic));
    points.forEach((point, i) => {
      moved = Math.max(moved, point.getWorldPosition(new Vec3()).distanceTo(ref[i]));
    });
  }
  team.update(0, time, 0);
  const line = faces.size + ' merchants, ' + coats.size + ' coats, ' + worst + ' tunic vertices, '
    + (1000 * moved).toFixed(3) + ' mm lead shift';
  measured.push(line);
  if (faces.size !== MERCHANTS.length || coats.size !== MERCHANTS.length || worst < 100 || moved > 1e-6) {
    faults.push(line);
  }
  if (pointsOf(cloth, MERCHANTS[1].tunic) >= 100) faults.push('Tunic check missed the wrong merchant');
}
