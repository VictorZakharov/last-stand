// `lab decor --orbit`: each curio in the player's house turned round as the player turns the view, its flicker read
// (from Victor's review of #1076, of the Moonstone Brooch on the mantel: "this thing flickers when rotating"). A piece
// stands on one spot of each kind of furniture in turn; the camera stands on the side the piece faces the room from,
// aimed at it, the walls cut away for it as the game cuts them, and turns round it a degree a frame, as Q and E turn
// it: from as far and as high as the room's top view has the camera (read off the game as it stands), and from over
// the shoulder. Each frame is drawn with the piece and without it, and the piece's pixels are those the two differ in.
// One of them flickers where its light jumps one way and straight back the next frame, both by more than `JUMP`: two
// faces fighting for the depth, or a part too thin for its pixel coming and going. Turning smoothly, a pixel's light
// moves one way for many frames. Its canary lays two plates of two of the room's materials on the piece's top, level,
// one turned 45 degrees (their depths round differently, as two faces of one plane from two meshes do), which must
// read more than the piece alone by `MORE`. It's a survey, not a check: what it found (#1076) is that no piece's faces
// fight (`--faces`), and a piece flickers by its parts smaller than a pixel from the room's top view (a pixel some
// 8 mm across there) and by the bloom on its glints (the crown on the mantel 6.2%, 1.3% with `--tune rust.bloom=0`).
import { Box3, LitMaterial, Mesh, Node, Vec3, boundsOf, shapes } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import { DECOR, DISPLAY_SPOTS, type DecorId, type SpotId } from '../../../src/data/decor';
import { homeDecor, showHomeDecor } from '../../../src/world/homeDecor';
import { drawFrame, type Canvas, type CanvasBox } from './light';
import * as renderer from '../../../src/core/renderer';
import { shot } from './decorShots';
import { canvasOf } from './pixels';
import { goInto, SETTLE, standAt, type Findings } from './decorStand';
import { builtRoom } from './roomFrame';
import { standingSpots } from './standingSpots';

/** the frames of a turn (a few pieces', the whole pool's), and the degrees the view turns between two (Q held turns it
 *  about as much) */
const FRAMES = 36;
const WIDE_FRAMES = 24;
const STEP_DEG = 1;
/** how much a pixel's light must jump, out and back, to count as a flicker (of white) */
const JUMP = 0.1;
/** how much a pixel's light must change with the piece hidden for it to be the piece's */
const OWN = 0.02;
/** how much more of a piece's own pixels the canary's plates must flicker a frame than the piece alone */
const MORE = 0.01;
/** over the shoulder: how far off and how far down the camera looks (m, rad); the piece's box padded on screen (px) */
const SHOULDER = { distance: 2.4, pitch: 0.45 };
const PAD = 4;
/** past this many pieces, each is read on its own spot and on WIDE_SPOTS alone (every kind's first spot for a few) */
const FEW = 6;
const WIDE_SPOTS: SpotId[] = ['mantel-1', 'desk', 'case-door-2', 'loft-chest'];
/** the film of a turn: its frames, and how many times each of its pixels is enlarged */
const FILM = { frames: 6, enlarged: 6 };
/** the canary's plates: their side as a share of the piece's top */
const PLATE = { share: 0.9 };

/** Where the camera stands from what it looks at: how far, how far down (rad), its field of view (deg). */
interface View { name: string; distance: number; pitch: number; fov: number }

/** A piece's reading at one spot in one view: the share of its own pixels flickering a frame. */
interface OrbitRead { id: DecorId; spot: SpotId; view: string; flicker: number; pixels: number; still: number;
  /** on its own spot from the top, each of its meshes' (a material each, as the room merges a piece) */
  parts?: string }

/** One spot of each kind of furniture, the first of each kind in the menu's order. */
function spotsOfEachKind(): SpotId[] {
  const kinds = new Set<string>();
  return standingSpots().filter((spot) => {
    const kind = DISPLAY_SPOTS[spot].on;
    if (kinds.has(kind)) return false;
    kinds.add(kind);
    return true;
  });
}

/** The room's top view as the game has the camera now, round the hero. */
async function topView(lab: Lab): Promise<View> {
  await standAt(lab, 0, 0, Math.PI, 'top');
  const target = G.player.pos.clone();
  const offset = G.camera.position.clone().sub(target);
  const distance = offset.length();
  return { name: 'top', distance, pitch: Math.asin(offset.y / distance), fov: G.camera.fov };
}

/** The camera stood round `at` in `view`, turned `turn` (rad) about it (0 looks from +z), the walls cut away for it. */
function aimRound(at: Vec3, turn: number, view: View): void {
  const camera = G.camera;
  const level = Math.cos(view.pitch) * view.distance;
  camera.position.set(at.x + Math.sin(turn) * level, at.y + Math.sin(view.pitch) * view.distance,
    at.z + Math.cos(turn) * level);
  camera.fov = view.fov;
  camera.updateProjectionMatrix();
  camera.lookAt(at);
  camera.updateMatrixWorld();
  builtRoom('home').cutAway(camera.position);
}

