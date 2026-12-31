// `lab scholar --grown`: Brother Hollis where he goes from one fineness to the next as the player walks up to him
// (`SHOWN_FROM` in src/entities/models/person/realHead.ts). His head drawn in both at the size it has there, on the
// player's own screen: how much brighter or darker it turns, and how far apart the two pictures are, each pictured
// large beside the other. A change no one should notice reads near 1 and near nothing.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import type { Scholar } from '../../../src/entities/models/scholar';
import type { Fineness } from '../../../src/entities/models/person/growing';
import { pointScale } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { canvasSize, drawNow } from './light';
import { canvasOf, readOpaque } from './pixels';

type RealHeads = typeof import('../../../src/entities/models/person/realHead');

/** how large he's drawn for each, where the tree says it (an A/B's older commit has no such head) */
const SHOWN_FROM = Object.values(
  import.meta.glob<RealHeads>('../../../src/entities/models/person/realHead.ts', { eager: true }),
)[0]?.SHOWN_FROM ?? { near: 250, middle: 110, far: 0 };

/** The changes: from which fineness to which, where he's drawn as large as `SHOWN_FROM` says of the first. */
const CHANGES: { from: Fineness; to: Fineness }[] = [
  { from: 'near', to: 'middle' },
  { from: 'middle', to: 'far' },
];
/** what is asked of him to be drawn in each, whatever he was drawn in (pixels a metre) */
const ASKED: Record<Fineness, number> = { near: Infinity, middle: (SHOWN_FROM.near + SHOWN_FROM.middle) / 2, far: 1 };
/** the furthest the camera stands from his face (m): further, his room's wall stands between them, so it takes a
 *  wider lens instead */
const FURTHEST = 3;
/** how much of the world the picture holds, his head and beard and little
 * else (m), and how large it's shown (css px) */
const HELD = 0.3;
const SHOWN = 420;
/** how much brighter or darker he may turn, and how far apart the two may be (a share of his own light) */
const MOST = { light: 0.04, apart: 0.16 };

/** The camera before his face, a metre of him drawn in `pixels`. */
function lookAt(face: Vec3, ahead: Vec3, pixels: number): void {
  const { camera } = G;
  const away = Math.min(FURTHEST, pointScale() / pixels);
  camera.fov =
    (2 * Math.atan((Math.tan((camera.fov * Math.PI) / 360) * pointScale()) / (pixels * away)) * 180) / Math.PI;
  camera.updateProjectionMatrix();
  camera.position.copy(face).addScaledVector(ahead, away);
  camera.lookAt(face);
  camera.updateMatrixWorld();
}

/** His head drawn now in `fineness`, read from the middle of the screen. */
function headIn(lab: Lab, scholar: Scholar, fineness: Fineness, pixels: number): ImageData {
  scholar.worn.real!.seenFrom(pointScale() / ASKED[fineness]);
  drawNow(lab);
  const side = (HELD * pixels * innerWidth) / canvasSize().width;
  return readOpaque({ left: (innerWidth - side) / 2, top: (innerHeight - side) / 2, width: side, height: side });
}

/** How much light `image` holds, and how much stands between it and `other`, both a pixel's mean (0 to 255). */
function read(image: ImageData, other: ImageData): { light: number; between: number } {
  let light = 0;
  let between = 0;
  for (let at = 0; at < image.data.length; at++) {
    if (at % 4 === 3) continue;
    light += image.data[at];
    between += Math.abs(image.data[at] - other.data[at]);
  }
  const channels = (image.data.length / 4) * 3;
  return { light: light / channels, between: between / channels };
}

/** `image` as a picture's tile, large enough to be looked at, its pixels left as they are. */
function tileOf(view: string, image: ImageData): Pictured['tiles'][number] {
  const large = document.createElement('canvas');
  large.width = SHOWN;
  large.height = SHOWN;
  const context = large.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  context.drawImage(canvasOf(image), 0, 0, SHOWN, SHOWN);
  return { view, png: large.toDataURL(), width: SHOWN, height: SHOWN };
}

/** His hairs in `fineness` shown or not. */
function hairsShown(scholar: Scholar, fineness: Fineness, shown: boolean): void {
  scholar.root.getObjectByName(`hollis ${fineness}`)!.traverse((piece) => {
    if (/ (hair|beard)$/.test(piece.name)) piece.visible = shown;
  });
}

/** Him at each change, in both; the canary's coarser one has lost his hair and his beard. */
export function changesSaid(
  lab: Lab, scholar: Scholar, problems: string[], moments: Pictured[], canary: boolean,
): string {
  const joint = scholar.root.getObjectByName('scholar head')!;
  joint.updateWorldMatrix(true, false);
  const ahead = new Vec3(0, 0, 1).transformDirection(joint.matrixWorld);
  const face = joint.getWorldPosition(new Vec3()).addScaledVector(ahead, 0.05).add(new Vec3(0, 0.04, 0));
  const { fov } = G.camera;
  const said = CHANGES.filter(({ from }) => scholar.worn.real!.has(from)).map(({ from, to }) => {
    const pixels = SHOWN_FROM[from];
    lookAt(face, ahead, pixels);
    const finer = headIn(lab, scholar, from, pixels);
    if (canary) hairsShown(scholar, to, false);
    const coarser = headIn(lab, scholar, to, pixels);
    if (canary) hairsShown(scholar, to, true);
    G.camera.fov = fov;
    G.camera.updateProjectionMatrix();
    const { light, between } = read(finer, coarser);
    const turns = read(coarser, finer).light / light;
    const apart = between / light;
    const what = `${from} to ${to}, ${finer.width} pixels of him`;
    if (Math.abs(turns - 1) > MOST.light) problems.push(`he turns ×${turns.toFixed(3)} as bright, ${what}`);
    if (apart > MOST.apart) problems.push(`his two are ${(100 * apart).toFixed(1)}% apart, ${what}`);
    if (!canary) {
      moments.push({
        label: `grown-${from}-to-${to}`,
        notes: [what],
        tiles: [tileOf(from, finer), tileOf(to, coarser)],
      });
    }
    return `${what}: ×${turns.toFixed(3)} as bright, ${(100 * apart).toFixed(1)}% apart`;
  });
  scholar.worn.real!.seenFrom(0);
  return `as he's walked up to: ${said.join('; ')}`;
}
