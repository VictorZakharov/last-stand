// Bertram's cutscene uses the lip seam from Hollis's vault scene (#1433). His own lower face
// has a different mouth height and width. Both layers of his ginger beard share geometry with
// his portrait, so only move private copies and return the originals as the shot ends.
import { DoubleSide, DynamicDrawUsage, floats, Geometry, LitMaterial, Mesh } from '../../engine/api/index.ts';
import { clamp, lerp, smooth } from '../../util';
import { EYE, faceY, FACES, mouthY } from './face';
import { HEAD_MM as mm, type Head } from './head';

const ramp = (v: number) => smooth(clamp(v, 0, 1));
type Height = (x: number, y: number, z: number) => number;
const keeperHeight: Height = (x, y, z) => faceY(y, FACES.keeper, x, z) - mouthY(Math.abs(x) / (FACES.keeper.mouthW ?? 1));

/** Split only triangles crossing the lips, interpolating the paint to the edge on both sides.
 * Each cut edge contributes one pair of coincident vertices, upper first. */
function partLips(source: Geometry, height: Height) {
  const { position: p, normal: n, uv } = source.attributes;
  const positions = Array.from(p.array), normals = Array.from(n.array), uvs = Array.from(uv.array);
  const distance = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / mm, y = p.getY(i) / mm, z = p.getZ(i) / mm + 5;
    if (Math.abs(x) < 41 && z > 60 && y > 27 && y < 76) distance[i] = height(x, y, z);
    else distance[i] = NaN;
  }
  const edges = new Map<number, number>();
  function edge(a: number, b: number) {
    const id = Math.min(a, b) * p.count + Math.max(a, b);
    const known = edges.get(id);
    if (known !== undefined) return known;
    const f = distance[a] / (distance[a] - distance[b]);
    const upper = positions.length / 3;
    edges.set(id, upper);
    for (let j = 0; j < 2; j++) {
      positions.push(lerp(p.getX(a), p.getX(b), f), lerp(p.getY(a), p.getY(b), f), lerp(p.getZ(a), p.getZ(b), f));
      normals.push(lerp(n.getX(a), n.getX(b), f), lerp(n.getY(a), n.getY(b), f), lerp(n.getZ(a), n.getZ(b), f));
      uvs.push(lerp(uv.getX(a), uv.getX(b), f), lerp(uv.getY(a), uv.getY(b), f));
    }
    return upper;
  }
  const indices: number[] = [], ix = source.index!.array;
  for (let i = 0; i < ix.length; i += 3) {
    let a = ix[i], b = ix[i + 1], c = ix[i + 2];
    const da = distance[a], db = distance[b], dc = distance[c];
    if (!(Math.min(da, db, dc) < 0 && Math.max(da, db, dc) >= 0)) {
      indices.push(a, b, c);
      continue;
    }
    // Rotate the triangle so a is the lone vertex on its side of the seam.
    if ((da < 0) === (db < 0)) [a, b, c] = [c, a, b];
    else if ((da < 0) === (dc < 0)) [a, b, c] = [b, c, a];
    const ab = edge(a, b), ac = edge(a, c), side = Number(distance[a] < 0);
    indices.push(a, ab + side, ac + side, b, c, ac + 1 - side, b, ac + 1 - side, ab + 1 - side);
  }
  const skin = new Geometry();
  skin.setAttribute('position', floats(positions, 3).setUsage(DynamicDrawUsage));
  skin.setAttribute('normal', floats(normals, 3));
  skin.setAttribute('uv', floats(uvs, 2));
  skin.setIndex(indices);
  const rim = [...edges.values()].sort((a, b) => positions[3 * a] - positions[3 * b]);
  return { skin, rim, first: p.count };
}

/** Bake displacements from the rest pose. The jaw carries the beard and the smile
 * lifts the corners of the lips, the moustache and a little of each cheek. */
