// `lab spotview`: every display spot of the player's house as its dialog's camera shows it (ui/screens/curioSpot/
// spotShot.ts; from play, Kenneth's, of the ledgers by the trophies: "kinda blocked by fireplace collumn, move camera
// view for curio so its fully visible"). With the dialog up, at each of the menus' screens (`SCREENS`: desktops,
// tablets, phones held both ways), each spot is shown with the curio that stands tallest on it and the one that stands
// widest, the camera's shot made as the dialog makes it for that screen and that piece. From the shot's place a ray
// goes to each of 27 points through the piece's box (its corners, its faces' middles and its middle, a little in from
// its edges): any the room meets first is hidden behind it, and each point must stand on the screen inside what the
// dialog leaves (left of the side panel, above an upright screen's sheet). Geometry alone, read off the room as built,
// so every spot at every screen costs seconds. The shots of the spots it names are pictured, and `--pictures` pictures
// every spot at 1920x1080. Under each ledger stack, nothing of the room may stand above the floor (`spotGround.ts`).
// `--canary` stands a box between the first spot and its camera and a slab under the first stack, each to be caught.
import {
  Box3,
  Material,
  Mesh,
  NormalBlending,
  Node,
  Raycaster,
  UnlitMaterial,
  Vec3,
  boundsOf,
  shapes,
} from './sceneApi.ts';
import { boxOf, type Lab, type Pictured, type Report } from './lab';
import { G } from '../../../src/state';
import {
  DECOR, DECOR_IDS, DISPLAY_SPOTS, SPOT_IDS, spotObjectId, type DecorId, type SpotId,
} from '../../../src/data/decor';
import { goUse, villageObject } from '../../../src/game/village';
import { stageCamera } from '../../../src/core/renderer';
import { drawnInShadowsOnly } from '../../../src/world/culling';
import { homeDecor, showHomeDecor } from '../../../src/world/homeDecor';
import { arrangementOf } from '../../../src/loot/decor';
import { curioSpotShown, showSpotAt } from '../../../src/ui/screens/curioSpot/curioSpot';
import { spotShot, type Covered } from '../../../src/ui/screens/curioSpot/spotShot';
import { isShown } from './geometry';
import { rayChunks } from './rayChunks';
import { goInto, standAt } from './decorStand';
import { toLobby } from './hallMoves';
import { SCREENS } from './decorMenuText';
import { plantUnderStack, underStacks } from './spotGround';
import { standingSpots } from './standingSpots';

/** Display spots and dialog views to inspect in the player’s home. */
export interface SpotViewsOptions {
  /** stand a box between the first spot and its camera, which must be caught */
  canary?: boolean;
  /** picture every spot's shot at 1920x1080, not only those it names */
  pictures?: boolean;
  /** picture this spot's shot at `SPOT_SCREENS` */
  spot?: string;
}

/** where the hero stands to walk to the first spot, and the most frames its dialog may take to open */
const MIDDLE: readonly [number, number] = [0, 1.2];
const OPEN_MOST = 900;
/** frames the kit takes to lay the panel out again on another screen */
const LAID_OUT = 3;
/** how far in from the piece's box its points are read (a share of each side): its edges are its box's, not its own */
const INSET = 0.12;
/** how much nearer than a point the room must be met to hide it (m): a ray ending on the piece's own surface */
const SLACK = 0.01;
/** the least a point stands inside what the dialog leaves of the screen (css px) */
const MARGIN = 4;
/** frames the camera is given to settle on a cut before a picture */
const PICTURE_SETTLE = 6;
/** the screen every spot is pictured at with `--pictures` */
const PICTURED_AT = '1920x1080';
/** the screens `--spot` pictures its spot at: a desktop and a phone held each way */
const SPOT_SCREENS = ['1920x1080', '844x390', '390x844'];
/** the canary's box: its side (m), and how far from the piece toward the camera it stands (a share of the way) */
const CANARY = { side: 0.5, along: 0.5 };

/** One spot's view at one screen with one curio: the points hidden, those off what the dialog leaves, and what hid
 *  them. */
interface Seen {
  screen: string;
  spot: SpotId;
  id: DecorId;
  hidden: number;
  off: number;
  by: Set<string>;
}

/** the least opacity a blended material hides what's behind it at */
const OPAQUE_FROM = 0.5;

