// Fit a still copy in the furniture's LOCAL space. Never reparent a player's live meshes.
// Use the hero builder in slices only for occupied displays; its neutral rig has no combat pose.
import { Box3, Mat4, Material, Mesh, Node, SkinnedMesh, Vec3 } from '../engine/api/index.ts';
import { AHEAD } from '../engine/pipelinesAside';
import { sameLooks } from '../core/materials';
import { perfClock } from '../core/perfClock';
import { modelSteps } from '../entities/models/index';
import { BAYS, type Exhibits, type Outfit } from '../game/displayGear';
import type { Model } from '../types';
import { furnitureNode } from './furniture';
import { bead, group, soft, turned, paint } from './joineryKit';
import { CASE_TILT } from './joineryHall';
import { mergeRoom } from './rooms';

type Kind = 'rack' | 'weaponCase' | 'armour';
type Part = 'weapon' | 'head' | 'chest' | 'hands';
const kinds: Kind[] = ['weaponCase', 'armour', 'rack'];

/** Keep the real materials, including painted maps, school crystal, embroidery and rarity uniforms. */
function copyParts(source: Node, slot: Part, yaw: number, roll: number) {
  const root = new Node(), bounds = new Box3();
  const relative = source.matrixWorld.clone().invert();
  relative.premultiply(new Mat4().makeRotationY(yaw)).premultiply(new Mat4().makeRotationZ(roll));
  const materials = new Map<Material, Material>();
  const point = new Vec3();
  function copy(original: Material) {
    let mat = materials.get(original);
    if (!mat) {
      mat = original.clone();
      sameLooks(mat, original);
      materials.set(original, mat);
    }
    return mat;
  }
  source.traverseVisible(mesh => {
    if (!(mesh instanceof Mesh) || mesh.name === 'arrow' || mesh.userData.wornSlot !== slot) return;
    const shape = mesh.geometry.clone();
    const vertices = shape.attributes.position;
    if (mesh instanceof SkinnedMesh) {
      const pose = mesh.poser();
      for (let i = 0; i < vertices.count; i++) {
        pose(i, point);
        vertices.setXYZ(i, point.x, point.y, point.z);
      }
      shape.deleteAttribute('skinIndex').deleteAttribute('skinWeight');
      shape.computeVertexNormals();
    }
    const part = new Mesh(shape, Array.isArray(mesh.material) ? mesh.material.map(copy) : copy(mesh.material));
    part.castShadow = part.receiveShadow = true;
    // Freezing writes the current TRS to matrix. Apply the copied pose afterwards.
    part.matrixAutoUpdate = false;
    part.matrix.multiplyMatrices(relative, mesh.matrixWorld);
    root.add(part);
    for (let i = 0; i < vertices.count; i++) {
      bounds.expandByPoint(point.fromBufferAttribute(vertices, i).applyMatrix4(part.matrix));
    }
  });
  mergeRoom(root);
  return { root, bounds };
}

/** One uniform scale, with clearance on ALL axes, including behind the glass. */
function mount(parent: Node, source: Node, slot: Part, yaw: number, roll: number,
  centre: number[], maximum: number[]) {
  const { root, bounds } = copyParts(source, slot, yaw, roll);
  if (bounds.isEmpty()) return;
  const extent = bounds.getSize(new Vec3());
  const k = Math.min(maximum[0] / extent.x, maximum[1] / extent.y, maximum[2] / extent.z);
  root.scale.setScalar(k);
  root.position.fromArray(centre).addScaledVector(bounds.getCenter(new Vec3()), -k);
  root.name = 'Mounted ' + slot;
  parent.add(root);
}