/** The piece's box on screen (the drawing buffer's pixels from its bottom left), padded, as the camera stands now. */
function boxOnScreen(piece: Node): CanvasBox {
  const box = boundsOf(piece, new Box3(), true);
  const frame = renderer.frameRect();
  let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
  for (let corner = 0; corner < 8; corner++) {
    const point = new Vec3(corner & 1 ? box.max.x : box.min.x, corner & 2 ? box.max.y : box.min.y,
      corner & 4 ? box.max.z : box.min.z).project(G.camera);
    const x = ((point.x + 1) / 2) * frame.width;
    const y = ((point.y + 1) / 2) * frame.height;
    left = Math.min(left, x);
    right = Math.max(right, x);
    bottom = Math.min(bottom, y);
    top = Math.max(top, y);
  }
  const x0 = Math.max(0, Math.floor(left) - PAD);
  const y0 = Math.max(0, Math.floor(bottom) - PAD);
  return { left: x0, bottom: y0, width: Math.min(frame.width - x0, Math.ceil(right - left) + PAD * 2),
    height: Math.min(frame.height - y0, Math.ceil(top - bottom) + PAD * 2) };
}

/** A frame's light, pixel by pixel. */
function lightOf(frame: Canvas): Float32Array {
  const light = new Float32Array(frame.width * frame.height);
  const p = frame.pixels;
  for (let at = 0; at < light.length; at++) {
    light[at] = 0.2126 * p[at * 4] + 0.7152 * p[at * 4 + 1] + 0.0722 * p[at * 4 + 2];
  }
  return light;
}

/** Which pixels are the piece's in a frame: those its hiding changes. */
function ownPixels(shown: Float32Array, bare: Float32Array): Uint8Array {
  const own = new Uint8Array(shown.length);
  for (let at = 0; at < shown.length; at++) own[at] = Math.abs(shown[at] - bare[at]) > OWN ? 1 : 0;
  return own;
}

/** The share of the piece's own pixels a frame that jump out and straight back by more than `JUMP` (a pixel counted
 *  only while it's the piece's in all three frames). */
function flickerOf(lights: Float32Array[], owns: Uint8Array[]): { flicker: number; pixels: number } {
  let flips = 0, counted = 0;
  for (let frame = 1; frame < lights.length - 1; frame++) {
    const before = lights[frame - 1], now = lights[frame], after = lights[frame + 1];
    for (let at = 0; at < now.length; at++) {
      if (!owns[frame - 1][at] || !owns[frame][at] || !owns[frame + 1][at]) continue;
      counted++;
      const out = now[at] - before[at], back = after[at] - now[at];
      if (Math.abs(out) > JUMP && Math.abs(back) > JUMP && Math.sign(out) !== Math.sign(back)) flips++;
    }
  }
  return { flicker: counted ? flips / counted : 0, pixels: Math.round(counted / Math.max(1, lights.length - 2)) };
}

/** Two of the room's own materials, the farthest apart in colour of its first few: a material of the lab's own has no
 *  pipeline yet, and the engine leaves a draw out until it's compiled aside, so plates in one were never drawn. */
function twoRoomMaterials(): [LitMaterial, LitMaterial] {
  const found: LitMaterial[] = [];
  builtRoom('home').group.traverse((part) => {
    const mesh = part as Mesh;
    const material = mesh.isMesh ? (mesh.material as LitMaterial) : null;
    if (material?.color && !found.includes(material)) found.push(material);
  });
  if (found.length < 2) throw new Error('lab: decor: the house has fewer than two materials for the canary');
  const apart = (a: LitMaterial, b: LitMaterial): number =>
    Math.abs(a.color.r - b.color.r) + Math.abs(a.color.g - b.color.g) + Math.abs(a.color.b - b.color.b);
  const first = found[0];
  const second = found
    .slice(1)
    .reduce((best, material) => (apart(first, material) > apart(first, best) ? material : best));
  return [first, second];
}

/** The canary's plates laid on the piece's top, level, one turned 45 degrees, made part of the piece (hidden with
 *  it); returns their taking away. */
function platesOn(piece: Node): () => void {
  const box = boundsOf(piece, new Box3(), true);
  const size = box.getSize(new Vec3());
  const side = Math.min(size.x, size.z) * PLATE.share;
  const middle = box.getCenter(new Vec3());
  const plates = twoRoomMaterials().map((material, k) => {
    const plate = new Mesh(shapes.plane(side, side).rotateX(-Math.PI / 2), material);
    piece.add(plate);
    plate.position.copy(piece.worldToLocal(new Vec3(middle.x, box.max.y + 0.001, middle.z)));
    plate.rotation.y = k * (Math.PI / 4);
    plate.updateMatrixWorld(true);
    return plate;
  });
  return () => {
    for (const plate of plates) plate.removeFromParent();
  };
}

