// `npm run castle -- pieces`: the castle's furniture and props each alone before a wall, on one sheet, with what each
// is drawn with. The pieces are the place's own, taken out of it by the names it stands them under, so none is listed
// here; `design:<id>` is one of the Homestead's (src/furniture), to hold the castle's beside.
import {
  boundsOf, DirectionalLight, HemisphereLight, Mesh, Node, PointLight, Vec3,
} from '../../src/engine/api/index.ts';
import type { Box3, InstancedMesh, PerspectiveCamera } from '../../src/engine/api/index.ts';
import * as shapes from '../../src/engine/api/shapes/index.ts';
import { everyMapCome } from '../../src/core/textures';
import type { Design } from '../../src/furniture/data/joinery';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { buildKeep } from '../../src/world/castle/keepRoom';
import { castleMats, type CastleMats } from '../../src/world/castle/mats';
import { buildCastle } from '../../src/world/castle/room';
import { countsOf } from '../lab/page/studio';

/** A sheet of pieces, as a picture's data URL, and a line for each. */
export interface Sheet { url: string; said: string[] }

/** the page's own frame names a Homestead's piece begins with */
const DESIGN = 'design:';
/** a tile of the sheet (px), its label's height, and how many stand in a row */
const TILE = { wide: 520, high: 400, label: 26, row: 4 };
/** how the camera looks at a piece: round from its front and down on it (rad), its field of view (degrees) and the room
 *  left round it */
const LOOK = { round: 0.55, down: 0.3, fov: 30, margin: 1.12 };
/** where the stage's wall's face is (z) */
const WALL = -0.85;
/** the least a piece is framed as (m), so a cup isn't drawn as large as a bed */
const LEAST = 0.35;

/** Every piece of the place by name, the first of each. */
function named(group: Node): Map<string, Node> {
  const found = new Map<string, Node>();
  group.traverse((node) => {
    if (!node.name || (node as Mesh).isMesh || node.name.startsWith('keep ') || found.has(node.name)) return;
    if (node === group) return;
    found.set(node.name, node);
  });
  return found;
}

/** The place built whole, nobody seated in it. */
function placeOf(inside: boolean): Node {
  const group = new Node();
  const steps = inside ? buildKeep(group) : buildCastle(group);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return group;
}

/** The stage: a wall behind and a floor, under a lamp as the keep's rooms have. */
function stageOf(mats: CastleMats): Node {
  const stage = new Node();
  const floor = new Mesh(shapes.box(9, 0.1, 7), mats.floor);
  floor.position.set(0, -0.05, 2.6);
  const wall = new Mesh(shapes.box(9, 5, 0.1), mats.plaster);
  wall.position.set(0, 2.5, WALL - 0.055);
  for (const mesh of [floor, wall]) {
    mesh.receiveShadow = true;
    stage.add(mesh);
  }
  const lamp = new PointLight(0xffd9a8, 26, 14, 2);
  lamp.position.set(1.7, 3.1, 3.4);
  const key = new DirectionalLight(0xfff0dc, 1.5);
  key.position.set(-2.4, 4.2, 4.6);
  stage.add(new HemisphereLight(0xb8c4d6, 0x5a4a3a, 1.1), lamp, key, key.target);
  return stage;
}

/** The camera set to have all of `box` in the frame. */
function frame(camera: PerspectiveCamera, box: Box3): void {
  const middle = box.getCenter(new Vec3());
  const size = box.getSize(new Vec3());
  const half = Math.max(LEAST, Math.hypot(size.x, size.y, size.z)) / 2;
  const far = (half * LOOK.margin) / Math.sin((LOOK.fov / 2) * (Math.PI / 180));
  camera.fov = LOOK.fov;
  camera.aspect = TILE.wide / TILE.high;
  camera.position.set(
    middle.x + Math.sin(LOOK.round) * Math.cos(LOOK.down) * far,
    middle.y + Math.sin(LOOK.down) * far,
    middle.z + Math.cos(LOOK.round) * Math.cos(LOOK.down) * far,
  );
  camera.lookAt(middle.x, middle.y, middle.z);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** `piece` stood alone at the stage's middle, its front to +z. */
function alone(piece: Node, stage: Node): Box3 {
  piece.removeFromParent();
  piece.position.set(0, 0, 0);
  piece.rotation.set(0, 0, 0);
  piece.visible = true;
  stage.add(piece);
  piece.updateMatrixWorld(true);
  const back = boundsOf(piece).min.z;
  // (what stands against a wall or hangs on it has its back at 0, put to the stage's; what's deeper is brought out)
  piece.position.z = back > -0.05 ? WALL : Math.max(0, WALL - back);
  piece.updateMatrixWorld(true);
  return boundsOf(piece);
}

/** The pieces named, or all of the place's, on one sheet. */
export async function pieceSheet(
  names: string[], inside: boolean, shot: () => Promise<HTMLCanvasElement>,
): Promise<Sheet> {
  holdHour(13);
  const began = performance.now();
  const pieces = named(placeOf(inside));
  const built = performance.now();
  const wanted = names.length ? names : [...pieces.keys()].sort();
  const stage = stageOf(castleMats());
  G.scene.add(stage);
  await everyMapCome();
  const came = performance.now();
  const rows = Math.ceil(wanted.length / TILE.row);
  const sheet = document.createElement('canvas');
  sheet.width = TILE.wide * Math.min(TILE.row, wanted.length);
  sheet.height = (TILE.high + TILE.label) * rows;
  const context = sheet.getContext('2d')!;
  context.fillStyle = '#16181c';
  context.fillRect(0, 0, sheet.width, sheet.height);
  const said: string[] = [];
  for (const [k, name] of wanted.entries()) {
    const piece = name.startsWith(DESIGN) ? await designed(name.slice(DESIGN.length) as Design) : pieces.get(name);
    if (!piece) throw new Error(`castle: no piece "${name}" (${[...pieces.keys()].sort().join(', ')})`);
    const box = alone(piece, stage);
    frame(G.camera as PerspectiveCamera, box);
    await everyMapCome();
    const drawn = await shot();
    const { triangles, meshes } = countsOf(piece);
    piece.removeFromParent();
    const x = (k % TILE.row) * TILE.wide;
    const y = Math.floor(k / TILE.row) * (TILE.high + TILE.label);
    context.drawImage(drawn, x, y, TILE.wide, TILE.high);
    const line = `${name}: ${Math.round(triangles).toLocaleString('en')} triangles, ${meshes} meshes`;
    context.fillStyle = '#e8e2d4';
    context.font = '16px sans-serif';
    context.fillText(line, x + 8, y + TILE.high + 18);
    said.push(line);
  }
  const seconds = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;
  const drawn = seconds(performance.now() - came);
  said.push(`built in ${seconds(built - began)}, its maps in ${seconds(came - built)}, drawn in ${drawn}`);
  return { url: sheet.toDataURL('image/jpeg', 0.9), said };
}

/** What one kind of piece is made of: its meshes by their triangles, those that come to the most first. */
function partsOf(piece: Node): string[] {
  const alike = new Map<number, number>();
  piece.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const triangles = (mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3;
    alike.set(triangles, (alike.get(triangles) ?? 0) + 1);
  });
  return [...alike].sort(([one, times], [other, often]) => other * often - one * times)
    .map(([triangles, times]) => `    ${triangles * times} in ${times} of ${triangles}`);
}

