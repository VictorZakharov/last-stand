// What one of the village's folk wears as he's drawn, as points: his own body's clothes and shoes
// (src/entities/models/person/dressed.ts), each point by the part of him that moves it most. The checks of what his
// legs, his sleeves and what hangs on him go into read these (`keeperDrawn.ts`, `keeperBroomApron.ts`).
import { type SkinnedMesh, Vec3 } from './sceneApi.ts';
import type { Worn } from '../../../src/entities/models/person/worn';

/** The parts of him his clothes are read by: what `hangs` is the cloth that swings (Bertram's apron, Hollis's coat). */
export type WornPart = 'left leg' | 'right leg' | 'left sleeve' | 'right sleeve' | 'body' | 'hangs';

/** A point of what he wears, where it's drawn now (world), and the part of him it's on. */
export interface WornPoint { at: Vec3; part: WornPart }

/** his clothes' and his shoes' meshes, named by their kind (`DressedBody.drawn`; his hands are kind 9) */
const CLOTHES = / dressed [23]$/;
const LEG = /(thigh|shin|foot)\.([LR])$/;
const ARM = /(arm|twist \d+)\.([LR])$/;
const HANGS = / cell \d+$/;

function partOf(bone: string): WornPart {
  if (HANGS.test(bone)) return 'hangs';
  const [, , leg] = LEG.exec(bone) ?? [];
  if (leg) return leg === 'L' ? 'left leg' : 'right leg';
  const [, , arm] = ARM.exec(bone) ?? [];
  if (arm) return arm === 'L' ? 'left sleeve' : 'right sleeve';
  return 'body';
}

/** the part each point of a mesh is on, found once a mesh */
const parts = new WeakMap<SkinnedMesh, WornPart[]>();

function partsOf(mesh: SkinnedMesh): WornPart[] {
  const known = parts.get(mesh);
  if (known) return known;
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const bones = mesh.skeleton.bones.map(({ name }) => partOf(name));
  const found = Array.from({ length: position.count }, (_, point) => {
    const shares = [0, 1, 2, 3].map((k) => skinWeight.getComponent(point, k));
    return bones[skinIndex.getComponent(point, shares.indexOf(Math.max(...shares)))];
  });
  parts.set(mesh, found);
  return found;
}

/** What he wears as it's drawn now, one in `every` of its points (they stand about a centimetre apart), of `wanted`
 *  alone where given. Throws where he wears no body of his own: a reading of nothing would pass. */
export function wornPoints(worn: Worn, every: number, wanted?: WornPart): WornPoint[] {
  const { real } = worn;
  if (!real) throw new Error('he wears no body of his own yet: none of his clothes to read');
  const { place, skeleton } = real.body;
  // (as his bones stand now: a frame followed undrawn left them where the last one drawn had them)
  place.updateWorldMatrix(true, true);
  skeleton.update();
  const points: WornPoint[] = [];
  real.root.parent!.traverseVisible((node) => {
    const mesh = node as SkinnedMesh;
    if (mesh.skeleton !== skeleton || !CLOTHES.test(mesh.name)) return;
    const on = partsOf(mesh);
    for (let point = 0; point < on.length; point += every) {
      if (wanted && on[point] !== wanted) continue;
      points.push({ at: mesh.getVertexPosition(point, new Vec3()).applyMatrix4(mesh.matrixWorld), part: on[point] });
    }
  });
  if (!points.length) throw new Error(`nothing he wears was found to read${wanted ? `: ${wanted}` : ''}`);
  return points;
}
