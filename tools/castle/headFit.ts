// Check the actual skinned headwear in the wearer's frame, at rest and
// through the range of neck and head turns used by the ward.
import { Ray, Triangle, Vec3, type SkinnedMesh } from '../../src/engine/api/index.ts';
import { folkSteps, type Body } from '../../src/world/castle/folk';
import { ARCHERS_POST, outfit, PORTER_POST, SUPPLY_POST, type Role } from '../../src/world/castle/outfit';
import { smooth } from '../../src/world/castle/tailoring';

const mm = (d: number) => (d * 1000).toFixed(2) + ' mm';

function turn(body: Body, sample: () => void) {
  const { neck, head } = body.j;
  const before = [neck.quaternion.clone(), head.quaternion.clone()];
  for (const [yaw, nod] of [[0, 0], [-1.05, 0.5], [1.05, -0.35], [0, 0.5]]) {
    neck.rotation.set(nod * 0.4, yaw * 0.4, 0);
    head.rotation.set(nod * 0.6, yaw * 0.6, 0);
    body.root.updateMatrixWorld(true);
    sample();
  }
  neck.quaternion.copy(before[0]);
  head.quaternion.copy(before[1]);
  body.root.updateMatrixWorld(true);
}

// Four rings, 24 stations on each. Check the centre of each tube section
// against the triangles of mail under it, allowing the radius of the wire.
function coif(body: Body, quilted: boolean) {
  const metal = body.root.getObjectByName('castle metal') as SkinnedMesh;
  const mesh = quilted ? body.root.getObjectByName('castle cloth') as SkinnedMesh : metal;
  const { position } = mesh.geometry.attributes;
  const joint = mesh.skeleton.bones.findIndex(bone => bone === body.j.head);
  const y = mesh.skeleton.boneInverses[joint].clone().invert().elements[13];
  let base = 0;
  while (base + 115 < position.count && (Math.abs(position.getY(base) - y + 0.105) > 1e-5 ||
    Math.abs(position.getY(base + 1) - y + 0.07) > 1e-5)) base++;
  if (base + 115 >= position.count) throw Error('Missing guard mail');
  const wire = metal.geometry.attributes.position;
  let ring = 0;
  while (ring + 500 <= wire.count && (Math.abs(wire.getY(ring) - y - 0.006) > 1e-5 ||
    Math.abs(wire.getY(ring + 375) - y + 0.063) > 1e-5)) ring++;
  if (ring + 500 > wire.count) throw Error('Missing collar rings');
  const grid = Array.from({ length: 116 }, () => new Vec3());
  const face = new Triangle(), middle = new Vec3(), point = new Vec3();
  let gap = 0;
  turn(body, () => {
    const pose = metal.poser();
    const under = quilted ? mesh.poser() : pose;
    grid.forEach((p, k) => under(base + k, p));
    for (let band = ring; band < ring + 500; band += 125) {
      for (let k = 0; k < 24; k++) {
        pose(band + k, middle).lerp(pose(band + k + 50, point), 0.5);
        let near = Infinity;
        for (let i = 0; i < 112; i++) {
          if (i % 4 === 3) continue;
          face.set(grid[i], grid[i + 4], grid[i + 1]);
          near = Math.min(near, middle.distanceTo(face.closestPointToPoint(middle, point)));
          face.set(grid[i + 4], grid[i + 5], grid[i + 1]);
          near = Math.min(near, middle.distanceTo(face.closestPointToPoint(middle, point)));
        }
        gap = Math.max(gap, near - 0.006);
      }
    }
  });
  return gap;
}

