// Each furniture design alone in the Homestead's own light, and each curio alone on its display spot there
// (`uiStates/furnitureGlare.ts`), read for glare: from play, the pearl necklace's strands and the navigator's board's
// gilt corners haloed white, "check props and fix overbloom on them... check all". Each piece is read twice, framed
// close up three-quarters from above, and through the game's own camera from above with the hero stood before it (a
// curio under a shelf isn't seen from there, as in play), the eye's adaptation held, and drawn shown and hidden, with
// the engine's bloom and without: its pixels are those it changes with no bloom (`CHANGED`), its bloom the light the
// bloom adds over the frame for it (with less without), shared over its pixels, and its blown share its pixels at
// `BLOWN` or brighter with no bloom. Each held to `MOST`, and a piece past it named with the materials its bloom
// comes from.
import { faceCamera, holdAdaptation, setView, setZoom, stageCamera } from '../../../../src/core/renderer';
import { groundHeight } from '../../../../src/world/ground';
import { CATALOGUE } from '../../../../src/furniture/data/joinery';
import { DECOR, DECOR_IDS, type DecorId } from '../../../../src/data/decor';
import type { FurnitureId } from '../../../../src/furniture/data/furniture';
import { TUNE } from '../../../../src/engine/globals';
import { writeHome } from '../../../../src/game/rooms';
import { homeDecor, showHomeDecor } from '../../../../src/world/homeDecor';
import { G } from '../../../../src/state';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { paint } from '../../../../src/furniture/world/joinery/joineryKit';
import { fineMats } from '../../../../src/world/decorKit';
import { Box3, Vec3, boundsOf, type LitMaterial, type Mesh, type Node } from '../../../../src/engine/api/index.ts';
import type { Lab } from '../lab';
import { drawFrame, pixelLight, type Canvas } from '../light';
import type { Found } from '../uiKit';
import { fromInside, pictures, squareCrop, stepPosed } from './uiFurnitureKit';

/** where each design stands to be read (the owl's views' spot) */
const SPOT = { x: 1.25, z: 7.25, turn: 0 };
/** the camera's lens (degrees), its turn round the piece from its front, its rise (a share of its way off) */
const LENS = { fov: 30, turn: -Math.PI / 5, rise: 0.35 };
/** how much of the frame's height the piece fills, close up */
const FILLS = 0.7;
/** in play: how far from the piece the hero stands (m), facing it, and the frames for the game's camera to settle */
const PLAY = { stand: 1.2, settle: 90 };
/** the ways a piece is read: close up, filling the frame, and through the game's own camera from above with the hero
 *  stood before it, as a player sees it */
type View = 'close' | 'play';
const VIEWS: readonly View[] = ['close', 'play'];
/** a pixel the piece changes by this much light or more (a share of white), drawn with no bloom, is its */
const CHANGED = 0.01;
/** a pixel this bright or more, with no bloom, is blown */
const BLOWN = 0.85;
/** the most a piece may have: its bloom's light over its pixels, and the share of its pixels blown */
const MOST = { bloom: 0.04, blown: 0.02 };
/** how many of a bright piece's materials are named, the brightest first */
const NAMED = 3;
/** frames stepped after a piece is placed, for its pose and its first draws */
const SETTLE_FRAMES = 6;
/** the canary's glow: every material of the first piece read lit by its own colour this strongly */
const CANARY_GLOW = 3;
/** the pieces from play's screenshots, pictured close up whatever they read */
const PICTURED: readonly string[] = ['chart', 'pearls'];
/** the words a piece too bright is named by (the canary's) */
export const TOO_BRIGHT = 'too much glare';

/** What a piece adds to the frame. */
interface Glare {
  /** its pixels: those it changes, drawn with no bloom */
  pixels: number;
  /** the light the bloom adds for it, a share of white over its pixels */
  bloom: number;
  /** the share of its pixels blown with no bloom */
  blown: number;
}

/** A piece to read: its name, and its node placed and shown, with what takes it away again. */
interface Placed {
  name: string;
  /** a curio on its spot (framed from where the hero stands), not a design on the floor */
  curio: boolean;
  node: Node;
  remove(): void;
}