function motion(geometry: Geometry, height: Height, first?: number, undercoat = false) {
  const p = geometry.attributes.position;
  const weights: number[] = [], upper: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / mm, y = p.getY(i) / mm, z = p.getZ(i) / mm + 5;
    const ax = Math.abs(x);
    if (y > 160 || z < 0 || ax > 65) continue;
    if (y >= 88) {
      if (z < 48 || undercoat) continue;
      const ex = ax - EYE.x, ey = y - EYE.y;
      const arch = ramp((27 - Math.abs(ex)) / 10) * ramp((19 - Math.abs(y - 133)) / 12);
      const cheek = ramp((23 - Math.abs(ex - 3)) / 13) * ramp((13 - Math.abs(y - 101)) / 12);
      // Close over the cornea. The upper lid travels farther, meeting the lower lid
      // just below the pupil. Taper to the corners and leave the brow ridge clear.
      const lid = ramp((16 - Math.abs(ex)) / 10) * ramp((13 - Math.abs(ey)) / 8);
      if (!arch && !cheek && !lid) continue;
      const close = clamp(-1.7 - ey, -5.5, 1.7) * lid;
      const shell = EYE.z + Math.sqrt(Math.max(0, 14.3 ** 2 - ex * ex - (ey + close) ** 2));
      upper.push(i, p.getY(i), p.getZ(i), close * mm, Math.max(0, shell - z) * lid * mm,
        arch * (x < 0 ? 4.6 : 5.7) * mm, cheek * 2.4 * mm);
      continue;
    }
    const h = height(x, y, z);
    // Let the short hairs above the mouth ride with the upper lip.
    const lower = first === undefined ? ramp((-h + 2) / 9) : i >= first ? (i - first) % 2 : Number(h < 0);
    const chin = ramp((48 - y) / 28) * ramp(z / 80) * ramp((65 - Math.abs(x)) / 32);
    const lips = ramp((24 - Math.abs(x)) / 18) * ramp((22 - Math.abs(h)) / 14) * ramp((z - 66) / 19);
    const jaw = lerp(0.66 * chin, lower, lips);
    // The close beard layer extends under the unbroken skin, only 1.5 mm back. Give
    // the mouth room there, otherwise opening it exposes the layer through the gap.
    const recess = undercoat ? ramp((38 - Math.abs(x)) / 15) * ramp((y - 30) / 12) * ramp((76 - y) / 14) : 0;
    const corner = (0.18 + 0.82 * ramp(ax / 22)) * ramp((46 - ax) / 19)
      * ramp((35 - Math.abs(y - 53)) / 23) * ramp((z - 51) / 27);
    if (!jaw && !lips && !recess && !corner) continue;
    weights.push(i, p.getX(i), p.getY(i), p.getZ(i), -0.39 * x * lips * mm,
      (0.16 * lips - jaw) * mm, -(0.23 * jaw + recess) * mm, 3.8 * lips * mm, corner * mm);
  }
  const data = Float32Array.from(weights), lids = Float32Array.from(upper);
  return (gap: number, round: number, blink: number, brow: number, smile: number) => {
    for (let k = 0; k < data.length; k += 9) {
      const lift = smile * data[k + 8];
      p.setXYZ(data[k], data[k + 1] + round * data[k + 4] + 2.8 * clamp(data[k + 1] / (8 * mm), -1, 1) * lift,
        data[k + 2] + gap * data[k + 5] + 3.6 * lift,
        data[k + 3] + gap * data[k + 6] + round * data[k + 7] - 0.8 * lift);
    }
    // The lower lid wraps forward as it rises, keeping the cornea behind the lid
    // even as his gaze drops back to the tray.
    const wrap = blink * (2 - blink);
    for (let k = 0; k < lids.length; k += 7) {
      p.setY(lids[k], lids[k + 1] + blink * lids[k + 3] + brow * lids[k + 5] + smile * lids[k + 6]);
      p.setZ(lids[k], lids[k + 2] + wrap * lids[k + 4] + smile * lids[k + 6] * 0.48);
    }
    p.needsUpdate = true;
  };
}

/** A recessed mouth between the two edges, with a little of the upper teeth in the light. */
function inside(skin: Geometry, rim: number[]) {
  const rows = [0, 0.09, 0.22, 0.27, 0.68, 0.86, 1], stride = rows.length;
  const geo = new Geometry(), p = floats(rim.length * stride * 3, 3).setUsage(DynamicDrawUsage);
  const lip = skin.attributes.position, colors: number[] = [], indices: number[] = [];
  for (let i = 0; i < rim.length; i++) {
    const tooth = ramp((14 - Math.abs(lip.getX(rim[i]) / mm)) / 6);
    for (let j = 0; j < stride; j++) {
      const k = i * stride + j;
      if (j === 1 || j === 2) colors.push(0.028 + 0.43 * tooth, 0.009 + 0.34 * tooth, 0.006 + 0.28 * tooth);
      else if (j === 5) colors.push(0.12, 0.026, 0.02);
      else colors.push(0.024, 0.004, 0.003);
      if (i && j) indices.push(k - stride - 1, k - stride, k, k - stride - 1, k, k - 1);
    }
  }
  geo.setAttribute('position', p);
  geo.setAttribute('color', floats(colors, 3));
  geo.setIndex(indices);
  const mesh = new Mesh(geo, new LitMaterial({ vertexColors: true, roughness: 1, side: DoubleSide }));
  mesh.name = 'keeper mouth';
  mesh.visible = false;
  function fit(open: boolean) {
    mesh.visible = open;
    if (!open) return;
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i], b = a + 1, depth = (lip.getY(a) - lip.getY(b)) * 0.48;
      for (let j = 0; j < stride; j++) {
        const u = rows[j];
        p.setXYZ(i * stride + j, lip.getX(a), lerp(lip.getY(a), lip.getY(b), u),
          lerp(lip.getZ(a), lip.getZ(b), u) - depth * 4 * u * (1 - u));
      }
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return { mesh, fit };
}

export function beginKeeperSpeech(head: Head) {
  const { pose, stop } = beginFaceSpeech(head, keeperHeight, part => part.geometry);
  return { pose, stop };
}

/** Split the character's own painted skin at its crease. Only the recessed
 * mouth interior is new. The face and both beard meshes keep their materials. */
export function beginFaceSpeech(head: Head, height: Height, source: (mesh: Mesh) => Geometry) {
  const shared = head.face.geometry;
  const { skin, rim, first } = partLips(source(head.face), height);
  const mouth = inside(skin, rim);
  const move = [motion(skin, height, first)];
  const beards = head.beards.map((part, index) => {
    const original = part.geometry;
    const copy = source(part).clone();
    copy.userData = {};
    part.geometry = copy;
    move.push(motion(copy, height, undefined, index === 0));
    return () => { part.geometry = original; copy.dispose(); };
  });
  head.face.geometry = skin;
  head.group.add(mouth.mesh);
  let resting = true;
  function pose(gap: number, round: number, blink: number, brow: number, smile: number) {
    const still = !(gap || round || blink || brow || smile);
    if (resting && still) return;
    resting = still;
    for (const deform of move) deform(gap, round, blink, brow, smile);
    mouth.fit(gap > 0.05);
  }
  function stop() {
    for (const restore of beards) restore();
    head.face.geometry = shared;
    head.group.remove(mouth.mesh);
    mouth.mesh.geometry.dispose();
    mouth.mesh.material.dispose();
    skin.dispose();
  }
  return { pose, stop, interior: mouth.mesh };
}