/** Whether `mesh` is seen through: writing no depth (the fire's flames, a glow), added on, or mostly clear. A blended
 *  material that's opaque still hides: the room's merged still parts are blended so they can thin from above, and
 *  passed over as blended, the chimney before the ledgers hid nothing. */
function seenThrough(mesh: Mesh): boolean {
  const material = mesh.material as Material;
  if (!material.depthWrite || material.blending !== NormalBlending) return true;
  return material.transparent && material.opacity < OPAQUE_FROM;
}

/** The room's meshes a ray may meet: shown, drawn (not for shadows alone) and solid, never a curio piece or the hero
 *  (read as the fire's flames, the mantel's middle spots were all hidden behind the box their shader draws in). */
export function roomMeshes(): Mesh[] {
  const pieces = new Set<Node>(homeDecor().map((piece) => piece.piece));
  const meshes: Mesh[] = [];
  G.scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !isShown(mesh) || drawnInShadowsOnly(mesh) || seenThrough(mesh)) return;
    for (let node: Node | null = mesh; node; node = node.parent) {
      if (pieces.has(node) || node === G.player.obj) return;
    }
    meshes.push(mesh);
  });
  return meshes;
}

/** A mesh's name for a line, or its nearest named parent's. */
export function nameOf(mesh: Mesh): string {
  const source = (mesh.userData.chunkOf as Mesh | undefined) ?? mesh;
  for (let node: Node | null = source; node; node = node.parent) if (node.name) return node.name;
  return 'an unnamed mesh';
}

/** 27 points through `box`: its corners, its faces' and edges' middles and its middle, `INSET` in from its sides. */
function pointsOf(box: Box3): Vec3[] {
  const points: Vec3[] = [];
  const size = box.getSize(new Vec3());
  for (const fx of [INSET, 0.5, 1 - INSET]) {
    for (const fy of [INSET, 0.5, 1 - INSET]) {
      for (const fz of [INSET, 0.5, 1 - INSET]) {
        points.push(new Vec3(box.min.x + size.x * fx, box.min.y + size.y * fy, box.min.z + size.z * fz));
      }
    }
  }
  return points;
}

/** Curio `id` shown alone on `spot` (a preview, the register left), and its box in the world. */
function standAlone(spot: SpotId, id: DecorId): Box3 {
  showHomeDecor(new Map([[spot, id]]), false);
  const piece = homeDecor().find((p) => p.id === id && p.spot === spot)!;
  piece.piece.updateMatrixWorld(true);
  return boundsOf(piece.piece, new Box3(), true);
}

/** The curios that stand tallest and widest on `spot`, each as shown there (a grand piece on a grand spot larger). */
function testedOn(spot: SpotId): DecorId[] {
  let tallest: DecorId = DECOR_IDS[0];
  let widest: DecorId = DECOR_IDS[0];
  let high = 0;
  let wide = 0;
  for (const id of DECOR_IDS) {
    if (DECOR[id].special) continue;
    const size = standAlone(spot, id).getSize(new Vec3());
    if (size.y > high) [high, tallest] = [size.y, id];
    if (Math.max(size.x, size.z) > wide) [wide, widest] = [Math.max(size.x, size.z), id];
  }
  return tallest === widest ? [tallest] : [tallest, widest];
}

/** Where the dialog covers the screen, read off its panel as drawn, as the dialog reads it (`covered` there). */
function coveredNow(): Covered {
  const box = boxOf(document.querySelector<HTMLElement>('#curio-spot .cs-box')!);
  const sheet = innerHeight > innerWidth;
  return sheet
    ? { side: 0, foot: Math.min(0.8, (innerHeight - box.top) / innerHeight) }
    : { side: Math.min(0.8, (innerWidth - box.left) / innerWidth), foot: 0 };
}

/** Point `p` on the screen (css px) from a camera at `pos` looking at `look`, `fov` high: its x and y, and whether
 *  it's in front of the camera. */
function projected(p: Vec3, pos: Vec3, look: Vec3, fov: number): { x: number; y: number; ahead: boolean } {
  const fwd = look.clone().sub(pos).normalize();
  const right = new Vec3().crossVectors(fwd, new Vec3(0, 1, 0)).normalize();
  const up = new Vec3().crossVectors(right, fwd);
  const d = p.clone().sub(pos);
  const depth = d.dot(fwd);
  const half = Math.tan((fov * Math.PI) / 360);
  const aspect = innerWidth / innerHeight;
  const nx = d.dot(right) / (depth * half * aspect);
  const ny = d.dot(up) / (depth * half);
  return { x: ((nx + 1) / 2) * innerWidth, y: ((1 - ny) / 2) * innerHeight, ahead: depth > 0 };
}