/** whether the canary's glow is planted */
let canaryOn = false;

/** The canary planted (the first piece read glowing); returns what takes it out. */
export function plantGlare(): () => void {
  canaryOn = true;
  return () => {
    canaryOn = false;
  };
}

/** Design `id` placed alone on the spot. */
function placeDesign(id: FurnitureId): Placed {
  writeHome({ [id]: { x: SPOT.x, z: SPOT.z, turn: SPOT.turn } });
  const node = furnitureNode(id);
  if (!node.visible) throw new Error(`lab: glare: the ${id} isn't placed`);
  return { name: id, curio: false, node, remove: () => writeHome({}) };
}

/** Curio `id` alone on its own display spot in the house (`DecorDef.spot`), where a player meets it. */
async function placeCurio(lab: Lab, id: DecorId): Promise<Placed> {
  const spot = DECOR[id].spot;
  showHomeDecor(new Map([[spot, id]]));
  await lab.step(SETTLE_FRAMES);
  const shown = homeDecor().find((piece) => piece.id === id && piece.shown);
  if (!shown) throw new Error(`lab: glare: the ${id} never came onto its spot ${spot}`);
  return { name: id, curio: true, node: shown.piece, remove: () => writeHome({}) };
}

/** The camera on `node`: three-quarters from its front (a curio's: from where the hero stands) and above, at a way
 *  off that frames it. */
