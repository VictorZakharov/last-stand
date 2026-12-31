// `lab decor`'s shared geometries: a curio's model may build one geometry once and use it in every copy of the piece
// (Hollis's Circlet shares its band, cushion and stone with its cabinet's and Hollis's own). The curios menu's picture
// frees a model's geometries when it's done with it (`finished` in src/ui/guide/portraits.ts, `disposeGeometries`
// skipping those marked `userData.shared`), so a shared one left unmarked was freed under every other copy, and the
// engine drew whatever its handle came to hold: a circlet with a huge green blob for its stone and no band (from
// play, a green blob on the round table). Each piece is built twice as the menu builds it, every geometry both
// builds hold is freed as a picture's model is, and none may be. `--canary` plants two pieces holding one unmarked
// geometry, which must be found freed.
import { Geometry, Mesh, Node, shapes } from './sceneApi.ts';
import { DECOR_IDS } from '../../../src/data/decor';
import { curioPiece } from '../../../src/world/homeDecor';
import { disposeGeometries } from '../../../src/entities/models/rig';
import type { Findings } from './decorStand';

/** The geometries of the meshes under `root`. */
function geometriesOf(root: Node): Geometry[] {
  const found: Geometry[] = [];
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.isMesh) found.push(mesh.geometry);
  });
  return found;
}

/** The geometries both `first` and `second` hold that freeing `first`'s geometries (as a picture's model is freed)
 *  frees. */
function sharedFreed(first: Node, second: Node): Geometry[] {
  const held = new Set(geometriesOf(second));
  const shared = [...new Set(geometriesOf(first))].filter((geometry) => held.has(geometry));
  const freed: Geometry[] = [];
  const stops = shared.map((geometry) => geometry.onDispose(() => freed.push(geometry)));
  disposeGeometries(first);
  for (const stop of stops) stop();
  return freed;
}

/** Two pieces holding one geometry, unmarked as shared: the canary's plant. */
function plantedPair(): [Node, Node] {
  const geometry = shapes.box(0.01, 0.01, 0.01);
  const piece = (): Node => {
    const root = new Node();
    root.add(new Mesh(geometry));
    return root;
  };
  return [piece(), piece()];
}

/** Every curio's geometries shared with another build of it, none freed by a picture's finishing. */
export function piecesSharing(f: Findings, canary: boolean): void {
  let sharing = 0;
  for (const id of DECOR_IDS) {
    const first = curioPiece(id);
    const second = curioPiece(id);
    if (!first || !second) continue;
    const freed = sharedFreed(first, second);
    sharing += freed.length;
    if (freed.length) f.problems.push(`${id}: ${freed.length} geometries it shares with another build were freed `
      + 'as its picture finished (mark them `userData.shared`)');
  }
  f.lines.push(`curios: no geometry shared between two builds is freed by a picture finishing (${sharing} freed)`);
  if (canary && sharedFreed(...plantedPair()).length)
    f.lines.push('canary: a shared geometry unmarked was freed (found)');
}

/** Whether the shared geometries' planted fault was caught. */
export function sharedCanaries(f: Findings): Record<string, boolean> {
  return {
    'a shared geometry freed by a picture': f.lines.some(line =>
      line.includes('a shared geometry unmarked was freed')
    ),
  };
}