/** Piece `piece` turned round `at` in `view`, from `facing`, `step` (deg) a frame; the flicker of the pixels that are
 *  `part`'s (the whole piece where none is given: those its hiding changes). */
function turnedRound(lab: Lab, piece: Node, at: Vec3, facing: number, view: View, step: number,
  part: Node = piece, film?: Canvas[], frames = FRAMES): { flicker: number; pixels: number } {
  aimRound(at, facing, view);
  const box = boxOnScreen(piece);
  const lights: Float32Array[] = [];
  const owns: Uint8Array[] = [];
  // (the engine's first frame after a camera cut isn't its steady one)
  drawFrame(lab);
  for (let frame = 0; frame < frames; frame++) {
    aimRound(at, facing + (frame * step * Math.PI) / 180, view);
    const drawn = drawFrame(lab, box);
    if (film && film.length < FILM.frames) film.push(drawn);
    const shown = lightOf(drawn);
    part.visible = false;
    const bare = lightOf(drawFrame(lab, box));
    part.visible = true;
    lights.push(shown);
    owns.push(ownPixels(shown, bare));
  }
  return flickerOf(lights, owns);
}

/** Pictures of `id` on `spot` from where `views` stand, and close up a degree apart. */
function orbitPictured(lab: Lab, id: DecorId, spot: SpotId, at: Vec3, facing: number, views: View[]): Pictured {
  const from = (deg: number, pitch: number): Vec3 => {
    const turn = facing + (deg * Math.PI) / 180;
    return new Vec3(Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), Math.cos(turn) * Math.cos(pitch));
  };
  const top = views[0];
  builtRoom('home').cutAway(at.clone().addScaledVector(from(0, top.pitch), top.distance));
  const close = { at, distance: 1.2, fov: 30 };
  const aims: Parameters<typeof shot>[3] = {};
  for (const view of views)
    aims[`from the ${view.name}`] = { at, from: from(0, view.pitch), distance: view.distance, fov: view.fov };
  for (const deg of [0, 1, 2]) aims[`close, ${deg} deg`] = { ...close, from: from(deg, SHOULDER.pitch) };
  return shot(lab, `orbit-${id}-${spot}`, [`${DECOR[id].name} on ${spot}, turned as the view turns`], aims);
}

