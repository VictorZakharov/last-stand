// `lab rust --census` and its heaviest meshes: the shown materials by their kind and by what each asks beyond the
// engine's reach, and the meshes that cost the frame most of its triangles. And `lab village --census n`'s frame by
// place (`byPlace`), each place hidden in turn. Its frames run the game's frame-time code with each place hidden (a
// hero's root hidden, his merged meshes are let go, and merged anew once it's shown: heroAsOne.ts `sync`), so the
// village's sweep takes it once every stand is read, and holds the stand read again after it to its reading before
// it (`censusLast` in villageSweep.ts). Taken at its stand mid-sweep, every High stand over the shoulder after it read
// 100 to 107 thousand triangles more and failed its budget, on both sides of an A/B (#1316; what it left is unnamed
// yet: that check names the counts it moved). A set drawn as one is passed over, said in a line of its own: its
// meshes are drawn on its body's root (`userData.drawnOn`), so hiding them took none of its draws away, and they read
// what else changed between the frames (`bodies as one`, `hero ranger as one` read less than nothing, the frame
// drawing more without them, some places millions of triangles more); its draws are read with the place that holds
// that root (`hiddenInTurn.ts`). The village's merged still meshes (`village still: merged`), drawn on their own
// nodes, read less than nothing too: not explained yet.
import {
  Camera, Frustum, InstancedMesh, LitMaterial, Mat4, Mesh, Node, Points, SkinnedMesh, Sphere, Sprite,
} from './sceneApi.ts';
import type { Lab } from './lab';
import { countedFrame } from './villageHallCull';
import { hiddenInTurn, type PassedOver } from './hiddenInTurn';

/** the sphere `meetsView` tests */
const placedSphere = new Sphere();

/** Whether `mesh` reaches into `view`, by its bounding sphere where it's drawn (three's `Frustum.intersectsObject`:
 *  an instanced mesh's sphere round all its instances). */
function meetsView(view: Frustum, mesh: Mesh): boolean {
  const instanced = mesh as InstancedMesh;
  if (instanced.isInstancedMesh) {
    if (!instanced.boundingSphere) instanced.computeBoundingSphere();
    placedSphere.copy(instanced.boundingSphere!);
  } else {
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    placedSphere.copy(mesh.geometry.boundingSphere!);
  }
  return view.intersectsSphere(placedSphere.applyMatrix4(mesh.matrixWorld));
}

/** how many of the meshes in view the census lists by their triangles */
const HEAVIEST = 16;

/** what a material may carry that the engine doesn't read: three's nodes, a shader patched as it compiles */
const BEYOND = [
  'colorNode', 'opacityNode', 'positionNode', 'normalNode', 'emissiveNode', 'roughnessNode', 'fragmentNode',
  'outputNode', 'alphaTestNode', 'maskNode', 'vertexNode', 'alphaMap', 'aoMap', 'lightMap', 'envMap',
];

/** The shown meshes' materials by kind and by what they carry beyond the engine's reach, the most first. */
export function census(scene: Node, camera: Camera): string[] {
  const kinds = new Map<string, { meshes: number; names: Set<string> }>();
  const visit = (object: Node): void => {
    if (!object.visible) return;
    const mesh = object as Mesh;
    if (
      (mesh.isMesh || (object as Points).isPoints || (object as Sprite).isSprite) &&
      object.layers.test(camera.layers)
    ) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        const carried = BEYOND.filter((name) => (material as unknown as Record<string, unknown>)[name]);
        const patched = Object.hasOwn(material, 'onBeforeCompile') ? ['onBeforeCompile'] : [];
        const blends = material.transparent ? [`transparent${material.blending === 2 ? ' additive' : ''}`] : [];
        const kind = `${object.type} ${material.type} [${[...blends, ...patched, ...carried].join(', ')}]`;
        const entry = kinds.get(kind) ?? { meshes: 0, names: new Set<string>() };
        entry.meshes++;
        if (entry.names.size < 4) entry.names.add(material.name || object.name || object.parent?.name || '?');
        kinds.set(kind, entry);
      }
    }
    object.children.forEach(visit);
  };
  visit(scene);
  const rows = [...kinds].sort((a, b) => b[1].meshes - a[1].meshes);
  const row = ([kind, entry]: (typeof rows)[number]): string =>
    `    ${entry.meshes} x ${kind} (${[...entry.names].join(', ')})`;
  return ['  the materials of the meshes shown:', ...rows.map(row)];
}

