// Every design the furniture's worker builds is the page's own build (the review of #1463): the worker builds each
// piece off the page and sends it packed
// (src/furniture/world/furnitureBuild.worker.ts, furniturePack.ts), and the page makes
// it again (furnitureUnpack.ts). Each is built here both ways and held to the other: its nodes, their places and
// flags, every geometry's arrays to the bit, each material's fields and colours, each map the same object or the
// same pixels, and the moving ones posed by the worker at a few ages against the page's own animation.
import { designs } from '../../../../src/furniture/data/joinery';
import { Mesh, type Material, type Node, type Texture } from '../../../../src/engine/api/index.ts';
import { FIELDS } from '../../../../src/engine/api/material/index.ts';
import { builtPiece, type Animate } from '../../../../src/furniture/world/joinery/joinery';
import {
  askAgain,
  askBuilt,
  FURNITURE_WORKER,
  takeBuilt,
  whenCome,
} from '../../../../src/furniture/world/furnitureWorker';
import type { Lab } from '../lab';
import { caught, type Found, type Planted, type Steps } from '../uiKit';

/** the ages each moving design is posed at, both ways (s) */
const AGES = [0.4, 0.9, 3.3, 7.9, 15.2];
/** how far apart two places may be (the worker's are sent as 32-bit floats) */
const PLACE_APART = 1e-4;
/** real frames given the worker to answer a pose */
const POSE_FRAMES = 20;
/** what a picture may differ by and still be the same, read as the means of its blocks of `block` pixels a side: the
 *  worker paints on the CPU, the page on the GPU, and a stroke's edge is covered apart by them (2 to 3.6% of the
 *  values 16 steps of 255 apart or more, up to 81, every one where the picture is opaque: the weaves', the oven's;
 *  in blocks of 4 the weaves' thin gilt lines still read 0.2 to 0.4% apart, in blocks of 8 none) */
const PICTURE = { block: 8, step: 12, share: 0.002 };
const SAME_CANARY: Planted = {
  name: 'not the page\'s build',
  what: 'a part of a worker-built piece moved 1 cm',
};
const PICTURE_CANARY: Planted = {
  name: 'its map\'s blocks',
  what: 'a bar painted across a worker-built picture',
};
const POSE_CANARY: Planted = {
  name: 'posed apart from the page',
  what: 'the worker\'s pose asked for an age a second on',
};

/** The parts of `contents` in walk order, the root left out. */
function partsOf(contents: Node): Node[] {
  const parts: Node[] = [];
  contents.traverse((part) => { if (part !== contents) parts.push(part); });
  return parts;
}

const placeOf = (part: Node): number[] => [...part.position.toArray(), ...part.quaternion.toArray(),
  ...part.scale.toArray()];

/** user data as JSON, its dev boxes left out (they're boxes on the page and corners in the pack) */
function userDataOf(part: Node): string {
  const { mergedParts, ...rest } = part.userData;
  return JSON.stringify({ ...rest, parts: (mergedParts as unknown[] | undefined)?.length ?? 0 });
}

/** a picture's pixels, drawn onto a canvas of the CPU's */
function pixelsOf(image: CanvasImageSource & { width: number; height: number }): Uint8ClampedArray {
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, image.width, image.height).data;
}

/** a picture's means over blocks of `PICTURE.block` pixels a side, each channel */
function blockMeans(pixels: Uint8ClampedArray, width: number, height: number): Float32Array {
  const side = PICTURE.block;
  const across = Math.ceil(width / side);
  const means = new Float32Array(across * Math.ceil(height / side) * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const block = (Math.floor(y / side) * across + Math.floor(x / side)) * 4;
      for (let channel = 0; channel < 4; channel++) {
        means[block + channel] += pixels[(y * width + x) * 4 + channel] / (side * side);
      }
    }
  }
  return means;
}

/** the share of two pictures' block means more than `PICTURE.step` apart */
function blocksApart(one: Float32Array, other: Float32Array): number {
  let apart = 0;
  for (let i = 0; i < one.length; i++) {
    if (Math.abs(one[i] - other[i]) > PICTURE.step) apart++;
  }
  return apart / one.length;
}

