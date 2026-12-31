// What the Homestead's furniture keeps on the GPU (the review of #1463: "what the game makes is weighed"). Every
// design is built and each picture its materials read is counted once, by its pixels and their smaller levels, with
// the inlaid floors' finishes beside them; the whole is held to a budget and no one picture past its own. The
// owl's face, the loft's rugs, the inlaid floors and the map and chart prints were painted larger than any view
// shows them, 103 MB with every design owned; they're half their side now.
import { canvasOf, pbrMaterialMaps, textureFromCanvas, type PBRCanvases } from '../../../../src/core/textures';
import { designs, type Design } from '../../../../src/furniture/data/joinery';
import { Box3, LitMaterial, Mesh, Vec3, type Node } from '../../../../src/engine/api/index.ts';
import { plane } from '../../../../src/engine/api/shapes/index.ts';
import { inlaidFloor } from '../../../../src/furniture/world/inlaidFloor';
import { furnitureNode, unpacked, unpackFurniture } from '../../../../src/furniture/world/furniture';
import { disposeFurnitureModel, furnitureModel } from '../../../../src/furniture/ui/furnitureView';
import type { Lab, Pictured } from '../lab';
import { boundsOf } from '../sceneApi.ts';
import { cameraOn, shoot, studio, type Shot } from '../studio';
import { everyRoomReady, readyEveryRoom } from '../../../../src/game/rooms';
import { pinRooms, roomsPinned } from '../../../../src/game/roomsAhead';
import { AHEAD } from '../../../../src/engine/pipelinesAside';
import { heldNow, largestLines, ledgerKept, sumLine, sumOf } from '../gpuHeld';
import { caught, type Found, type Planted, type Steps } from '../uiKit';

/** the most every design's pictures and the inlaid finishes may hold on the GPU together (MB): 56 with all owned */
const ALL_MOST_MB = 60;
/** the most one picture may hold (MB): a 512 by 1024, with its levels */
const ONE_MOST_MB = 2.8;
/** how many of the largest are named */
const NAMED = 6;
/** the floor finishes painted for the Homestead alone (`furniture/world/homeFinishes.ts`: 4 and 5) */
const INLAID = [4, 5];
const BIG_CANARY: Planted = {
  name: 'Picture past its budget',
  what: 'a 2048 square map hung on the trestle table',
};

/** the fields a material reads a picture by (its accessors: `Object.values` meets none of them) */
const MAP_FIELDS = ['map', 'alphaMap', 'roughnessMap', 'metalnessMap', 'normalMap', 'bumpMap', 'emissiveMap',
  'sheenColorMap'] as const;

/** A picture as counted: its size and where it was first met. */
interface Picture {
  width: number;
  height: number;
  where: string;
}

/** A picture's bytes on the GPU with its smaller levels (MB): four bytes a pixel, a third more for the levels. */
const megabytes = (picture: Picture): number => picture.width * picture.height * 4 * 4 / 3 / 2 ** 20;

/** Each picture a node's materials read, keyed by the picture itself (a map's clones share it). */
function picturesOf(root: Node, where: string, into: Map<object, Picture>): void {
  root.traverse((part) => {
    const mesh = part as Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      const fields = material as unknown as Record<string, { image?: { width?: number; height?: number } } | null>;
      for (const name of MAP_FIELDS) {
        const image = fields[name]?.image;
        if (image?.width && image.height && !into.has(image)) {
          into.set(image, { width: image.width, height: image.height, where });
        }
      }
    }
  });
}

/** The inlaid finishes' three maps each. */
function finishPictures(into: Map<object, Picture>): void {
  for (const kind of INLAID) {
    const maps: PBRCanvases = inlaidFloor(kind);
    for (const canvas of [maps.albedo, maps.normal, maps.rough]) {
      if (!into.has(canvas)) into.set(canvas, { width: canvas.width, height: canvas.height, where: `floor ${kind}` });
    }
  }
}