function aimAt(node: Node, fromHero: boolean): void {
  const box = boundsOf(node, new Box3());
  const look = box.getCenter(new Vec3());
  const size = box.getSize(new Vec3());
  const height = Math.max(size.x, size.y, size.z) / FILLS;
  const { distance, fov } = fromInside(height / 2 / Math.tan((LENS.fov / 2) * Math.PI / 180), LENS.fov);
  const front = fromHero ? Math.atan2(G.player.pos.x - look.x, G.player.pos.z - look.z) : 0;
  const turn = front + LENS.turn;
  const level = new Vec3(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(distance);
  const away = level.add(new Vec3(0, distance * LENS.rise, 0));
  stageCamera({ pos: look.clone().add(away), look, fov }, true);
}

/** The hero stood `PLAY.stand` before `node` (on the side he stands now), facing it, the game's camera from above
 *  on him, settled. */
async function standBefore(lab: Lab, node: Node): Promise<void> {
  const look = boundsOf(node, new Box3()).getCenter(new Vec3());
  const away = new Vec3(G.player.pos.x - look.x, 0, G.player.pos.z - look.z);
  if (away.lengthSq() < 1e-6) away.set(0, 0, 1);
  away.normalize();
  const at = look.clone().addScaledVector(away, PLAY.stand);
  const facing = Math.atan2(look.x - at.x, look.z - at.z);
  stageCamera(null, true);
  G.player.walkTo = null;
  G.player.place(new Vec3(at.x, groundHeight(at.x, at.z), at.z), facing);
  setView('top');
  faceCamera(facing);
  setZoom(0);
  await lab.step(PLAY.settle);
}

/** The camera on `node` from `view`. */
async function viewOf(lab: Lab, placed: Placed, view: View): Promise<void> {
  if (view === 'play') {
    await standBefore(lab, placed.node);
    return;
  }
  aimAt(placed.node, placed.curio);
  await lab.step(SETTLE_FRAMES);
}

/** The frame drawn with `node` shown or not: a frame drawn first, as the engine shows `visible` a frame late. */
function frameWith(lab: Lab, node: Node, shown: boolean): Canvas {
  node.visible = shown;
  drawFrame(lab);
  return drawFrame(lab);
}

/** The frames with `node` shown and hidden, with the bloom as `bloom` sets it. */
function pairWith(lab: Lab, node: Node, bloom: number): { shown: Canvas; hidden: Canvas } {
  const kept = TUNE.bloom;
  TUNE.bloom = bloom;
  try {
    const shown = frameWith(lab, node, true);
    const hidden = frameWith(lab, node, false);
    return { shown, hidden };
  } finally {
    TUNE.bloom = kept;
    node.visible = true;
  }
}

/** Whether any of `node` is in the frame as drawn now. */
export function inFrame(lab: Lab, node: Node): boolean {
  const { shown, hidden } = pairWith(lab, node, 0);
  for (let at = 0; at < shown.pixels.length; at += 4) {
    if (Math.abs(pixelLight(shown, at) - pixelLight(hidden, at)) >= CHANGED) return true;
  }
  return false;
}

/** What `node` adds to the frame as drawn now. */
function glareOf(lab: Lab, node: Node): Glare {
  const plain = pairWith(lab, node, 0);
  const bloomed = pairWith(lab, node, TUNE.bloom);
  let pixels = 0;
  let blown = 0;
  let plainAdded = 0;
  let bloomedAdded = 0;
  for (let at = 0; at < plain.shown.pixels.length; at += 4) {
    const lit = pixelLight(plain.shown, at);
    const added = lit - pixelLight(plain.hidden, at);
    plainAdded += added;
    bloomedAdded += pixelLight(bloomed.shown, at) - pixelLight(bloomed.hidden, at);
    if (added < CHANGED) continue;
    pixels++;
    if (lit >= BLOWN) blown++;
  }
  if (!pixels) return { pixels, bloom: 0, blown: 0 };
  const bloom = Math.max(0, bloomedAdded - plainAdded) / pixels;
  return { pixels, bloom, blown: blown / pixels };
}

/** Every material under `node` lit by its own colour (the canary); returns what puts them back. */
function glowing(node: Node): () => void {
  const looks = new Set<LitMaterial>();
  node.traverse((child) => {
    const material = (child as Mesh).material as LitMaterial | undefined;
    if (material?.emissive) looks.add(material);
  });
  const kept = [...looks].map((look) => ({ look, emissive: look.emissive.clone(), strength: look.emissiveIntensity }));
  for (const look of looks) {
    look.emissive.copy(look.color);
    look.emissiveIntensity = CANARY_GLOW;
  }
  return () => {
    for (const { look, emissive, strength } of kept) {
      look.emissive.copy(emissive);
      look.emissiveIntensity = strength;
    }
  };
}

/** Each material's name in the curios' and the joiner's sets (`fineMats`, `paint`), by the material. */
function materialNames(): Map<LitMaterial, string> {
  const names = new Map<LitMaterial, string>();
  for (const [key, look] of Object.entries(fineMats())) names.set(look as LitMaterial, `curio ${key}`);
  const kit = paint() as unknown as Record<string, unknown>;
  for (const key of Object.keys(kit)) {
    const own = Object.getOwnPropertyDescriptor(kit, key);
    // (a print is a getter that makes its picture: read only those the kit holds already)
    if (own?.get) continue;
    names.set(kit[key] as LitMaterial, `joinery ${key}`);
  }
  return names;
}

/** A material no set names, by its colour, metalness, roughness and glow (a copy a piece makes of its own). */
function unnamedLook(look: LitMaterial): string {
  const glow = look.emissive ? ` glow #${look.emissive.getHexString()}x${look.emissiveIntensity}` : '';
  return `#${look.color.getHexString()} m${look.metalness} r${look.roughness}${glow}`;
}

/** The meshes under `node` shown now, by their material. */
function meshesByMaterial(node: Node): Map<LitMaterial, Mesh[]> {
  const byLook = new Map<LitMaterial, Mesh[]>();
  node.traverse((child) => {
    const mesh = child as Mesh;
    const look = mesh.material as LitMaterial | undefined;
    if (!look || !mesh.visible) return;
    byLook.set(look, [...byLook.get(look) ?? [], mesh]);
  });
  return byLook;
}

/** The materials of `node` its bloom comes from, the most first: each one's meshes hidden in turn, its share the
 *  bloom's light that goes with them. */
function bloomByMaterial(lab: Lab, node: Node, whole: Glare): string {
  const names = materialNames();
  const total = whole.bloom * whole.pixels;
  const shares: { name: string; share: number }[] = [];
  for (const [look, meshes] of meshesByMaterial(node)) {
    for (const mesh of meshes) mesh.visible = false;
    const without = glareOf(lab, node);
    for (const mesh of meshes) mesh.visible = true;
    const share = (total - without.bloom * without.pixels) / total;
    shares.push({ name: names.get(look) ?? (look.name || unnamedLook(look)), share });
  }
  shares.sort((a, b) => b.share - a.share);
  return shares.slice(0, NAMED).map(({ name, share }) => `${name} ${(share * 100).toFixed(0)}%`).join(', ');
}

/** A glare in a line. */
const said = (glare: Glare): string => `${glare.pixels} px, its bloom ${glare.bloom.toFixed(3)} of white a px, `
  + `${(glare.blown * 100).toFixed(1)}% blown`;

/** Piece `placed` read from `view` and judged into `found`, pictured where it's too bright. */
async function readView(lab: Lab, placed: Placed, found: Found, view: View, glowsNow: boolean): Promise<void> {
  await viewOf(lab, placed, view);
  const glare = glareOf(lab, placed.node);
  const name = `${placed.name} (${view})`;
  found.lines.push(`${name}${glowsNow ? ' (canary, glowing)' : ''}: ${said(glare)}`);
  // (from above a curio under a shelf or behind the hero isn't seen at all, as in play: close up it must be)
  if (!glare.pixels) {
    if (view === 'close') found.problems.push(`${name}: nothing of it in the frame`);
    return;
  }
  const loud = glare.bloom > MOST.bloom || glare.blown > MOST.blown;
  if (!loud) {
    if (view === 'close' && PICTURED.includes(placed.name)) await pictureOf(lab, placed, view, glare);
    return;
  }
  const from = bloomByMaterial(lab, placed.node, glare);
  found.problems.push(`${name}: ${TOO_BRIGHT} (${said(glare)}; at most ${MOST.bloom} and `
    + `${MOST.blown * 100}%), its bloom from ${from}`);
  await pictureOf(lab, placed, view, glare);
}

/** A picture of `placed` as it was read. */
async function pictureOf(lab: Lab, placed: Placed, view: View, glare: Glare): Promise<void> {
  await lab.step(2);
  pictures.push(await lab.screenNow(`glare-${placed.name}-${view}`, [said(glare)], squareCrop(1)));
}

/** Piece `placed` read close up and from where a player sees it, the hero first stood back at `start` (stood before
 *  the last piece, he was between the close camera and the next small curio). */
async function readPiece(lab: Lab, placed: Placed, found: Found, glowsNow: boolean, start: Start): Promise<void> {
  const putBack = glowsNow ? glowing(placed.node) : null;
  try {
    G.player.walkTo = null;
    G.player.place(start.at.clone(), start.facing);
    await stepPosed(lab, SETTLE_FRAMES);
    for (const view of VIEWS) await readView(lab, placed, found, view, glowsNow);
  } finally {
    putBack?.();
  }
}

/** Where the hero stood as the reads began. */
interface Start { at: Vec3; facing: number }

/** Every design and curio read for glare, alone on the spot in the Homestead. */
export async function furnitureGlare(lab: Lab, found: Found): Promise<void> {
  const designs = Object.keys(CATALOGUE) as FurnitureId[];
  const start: Start = { at: G.player.pos.clone(), facing: G.player.facing };
  holdAdaptation(true);
  let glowsNow = canaryOn;
  try {
    for (const id of designs) {
      const placed = placeDesign(id);
      try {
        await readPiece(lab, placed, found, glowsNow, start);
      } finally {
        glowsNow = false;
        placed.remove();
      }
    }
    for (const id of DECOR_IDS) {
      const placed = await placeCurio(lab, id);
      try {
        await readPiece(lab, placed, found, false, start);
      } finally {
        placed.remove();
      }
    }
  } finally {
    holdAdaptation(false);
    stageCamera(null, true);
    G.player.place(start.at.clone(), start.facing);
  }
}