/** A frame of a film as a tile, each pixel enlarged `FILM.enlarged` times (its rows read from the bottom up). */
function filmTile(frame: Canvas, view: string): Tile {
  const scale = FILM.enlarged;
  const image = new ImageData(frame.width * scale, frame.height * scale);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const from = ((frame.height - 1 - Math.floor(y / scale)) * frame.width + Math.floor(x / scale)) * 4;
      const to = (y * image.width + x) * 4;
      for (let channel = 0; channel < 3; channel++)
        image.data[to + channel] = Math.min(255, frame.pixels[from + channel] * 255);
      image.data[to + 3] = 255;
    }
  }
  const canvas = canvasOf(image);
  return { view, png: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

/** Each mesh of `piece` (a material each) turned round from the top, the flicker of its own pixels, the worst first. */
function partsRead(lab: Lab, piece: Node, at: Vec3, facing: number, view: View): string {
  const meshes: Mesh[] = [];
  piece.traverse((part) => {
    if ((part as Mesh).isMesh) meshes.push(part as Mesh);
  });
  const read = meshes.map((mesh, k) => {
    const { flicker, pixels } = turnedRound(lab, piece, at, facing, view, STEP_DEG, mesh);
    const material = mesh.material as LitMaterial;
    const colour = material.color ? `#${material.color.getHexString()}` : 'unlit';
    return {
      flicker,
      said:
        `${mesh.name || `mesh ${k}`} (${colour}, ${(material as { roughness?: number }).roughness ?? '-'} rough) ` +
        `${(flicker * 100).toFixed(2)}% of ${pixels} px`,
    };
  });
  return read.sort((a, b) => b.flicker - a.flicker).map((part) => part.said).join(', ');
}

/** Piece `id` on `spot`, turned round in each view and read; pictured, held still and read by its parts where
 *  `moments` is given, and read in fewer frames where `wide` (the whole pool). */
async function orbitAt(lab: Lab, id: DecorId, spot: SpotId, views: View[], canary: boolean,
  moments: Pictured[] | null, wide = false): Promise<OrbitRead[]> {
  showHomeDecor(new Map([[spot, id]]));
  await lab.step(SETTLE);
  const shown = homeDecor().find((piece) => piece.id === id && piece.shown);
  if (!shown) throw new Error(`lab: decor: the ${id} never came onto ${spot}`);
  shown.piece.updateMatrixWorld(true);
  const at = boundsOf(shown.piece, new Box3(), true).getCenter(new Vec3());
  // (the side it faces the room from: a piece's front is its +z, turned by its spot)
  const facing = DISPLAY_SPOTS[spot].turn;
  const hero = G.player.obj.visible;
  G.player.obj.visible = false;
  const untake = canary ? platesOn(shown.piece) : null;
  const reads: OrbitRead[] = [];
  try {
    for (const view of views) {
      // (and held still: what flickers with no turn is the light's, the fire's or the grain's, not the faces')
      const still = moments ? turnedRound(lab, shown.piece, at, facing, view, 0).flicker : NaN;
      const film: Canvas[] = [];
      const frames = wide ? WIDE_FRAMES : FRAMES;
      const turned = turnedRound(lab, shown.piece, at, facing, view, STEP_DEG, shown.piece, film, frames);
      reads.push({ id, spot, view: view.name, ...turned, still });
      if (moments && view === views[0]) {
        moments.push({
          label: `orbit-film-${id}-${spot}`,
          notes: [
            `${DECOR[id].name} on ${spot} from the top, a degree a frame, ` + `each pixel ${FILM.enlarged} times`,
          ],
          tiles: film.map((frame, k) => filmTile(frame, `${k} deg`)),
        });
      }
    }
    if (moments) {
      reads[0].parts = partsRead(lab, shown.piece, at, facing, views[0]);
      moments.push(orbitPictured(lab, id, spot, at, facing, views));
    }
  } finally {
    untake?.();
    G.player.obj.visible = hero;
  }
  return reads;
}

/** A reading said. */
const said = (read: OrbitRead): string =>
  `${read.id} on ${read.spot} from the ${read.view} ${(read.flicker * 100).toFixed(2)}% of ${read.pixels} px `
  + (Number.isNaN(read.still) ? '' : `(still ${(read.still * 100).toFixed(2)}%)`);

/** Each of `ids` turned round on a spot of each kind of furniture: its flicker read, the worst named. `pictured`:
 *  the spots pictured (their own spot and the mantel's first where none are named). */
export async function piecesOrbited(lab: Lab, f: Findings, ids: readonly DecorId[], canary: boolean): Promise<void> {
  await goInto(lab, 'home');
  const views: View[] = [await topView(lab), { name: 'shoulder', ...SHOULDER, fov: G.camera.fov }];
  f.lines.push(
    `the room's top view: ${views[0].distance.toFixed(2)} m off, ${
      ((views[0].pitch * 180) / Math.PI).toFixed(0)
    } deg down`
  );
  // (a few pieces on a spot of every kind; the whole pool on the kinds most stand on, each also on its own spot)
  const spots = ids.length <= FEW ? spotsOfEachKind() : WIDE_SPOTS;
  const reads: OrbitRead[] = [];
  for (const id of ids) {
    const own = DECOR[id].spot;
    const here = spots.includes(own) ? spots : [...spots, own];
    for (const spot of here) {
      const wide = ids.length > FEW;
      const pictured = !wide && (spot === own || (ids.length <= 3 && spot === 'mantel-1'));
      reads.push(...await orbitAt(lab, id, spot, views, false, pictured ? f.moments : null, wide));
    }
  }
  if (canary) {
    const plated = await orbitAt(lab, ids[0], spots[0], views, true, f.moments);
    const alone = reads.filter((read) => read.id === ids[0] && read.spot === spots[0]);
    const caught = plated.some((read, k) => read.flicker > alone[k].flicker + MORE);
    f.lines.push(
      `canary: the ${ids[0]} on ${spots[0]} with two plates fighting on its top: ${plated.map(said).join(', ')}`
    );
    if (!caught) f.problems.push("canary: the plates fighting on a piece's top went unseen");
  }
  showHomeDecor(new Map());
  const worst = [...reads].sort((a, b) => b.flicker - a.flicker);
  f.lines.push(`turned round ${FRAMES} frames of ${STEP_DEG} deg on ${spots.join(', ')} and each one's own: `
    + `the most flickering ${worst.slice(0, 8).map(said).join(', ')}`);
  for (const id of ids) {
    const own = reads.filter((read) => read.id === id);
    const top = (view: string): string => own.filter((read) => read.view === view)
      .map((read) => `${read.spot} ${(read.flicker * 100).toFixed(2)}%`).join(', ');
    f.lines.push(`${id}: from the top ${top('top')}; from the shoulder ${top('shoulder')}`);
    const parts = own.find((read) => read.parts)?.parts;
    if (parts) f.lines.push(`${id} by its parts on its own spot, from the top: ${parts}`);
  }
}