/** A 2048 square map hung on the trestle table, taken down by the function returned. */
function plantBig(): () => void {
  const board = new Mesh(plane(0.2, 0.2), new LitMaterial({ map: textureFromCanvas(canvasOf(2048)) }));
  furnitureNode('trestle').add(board);
  return () => furnitureNode('trestle').remove(board);
}

/** the largest things the game holds named, as booted and with the furniture handed over */
const GAME_NAMED = 12;
/** frames drawn after the furniture is handed to the engine, for its textures to be made */
const HAND_OVER_FRAMES = 8;

/** What the whole game holds on the GPU as booted (the lab's boot warms every place, hero and foe), and what every
 *  design and finish adds once handed to the engine, both read off the page's ledger of what its devices hold. */
async function weighGame(lab: Lab, found: Found): Promise<void> {
  if (!ledgerKept()) {
    found.lines.push('the page keeps no ledger of what the GPU holds (a lab before it)');
    return;
  }
  const mark = performance.now();
  const nodes = designs.map(id => furnitureNode(id as Design));
  const finishes = INLAID.map(
    kind => new Mesh(plane(1, 1), new LitMaterial(pbrMaterialMaps(inlaidFloor(kind), 0.5, 0.71)))
  );
  AHEAD.prepare?.([...nodes, ...finishes]);
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    for (let i = 0; i < HAND_OVER_FRAMES; i++) {
      await lab.step(1);
      await window.__labClock.realFrame();
    }
  } finally {
    lab.drawing = drawing;
  }
  const added = heldNow().filter((held) => held.at >= mark);
  found.lines.push(sumLine('every design and finish adds', sumOf(added)), ...largestLines(added, NAMED));
}

/** Every design built and its pictures and the finishes' weighed. */
function weigh(found: Found, canary: boolean): void {
  for (const id of designs) if (!unpacked(id)) unpackFurniture(id);
  const takeDown = canary ? plantBig() : null;
  const pictures = new Map<object, Picture>();
  try {
    for (const id of designs) picturesOf(furnitureNode(id as Design), id, pictures);
    finishPictures(pictures);
  } finally {
    takeDown?.();
  }
  const sorted = [...pictures.values()].sort((a, b) => megabytes(b) - megabytes(a));
  const all = sorted.reduce((sum, picture) => sum + megabytes(picture), 0);
  found.lines.push(
    `${sorted.length} pictures, ${all.toFixed(1)} MB on the GPU with their levels (at most ${ALL_MOST_MB})`
  );
  for (const picture of sorted.slice(0, NAMED)) {
    found.lines.push(`  ${picture.where}: ${picture.width}x${picture.height}, ${megabytes(picture).toFixed(2)} MB`);
  }
  if (all > ALL_MOST_MB) found.problems.push(`The furniture's pictures hold ${all.toFixed(1)} MB, past ${ALL_MOST_MB}`);
  for (const picture of sorted.filter((one) => megabytes(one) > ONE_MOST_MB)) {
    found.problems.push(`Picture past its budget: ${picture.where}'s ${picture.width}x${picture.height}`);
  }
}

/** the pieces whose pictures were halved, each pictured whole and close where its picture lies (a share of its box
 *  round a point in it, each axis 0 to 1) */
const SHRUNK: readonly { id: Design; close: [number, number, number] }[] = [
  { id: 'barnOwl', close: [0.5, 0.82, 0.6] },
  { id: 'tideGlobe', close: [0.5, 0.7, 0.8] },
  { id: 'chart', close: [0.5, 0.8, 0.5] },
  { id: 'roseLight', close: [0.5, 0.6, 0.5] },
  { id: 'garnetWeave', close: [0.5, 0.5, 0.5] },
];
/** how much of a piece's box a close shot frames */
const CLOSE_SHARE = 0.3;

/** A box `share` of `whole`'s size round the point `at` of it. */
function partOf(whole: Box3, at: [number, number, number], share: number): Box3 {
  const size = whole.getSize(new Vec3());
  const middle = new Vec3(...at).multiply(size).add(whole.min);
  const half = size.multiplyScalar(share / 2);
  return new Box3(middle.clone().sub(half), middle.clone().add(half));
}

