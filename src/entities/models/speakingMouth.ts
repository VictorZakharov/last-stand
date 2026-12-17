// One set of moving lips for the village speakers. The skin, eyes and portrait each stay on their own rig.
import { Attribute, DoubleSide, floats, Geometry, LitMaterial, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import type { SpeechPose } from '../../audio/hollis/poses';
import { HEAD_MM, toGroup, type Head } from './head';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);

/** A surface of rows of points (each row the same count, its first and last points the same for a closed one), its
 *  faces wound out when each row runs the way the right hand's fingers curl round the rows' direction (bottom to top). */
export function rowsSurface(rows: Vec3[][], rep = 1): Geometry {
  const n = rows[0].length, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const down = new Array<number>(n).fill(0);
  rows.forEach((row, j) => {
    let across = 0;
    row.forEach((p, i) => {
      if (i > 0) across += p.distanceTo(row[i - 1]);
      if (j > 0) down[i] += p.distanceTo(rows[j - 1][i]);
      pos.push(p.x, p.y, p.z);
      uv.push(across * rep, down[i] * rep);
    });
  });
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function faceSurface(head: Head) {
  /** a point on the skin (mm) towards (az, el), `lift` mm off it */
  const skin = (az: number, el: number, lift = 0) => {
    const p = head.surface(az, el, lift);
    return V(p.x / HEAD_MM, p.y / HEAD_MM, p.z / HEAD_MM + 5);
  };
  /** the ray (az, el) through the skin at height y (mm) towards az, found by halving */
  const elAt = (az: number, y: number) => {
    let lo = -1.4, hi = 1.5;
    for (let k = 0; k < 22; k++) { const mid = (lo + hi) / 2; if (skin(az, mid).y < y) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  /** the skin at (x, y) mm on the front of the face, `lift` off it */
  const skinXY = (x: number, y: number, lift = 0) => {
    let az = Math.atan2(x, 70), el = 0, p = skin(az, el, lift);
    for (let k = 0; k < 14; k++) {
      az += Math.atan2(x - p.x, 70) * 0.9;
      el = elAt(az, y);
      p = skin(az, el, lift);
    }
    return p;
  };
  const toG = (p: Vec3) => toGroup(p.x, p.y, p.z);
  return { skin, elAt, skinXY, toG };
}

/** A curved opening over the existing crease. The shared hero mesh is never deformed. */
export function speakingMouth(head: Head, name: string, surface: (rows: Vec3[][]) => Geometry, height = 45) {
  const { skinXY, toG } = faceSurface(head);
  const seam = toG(skinXY(0, height, 0));
  const mouth = new Node();
  mouth.name = name + ' mouth';
  mouth.position.copy(seam);
  head.group.add(mouth);
  const upper: Vec3[] = [], lower: Vec3[] = [], teethTop: Vec3[] = [], teethBottom: Vec3[] = [];
  for (let i = -10; i <= 10; i++) {
    const u = i / 10, bow = Math.sqrt(1 - u * u);
    const x = u * 20, at = skinXY(x, height, 0);
    // Clear both rolls of the lips and tuck the corners under the moustache.
    at.z = Math.max(at.z, skinXY(x, height - 5).z, skinXY(x, height + 2).z) + 1.5 * bow;
    const p = toG(at).sub(seam);
    upper.push(p.clone().setY(HEAD_MM * (1.7 * bow - 1)));
    lower.push(p.clone().setY(HEAD_MM * (-12 * bow - 1)));
    // Only the shaded lower edge of the upper teeth shows under his moustache.
    if (Math.abs(i) <= 8) {
      const edge = upper[i + 10].clone();
      edge.z += 0.32 * HEAD_MM;
      teethTop.push(edge);
      teethBottom.push(edge.clone().setY(edge.y - HEAD_MM * (2.8 - 3.6 * u * u)));
    }
  }
  const inside = new Mesh(surface([lower, upper]), new LitMaterial({ color: 0x36151a, side: DoubleSide }));
  // Roll both edges back into the face. A cord along the lower edge alone floated off the chin in profile.
  const roll = (edge: Vec3[], height: number, depth: number) => edge.map((p, i) => {
    const t = Math.sqrt(1 - (i / 10 - 1) ** 2);
    return p.clone().add(V(0, height * t * HEAD_MM, depth * HEAD_MM));
  });
  const lipSkin = new LitMaterial({ color: 0xac6555, side: DoubleSide });
  const pressedSkin = new LitMaterial({ color: 0x844b42, roughness: 1, side: DoubleSide });
  const lip = new Mesh(surface([roll(lower, -7, -13), roll(lower, -3.2, -0.5), roll(lower, -1.4, 0.9), lower]), lipSkin);
  const topLip = new Mesh(surface([upper, roll(upper, 1.1, 0.7), roll(upper, 3, -1), roll(upper, 5, -9)]), lipSkin);
  const teeth = new Mesh(surface([teethBottom, teethTop]), new LitMaterial({ color: 0xc4a894, side: DoubleSide }));
  teeth.name = 'upper teeth';
  mouth.add(inside, lip, topLip, teeth);
  mouth.visible = false;
  // Bend each layer together. Narrowing the lips also brings the corners forward along the
  // curve of the face. Scaling sideways alone buried them in his cheeks on a rounded vowel.
  const layers = [inside, lip, topLip, teeth].map(mesh => {
    mesh.userData.drawsAlone = true; // Keep the moving lips out of heroAsOne's rigid mesh.
    const pos = mesh.geometry.attributes.position as Attribute;
    return { mesh, pos, base: Float32Array.from(pos.array as ArrayLike<number>) };
  });
  return ({ open, round, smile }: SpeechPose, closed = false) => {
    mouth.visible = closed || open > 0.04;
    teeth.visible = !closed;
    const skin = closed ? pressedSkin : lipSkin;
    if (lip.material !== skin) lip.material = topLip.material = skin;
    const width = 1 - 0.43 * round + 0.11 * smile - 0.05 * open;
    mouth.scale.set(width, closed ? 1 : Math.max(0.04, open), 1);
    if (mouth.visible) {
      for (const { mesh, pos, base } of layers) {
        if (!mesh.visible) continue;
        for (let i = 0; i < pos.count; i++) {
          const j = 3 * i, side = (base[j] / (20 * HEAD_MM)) ** 2;
          if (closed) {
            // Both lip rolls share one contact curve. Keep their thickness as the corners
            // lift or dip and bring the centre forward on a pursed, thoughtful hum.
            const bottom = mesh === lip || (mesh === inside && i < lower.length);
            const edge = (bottom ? lower : upper)[i % upper.length];
            // Keep a fine dark crease between the rolls, narrowing to nothing at the corners.
            const crease = (bottom ? -.46 : .46) * (1 - side);
            const seam = crease + (5.6 * smile - 1.2) * side - 1.9 * round * (1 - side);
            const depth = 3.7 * round + 3.4 * (1 - width * width) * side;
            pos.setXYZ(i, base[j], seam * HEAD_MM + base[j + 1] - edge.y, base[j + 2] + depth * HEAD_MM);
            continue;
          }
          const rise = 4.6 * smile * side / Math.max(0.58, open) + round * (1 - side) * 2;
          const advance = 1.4 * round + 3.4 * (1 - width * width) * side;
          pos.setXYZ(i, base[j], base[j + 1] + rise * HEAD_MM, base[j + 2] + advance * HEAD_MM);
        }
        pos.needsUpdate = true;
      }
    }
  };
}