export function dressDisplay(model: Model, outfit: Outfit, kind: Kind): Node {
  const { hero, gear } = outfit;
  const frame = new Node();
  frame.name = 'Exhibit ' + hero;
  frame.userData.displayBase = gear.weapon;
  if (kind === 'armour') {
    const hat = hero === 'ranger' ? 1.683 : hero === 'mage' && gear.bases?.head === 'Hood' ? 1.553 : 1.61;
    if (gear.helm) mount(frame, model.root, 'head', 0, 0, [0, hat, 0], [.497, .486, .485]);
    if (gear.chest) {
      mount(frame, model.root, 'chest', 0, 0, [0, 1.018, 0], [.708, .913, .505]);
      // The hero's everyday belt stays with the hero. Close the gap between
      // coat and skirt with a buckled leather strap belonging to the form.
      const waist = hero === 'warrior' ? 1.133 : hero === 'ranger' ? .998 : 1.086;
      const width = hero === 'ranger' ? .197 : .155;
      const strap = group(frame, 0, waist, 0);
      const leather = paint().leather.clone(), brass = paint().brass.clone();
      strap.scale.z = .87;
      turned(strap, leather, 0, 0, 0, [[.091, -.103], [width, -.063], [width, .065], [.116, .087]]);
      for (const s of [-1, 1]) {
        turned(strap, brass, 0, .055 * s, 0, [[width + .002, -.005], [width + .002, .005]]);
        for (let j = 1; j <= 4; j++) bead(strap, brass, s * width * Math.sin(j * .31), 0, width * Math.cos(j * .31), .007);
      }
      soft(strap, brass, 0, 0, width, .093, .089, .024, .01);
      soft(strap, leather, 0, 0, width + .014, .064, .061, .011, .005);
      bead(strap, brass, 0, 0, width + .023, .019);
      mergeRoom(strap);
    }
    if (gear.hands) mount(frame, model.root, 'hands', 0, 0, [0, .804, .046], [.887, .463, .465]);
  } else if (gear.weapon) {
    // The warrior's grip includes a roll for the hand. Work from the selected
    // model itself so its broad face lies parallel to the velvet.
    const grip = model.carried![0], bow = hero === 'ranger';
    const held = hero === 'warrior' ? grip.getObjectByName(gear.weapon)! : grip;
    const yaw = bow ? Math.PI / 2 : 0;
    if (kind === 'weaponCase') {
      frame.position.set(0, 1.079, -.03);
      frame.rotation.x = CASE_TILT;
      mount(frame, held, 'weapon', yaw, Math.PI / 2, [0, 0, .116], [1.248, .406, .19]);
    } else {
      frame.position.x = (BAYS.indexOf(hero) - 1) * .39;
      mount(frame, held, 'weapon', yaw, hero === 'warrior' ? Math.PI : 0, [0, .789, .153], [.326, 1.081, .168]);
    }
  }
  return frame;
}

function clearDisplay(parent: Node) {
  const materials = new Set<Material>();
  for (const child of [...parent.children]) {
    if (!child.name.startsWith('Exhibit ')) continue;
    child.removeFromParent();
    child.traverse(part => {
      if (!(part instanceof Mesh)) return;
      part.geometry.dispose();
      for (const m of [part.material].flat()) materials.add(m);
    });
  }
  for (const mat of materials) mat.dispose();
  AHEAD.propsRev++;
}

function* furnish(shown: Exhibits, targets: Kind[]) {
  for (const outfit of shown.outfits) {
    const { gear, hero } = outfit;
    const uses = targets.filter(kind => kind === 'armour' ? hero === shown.active && (gear.helm || gear.chest || gear.hands)
      : !!gear.weapon && (kind === 'rack' || hero === shown.active));
    if (!uses.length) continue;
    const model = yield* modelSteps(hero);
    try {
      model.setGear!(gear);
      model.dye?.apply(model.root, outfit.dye);
      model.animate({ t: .1, dt: 1 / 60, phase: 0, move: 0, action: null, hit: 0, dead: -1, nocked: 0 });
      model.root.updateMatrixWorld(true);
      for (const kind of uses) {
        yield;
        const parent = furnitureNode(kind);
        parent.add(dressDisplay(model, outfit, kind));
        parent.updateMatrixWorld(true);
        AHEAD.propsRev++;
      }
    } finally { model.dispose?.(); }
  }
}

let current: Exhibits | undefined;
let furniture: Node | undefined;
let placed = 0;
let work: ReturnType<typeof furnish> | undefined;

export function updateDisplays(read: () => Exhibits) {
  const mask = kinds.reduce((bits, kind, index) => bits | (furnitureNode(kind).userData.stored ? 0 : 1 << index), 0);
  const shown = mask ? read() : undefined;
  if (placed !== mask || current !== shown || furniture !== furnitureNode('rack')) {
    work?.return();
    placed = mask;
    current = shown;
    furniture = furnitureNode('rack');
    for (const kind of kinds) clearDisplay(furnitureNode(kind));
    work = shown ? furnish(shown, kinds.filter((_, i) => mask & (1 << i))) : undefined;
  }
  if (!work) return;
  const start = perfClock.now();
  do {
    if (work.next().done) { work = undefined; break; }
  } while (perfClock.now() - start < 4);
}
