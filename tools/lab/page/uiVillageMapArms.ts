// tools/lab ui `villageMapHeld`'s arms seen through: the map in his hands through his eyes, drawn in the `faces` look
// (`looks.ts`: what's drawn of him blue or red, the world not drawn at all) with the sheet hidden, and the world seen
// through a hole his arms, his hands and what they wear close round (`seeThrough.ts`). From play, of the warrior's
// wrapped wrist as he held the map: "in case of warrior, its seeing through sleeve... biggest issue": the strip laid
// at the furthest-out pose stood off his palm where the thumb spreads for the sheet, and nothing was under it.
// Read at a few moments of the unfolding, each a frame of its own. Its canary hangs a ring before his eyes, the world
// seen through it a hole every read must find.
import { setVillageMap } from '../../../src/ui/villageMap';
import { G } from '../../../src/state';
import { LitMaterial, Mesh, Quat, shapes, Vec3 } from './sceneApi.ts';
import type { Node } from './sceneApi.ts';
import { FACES_BACKS, meshesOf, readyLook } from './looks';
import { seenThrough } from './seeThrough';
import type { Lab } from './lab';
import type { TouchFound } from './uiTouch';
import { SWING_FRAMES } from './uiMapSwap';

/** the canary's problem, and what it plants */
export const VILLAGE_MAP_ARMS_CANARY = {
  name: 'seen through his arms',
  what: 'a ring hung before his eyes, the world seen through it',
};

/** the frames into the unfolding his arms are read at (counted past his arms' swing, `SWING_FRAMES`: his hands
 * on the sheet from 20 past it, `uiVillageMapHeld.ts`), and
 *  frames for the map to fold away first */
const READ_AT = [36, 54, 80].map((frame) => SWING_FRAMES + frame);
const FOLDED = SWING_FRAMES + 80;
/** the most of what's drawn that may be the world seen through a hole (a share: `lab hands`' `SEE_THROUGH`) */
const HOLES_MOST = 0.001;
/** the world's colour in the `faces` look (nothing drawn), and how far a pixel may be from it and still be it */
const NOTHING = [0, 0, 0];
const NOTHING_SLACK = 24;
/** the canary's ring: how far ahead of his eyes, how far up from his line of sight, its radius and its thickness (m):
 *  over the middle of the sheet, which is hidden, so nothing of him lies behind it */
const RING = { ahead: 0.5, up: 0.08, radius: 0.03, thick: 0.005 };
/** the name the sheet's node goes by in his model (`buildSheet` in `ui/villageMapLeaves.ts`) */
const SHEET_NODE = 'village map leaves';

/** One read: the frame, and the world seen through a hole as a share of what's drawn. */
interface ArmsRead {
  frame: number;
  holes: number;
}

/** The sheet's nodes in his model, shown now. */
function sheetsShown(): Node[] {
  const sheets: Node[] = [];
  G.player.model.root.traverse((node) => {
    if (node.name === SHEET_NODE && node.visible) sheets.push(node);
  });
  return sheets;
}

/** A ring hung `RING.ahead` before the camera, facing it, in his model (so the look draws it): the canary's plant. */
function hangRing(): Mesh {
  const camera = G.camera;
  camera.updateMatrixWorld(true);
  const turn = camera.getWorldQuaternion(new Quat());
  const ahead = camera.getWorldDirection(new Vec3());
  const up = new Vec3(0, 1, 0).applyQuaternion(turn);
  const ring = new Mesh(shapes.torus(RING.radius, RING.thick, 6, 32), new LitMaterial({ color: 0xff00ff }));
  ring.name = 'lab canary ring';
  camera.getWorldPosition(ring.position).addScaledVector(ahead, RING.ahead).addScaledVector(up, RING.up);
  ring.quaternion.copy(turn);
  ring.updateMatrixWorld(true);
  G.player.model.root.attach(ring);
  return ring;
}

/** The frame through his eyes in the `faces` look, as RGBA. */
function facesFrame(lab: Lab): { pixels: Uint8Array; width: number; height: number } {
  const [{ canvas }] = lab.drawn(['eyes'], { look: 'faces' });
  const image = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  return { pixels: new Uint8Array(image.data.buffer), width: canvas.width, height: canvas.height };
}

