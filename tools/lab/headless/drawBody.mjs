// A hero drawn in Node, with no browser and no GPU: every triangle of his body where its bones have it now, shaded flat
// into a picture with a depth buffer. Plain colours, his left leg blue and his right one red, so a pose and which foot
// is where are read at a glance (`lab strides --film`). What he truly looks like is `lab stride --film`'s to show.
import { createCanvas } from '@napi-rs/canvas';

// (kept from before `paintNothing` blanks every canvas)
const putPixels = Object.getPrototypeOf(createCanvas(1, 1).getContext('2d')).putImageData;

/** a picture's size (pixels), and how much of the world it is tall (m) */
const PICTURE = { wide: 324, tall: 540, metres: 2.5 };
/** where each view stands from him: round from the way he faces, and up (deg) */
const VIEWS = { front: [0, 8], left: [90, 8], back: [180, 8], third: [180, 20], right: [-90, 8], top: [180, 80] };
/** the floor's lines, this far apart (m) and this far off him at most, so a foot that slides is seen to */
const FLOOR = { apart: 0.5, off: 2, wide: 0.012 };
const COLOURS = { L: [86, 132, 214], R: [214, 92, 78], floor: [150, 150, 150], back: 58 };
/** how much of a face is lit whichever way it faces, and where the light stands from the camera */
const LIT = { always: 0.35, from: [-0.4, 0.6, 0.7] };
const JPEG = 85;
const DEG = Math.PI / 180;

/** Draws a hero's `root`, his meshes as they are when asked. */
export class BodyDrawing {
  /** @param {{ traverseVisible: (each: (node: any) => void) => void }} root the model's root
   *  @param {{ thighL: object, thighR: object }} joints his joints, to tell one leg from the other */
  constructor(root, joints) {
    this.root = root;
    this.joints = joints;
    this.pictures = 0;
    this.triangles = 0;
    this.took = 0;
    this.depth = new Float32Array(PICTURE.wide * PICTURE.tall);
    this.pixels = new Uint8ClampedArray(PICTURE.wide * PICTURE.tall * 4);
  }

  /**
   * A JPEG of him from each of `views` (`VIEWS`), the camera held on `at` and turned with `facing` (rad).
   * @returns {{ url: string, width: number, height: number }[]}
   */
  from(views, at, facing) {
    const began = performance.now();
    const soups = this.trianglesNow();
    this.triangles = soups.reduce((sum, { points, index }) => sum + (index?.length ?? points.length / 3) / 3, 0);
    const pictures = views.map((view) => {
      if (!VIEWS[view]) throw new Error(`strides: no view ${view} (it has: ${Object.keys(VIEWS).join(', ')})`);
      return this.picture(soups, cameraAt(at, facing + VIEWS[view][0] * DEG, VIEWS[view][1] * DEG));
    });
    this.pictures += views.length;
    this.took += performance.now() - began;
    return pictures;
  }

  /** What the pictures cost, a line. */
  cost() {
    const each = this.took / Math.max(1, this.pictures);
    return `drew ${this.pictures} pictures of ${this.triangles} triangles, ${each.toFixed(0)} ms each`;
  }

  /** Each mesh he shows, its points in the world, its triangles and their colour. */
  trianglesNow() {
    const soups = [];
    this.root.traverseVisible((mesh) => {
      if (!mesh.isMesh || !mesh.geometry?.getAttribute('position') || !(mesh.layers.mask & 1)) return;
      soups.push({ points: pointsOf(mesh), index: mesh.geometry.index?.array, colour: this.colourOf(mesh) });
    });
    return soups;
  }

  /** What colour a mesh is drawn: its leg's, or its own material's. */
  colourOf(mesh) {
    const leg = this.legOf(mesh);
    if (leg) return COLOURS[leg];
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const { r = 0.5, g = 0.5, b = 0.5 } = material?.color ?? {};
    return [r, g, b].map((share) => 90 + 150 * Math.sqrt(Math.min(1, share)));
  }

