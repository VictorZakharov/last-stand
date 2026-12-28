// Test the actual cargo meshes while the fittings still have separate faces.
// A loop may surround a bar with no contact, even when their bounds overlap.
import { Box3, Node, Ray, Vec3, type Mesh } from '../../src/engine/api/index.ts';
import type { CastleMats } from '../../src/world/castle/mats';
import { CASK_RADIUS, freight, type Load } from '../../src/world/castle/porterCargo';

function fitting(mesh: Mesh) {
  const { index, attributes: { position } } = mesh.geometry;
  const points: Vec3[] = [];
  for (let i = 0; i < position.count; i++) {
    points.push(new Vec3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
  }
  const faces: Vec3[][] = [];
  const at = (i: number) => points[index ? index.getX(i) : i];
  for (let i = 0; i < (index?.count ?? points.length); i += 3) faces.push([at(i), at(i + 1), at(i + 2)]);
  return { mesh, faces, points, bounds: new Box3().setFromPoints(points) };
}
type Part = ReturnType<typeof fitting>;
const ray = new Ray(), hit = new Vec3();
function pierces(from: Part, into: Part) {
  for (const tri of from.faces) for (let k = 0; k < 3; k++) {
    const a = tri[k], b = tri[(k + 1) % 3];
    ray.origin.copy(a);
    const length = ray.direction.subVectors(b, a).length();
    if (length < 1e-8) continue;
    ray.direction.multiplyScalar(1 / length);
    for (const face of into.faces) {
      if (ray.intersectTriangle(face[0], face[1], face[2], false, hit)
        && hit.distanceTo(a) <= length + 1e-6) return true;
    }
  }
  return false;
}

function joined(a: Part, b: Part) {
  return a.bounds.intersectsBox(b.bounds) && (pierces(a, b) || pierces(b, a));
}

function check(mats: CastleMats, load: Load, measured: string[], faults: string[]) {
  const cargo = freight(new Node(), mats, load, () => {});
  const parts: Part[] = [];
  cargo.root.updateMatrixWorld(true);
  cargo.root.traverse(node => {
    if ((node as Mesh).isMesh) parts.push(fitting(node as Mesh));
  });
  const find = (name: string) => parts.filter(p => p.mesh.name === name || p.mesh.parent?.name === name);
  let contact = 0, tested = 0;
  function join(a: string, b: string, count: number, each = 1) {
    const first = find(a), second = find(b);
    const met = first.reduce((n, p) => n + Math.min(each, second.filter(q => joined(p, q)).length), 0);
    contact += met;
    const want = count * each;
    tested += want;
    if (first.length !== count || met !== want) faults.push(load + ' ' + a + ' to ' + b + ' ' + met + '/' + want);
  }
  const grips = load === 'chest' ? 2 : 1;
  for (const side of ['left', 'right']) join(side + ' ash grip', 'grip end', grips);
  const surface = { chest: 'chest plank', basket: 'weave', sack: 'sacking', barrel: 'bail' }[load];
  const sewn = load === 'sack' || load === 'basket';
  const fastener = sewn ? 'tally stitch' : 'tally peg';
  join(fastener, 'tally', sewn ? 2 : 1);
  join(fastener, surface, sewn ? 2 : 1);
  if (!sewn) join('tally head', 'tally', 1);
  // Take the tag off its fasteners. A stale mesh or a comparison against
  // nominal positions instead of the actual fittings must fail here.
  const tag = find('tally')[0];
  tag.mesh.position.z += 0.1;
  tag.mesh.updateMatrixWorld(true);
  const loose = fitting(tag.mesh);
  if (find(fastener).some(part => joined(loose, part))) faults.push(load + ' missed detached tally');
  if (load === 'chest') {
    join('crook', 'grip end', 4);
    join('crook', 'end strap', 4);
    join('end strap', 'chest plank', 4);
  }
  if (load === 'sack') {
    join('sack sling', 'grip end', 2, 2);
    join('sack sling', surface, 2);
    join('stitched seam', surface, 2);
    join('stitched seam', 'neck tie', 2);
    join('split grain seam', surface, 1);
  }
  if (load === 'basket') {
    join('basket sling', 'grip end', 4);
    join('basket sling', surface, 4);
    join('full collar', 'jar', 4);
    join('wax cap', 'stopper', 4);
    join('sealed thread', 'full collar', 8);
    join('sealed thread', 'wax cap', 8);
    join('split collar', 'jar', 1);
    join('upper thread', 'split collar', 1);
    join('upper thread', 'stopper', 1);
    join('lower thread', 'split collar', 1);
    join('lower thread', 'torn wax', 1);
    join('torn wax', 'jar', 1);
  }
  if (cargo.roll) {
    join('rolling hoop', 'staves', 2);
    join('cask head', 'chime', 10);
    join('chime', 'staves', 2);
    // Check the worst protrusion analytically and contact at every degree.
    const rim: Vec3[] = [];
    cargo.roll.traverse(node => {
      const part = parts.find(p => p.mesh === node);
      if (part) for (const point of part.points) rim.push(point.clone().sub(cargo.roll!.position));
    });
    let outer = 0, inner = Infinity;
    for (const p of rim) outer = Math.max(outer, Math.hypot(p.y, p.z));
    for (let i = 0; i < 360; i++) {
      const angle = i * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
      let reach = 0;
      for (const p of rim) reach = Math.max(reach, c * p.y + s * p.z);
      inner = Math.min(inner, reach);
    }
    measured.push('Fittings rolling radius ' + inner.toFixed(5) + ' to ' + outer.toFixed(5));
    if (outer > CASK_RADIUS + 1e-5 || inner < CASK_RADIUS - 0.0007) faults.push('Raised cask or buried hoop');
    join('bail', 'grip end', 2);
    join('bail', 'bail eye', 2);
    join('axle pin', 'cask head', 2);
    join('cheek', 'axle pin', 4);
    join('cheek', 'bail eye', 4);
    if (find('bail').some(arm => joined(arm, tag))) faults.push('Bail through tally');
    for (const eye of find('bail eye')) {
      if (joined(eye, tag)) faults.push('Tally in bearing');
      if (find('axle pin').some(pin => joined(eye, pin))) faults.push('Cask pin jams inside bail');
    }
  }
  const low = Math.min(...parts.map(p => p.bounds.min.y));
  if (low < -0.00001 || low > 0.0007) faults.push(load + ' base missed support');
  measured.push('Fittings ' + load + ' ' + contact + '/' + tested + ', bottom ' + low.toFixed(5));
}

/** Confirm that each loaded grip is joined to its load, including both ends of every sling. */
export function porterAttachments(mats: CastleMats, measured: string[], faults: string[]) {
  for (const load of ['sack', 'chest', 'basket', 'barrel'] as const) check(mats, load, measured, faults);
}