/** where two maps differ, or null: the same map, the same recipe's, or pixels within `PICTURE` */
function mapApart(page: Texture | null, worker: Texture | null): string | null {
  if (page === worker) return null;
  if (!page || !worker) return `a map on one side alone`;
  if (page.image === worker.image) return null;
  const a = page.image as HTMLCanvasElement;
  const b = worker.image as ImageBitmap;
  if (a.width !== b.width || a.height !== b.height)
    return `its map ${a.width}x${a.height} against ${b.width}x${b.height}`;
  const one = pixelsOf(a);
  const other = pixelsOf(b);
  const blocks = blocksApart(blockMeans(one, a.width, a.height), blockMeans(other, b.width, b.height));
  if (blocks > PICTURE.share) return `its map's blocks ${(blocks * 100).toFixed(1)}% apart`;
  for (const field of ['wrapS', 'wrapT', 'colorSpace', 'flipY', 'anisotropy', 'generateMipmaps'] as const) {
    if (page[field] !== worker[field])
      return `its map's ${field} ${String(page[field])} against ${String(worker[field])}`;
  }
  if (!page.repeat.equals(worker.repeat)) return 'its map\'s repeat';
  return null;
}

/** the canary's bar: a worker-built picture (no recipe's) drawn again with a dark bar across its middle */
let barred = false;
function barAcrossAPicture(contents: Node): void {
  if (barred) return;
  for (const part of partsOf(contents)) {
    if (!(part instanceof Mesh)) continue;
    for (const material of [part.material].flat()) {
      for (const value of Object.values(material[FIELDS])) {
        const map = value as Texture | null;
        if (!(map?.image instanceof ImageBitmap)) continue;
        const canvas = new OffscreenCanvas(map.image.width, map.image.height);
        const context = canvas.getContext('2d')!;
        context.drawImage(map.image, 0, 0);
        context.fillStyle = '#000';
        context.fillRect(0, canvas.height * 0.45, canvas.width, canvas.height * 0.1);
        map.image = canvas as unknown as ImageBitmap;
        barred = true;
        return;
      }
    }
  }
}

/** where two materials differ, or null */
function materialApart(page: Material, worker: Material): string | null {
  if (page === worker) return null;
  const a = page[FIELDS];
  const b = worker[FIELDS];
  for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const one = a[name];
    const other = b[name];
    if (one && typeof one === 'object' || other && typeof other === 'object') {
      const apart = mapApart(one as Texture | null, other as Texture | null);
      if (apart) return `${page.name || 'a material'}'s ${name}: ${apart}`;
    } else if (one !== other) return `${page.name || 'a material'}'s ${name} ${String(one)} against ${String(other)}`;
  }
  const colours = page as unknown as Record<string, { equals?: (c: unknown) => boolean }>;
  for (const name of ['color', 'emissive', 'sheenColor', 'normalScale']) {
    const colour = colours[name];
    if (colour?.equals && !colour.equals((worker as unknown as Record<string, unknown>)[name])) {
      return `${page.name || 'a material'}'s ${name}`;
    }
  }
  return null;
}

/** where two geometries' arrays differ, or null */
function geometryApart(page: Mesh, worker: Mesh): string | null {
  const a = page.geometry;
  const b = worker.geometry;
  const names = Object.keys(a.attributes).sort().join();
  if (names !== Object.keys(b.attributes).sort().join()) return `attributes ${names}`;
  for (const name of Object.keys(a.attributes)) {
    const one = a.attributes[name].array;
    const other = b.attributes[name].array;
    if (one.length !== other.length) return `${name} of ${one.length} against ${other.length}`;
    for (let i = 0; i < one.length; i++) if (one[i] !== other[i]) return `${name}[${i}] ${one[i]} against ${other[i]}`;
  }
  const one = a.index?.array ?? [];
  const other = b.index?.array ?? [];
  if (one.length !== other.length) return `an index of ${one.length} against ${other.length}`;
  for (let i = 0; i < one.length; i++) if (one[i] !== other[i]) return `index[${i}]`;
  if (JSON.stringify(a.groups) !== JSON.stringify(b.groups)) return 'its groups';
  return null;
}

/** where two parts' places differ, or null */
function placeApart(page: Node, worker: Node): string | null {
  const one = placeOf(page);
  const other = placeOf(worker);
  const most = Math.max(...one.map((value, k) => Math.abs(value - other[k])));
  return most > PLACE_APART ? `placed ${most.toFixed(4)} apart` : null;
}

