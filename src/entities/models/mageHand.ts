// The Mage's hands are visible at arm's length. Finish the shared worker sculpt
// once per side, with all of the fingers straight in their bind pose.
import { Attribute, Geometry, LitMaterial, Mat4, Vec3 } from '../../engine/api/index.ts';
import { canvasOf, ctx2d, pbrMaterialMaps, type PBRCanvases } from '../../core/textures';
import { clamp, mulberry, smooth } from '../../util';
import { frameIn } from './sdf';
import { ownShell, type Hand } from './hands';
import { handVeins } from './handShape';
import { refineHand } from './handContour';
import { palmMaps } from './handPalm';
import { built } from './steps';

const sideCache = new WeakMap<Geometry, { skin: Geometry; tips: Geometry; glove: Geometry; nails: Geometry }>();
let painted: PBRCanvases | undefined;
let skinMaps: PBRCanvases | undefined;
let hideMaps: PBRCanvases | undefined;

function sheet() {
  return { albedo: canvasOf(512), normal: canvasOf(512), rough: canvasOf(512) };
}

function ground(canvas: HTMLCanvasElement, fill: string) {
  const c = ctx2d(canvas);
  c.fillStyle = fill;
  c.fillRect(0, 0, 512, 512);
  return c;
}

// Four columns of folds across the middle and distal finger joints. Draw the
// opposing slopes of each furrow into the normal map so it catches the cast light.
function* fingerMaps(): Generator<void, PBRCanvases, undefined> {
  const maps = sheet();
  const c = ground(maps.albedo, '#f8f4ef'), n = ground(maps.normal, '#8080ff');
  const r = ground(maps.rough, '#dadada'), random = mulberry(839);
  for (let i = 0; i < 4; i++) {
    const x = 64 + 128 * i;
    for (const y of [272, 392]) {
      const broad = y === 272;
      const flush = c.createRadialGradient(x, y, 2, x, y, 44);
      flush.addColorStop(0, '#be6c5466');
      flush.addColorStop(1, '#c4765000');
      c.fillStyle = flush;
      c.fillRect(x - 45, y - 45, 90, 90);
      for (let j = -2; j <= (broad ? 3 : 1); j++) {
        const extent = (broad ? 39 : 31) - Math.abs(j) * 4;
        const a = x - extent + random() * 15, b = x + extent - random() * 15;
        const at = y + j * (broad ? 6 : 4.5) + 1.5 + random() * 3;
        const bow = 3 + random() * 6, slope = random() * 7 - 3.5;
        const fold = (g: CanvasRenderingContext2D, shift: number, colour: string, width: number) => {
          g.strokeStyle = colour;
          g.lineWidth = width;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(a, at + shift);
          g.bezierCurveTo(x - 8, at + shift - bow, x + 9, at + shift - bow * 0.55, b, at + shift + slope);
          g.stroke();
        };
        const fine = Math.abs(j) > 1;
        fold(c, -1.6, '#fff8e954', 1.3);
        fold(c, 0, fine ? '#79362626' : '#70332759', fine ? 1 : 1.45);
        fold(n, -1, '#8058f5', 1.4);
        fold(n, 1, '#80a8f5', 1.4);
        fold(r, 0, '#fafafa', 3);
      }
    }
  }
  // Broad, translucent changes in complexion under the fine pores.
  for (let i = 0; i < 350; i++) {
    const x = random() * 512, y = random() * 512, size = 6 + random() * 28;
    const patch = c.createRadialGradient(x, y, 0, x, y, size);
    patch.addColorStop(0, i % 2 ? '#af523828' : '#fff4d94a');
    patch.addColorStop(1, '#ffffff00');
    c.fillStyle = patch;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
  yield;
  for (let i = 0; i < 16500; i++) {
    if (i % 1500 === 0) yield;
    const x = random() * 512, y = random() * 512;
    c.fillStyle = i % 5 ? '#72301d16' : '#fff3dd80'; c.fillRect(x, y, 1, 1);
    r.fillStyle = i % 4 ? '#ffffff' : '#b2b2b2'; r.fillRect(x, y, 1, 1);
    n.fillStyle = i % 2 ? '#9593fb' : '#6b70fb'; n.fillRect(x, y, 1, 1);
  }
  return maps;
}

// Bound edge, overlapping panels and lockstitch, all on the leather itself.
function* leatherMaps(): Generator<void, PBRCanvases, undefined> {
  const maps = sheet();
  const c = ground(maps.albedo, '#492322'), n = ground(maps.normal, '#8080ff');
  ground(maps.rough, '#c8c8c8');
  const random = mulberry(207);
  c.fillStyle = '#743b2e';
  c.beginPath(); c.moveTo(0, 116); c.quadraticCurveTo(278, 302, 512, 124);
  c.lineTo(512, 270); c.quadraticCurveTo(274, 395, 0, 265); c.fill();
  for (let i = 0; i < 14000; i++) {
    if (i % 1500 === 0) yield;
    const x = random() * 512, y = random() * 512;
    c.fillStyle = i % 2 ? '#ffe4b617' : '#1908092b';
    c.fillRect(x, y, 2.4, 1.3);
    n.fillStyle = i % 2 ? '#9893fa' : '#6969fa'; n.fillRect(x, y, 2, 1.3);
  }
  const seam = (start: number, control: number, end: number) => {
    const line = (g: CanvasRenderingContext2D, offset: number, width: number, color: string, stitch = false) => {
      g.lineWidth = width;
      g.strokeStyle = color;
      g.setLineDash(stitch ? [8, 5] : []);
      g.beginPath(); g.moveTo(0, start + offset);
      g.quadraticCurveTo(278, control + offset, 512, end + offset);
      g.stroke();
    };
    line(c, 0, 17, '#261317'); line(c, 0, 10, '#995337'); line(c, 2, 6, '#6b3525');
    line(c, 11, 5, '#301719'); line(c, 11, 3, '#ecb478', true);
    line(n, -4, 5, '#80b1f2'); line(n, 4, 5, '#804ff2');
  };
  seam(50, 60, 50); seam(116, 302, 124); seam(265, 395, 270);
  return maps;
}

// Pull the first web into a shallow saddle below the index knuckle. The
// stretched hand exposes this edge and both faces of the thumb's root.
// Work in the bind pose so the glove follows the very same curve.
function thumbWeb(p: Attribute, side: number) {
  for (let i = 0; i < p.count; i++) {
    const x = -side * p.getX(i), y = -p.getY(i), z = p.getZ(i);
    if (x < 0.025 || x > 0.072 || y < 0.045 || y > 0.122) continue;
    const u = (x - 0.048) / 0.012, v = (y - 0.088) / 0.019;
    const web = Math.exp(-u * u - v * v - ((z + 0.003) / 0.016) ** 2);
    p.setXYZ(i, -side * (x - 0.005 * web), -y + 0.010 * web, z - (z + 0.004) * 0.26 * web);
  }
}

// Both skins use the same wrist section. X runs toward the little finger,
// y up the forearm. Pick up the ulnar head and the long extensor tendons
// on the back, where they separate toward the knuckles.
export function wristRelief(p: Attribute, side: number, foreL = 0) {
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * side, y = p.getY(i) + foreL, z = p.getZ(i);
    if (y < -0.083 || y > 0.095) continue;
    const back = smooth(clamp((z + 0.002) / 0.015, 0, 1));
    const bone = Math.exp(-(((x - 0.026) / 0.009) ** 2) - ((y - 0.012) / 0.013) ** 2);
    const fan = smooth(clamp((0.026 - y) / 0.107, 0, 1));
    let ridge = 0;
    for (let j = 0; j < 4; j++) {
      const axis = (j - 1.5) * (0.009 + 0.012 * fan) + 0.003 * (1 - fan);
      ridge += Math.exp(-(((x - axis) / 0.0038) ** 2));
    }
    const tendon = ridge * smooth(clamp((y + 0.083) / 0.022, 0, 1)) * Math.exp(-(((y + 0.019) / 0.052) ** 2));
    p.setXYZ(i, side * (x + 0.0025 * bone), y - foreL, z + back * (0.0026 * bone + 0.0015 * tendon));
  }
}