  /** The leg a mesh is part of (`L`, `R`; undefined for none): the joint it hangs from, or its skin's first bone. */
  legOf(mesh) {
    const bones = mesh.isSkinnedMesh ? mesh.geometry.getAttribute('skinIndex') : undefined;
    const from = bones ? mesh.skeleton.bones[bones.getComponent(0, 0)] : mesh;
    for (let node = from; node; node = node.parent) {
      if (node === this.joints.thighL) return 'L';
      if (node === this.joints.thighR) return 'R';
    }
    return undefined;
  }

  picture(soups, camera) {
    this.depth.fill(-Infinity);
    this.pixels.fill(COLOURS.back);
    this.floor(camera);
    for (const soup of soups) this.fill(soup, camera);
    for (let i = 3; i < this.pixels.length; i += 4) this.pixels[i] = 255;
    const canvas = createCanvas(PICTURE.wide, PICTURE.tall);
    const pen = canvas.getContext('2d');
    const image = pen.createImageData(PICTURE.wide, PICTURE.tall);
    image.data.set(this.pixels);
    putPixels.call(pen, image, 0, 0);
    const url = `data:image/jpeg;base64,${canvas.toBuffer('image/jpeg', JPEG).toString('base64')}`;
    return { url, width: PICTURE.wide, height: PICTURE.tall };
  }

  /** Lines on the floor that stay where they are in the world as he goes over them. */
  floor(camera) {
    const { apart, off, wide } = FLOOR;
    const [midX, , midZ] = camera.at;
    const first = (mid) => Math.ceil((mid - off) / apart) * apart;
    const strip = (x0, z0, x1, z1) => {
      const points = Float32Array.of(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1);
      this.fill({ points, index: [0, 2, 1, 0, 3, 2], colour: COLOURS.floor }, camera);
    };
    for (let x = first(midX); x < midX + off; x += apart) strip(x - wide, midZ - off, x + wide, midZ + off);
    for (let z = first(midZ); z < midZ + off; z += apart) strip(midX - off, z - wide, midX + off, z + wide);
  }

  /** A soup's triangles, each into the pixels it covers nearest the camera. */
  fill({ points, index, colour }, camera) {
    const seen = camera.see(points);
    const corners = index ? index.length : points.length / 3;
    for (let k = 0; k < corners; k += 3) {
      const a = 3 * (index ? index[k] : k);
      const b = 3 * (index ? index[k + 1] : k + 1);
      const c = 3 * (index ? index[k + 2] : k + 2);
      this.triangle(seen, a, b, c, colour);
    }
  }

  triangle(seen, a, b, c, colour) {
    const ax = seen[a], ay = seen[a + 1], bx = seen[b], by = seen[b + 1], cx = seen[c], cy = seen[c + 1];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-6) return;
    const { wide, tall } = PICTURE;
    const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
    const right = Math.min(wide - 1, Math.floor(Math.max(ax, bx, cx)));
    const top = Math.max(0, Math.ceil(Math.min(ay, by, cy)));
    const low = Math.min(tall - 1, Math.floor(Math.max(ay, by, cy)));
    if (left > right || top > low) return;
    const light = litBy(seen, a, b, c);
    for (let y = top; y <= low; y++) {
      for (let x = left; x <= right; x++) {
        const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area;
        const w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
        if (v < 0 || w < 0 || v + w > 1) continue;
        const near = seen[a + 2] * (1 - v - w) + seen[b + 2] * v + seen[c + 2] * w;
        const at = y * wide + x;
        if (near <= this.depth[at]) continue;
        this.depth[at] = near;
        for (let part = 0; part < 3; part++) this.pixels[4 * at + part] = colour[part] * light;
      }
    }
  }
}

/** each geometry's points, and its skin's bones and weights, as plain numbers: read through their attributes point by
 *  point, a picture took two seconds */