/** `id`'s showroom piece in the studio, pictured from the front and above, whole and close. */
async function piecePictured(lab: Lab, id: Design, close: [number, number, number]): Promise<Pictured> {
  const scene = studio(true);
  const piece = furnitureModel(id);
  scene.add(piece);
  scene.updateMatrixWorld(true);
  const whole = boundsOf(piece);
  const near = partOf(whole, close, CLOSE_SHARE);
  const shots: Shot[] = [
    { name: 'whole', camera: cameraOn(whole, [0.3, 0.5, 1]) },
    { name: 'close', camera: cameraOn(near, [0.2, 0.6, 1]) },
    { name: 'close above', camera: cameraOn(near, [0, 1, 0.3], [0, 0, -1]) },
  ];
  try {
    return { label: id, tiles: (await shoot(lab, scene, shots)).tiles, notes: [`${id}, whole and close`] };
  } finally {
    scene.remove(piece);
    disposeFurnitureModel(piece);
  }
}

/** The two inlaid floors as the room lays them
 * (`furniture/world/homeFinishes.ts`: at 0.5 a metre), a metre and a half of each,
 *  from a standing eye's height and close. */
async function floorsPictured(lab: Lab): Promise<Pictured> {
  const scene = studio(true);
  const floors = INLAID.map((kind, i) => {
    const material = new LitMaterial({ color: [0xd1a77e, 0xdedbd1][i] });
    Object.assign(material, pbrMaterialMaps(inlaidFloor(kind), .5, .71));
    const floor = new Mesh(plane(1.5, 1.5), material);
    floor.rotation.x = -Math.PI / 2;
    floor.position.x = (i - 0.5) * 1.6;
    scene.add(floor);
    return floor;
  });
  scene.updateMatrixWorld(true);
  const both = boundsOf(floors[0]).union(boundsOf(floors[1]));
  const near = partOf(both, [0.25, 0.5, 0.5], 0.25);
  const shots: Shot[] = [
    { name: 'both', camera: cameraOn(both, [0, 1, 0.9], [0, 0, -1]) },
    { name: 'close', camera: cameraOn(near, [0, 1, 0.6], [0, 0, -1]) },
  ];
  try {
    return { label: 'inlaid floors', tiles: (await shoot(lab, scene, shots)).tiles, notes: ['floors 4 and 5'] };
  } finally {
    for (const floor of floors) scene.remove(floor);
  }
}

let pinned = false;
let boot: string[] = [];

const STATE: Steps = {
  order: 288,
  async open(lab) {
    pinned = roomsPinned();
    // A player's cold boot owns no furniture nodes. Record it before preparing even the room.
    const before = ledgerKept() ? heldNow() : null;
    boot = before ? [sumLine('the game as booted', sumOf(before)), ...largestLines(before, GAME_NAMED)] : [];
    if (everyRoomReady(['home'])) return;
    const until = window.__labClock.realNow() + 60000;
    try {
      let failed = false;
      const ready = readyEveryRoom(['home']);
      void ready.catch(() => { failed = true; });
      while (!failed && !everyRoomReady(['home'])) {
        if (window.__labClock.realNow() > until) throw new Error('Furniture textures waited 60 s for the Homestead');
        await lab.step(1);
        await window.__labClock.realFrame();
      }
      await ready;
    } catch (error) {
      pinRooms(pinned);
      throw error;
    }
  },
  async check(canary, lab) {
    const found: Found = { lines: [...boot], problems: [] };
    weigh(found, canary);
    if (!canary) await weighGame(lab, found);
    return found;
  },
  close() {
    pinRooms(pinned);
    boot = [];
  },
  async pictures(lab) {
    const shown: Pictured[] = [];
    for (const { id, close } of SHRUNK) shown.push(await piecePictured(lab, id, close));
    shown.push(await floorsPictured(lab));
    return shown;
  },
  canary: caught(BIG_CANARY),
};
export default STATE;