function sculpt(h: Hand) {
  const digits = [...h.f, h.thumb].map((d) => {
    const frame = new Mat4().fromArray(frameIn(d.j[1], h.vis));
    return { frame, back: frame.clone().invert(), len: d.len, width: d.r / 0.86 };
  });
  const v = new Vec3();
  const skin = ownShell(h.bareSkin!.geometry);
  const pos = skin.attributes.position.clone(), uv = new Float32Array(pos.count * 2);
  const bone = skin.attributes.skinIndex, weights = skin.attributes.skinWeight;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    uv[2 * i] = 0.5 + x * 5;
    uv[2 * i + 1] = 0.97 + y * 2.4;
    let key = 0;
    for (let j = 1; j < 4; j++) if (weights.getComponent(i, j) > weights.getComponent(i, key)) key = j;
    const finger = Math.floor((bone.getComponent(i, key) - 1) / 3);
    if (finger < 0) continue;
    const { frame, back, len, width } = digits[finger];
    v.set(x, y, z).applyMatrix4(frame);
    const along = -v.y, across = v.x / width;
    if (along < -len[0] * 0.76) continue;
    // There is no crease across the thumb web. Keep its shared triangles
    // out of the crease bands on the thumb's cylindrical projection.
    if (finger === 4 && along < len[1] * 0.35) continue;
    const section = along < 0 ? 272 + along / len[0] * 162
      : along < len[1] ? 272 + along / len[1] * 120 : 392 + (along - len[1]) / len[2] * 105;
    uv[2 * i] = ((finger % 4) * 128 + 64 + clamp(across, -1, 1) * 54) / 512;
    uv[2 * i + 1] = 1 - Math.min(510, section) / 512;

    // Lift the head of each joint on the back, taper the shaft and round the
    // fleshy pad below the nail. Don't enlarge the part inside a finger cuff.
    const pip = Math.exp(-((along / (0.61 * width)) ** 2));
    const dip = Math.exp(-(((along - len[1]) / (0.51 * width)) ** 2));
    const pad = Math.exp(-(((along - len[1] - len[2] * 0.61) / (0.45 * len[2])) ** 2));
    const waist = Math.exp(-(((along - len[1] * 0.5) / (0.34 * len[1])) ** 2));
    v.x *= 1 - 0.018 * waist - 0.036 * pad;
    if (v.z > 0) v.z += (0.00055 * pip + 0.00035 * dip) * clamp(v.z / width * 2, 0, 1);
    else v.z *= 1 + 0.11 * pad - 0.08 * pip - 0.07 * dip;
    v.applyMatrix4(back);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  // The closed end of the sculpt tucks inside the forearm. Continue the
  // forearm's oval across the overlap, flaring gradually into the palm.
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (h.build.fist || y < -0.03) continue;
    const r = Math.hypot(x / 0.029, z / 0.018);
    if (r < 0.7) continue;
    const along = smooth(clamp((y + 0.03) / 0.027, 0, 1));
    const fold = smooth(clamp((y - 0.001) / 0.006, 0, 1));
    const k = 1 + along * ((1.017 - fold * 0.12) / r - 1);
    pos.setXYZ(i, x * k, y, z * k);
  }
  if (!h.build.fist) wristRelief(pos, h.s);
  thumbWeb(pos, h.s);
  skin.setAttribute('position', pos);
  skin.setAttribute('normal', skin.attributes.normal.clone());
  skin.computeVertexNormals();
  const normal = skin.attributes.normal, original = new Vec3();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (h.build.fist || y < -0.016) continue;
    const along = smooth(clamp((y + 0.016) / 0.014, 0, 1));
    v.set(pos.getX(i) / (0.029 ** 2), 0, pos.getZ(i) / (0.018 ** 2)).normalize();
    v.lerp(original.fromBufferAttribute(normal, i), 1 - along).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  // The original colour buffer belongs to the Ranger's plain sculpt too.
  skin.setAttribute('color', skin.attributes.color.clone());
  if (!h.build.fist) handVeins(skin, -h.s, h.f);
  skin.setAttribute('uv', new Attribute(uv, 2));

  const nails = ownShell(h.nails.geometry);
  const plate = nails.attributes.position.clone(), shade = nails.attributes.color.clone();

  for (let i = 0; i < plate.count; i++) {
    const digit = nails.attributes.skinIndex.getX(i) / 3 - 1;
    const { frame, back, len, width } = digits[digit];
    v.set(plate.getX(i), plate.getY(i), plate.getZ(i)).applyMatrix4(frame);
    const t = clamp(((-v.y - len[1]) / len[2] - 0.26) / 0.6, 0, 1);
    const side = clamp(Math.abs(v.x) / (width * 0.5), 0, 1);
    // A shallow transverse arch, rolled corners at the free edge and a
    // recessed cuticle. Keep the existing sunk rim and tip-bone weights.
    v.x *= 0.87 + 0.15 * Math.sin(t * Math.PI);
    v.y -= 0.0009 * (1 - side * side) * t - 0.0011 * (1 - t) * side * side;
    v.z += 0.00037 * (1 - side * side) - 0.00006 * side;
    v.applyMatrix4(back);
    plate.setXYZ(i, v.x, v.y, v.z);
    const fold = clamp(1 - t * 7, 0, 1);
    const edge = clamp((t - 0.80 - 0.055 * side) * 7, 0, 1);
    const moon = clamp(1 - Math.abs(t - 0.17) * 9 - side * side, 0, 1);
    const bed = 1 - 0.35 * fold - 0.23 * side ** 6;
    shade.setXYZ(i, bed + 0.30 * edge, bed * 0.80 + 0.49 * edge + 0.24 * moon,
      bed * 0.76 + 0.48 * edge + 0.21 * moon);
  }
  nails.setAttribute('position', plate);
  nails.setAttribute('color', shade);
  nails.setAttribute('normal', nails.attributes.normal.clone());
  nails.computeVertexNormals();

  h.bareSkin!.geometry = skin;
  h.nails.geometry = nails;
  refineHand(h);
  const tips = ownShell(skin);
  tips.setIndex(h.skin.geometry.index);
  if (h.build.fist) return { skin, tips, nails, glove: h.glove.geometry };

  const glove = ownShell(h.glove.geometry), leather = glove.attributes.position.clone();
  const grain = new Float32Array(leather.count * 2);
  for (let i = 0; i < leather.count; i++) {
    const x = leather.getX(i), y = -leather.getY(i), z = leather.getZ(i);
    grain[2 * i] = 0.5 - h.s * x * 5;
    grain[2 * i + 1] = 1 - (y + 0.012) * 6;
    // A padded panel bridges the valleys between the metacarpals.
    const pad = clamp((z - 0.005) / 0.009, 0, 1) * clamp((0.11 - y) / 0.035, 0, 1)
      * clamp(y / 0.03, 0, 1) * clamp((0.055 - Math.abs(x)) / 0.016, 0, 1);
    leather.setZ(i, z + pad * Math.max(0, 0.0205 - z) * 0.54);
  }
  thumbWeb(leather, h.s);
  glove.setAttribute('position', leather);
  glove.setAttribute('normal', glove.attributes.normal.clone());
  glove.computeVertexNormals();
  glove.setAttribute('uv', new Attribute(grain, 2));
  return { skin, tips, nails, glove };
}