const numbers = new WeakMap();

function numbersOf({ geometry }) {
  const known = numbers.get(geometry);
  if (known) return known;
  const flat = (name, each) => {
    const attribute = geometry.getAttribute(name);
    if (!attribute) return null;
    const values = new Float32Array(attribute.count * each);
    for (let i = 0; i < values.length; i++) values[i] = attribute.getComponent(Math.floor(i / each), i % each);
    return values;
  };
  const made = { at: flat('position', 3), bones: flat('skinIndex', 4), weights: flat('skinWeight', 4) };
  numbers.set(geometry, made);
  return made;
}

/** A mesh's points in the world, a skinned one's where its bones have them. */
function pointsOf(mesh) {
  const { at, bones, weights } = numbersOf(mesh);
  const points = new Float32Array(at.length);
  if (!mesh.isSkinnedMesh || !bones) {
    for (let i = 0; i < at.length; i += 3) carry(mesh.matrixWorld.elements, at, i, 1, points);
    return points;
  }
  const moves = movesOf(mesh);
  for (let i = 0, k = 0; i < at.length; i += 3, k += 4) {
    for (let j = k; j < k + 4; j++) if (weights[j]) carry(moves[bones[j]], at, i, weights[j], points);
  }
  return points;
}

/** Where each bone of a skinned mesh takes a point of it, from as it was bound to the world. */
function movesOf(mesh) {
  const back = mesh.matrixWorld.clone().multiply(mesh.bindInverseNow());
  return mesh.skeleton.bones.map((bone, k) => {
    const move = back.clone().multiply(bone.matrixWorld).multiply(mesh.skeleton.boneInverses[k]);
    return move.multiply(mesh.bindMatrix).elements;
  });
}

/** Adds point `i` of `at` moved by `matrix`, `share` of it, to the same point of `into`. */
function carry(matrix, at, i, share, into) {
  const x = at[i], y = at[i + 1], z = at[i + 2];
  into[i] += share * (matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]);
  into[i + 1] += share * (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]);
  into[i + 2] += share * (matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]);
}

/** A camera that sees with no perspective, `turned` round from ahead and `raised` (rad), on `at`. */
function cameraAt({ x, y, z }, turned, raised) {
  const { wide, tall, metres } = PICTURE;
  const scale = tall / metres;
  const [sinT, cosT, sinR, cosR] = [Math.sin(turned), Math.cos(turned), Math.sin(raised), Math.cos(raised)];
  return {
    at: [x, y, z],
    /** The points as pixels across and down, and how near each is (m). */
    see(points) {
      const seen = new Float32Array(points.length);
      for (let i = 0; i < points.length; i += 3) {
        const dx = points[i] - x, dy = points[i + 1] - y, dz = points[i + 2] - z;
        const towards = dx * sinT + dz * cosT;
        seen[i] = wide / 2 + (dx * cosT - dz * sinT) * scale;
        seen[i + 1] = tall / 2 - (dy * cosR - towards * sinR) * scale;
        seen[i + 2] = (towards * cosR + dy * sinR) * scale;
      }
      return seen;
    },
  };
}

/** How brightly a face is lit, from its three points as seen (both its sides alike). */
function litBy(seen, a, b, c) {
  const ux = seen[b] - seen[a], uy = seen[a + 1] - seen[b + 1], uz = seen[b + 2] - seen[a + 2];
  const vx = seen[c] - seen[a], vy = seen[a + 1] - seen[c + 1], vz = seen[c + 2] - seen[a + 2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const side = (nz < 0 ? -1 : 1) / (Math.hypot(nx, ny, nz) || 1);
  nx *= side;
  ny *= side;
  nz *= side;
  const facing = nx * LIT.from[0] + ny * LIT.from[1] + nz * LIT.from[2];
  return LIT.always + (1 - LIT.always) * Math.max(0, facing);
}