// A ring of twelve rivets on the rigid helm. Measure to the actual metal
// that carried each one before the studs were added, excluding its neighbours.
function rivets(body: Body) {
  const mesh = body.root.getObjectByName('castle metal') as SkinnedMesh;
  const { position } = mesh.geometry.attributes;
  const faces = mesh.geometry.index!.array;
  const joint = mesh.skeleton.bones.findIndex(bone => bone === body.j.head);
  const y = mesh.skeleton.boneInverses[joint].clone().invert().elements[13] + 0.174;
  let first = 0;
  while (first + 420 <= position.count && (Math.abs(position.getY(first) - y - 0.0065) > 1e-5 ||
    Math.abs(position.getY(first + 28) - y + 0.0065) > 1e-5)) first++;
  if (first + 420 > position.count) throw Error('Missing helmet rivets');
  let air = 0;
  const centre = new Vec3(), point = new Vec3(), face = new Triangle();
  for (let i = first; i < first + 420; i += 35) {
    centre.fromBufferAttribute(position, i);
    centre.y -= 0.0065;
    let closest = Infinity;
    for (let k = 0; k < faces.length; k += 3) {
      if (faces[k] >= first || faces[k + 1] >= first || faces[k + 2] >= first) continue;
      if (Math.abs(position.getY(faces[k]) - y) > 0.105) continue;
      face.a.fromBufferAttribute(position, faces[k]);
      face.b.fromBufferAttribute(position, faces[k + 1]);
      face.c.fromBufferAttribute(position, faces[k + 2]);
      closest = Math.min(closest, centre.distanceTo(face.closestPointToPoint(centre, point)));
    }
    air = Math.max(air, closest - 0.0065);
  }
  return air;
}

// A lowered hood must stay on the shoulders while the head turns inside it.
function collar(body: Body) {
  const mesh = body.root.getObjectByName('castle cloth') as SkinnedMesh;
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const chest = mesh.skeleton.bones.findIndex(bone => bone === body.j.chest);
  const anchor = new Vec3(0.144, 1.492, -0.018), at = new Vec3();
  const vertices = 11 * 29;
  let start = 0;
  while (start < position.count && anchor.distanceTo(at.fromBufferAttribute(position, start)) > 1e-5) start++;
  if (start + vertices > position.count) throw Error('Missing rolled hood');
  for (let i = start; i < start + vertices; i++) {
    if (skinIndex.getX(i) !== chest || skinWeight.getX(i) !== 1) return false;
  }
  return true;
}

// Test both eyes against the actual triangles in the head's frame. A
// wide brim may shade the face but must leave a clear forward sightline.
function canSee(mesh: SkinnedMesh, points: number[], rest: Vec3[], origin: Vec3) {
  const vertices = new Map(points.map((index, k) => [index, rest[k]]));
  const ray = new Ray(origin, new Vec3(0, 0, 1)), hit = new Vec3();
  const faces = mesh.geometry.index!.array;
  for (let i = 0; i < faces.length; i += 3) {
    const a = vertices.get(faces[i]);
    if (!a) continue;
    const b = vertices.get(faces[i + 1]), c = vertices.get(faces[i + 2]);
    if (b && c && ray.intersectTriangle(a, b, c, false, hit)) return false;
  }
  return true;
}

// The centre of the circlet rests on the brow. Test the inner surface
// of the wire while the wearer looks up, down and to either side.
function browContact(body: Body) {
  const head = body.head!;
  const mesh = body.root.getObjectByName('castle metal') as SkinnedMesh;
  const { skinIndex } = mesh.geometry.attributes;
  const joint = mesh.skeleton.bones.findIndex(bone => bone === head.group);
  const brow = head.surface(0, 0.52), normal = head.surface(0, 0.52, 1).sub(brow).normalize();
  const at = new Vec3();
  let gap = 0;
  turn(body, () => {
    const pose = mesh.poser();
    const local = head.group.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    let d = Infinity;
    for (let i = 0; i < skinIndex.count; i++) {
      if (skinIndex.getX(i) !== joint) continue;
      pose(i, at).applyMatrix4(local).sub(brow);
      if (at.length() < 0.007) d = Math.min(d, at.dot(normal));
    }
    gap = Math.max(gap, d);
  });
  return gap;
}

/** Check the bearing surface all around the head, including the covered
 * hairline behind the ears. Use this wearer's head grid, not a sphere. */