/** The part of the screen the dialog leaves: its right edge and its foot (css px). */
function leftOpen(): { right: number; foot: number } {
  const box = boxOf(document.querySelector<HTMLElement>('#curio-spot .cs-box')!);
  return innerHeight > innerWidth ? { right: innerWidth, foot: box.top } : { right: box.left, foot: innerHeight };
}

/** The view of `spot` with `id` on it at the screen shown: its points hidden by the room and off what's left open. */
function viewOf(spot: SpotId, id: DecorId, chunks: Mesh[], caster: Raycaster, screen: string): Seen {
  const box = standAlone(spot, id);
  const shot = spotShot(spot, id, innerWidth / innerHeight, coveredNow());
  const open = leftOpen();
  const seen: Seen = { screen, spot, id, hidden: 0, off: 0, by: new Set() };
  for (const point of pointsOf(box)) {
    const way = point.clone().sub(shot.pos);
    const far = way.length();
    caster.set(shot.pos, way.normalize());
    caster.near = 0;
    caster.far = far - SLACK;
    const hit = caster.intersectObjects(chunks, false)
      .find((h) => isShown((h.object.userData.chunkOf as Mesh | undefined) ?? h.object));
    if (hit) {
      seen.hidden++;
      seen.by.add(nameOf(hit.object as Mesh));
    }
    const at = projected(point, shot.pos, shot.look, shot.fov);
    const inside =
      at.ahead && at.x > MARGIN && at.x < open.right - MARGIN && at.y > MARGIN && at.y < open.foot - MARGIN;
    if (!inside) seen.off++;
  }
  return seen;
}

/** The spot's dialog opened on the first spot, walked to from the room's middle as a click there walks him. */
async function openDialog(lab: Lab): Promise<void> {
  const first = SPOT_IDS[0];
  await standAt(lab, MIDDLE[0], MIDDLE[1], Math.PI, 'top');
  goUse(villageObject(spotObjectId(first))!);
  await lab.until(() => !!curioSpotShown(), OPEN_MOST, 'spotview: the spot\'s dialog never opened');
}

/** A box between `spot`'s piece and its camera, in the room: the canary's. */
function plantBetween(spot: SpotId, id: DecorId): Mesh {
  const box = standAlone(spot, id);
  const shot = spotShot(spot, id, innerWidth / innerHeight, coveredNow());
  const middle = box.getCenter(new Vec3());
  const block = new Mesh(shapes.box(CANARY.side, CANARY.side, CANARY.side), new UnlitMaterial({ color: 0xff00ff }));
  block.name = 'the canary\'s box';
  block.position.copy(middle).lerp(shot.pos, CANARY.along);
  G.scene.add(block);
  block.updateMatrixWorld(true);
  return block;
}

/** `spot`'s shot with `id` on it pictured as the player sees it, the camera cut there. */
/** The page put on the menus' screen of this size (`1920x1080`), and laid out. */
async function layOut(lab: Lab, size: string): Promise<void> {
  const shown = SCREENS.find((each) => `${each.screen.width}x${each.screen.height}` === size);
  if (!shown) throw new Error(`spotview: no screen ${size} among the menus'`);
  await lab.showOn(shown.screen);
  await lab.step(LAID_OUT);
}

async function pictureShot(lab: Lab, spot: SpotId, id: DecorId, why: string): Promise<Pictured> {
  showSpotAt(spot);
  await lab.step(LAID_OUT);
  showHomeDecor(new Map([[spot, id]]), false);
  stageCamera(spotShot(spot, id, innerWidth / innerHeight, coveredNow()), true);
  await lab.step(PICTURE_SETTLE);
  return lab.screen(`spotview-${spot}-${id}-${innerWidth}x${innerHeight}`, [
    `${DISPLAY_SPOTS[spot].name} with the ${id}: ${why}`,
  ]);
}

/** A line for a view with something wrong in it. */
function problemOf(seen: Seen): string {
  const parts: string[] = [];
  if (seen.hidden) parts.push(`${seen.hidden} of 27 points hidden by ${[...seen.by].join(', ')}`);
  if (seen.off) parts.push(`${seen.off} of 27 off what the dialog leaves`);
  return `${seen.spot} (${DISPLAY_SPOTS[seen.spot].name}) with the ${seen.id} at ${seen.screen}: ${parts.join('; ')}`;
}