/** `pixels` with every pixel that isn't his (as in `without`, the frame drawn with him hidden: the HUD, the map's
 *  labels, which the engine draws into the frame too and which close round the world as his arms would) painted the
 *  world's colour. (Within `NOTHING_SLACK` on each channel: the frame's light adapts to him, and a label's paper
 *  read up to 15 darker without him.) */
function himAlone(pixels: Uint8Array, without: Uint8Array): Uint8Array {
  const alone = pixels.slice();
  for (let k = 0; k < pixels.length; k += 4) {
    const off = Math.max(
      Math.abs(pixels[k] - without[k]),
      Math.abs(pixels[k + 1] - without[k + 1]),
      Math.abs(pixels[k + 2] - without[k + 2]),
    );
    if (off <= NOTHING_SLACK) alone.set(NOTHING, k);
  }
  return alone;
}

/** What of the world is seen through his arms now: his model drawn in the `faces` look through his eyes, the sheet
 *  hidden, read as a share of what's drawn of him. */
async function holesNow(lab: Lab): Promise<number> {
  const sheets = sheetsShown();
  for (const sheet of sheets) sheet.visible = false;
  // (his meshes hidden one by one, not his model's root: the map's labels go with it, and their letters, drawn in one
  // frame and not the other, read as his and closed round the world)
  const meshes = meshesOf(lab.model.root);
  // (backs drawn only where the game draws them: with every back drawn red, the inside of his wrap's loop round his
  // hand read as filled, where the game culls it and the world showed through it)
  FACES_BACKS.drawn = 'asDrawn';
  try {
    await readyLook('faces', meshes);
    const { pixels, width, height } = facesFrame(lab);
    for (const mesh of meshes) mesh.visible = false;
    const without = facesFrame(lab).pixels;
    for (const mesh of meshes) mesh.visible = true;
    const seen = seenThrough(himAlone(pixels, without), width, height, NOTHING, NOTHING_SLACK);
    return seen.holes / Math.max(1, seen.drawn);
  } finally {
    FACES_BACKS.drawn = 'all';
    for (const mesh of meshes) mesh.visible = true;
    for (const sheet of sheets) sheet.visible = true;
  }
}

/** The map folded away and unfolded again, his arms read at each of `READ_AT`; with `ring`, a canary ring hung
 *  before his eyes for each read. */
async function armsRead(lab: Lab, ring: boolean): Promise<ArmsRead[]> {
  setVillageMap(false);
  await lab.step(FOLDED);
  setVillageMap(true);
  const reads: ArmsRead[] = [];
  let frame = 0;
  for (const at of READ_AT) {
    await lab.step(at - frame);
    frame = at;
    const planted = ring ? hangRing() : null;
    try {
      reads.push({ frame, holes: await holesNow(lab) });
    } finally {
      planted?.removeFromParent();
    }
  }
  return reads;
}

const pct = (share: number): string => `${(share * 100).toFixed(2)}%`;

/** What the reads say, and what of it is wrong. */
function armsFound(reads: ArmsRead[]): TouchFound {
  const said = reads.map((read) => `frame ${read.frame} ${pct(read.holes)}`).join(', ');
  const lines = [`  the world seen through his arms (a share of what's drawn of him): ${said}`];
  const through = reads.filter((read) => read.holes > HOLES_MOST);
  const problems = through.map((read) => `villageMapHeld: ${VILLAGE_MAP_ARMS_CANARY.name}: `
    + `${pct(read.holes)} of what's drawn of him is the world seen through a hole at frame ${read.frame}`);
  return { lines, problems };
}

/** His arms read through the unfolding; with the canary, again with a ring hung before his eyes. */
export async function villageMapArmsCheck(canary: boolean, lab: Lab): Promise<TouchFound> {
  const found = armsFound(await armsRead(lab, false));
  if (!canary) return found;
  const planted = armsFound(await armsRead(lab, true));
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}