// The first glove used to draw 28,000 flecks and bind both hands in one frame.
// Keep partially painted sheets private if another build finishes between steps.
export function* prepareHandMaps(): Generator<void, void, undefined> {
  if (!skinMaps) {
    const maps = yield* fingerMaps();
    skinMaps ??= maps;
    yield;
  }
  if (!painted) {
    const maps = yield* palmMaps(skinMaps);
    painted ??= maps;
    yield;
  }
  if (!hideMaps) {
    const maps = yield* leatherMaps();
    hideMaps ??= maps;
    yield;
  }
}

export function wristSkin(mat: LitMaterial) {
  mat.roughness = 0.78;
  Object.assign(mat, pbrMaterialMaps(skinMaps ??= built(fingerMaps()), 1, 0.42));
}

export function mageHand(h: Hand): void {
  const key = h.glove.geometry;
  let cached = sideCache.get(key);
  if (!cached) {
    cached = sculpt(h);
    sideCache.set(key, cached);
  }
  h.glove.geometry = cached.glove;
  h.skin.geometry = cached.tips;
  h.bareSkin!.geometry = h.build.fist ? ownShell(cached.skin) : cached.skin;
  h.nails.geometry = cached.nails;
  for (const mesh of [h.bareSkin!, h.skin, h.glove]) {
    const mat = mesh.material as LitMaterial;
    const leather = mesh === h.glove;
    if (leather && h.build.fist) continue;
    mat.userData.triplanar = 0;
    if (leather) {
      Object.assign(mat, pbrMaterialMaps(hideMaps ??= built(leatherMaps()), 1, 0.6));
      mat.color.set(0xffffff);
    } else {
      painted ??= built(palmMaps(skinMaps ??= built(fingerMaps())));
      Object.assign(mat, pbrMaterialMaps(painted, 1, 0.65));
      mat.roughness = 0.69;
    }
  }
  const nail = h.nails.material as LitMaterial;
  if (!h.build.fist) nail.color.multiplyScalar(1.12);
  nail.roughness = 0.42;
}
