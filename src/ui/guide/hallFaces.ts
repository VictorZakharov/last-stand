// The Hall grows the chosen heads at boot (heroesAhead in main.ts). Share those meshes before any
// clothes, pose, helmet or first-person view has changed what can be seen of them.
import { Bone, Box3, Mat4, Maths, Mesh, Node, PerspectiveCamera, Skeleton, Vec3, World } from '../../engine/api/index.ts';
import { CLASSES } from '../../data/classes/index';
import { headFor } from '../../entities/models/head';
import { heroFaceNow, type GrownFace } from '../../entities/models/person/growing';
import { plainFace } from '../../entities/models/person/worn';
import { headKit } from '../../entities/models/person/puttingOn';
import { lights, SIZE, type Framed } from './portraitDraw';

type HeadKit = typeof import('../../entities/models/person/realHead');

export interface Sitter {
  id: `hero:${string}`;
  look: GrownFace['who'];
  grown: GrownFace;
}

/** Which of the Hall's faces this tab shows. */
export const tabLook = (cls: string) => headFor(CLASSES[cls].model);

/** Stand the shared skin on a single fixed bone. All three neck weights follow it equally. */
function snapshot(real: HeadKit, grown: GrownFace): Node {
  const root = new Bone();
  const skeleton = new Skeleton([root, root, root], [new Mat4(), new Mat4(), new Mat4()]);
  const face = plainFace(), eye = new Node();
  const eyes = new Box3();
  const fewer = grown.fewer?.find(({ every }) => every === 3);
  const parts = fewer ? [...grown.parts.filter(({ kind }) => kind !== real.KIND.hair), ...fewer.parts] : grown.parts;
  for (const part of parts) {
    const material = real.materialOf(part, grown, face, eye);
    if (part.kind === real.KIND.skin) root.add(real.skinOf(part, material, skeleton));
    else for (const mesh of part.meshes) {
      const geometry = real.geometryOf(mesh);
      if (part.kind === real.KIND.eye) {
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        eyes.union(geometry.boundingBox!);
      }
      root.add(new Mesh(geometry, material));
    }
  }
  root.position.copy(eyes.getCenter(new Vec3())).negate();
  const holder = new Node();
  holder.add(root);
  return holder;
}

/** Read only completed requests. Leave a missing head to the regular portrait queue. */
export function sitter(cls: string): Sitter | null {
  const look = tabLook(cls);
  const grown = heroFaceNow(look);
  return grown && headKit() ? { id: `hero:${cls}`, look, grown } : null;
}

/** The crop round the eyes in the grown heads' own coordinates (m), and how far round to turn them (rad). */
const VIEW = { tall: .305, left: .018, round: .38, fov: 6, pixels: 128 };

/** A long lens keeps the two outer faces at the same angle as the middle one. */
export function faceSheet(sitters: Sitter[]): Framed {
  const scene = new World();
  lights(scene, false);
  const { tall, left, fov, pixels, round } = VIEW;
  const camera = new PerspectiveCamera(fov, 1, .05, 200);
  camera.position.z = tall * sitters.length / 2 / Math.tan(Maths.degToRad(fov / 2));
  sitters.forEach(({ grown }, i) => {
    const root = snapshot(headKit()!, grown);
    root.rotation.y = -round;
    root.position.x = (i - (sitters.length - 1) / 2) * tall - left;
    scene.add(root);
  });
  return { scene, camera, fov, center: false, sheet: pixels * sitters.length };
}

/** Each face gets its own canvas just like the other small portraits. */
export function faceAt(sheet: HTMLCanvasElement, i: number): HTMLCanvasElement {
  const face = document.createElement('canvas');
  face.width = face.height = SIZE;
  const ctx = face.getContext('2d', { willReadFrequently: true })!;
  const { pixels } = VIEW;
  ctx.drawImage(sheet, pixels * i, (sheet.height - pixels) / 2, pixels, pixels, 0, 0, SIZE, SIZE);
  return face;
}