/** How many of `node`'s triangles the sun's shadow map draws again: its meshes' that cast. */
function castingOf(node: Node): number {
  let casting = 0;
  node.traverse((one) => {
    const mesh = one as Mesh;
    if (!mesh.isMesh || !mesh.castShadow) return;
    const each = (mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3;
    casting += each * ((one as InstancedMesh).count ?? 1);
  });
  return casting;
}

/** the sizes a place's parts are told apart by (m round them), and how many of its triangles are in parts under each */
const SIZES = [0.03, 0.06, 0.1, 0.16, 0.25];
function bySize(group: Node): string {
  const sums = SIZES.map(() => 0);
  const scale = new Vec3();
  group.traverse((one) => {
    const mesh = one as Mesh;
    if (!mesh.isMesh || (mesh as InstancedMesh).isInstancedMesh) return;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const reach = mesh.geometry.boundingSphere!.radius * mesh.getWorldScale(scale).x;
    const each = (mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3;
    SIZES.forEach((size, k) => { if (reach < size) sums[k] += each; });
  });
  return SIZES.map((size, k) => `under ${size} m: ${Math.round(sums[k]).toLocaleString('en')}`).join(', ');
}

/** What each of the place's pieces is drawn with, all of its kind together, the dearest first, and how much of that
 *  casts; or what those named are made of. */
export function pieceCosts(inside: boolean, names: string[]): string[] {
  const group = placeOf(inside);
  if (names.length) {
    const pieces = named(group);
    return names.flatMap((name) => [name, ...pieces.has(name) ? partsOf(pieces.get(name)!) : ['    none of it here']]);
  }
  const kinds = new Map<string, { stood: number; triangles: number; casting: number; meshes: number }>();
  const rest = { triangles: 0, meshes: 0 };
  const walk = (node: Node): void => {
    const mesh = node as Mesh;
    const piece = Boolean(node.name) && !mesh.isMesh && node !== group && !node.name.startsWith('keep ');
    if (piece) {
      const kind = kinds.get(node.name) ?? { stood: 0, triangles: 0, casting: 0, meshes: 0 };
      const { triangles, meshes } = countsOf(node);
      kind.stood++;
      kind.triangles += triangles;
      kind.meshes += meshes;
      kind.casting += castingOf(node);
      kinds.set(node.name, kind);
      return;
    }
    if (mesh.isMesh) {
      rest.triangles += (mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3;
      rest.meshes++;
    }
    node.children.forEach(walk);
  };
  walk(group);
  const number = (value: number): string => Math.round(value).toLocaleString('en');
  const said = [...kinds].sort(([, a], [, b]) => b.triangles - a.triangles)
    .map(([name, { stood, triangles, casting, meshes }]) =>
      `${number(triangles).padStart(8)}  ${name} x${stood} (${meshes} meshes, ${number(casting)} casting)`);
  const all = [...kinds.values()].reduce((sum, { triangles }) => sum + triangles, rest.triangles);
  return [
    `${number(all).padStart(8)}  all of it but the folk, ${number(castingOf(group))} casting`,
    `${number(rest.triangles).padStart(8)}  in no piece`,
    `  in parts ${bySize(group)}`,
    ...said,
  ];
}

/** One of the Homestead's pieces, as it's delivered. */
async function designed(id: Design): Promise<Node> {
  const { builtPiece } = await import('../../src/furniture/world/joinery/joineryBuilt');
  return builtPiece(id).contents;
}