export function headFit(body: Body, id: Role, measured: string[], faults: string[], post = 0) {
  const look = outfit(id, undefined, post);
  const name = post ? id + '/' + post : id;
  if (look.bun) {
    const gap = browContact(body);
    measured.push(name + ' circlet gap ' + mm(gap));
    if (!(gap < 0.0003)) faults.push(name + ' loose circlet');
  }
  if (look.helm) {
    const gap = coif(body, !!look.light);
    const air = rivets(body);
    measured.push(name + ' coif, 384 ring contacts, gap ' + mm(gap) + ', 12 rivets ' + mm(air));
    if (!(gap < 0.0005)) faults.push(name + ' floating mail rings');
    if (!(air < 0.0001)) faults.push(name + ' floating rivets');
  }
  const { head } = body;
  const kind = look.hat?.kind;
  if (!head || !kind) return;
  if (kind === 'hood') {
    const seated = collar(body);
    measured.push(name + ' rolled hood anchored to chest ' + seated);
    if (!seated) faults.push(name + ' loose collar');
    return;
  }
  const metal = kind === 'kettle';
  const mesh = body.root.getObjectByName(metal ? 'castle metal' : 'castle cloth') as SkinnedMesh;
  const { skinIndex } = mesh.geometry.attributes;
  const points: number[] = [];
  const joint = mesh.skeleton.bones.findIndex(bone => bone === head.group);
  for (let i = 0; i < skinIndex.count; i++) if (skinIndex.getX(i) === joint) points.push(i);
  if (points.length < 100) throw Error(name + ' missing headwear');
  const brim = Array.from({ length: 40 }, (_, k) => {
    const az = (k / 20 - 1) * Math.PI, a = Math.abs(az);
    const edge = kind === 'cap' ? 0.52 - 0.44 * smooth(0.6, 2.4, a)
      : kind === 'kerchief' ? 0.72 - 0.84 * smooth(0.7, 2.3, a)
      : metal ? 0.55 - 1.30 * smooth(0.95, 1.4, a) : 0.46;
    return head.surface(az, edge);
  });
  const crown = head.surface(0, Math.PI / 2, kind === 'cap' ? 11 : metal ? 9 : 13);
  const rest = points.map(() => new Vec3()), p = new Vec3();
  let first = true, drift = 0, gap = 0, tip = Infinity;
  turn(body, () => {
    const pose = mesh.poser();
    const local = head.group.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    points.forEach((i, k) => {
      pose(i, p).applyMatrix4(local);
      if (first) rest[k].copy(p);
      else drift = Math.max(drift, rest[k].distanceTo(p));
    });
    first = false;
  });
  for (const site of brim) {
    let near = Infinity;
    for (const q of rest) near = Math.min(near, q.distanceTo(site));
    gap = Math.max(gap, near);
  }
  for (const q of rest) tip = Math.min(tip, q.distanceTo(crown));
  const covered = head.hair.slice(kind === 'cap' || metal ? 0 : 1);
  const hair = covered.filter(piece => piece.visible).length;
  const top = kind === 'straw' ? '' : ', crown seam ' + mm(tip);
  measured.push(`${name} ${kind}, band ${mm(gap)}, drift ${mm(drift)}, exposed locks ${hair}${top}`);
  if (head.eyes.length !== 2 || !head.eyes.every(eye => canSee(mesh, points, rest, eye.position))) {
    faults.push(name + ' blocked sightline');
  }
  if (!(gap < 0.003 && drift < 0.0001) || hair) faults.push(name + ' poor hat fit');
  if (kind !== 'straw' && !(tip < 0.0001)) faults.push(name + ' open crown');
}

/** A cook at the keep and the staff at both lifts have different
 * caps or kerchiefs and skulls from the people wearing them outdoors. */
export async function otherHats(measured: string[], faults: string[]) {
  const variants = [['cook', 1], ['carrier', PORTER_POST.kitchen], ['quartermaster', PORTER_POST.kitchen],
    ['quartermaster', PORTER_POST.cellar], ['guard', ARCHERS_POST], ['chronicler', SUPPLY_POST],
    ['stablehand', SUPPLY_POST], ['carrier', PORTER_POST.cellar]] as const;
  for (const [id, post] of variants) {
    const steps = folkSteps(id, undefined, post);
    let next = steps.next();
    while (!next.done) {
      await next.value;
      next = steps.next();
    }
    headFit(next.value, id, measured, faults, post);
  }
}