/** Every display spot's view at every screen (the module's header says how). */
export async function spotViews(lab: Lab, options: SpotViewsOptions): Promise<Report> {
  const asked = (options.spot || undefined) as SpotId | undefined;
  if (asked && !SPOT_IDS.includes(asked)) throw new Error(`spotview: no display spot ${asked}`);
  await lab.setup({});
  await toLobby(lab);
  await goInto(lab, 'home');
  const kept = { decor: G.profile.decor, decorShown: G.profile.decorShown };
  G.profile.decor = DECOR_IDS.filter((id) => !DECOR[id].special);
  await openDialog(lab);
  const spots = standingSpots();
  const tested = new Map(spots.map((spot) => [spot, testedOn(spot)] as const));
  const first = SPOT_IDS[0];
  const planted = options.canary ? plantBetween(first, tested.get(first)![0]) : null;
  const slab = options.canary ? plantUnderStack() : null;
  // (every spot bare first, so the books a piece takes the place of are among the meshes: each hit is held to what's
  // shown as it's met)
  showHomeDecor(new Map(), false);
  const chunks = rayChunks(roomMeshes());
  const unders = underStacks(chunks);
  const caster = new Raycaster();
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const wrong: Seen[] = [];
  const was = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  for (const { screen } of SCREENS) {
    await lab.showOn(screen);
    await lab.step(LAID_OUT);
    const size = `${screen.width}x${screen.height}`;
    const views = spots.flatMap((spot) => tested.get(spot)!.map((id) => viewOf(spot, id, chunks, caster, size)));
    const bad = views.filter((seen) => seen.hidden || seen.off);
    lines.push(`${size}: ${views.length} views of ${spots.length} spots, ${bad.length} with points hidden or off`);
    wrong.push(...bad);
  }
  for (const seen of wrong) problems.push(problemOf(seen));
  for (const under of unders) {
    const where = `the ledger stack ${under.stack + 1}`;
    lines.push(`${where}: ${under.covered} points over its ledgers, ${under.under} over the room above the floor`
      + (under.under ? ` (${[...under.by].join(', ')}, up to ${(under.highest * 100).toFixed(1)} cm)` : ''));
    if (!under.covered) problems.push(`${where}: no ledgers found under the rays`);
    if (under.under) problems.push(`${where} stands in ${[...under.by].join(', ')}, ${under.under} points over it`);
  }
  // (each spot named pictured once, at the first screen it went wrong at, but the one asked for, pictured below)
  const named = new Map<SpotId, Seen>();
  for (const seen of wrong) if (seen.spot !== asked && !named.has(seen.spot)) named.set(seen.spot, seen);
  for (const seen of named.values()) {
    await layOut(lab, seen.screen);
    moments.push(await pictureShot(lab, seen.spot, seen.id, problemOf(seen)));
  }
  if (options.pictures) {
    await layOut(lab, PICTURED_AT);
    for (const spot of spots) moments.push(await pictureShot(lab, spot, tested.get(spot)![0], 'its shot'));
  }
  for (const size of asked ? SPOT_SCREENS : []) {
    await layOut(lab, size);
    for (const id of tested.get(asked!)!) moments.push(await pictureShot(lab, asked!, id, `its shot at ${size}`));
  }
  planted?.removeFromParent();
  slab?.removeFromParent();
  await lab.showOn(was);
  G.profile.decor = kept.decor;
  G.profile.decorShown = kept.decorShown;
  showHomeDecor(arrangementOf(G.profile));
  lines.push(
    `tested on each spot: the tallest and the widest curio (${[...new Set([...tested.values()].flat())].join(', ')})`
  );
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  const caught = problems.some(p => p.startsWith(first) && p.includes("the canary's box"));
  const slabCaught = problems.some(p => p.includes("the canary's slab"));
  lines.push(
    `canary: a box between ${first} and its camera ${caught ? 'caught' : 'missed'}, a slab under the first ` +
      `stack ${slabCaught ? 'caught' : 'missed'}`
  );
  const missed = [
    ...(caught ? [] : ["the canary's box went unseen"]),
    ...(slabCaught ? [] : ["the canary's slab went unseen"]),
  ];
  return { text: lines.join('\n'), problems: missed, moments };
}