/** What a mesh's material asks that a clustered mesh can't give yet: none, it could be drawn as clusters. */
function unclustered(mesh: Mesh): string {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const asks: string[] = [];
  if ((mesh as unknown as SkinnedMesh).isSkinnedMesh) asks.push('skinned');
  if (materials.some(material => material.transparent)) asks.push('blended');
  if (materials.some(material => material.alphaTest > 0 || (material as LitMaterial).alphaMap))
    asks.push('cut out');
  if (materials.some(material => (material as unknown as Record<string, unknown>).positionNode))
    asks.push('moved by its look');
  return asks.join(', ');
}

/**
 * The meshes in the camera's view by their triangles (an instanced mesh's, all its instances'), the heaviest
 * first, each with what keeps it from being drawn as clusters; and how many triangles nothing keeps.
 */
export function heaviest(scene: Node, camera: Camera, listed = HEAVIEST): string[] {
  const view = new Frustum().setFromProjectionMatrix(
    new Mat4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const found: { name: string; triangles: number; asks: string }[] = [];
  const visit = (object: Node): void => {
    if (!object.visible) return;
    const mesh = object as Mesh;
    if (mesh.isMesh && object.layers.test(camera.layers) && mesh.geometry?.attributes.position) {
      const instances = (mesh as InstancedMesh).isInstancedMesh ? (mesh as InstancedMesh).count : 1;
      const inView = instances > 1 || !mesh.frustumCulled || meetsView(view, mesh);
      const corners = mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count;
      const name = mesh.name || mesh.parent?.name || mesh.parent?.parent?.name || '?';
      if (inView)
        found.push({
          name: instances > 1 ? `${name} x${instances}` : name,
          triangles: (corners / 3) * instances,
          asks: unclustered(mesh),
        });
    }
    object.children.forEach(visit);
  };
  visit(scene);
  found.sort((a, b) => b.triangles - a.triangles);
  const sum = (some: typeof found): number => Math.round(some.reduce((total, one) => total + one.triangles, 0));
  const free = found.filter((one) => !one.asks);
  const rows = found.slice(0, listed)
    .map((one) => `    ${Math.round(one.triangles)} ${one.name}${one.asks ? ` (${one.asks})` : ''}`);
  return [
    `  the meshes in view by their triangles: ${found.length} meshes, ${sum(found)} triangles; ${
      free.length
    } meshes of ${
      sum(free)
    } ` +
      'triangles could be drawn as clusters (not skinned, blended, cut out or moved by their look)',
    ...rows,
  ];
}

/** a node under the scene with more children than this is read by its children (the village by its parts) */
const READ_BY_CHILDREN = 3;

/** what a frame draws, by the engine's count */
interface Drawn {
  /** its draws */
  draws: number;
  /** its triangles */
  triangles: number;
}

/** The frame's draws and triangles now, by the engine's count of the frame it draws (drawn twice: a moment's first
 *  frame does what's owed of the one before it). */
function drawnNow(lab: Lab): Drawn {
  countedFrame(lab);
  const counted = countedFrame(lab);
  return { draws: counted.draws, triangles: counted.triangles };
}

/** The nodes `byPlace` hides in turn: the scene's shown children, one with many children read by its shown ones. */
function placesUnder(scene: Node): Node[] {
  const places: Node[] = [];
  for (const top of scene.children) {
    if (!top.visible) continue;
    if (top.children.length > READ_BY_CHILDREN) places.push(...top.children.filter((child) => child.visible));
    else places.push(top);
  }
  return places;
}

/** The names of the meshes the engine draws on each node (`userData.drawnOn`: a body drawn as one, on its root),
 *  shown or not, every node under `scene` read. */
function drawnOnNodes(scene: Node): Map<Node, string[]> {
  const names = new Map<Node, string[]>();
  const visit = (node: Node): void => {
    const on = node.userData.drawnOn as Node | undefined;
    if (on) names.set(on, [...(names.get(on) ?? []), node.name || '?']);
    node.children.forEach(visit);
  };
  visit(scene);
  return names;
}

/** What an unnamed node holds, as a name for it: its meshes, by their material's kind and colour, and their
 *  triangles, so its row says what it draws (summed by name alone, the village's unnamed nodes were one row of
 *  98 draws, "village > Node (38 of them)", and nothing said what any was). */
function heldBy(node: Node): string {
  const kinds = new Map<string, { meshes: number; triangles: number }>();
  node.traverse((each) => {
    const mesh = each as Mesh;
    if (!mesh.isMesh) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const colour = (material as { color?: { getHexString(): string } })?.color?.getHexString();
    const kind = `${material?.constructor.name ?? '?'}${colour ? ` #${colour}` : ''}`;
    const index = mesh.geometry?.index?.count ?? mesh.geometry?.attributes.position?.count ?? 0;
    const sum = kinds.get(kind) ?? { meshes: 0, triangles: 0 };
    sum.meshes++;
    sum.triangles += Math.floor(index / 3);
    kinds.set(kind, sum);
  });
  const said = [...kinds].map(([kind, sum]) => `${sum.meshes} ${kind} (${sum.triangles} tris)`);
  return said.length ? `of ${said.join(', ')}` : 'of no mesh';
}

/** A node's own name; an unnamed one its kind's, with what the engine draws on it where it draws anything (the
 *  village's unnamed nodes were one row, "village > Node (33 of them)", 38 draws more on its square than #1316's and
 *  nothing to say which). */
function ownName(node: Node, drawnOn: Map<Node, string[]>): string {
  if (node.name) return node.name;
  const on = drawnOn.get(node);
  if (on) return `${node.constructor.name} drawing ${[...new Set(on)].sort().join(', ')}`;
  return `${node.constructor.name} ${heldBy(node)}`;
}

/** A place's name: its own and its parent's under the scene (`?` for one unnamed, its kind's name). */
function nameOf(node: Node, scene: Node, drawnOn: Map<Node, string[]>): string {
  const own = ownName(node, drawnOn);
  return node.parent && node.parent !== scene ? `${node.parent.name || '?'} > ${own}` : own;
}

/** what the places of one name take of a frame, summed */
interface Taken extends Drawn {
  /** how many places have the name */
  nodes: number;
}

/** A place's line: its draws, its triangles and its name. */
function placeLine(name: string, sum: Taken): string {
  const many = sum.nodes > 1 ? ` (${sum.nodes} of them)` : '';
  return `    ${sum.draws} draws, ${sum.triangles} triangles: ${name}${many}`;
}

/**
 * The draws and triangles each place under the scene takes of the frame, in view or not (hidden in turn, the frame
 * with and without it), places of one name summed, the most draws first: an A/B's two sides told apart by what each
 * draws more of (a census by kind alone left a frame's 34 draws more on one side unnamed, the meshes in view alike;
 * by draws alone, #1275's 3792 triangles more on one side, its draws the same).
 */
export function byPlace(lab: Lab, scene: Node): string[] {
  const all = drawnNow(lab);
  const taken = new Map<string, Taken>();
  const { turns, passed } = hiddenInTurn(placesUnder(scene), scene, () => drawnNow(lab));
  const drawnOn = drawnOnNodes(scene);
  for (const { place, without } of turns) {
    const name = nameOf(place, scene, drawnOn);
    const sum = taken.get(name) ?? { draws: 0, triangles: 0, nodes: 0 };
    sum.draws += all.draws - without.draws;
    sum.triangles += all.triangles - without.triangles;
    sum.nodes++;
    taken.set(name, sum);
  }
  const rows = [...taken].filter(([, sum]) => sum.draws !== 0 || sum.triangles !== 0);
  rows.sort((a, b) => b[1].draws - a[1].draws || b[1].triangles - a[1].triangles || a[0].localeCompare(b[0]));
  const said = rows.map(([name, sum]) => placeLine(name, sum));
  const frame = `the frame's ${all.draws} draws and ${all.triangles} triangles`;
  const head = `  what each place under the scene takes of ${frame}, hidden in turn:`;
  return [head, ...said, ...passedLines(passed, scene, drawnOn)];
}

/** The places `byPlace` passed over, names of one reason summed, in a line each: why each wasn't read by hiding it. */
function passedLines(passed: readonly PassedOver[], scene: Node, drawnOn: Map<Node, string[]>): string[] {
  const counted = new Map<string, number>();
  for (const { place, drawnOn: on } of passed) {
    const why = on
      ? `drawn on ${ownName(on, drawnOn)}, read with the place that holds it`
      : 'hidden or out of the scene since the places were listed';
    const line = `${nameOf(place, scene, drawnOn)}: ${why}`;
    counted.set(line, (counted.get(line) ?? 0) + 1);
  }
  if (!counted.size) return [];
  const lines = [...counted].sort((a, b) => a[0].localeCompare(b[0]))
    .map(([line, count]) => `    ${line}${count > 1 ? ` (${count} of them)` : ''}`);
  return ['  not read by hiding them:', ...lines];
}