/** where two parts differ, or null */
function partApart(page: Node, worker: Node): string | null {
  if ((page instanceof Mesh) !== (worker instanceof Mesh)) return 'a mesh on one side alone';
  if (page.name !== worker.name) return `named ${page.name} against ${worker.name}`;
  const flags = (part: Node) => [part.visible, part.castShadow, part.receiveShadow, part.frustumCulled,
    part.renderOrder, part.layers.mask, part.matrixAutoUpdate, part.rotation.order].join();
  if (flags(page) !== flags(worker)) return `flags ${flags(page)} against ${flags(worker)}`;
  if (userDataOf(page) !== userDataOf(worker)) return `user data ${userDataOf(page)} against ${userDataOf(worker)}`;
  const placed = placeApart(page, worker);
  if (placed) return placed;
  if (!(page instanceof Mesh) || !(worker instanceof Mesh)) return null;
  const geometry = geometryApart(page, worker);
  if (geometry) return geometry;
  const one = [page.material].flat();
  const other = [worker.material].flat();
  if (one.length !== other.length) return `${one.length} materials against ${other.length}`;
  for (const [k, material] of one.entries()) {
    const apart = materialApart(material, other[k]);
    if (apart) return apart;
  }
  return null;
}

/** where `id`'s two builds differ, or null */
function pieceApart(page: Node, worker: Node): string | null {
  const one = partsOf(page);
  const other = partsOf(worker);
  if (one.length !== other.length) return `${one.length} parts against ${other.length}`;
  for (const [k, part] of one.entries()) {
    const apart = partApart(part, other[k]);
    if (apart) return `part ${k} (${part.name || part.constructor.name}): ${apart}`;
  }
  return null;
}

/** The worker's pose of a piece at `age`: asked, answered and laid on its parts (a frame behind, as in play). */
async function posedAt(animate: Animate, age: number): Promise<void> {
  for (let frame = 0; frame < POSE_FRAMES; frame++) {
    animate(age);
    await window.__labClock.realFrame();
  }
  animate(age);
}

/** where a moving piece's poses differ at `AGES`, or null */
async function posesApart(page: Node, pageAnimate: Animate, worker: Node, workerAnimate: Animate,
  canary: boolean): Promise<string | null> {
  const one = partsOf(page);
  const other = partsOf(worker);
  for (const age of AGES) {
    pageAnimate(age);
    await posedAt(workerAnimate, canary ? age + 1 : age);
    for (const [k, part] of one.entries()) {
      const apart = placeApart(part, other[k]);
      if (apart) return `at ${age} s part ${k} (${part.name || 'unnamed'}) ${apart}`;
    }
  }
  return null;
}

async function compareAll(found: Found, canary: boolean): Promise<void> {
  const ids = designs.slice();
  const start = window.__labClock.realNow();
  askAgain(ids);
  askBuilt(ids);
  await whenCome(ids);
  found.lines.push(`the worker built ${ids.length} designs in ${(window.__labClock.realNow() - start).toFixed(0)} ms`);
  let same = 0;
  let moving = 0;
  for (const id of ids) {
    const fromWorker = takeBuilt(id);
    if (!fromWorker) {
      found.problems.push(`${id}: not built by the worker`);
      continue;
    }
    const onPage = builtPiece(id);
    if (canary && id === ids[0]) partsOf(fromWorker.contents).find((part) => part instanceof Mesh)!.position.x += 0.01;
    if (canary && id !== ids[0]) barAcrossAPicture(fromWorker.contents);
    const apart = pieceApart(onPage.contents, fromWorker.contents);
    if (apart) {
      found.problems.push(`${id}: not the page's build: ${apart}`);
      continue;
    }
    if (!!onPage.animate !== !!fromWorker.animate) {
      found.problems.push(`${id}: moves on one side alone`);
      continue;
    }
    if (onPage.animate && fromWorker.animate) {
      moving++;
      const posed = await posesApart(onPage.contents, onPage.animate, fromWorker.contents, fromWorker.animate, canary);
      if (posed) {
        found.problems.push(`${id}: posed apart from the page ${posed}`);
        continue;
      }
    }
    same++;
  }
  found.lines.push(`${same} of ${ids.length} the page's own build (${moving} moving, posed at ${AGES.join(', ')} s)`);
}

const STATE: Steps = {
  order: 206,
  open() {},
  async check(canary, _lab: Lab) {
    const found: Found = { lines: [], problems: [] };
    FURNITURE_WORKER.on = true;
    await compareAll(found, canary);
    return found;
  },
  close() {},
  canary: caught(SAME_CANARY, PICTURE_CANARY, POSE_CANARY),
};
export default STATE;
