// The village's map as a real sheet of paper before the eyes, while it unfolds (ui/villageMap.ts; how, in
// villageMapFold.ts): its eight panels, each its picture on its face and bare paper on its back, a leaf a column on
// its fold and the lower panel of each on the fold across, so it's drawn turned and leant as paper is, far edges
// smaller, by the world's own camera. It stands where the flat sheet lies on the screen (the kit's,
// villageMapSheet.ts), so once it's flat that one takes its place unseen; through his eyes it stays, in the hero's
// own hands (entities/heldMap.ts lays it in his eyes' space and takes his hands to it). Its pictures are drawn
// by the GPU from the map's shapes as it's taken out, and let go of as it's put away or lies flat (7 MB for a second).
import {
  CanvasTexture, Color, Mesh, Node, ShapesTexture, SRGBColorSpace, Texture, UnlitMaterial, Vec3, type PerspectiveCamera,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { SHAPES } from '../engine/shapePictures';
import { G } from '../state';
import { WORLD_LAYER } from '../core/layers';
import { canvasOf, ctx2d } from '../core/textures';
import { FOLDS, leavesAt, type LeavesFold } from './villageMapFold';
import { EDGE } from './villageMapPaper';
import { SHEET_UNITS } from './sheetTold';
import type { MapView } from './villageMapZoom';

/** What the map's own module says of the sheet each frame it's shown as a real one. */
export interface MapLeaves {
  /** how far it's unfolded (0 put away, 1 flat), and, where motion is reduced, how far it has faded in flat */
  open: number;
  fade: number | null;
  /** in his hands, how far through his arms' swing down at the shoulders, out of his sight, the share of its time
   *  (0..1: entities/heldMap.ts eases it),
   *  and whether it's put away (only once it's out of sight: from the owner, "weapon should not suddenly appear") */
  lowered: number;
  emptied: boolean;
  /** the flat sheet's width and height on the screen, as shares of the window's */
  wide: number;
  tall: number;
  /** what's seen of it: brought closer before the flat one is wholly over it, it goes with that one (left where it lay whole, two
   *  maps showed over each other for three frames) */
  view: Readonly<MapView>;
  /** how opaque it is (seen through as he walks with it), and how dark the world behind it is (0 as it is) */
  seen: number;
  dim: number;
  /** which sheet it is: its panels are drawn again as it changes */
  drawn: string;
  /** the bare paper's colour, for its back */
  paper: string;
}

/** A place in a view: how far across and up from its middle to the frame's edges (-1..1) and how far ahead (m), as a
 *  point of the view's own space (x right, y up, looking down -z). */
export type Lens = (on: readonly number[], out: Vec3) => Vec3;

/** The sheet as it's laid this frame, in its node's space (m). */
export interface LaidLeaves {
  fold: LeavesFold;
  /** a leaf's width and a panel's height, and how much paper is drawn out across */
  leaf: number;
  half: number;
  paper: number;
  /** the room the window leaves beside the flat sheet */
  beside: number;
  /** where the fold across meets its first leaf's fold, upright (the sheet leans about the fold across there);
   *  and each leaf's fold where it meets the fold across, before the sheet is leant */
  origin: Vec3;
  corners: Vec3[];
}

/** how far ahead of the camera it's laid outside his hands (m): past the near plane of every view */
const AHEAD = 0.7;
/** how dark a leaf turned edge on is, the half dropping from behind edge on and a leaf turned its far edge nearer;
 *  and in his hands, open: how dark every other leaf stays, and the lower half more */
const SHADE = { leaf: 0.5, flap: 0.45, toward: 0.16, rest: 0.1, lower: 0.05 };
/** in his hands: how much nearer the eyes and lower the closed concertina is held than the open sheet (m), a packet
 *  held close and the sheet at arm's length (out where the sheet lies, between his hands and before his chest, a
 *  fighter's arms fell short of it); and how far behind a leaf the half folded flat against its back lies (m) */
const HELD = { nearer: 0.06, lower: 0.05, behind: 0.0012 };
const NIGHT = new Color(0.5, 0.56, 0.72);
/** how light the paper is drawn before the camera: the frame's grade lifts it, and at its own colours it settled
 *  into the flat sheet (drawn over the frame, ungraded) visibly paler than that */
const TONE = 0.82;
/** the dark laid over the world behind it */
const DARK = '#0a0806';

interface Panel {
  front: Mesh;
  back: Mesh;
  face: UnlitMaterial;
  blank: UnlitMaterial;
}

interface Sheet {
  /** the view's space, the fold it leans back on, and the dark behind it */
  node: Node;
  pivot: Node;
  dim: Mesh;
  /** each leaf on its fold, and on it the half that drops */
  leaves: Node[];
  flaps: Node[];
  /** the panels as the map's module has them: a row after a row from the top left */
  panels: Panel[];
  maps: Texture[];
  drawn: string;
}

let sheet: Sheet | null = null;
/** a pixel of a colour: the bare paper (a panel's picture until its own is handed over, and its back's), the dark */
const plain = new Map<string, CanvasTexture>();

/** the most pixels tall the sheet's pictures are drawn, a panel over a panel: for the second it's on its way */
const MOST_TALL = 1016;

/** The pixels a panel is drawn at for a sheet `tall` of the window's height: the screen's own, or as many as it's drawn at most. */
function panelPixels(tall: number): { width: number; height: number } {
  const height = Math.ceil(Math.min(MOST_TALL, tall * innerHeight * G.renderer.getPixelRatio()) / FOLDS.down);
  return { width: Math.ceil((height * FOLDS.down * SHEET_UNITS.w) / SHEET_UNITS.h / FOLDS.across), height };
}

/** Panel `nth`'s picture, a row after a row from the sheet's top left: its part of the map's shapes, drawn by the GPU. */
function pictureOf(nth: number, pixels: { width: number; height: number }): Texture {
  const wide = SHEET_UNITS.w / FOLDS.across, high = SHEET_UNITS.h / FOLDS.down;
  const column = nth % FOLDS.across, row = Math.floor(nth / FOLDS.across);
  const map = new ShapesTexture({ shapes: SHAPES.map, part: [column * wide, row * high, wide, high], ...pixels });
  map.colorSpace = SRGBColorSpace;
  return map;
}

/** A plain picture of `colour`. */
function plainOf(colour: string): CanvasTexture {
  let map = plain.get(colour);
  if (map) return map;
  const canvas = canvasOf(4, 4), c = ctx2d(canvas);
  c.fillStyle = colour;
  c.fillRect(0, 0, 4, 4);
  map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  plain.set(colour, map);
  return map;
}

/** the least of the paper's alpha a panel draws: under it, the clear margin round its ragged edge, nothing is drawn */
export const PAPER_CUT = { alpha: 0.04 };

/** A panel's material: drawn blended from the start, so being seen through makes no pipeline, and cut where its
 *  picture is clear. Blended alone, the clear margin round the paper's ragged edge wrote its depth, 0.7 m before the
 *  camera, and what reads the scene's depth took the world seen through it for the sheet: over the shoulder, where
 *  the far wood is blurred and veiled by the air, a frame of it stood sharp and dark round the paper as it unfolded. */
const paperLook = (map: Texture): UnlitMaterial => (
  new UnlitMaterial({ map, transparent: true, alphaTest: PAPER_CUT.alpha })
);

/** The panels cut at `alpha` from here on (the lab's canary: at 0 the margin is left uncut, as it was). */
export function paperCutAt(alpha: number): void {
  PAPER_CUT.alpha = alpha;
  for (const panel of sheet?.panels ?? []) panel.face.alphaTest = panel.blank.alphaTest = alpha;
}

/** A panel: its face and, turned about, its bare back. */
function buildPanel(paper: CanvasTexture): Panel {
  const face = paperLook(paper), blank = paperLook(paper);
  const plane = shapes.plane(1, 1);
  const front = new Mesh(plane, face), back = new Mesh(plane, blank);
  back.rotation.y = Math.PI;
  front.frustumCulled = back.frustumCulled = false;
  return { front, back, face, blank };
}

/** The dark behind the sheet: over the world, hiding nothing drawn after it. */
function buildDim(): Mesh {
  const look = new UnlitMaterial({ map: plainOf(DARK), transparent: true, depthWrite: false });
  const dim = new Mesh(shapes.plane(1, 1), look);
  dim.frustumCulled = false;
  return dim;
}

/** The sheet built: a leaf a column on its fold, its upper panel on it and its lower on the fold across. */
function buildSheet(paper: string): Sheet {
  const node = new Node(), pivot = new Node(), dim = buildDim();
  node.name = 'village map leaves';
  node.add(pivot, dim);
  const leaves: Node[] = [], flaps: Node[] = [];
  const panels: Panel[] = [];
  const blank = plainOf(paper);
  for (let column = 0; column < FOLDS.across; column++) {
    const leaf = new Node(), flap = new Node();
    leaf.add(flap);
    pivot.add(leaf);
    leaves.push(leaf);
    flaps.push(flap);
  }
  for (let i = 0; i < FOLDS.across * FOLDS.down; i++) {
    const panel = buildPanel(blank);
    const column = i % FOLDS.across, upper = i < FOLDS.across;
    (upper ? leaves[column] : flaps[column]).add(panel.front, panel.back);
    panels.push(panel);
  }
  return { node, pivot, dim, leaves, flaps, panels, maps: [], drawn: '' };
}

/** The sheet's pictures let go of (the GPU's copies with them), its panels bare paper again. Its panels' looks go as well: out of
 *  sight they aren't handed to the engine again, and what it drew them with kept the pictures (6.5 MB). */
function dropPictures(s: Sheet): void {
  const blank = s.panels[0].blank.map;
  for (const { face } of s.panels) {
    face.map = blank;
    face.dispose();
  }
  for (const map of s.maps) map.dispose();
  s.maps = [];
  s.drawn = '';
}

/** The panels' pictures drawn, once for each sheet and size. */
function takePictures(s: Sheet, state: MapLeaves): void {
  const pixels = panelPixels(state.tall), drawn = `${state.drawn} ${pixels.height}`;
  if (s.drawn === drawn) return;
  dropPictures(s);
  s.maps = s.panels.map((_, nth) => pictureOf(nth, pixels));
  s.panels.forEach((panel, i) => { panel.face.map = s.maps[i]; });
  s.drawn = drawn;
}

/** A sample of the sheet's parts, for the warm-up (game/warmup.ts): their pipelines made under the loading screen. */
export function leavesSamples(): Node[] {
  const panel = buildPanel(plainOf('#e9d9b0'));
  const sample = new Node();
  sample.add(panel.front, panel.back, buildDim());
  return [sample];
}

/** The sheet's node (the view's space it's laid in), built the first time it's asked for. */
export function leavesNode(paper: string): Node {
  sheet ??= buildSheet(paper);
  return sheet.node;
}

/** The sheet out of sight and its pictures let go of. */
export function putLeavesAway(): void {
  if (!sheet || !sheet.node.visible) return;
  sheet.node.visible = false;
  dropPictures(sheet);
}

/** For a harness (tools/lab): the panels' pictures left undrawn (`unseen`) or drawn again, the sheet laid and
 *  dimmed behind as ever, so the frame without them is read at the same moment of its unfolding. */
export function panelsUnseen(unseen: boolean): void {
  for (const panel of sheet?.panels ?? []) {
    panel.front.visible = !unseen;
    panel.back.visible = !unseen;
  }
}

/** a panel's corners in its own space: lower left, lower right, upper right, upper left */
const CORNERS = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

/** For a harness (tools/lab): each panel that shows now, its corners in the world (`CORNERS`' order); none while
 *  the sheet is put away or hidden. */
export function leavesShown(): Vec3[][] {
  const s = sheet;
  if (!s || !s.node.visible) return [];
  const shown = s.panels.filter((_, i) => s.leaves[i % FOLDS.across].visible);
  return shown.map(({ front }) => CORNERS.map(([x, y]) => front.localToWorld(new Vec3(x, y, 0))));
}

/** For a harness (tools/lab): the sheet's outer edges as its shown panels have them, each its two ends in the world
 *  `within` of the ragged margin's least depth in from the edge (`paperOutline` wears it in a quarter of `EDGE` at
 *  least), where the paper is clear: an upper panel's top, a lower one's foot, the first leaf's left and the last's
 *  right (`layLeaves` lays them so), never a fold. */
export function rimsShown(within: number): Vec3[][] {
  const s = sheet;
  if (!s || !s.node.visible || !lie.leaf || !lie.half) return [];
  const clear = (lie.margin / BACK_IN) * 0.25 * within;
  const [inX, inY] = [clear / lie.leaf, clear / lie.half];
  const at = (panel: Mesh, x: number, y: number): Vec3 => panel.localToWorld(new Vec3(x, y, 0));
  const rims: Vec3[][] = [];
  s.panels.forEach(({ front }, i) => {
    const column = i % FOLDS.across;
    if (!s.leaves[column].visible) return;
    const far = i < FOLDS.across ? 0.5 - inY : -0.5 + inY;
    rims.push([at(front, -0.5, far), at(front, 0.5, far)]);
    if (column === 0) rims.push([at(front, -0.5 + inX, -0.5), at(front, -0.5 + inX, 0.5)]);
    if (column === FOLDS.across - 1) rims.push([at(front, 0.5 - inX, -0.5), at(front, 0.5 - inX, 0.5)]);
  });
  return rims;
}

const _edge = new Vec3(), _corner = new Vec3();
const laid: LaidLeaves = {
  fold: leavesAt(0, false), leaf: 0, half: 0, paper: 0, beside: 0,
  origin: new Vec3(), corners: Array.from({ length: FOLDS.across }, () => new Vec3()),
};

/** A point of the sheet as it `lies` (its node's space), into `out`: `along` leaf `column` from its fold (m)
 *  and `up` from the fold across (m), leant with the sheet. */
export function leafPoint(lies: LaidLeaves, column: number, along: number, up: number, out: Vec3): Vec3 {
  const turn = lies.fold.turns[column], lean = lies.fold.lean;
  const corner = lies.corners[column], origin = lies.origin;
  const back = corner.z - origin.z - Math.sin(turn) * along;
  out.x = corner.x + Math.cos(turn) * along;
  out.y = origin.y + up * Math.cos(lean) + back * Math.sin(lean);
  out.z = origin.z - up * Math.sin(lean) + back * Math.cos(lean);
  return out;
}

/** how far in from the sheet's edge a panel's bare back ends, over the face's ragged margin (`EDGE`): a plain
 *  rectangle the face's size, the half folded behind showed round the torn edge of the leaf before it, the sheet's
 *  outline cut clean till the half left its back (a review's "the paper becomes a different object") */
const BACK_IN = 1.4;

/** How a panel lies: its leaf's width and half the sheet's height, how far up from its node's fold its foot is
 *  (m: the lower half hangs under it), how far its back stops short of the sheet's edge (m), and which of its sides
 *  are the sheet's edge. */
interface Lie {
  leaf: number;
  half: number;
  foot: number;
  margin: number;
  left: boolean;
  right: boolean;
  low: boolean;
  high: boolean;
}
const lie: Lie = { leaf: 0, half: 0, foot: 0, margin: 0, left: false, right: false, low: false, high: false };

/** For a harness (tools/lab): the sheet's own light, none its own. In a colour no skin has, a thumb is told from it anywhere */
export const SHEET_LIT: { by: Color | null } = { by: null };

/** A panel's two sides placed on its leaf as it `lies` and shaded as it's turned. */
function layPanel(panel: Panel, lies: Lie, light: number, night: number, seen: number): void {
  const { leaf, half, foot, margin } = lies;
  panel.front.position.set(leaf / 2, foot + half / 2, 0);
  panel.front.scale.set(leaf, half, 1);
  const left = lies.left ? margin : 0, right = lies.right ? margin : 0;
  const low = lies.low ? margin : 0, high = lies.high ? margin : 0;
  panel.back.position.set((leaf + left - right) / 2, foot + (half + low - high) / 2, 0);
  panel.back.scale.set(leaf - left - right, half - low - high, 1);
  for (const look of [panel.face, panel.blank]) {
    if (SHEET_LIT.by) look.color.copy(SHEET_LIT.by);
    else look.color.setScalar(light).lerp(NIGHT, night);
    look.opacity = seen;
  }
}

/**
 * The sheet laid in its node's space as `state` has it, `ahead` of the eye of `lens`: where the flat one lies on the
 * screen, leant back about the fold across it, its leaves each on its fold and turned back as far as the unfolding
 * has them, its lower half hung from the fold across as far as it has dropped, what shows of it kept in the
 * screen's middle across and raised as the unfolding has it; brought up from below the view as it's taken out. On
 * `layer`, `inHands` or before the eyes. Returns how it lies, for the hands.
 */
export function layLeaves(
  state: MapLeaves, lens: Lens, ahead: number, layer: number, inHands: boolean,
): LaidLeaves {
  const s = sheet ??= buildSheet(state.paper);
  s.node.visible = true;
  takePictures(s, state);
  const flat = state.fade !== null;
  const fold = leavesAt(flat ? 1 : state.open, inHands);
  // (the view's half width and height there, and its middle: off the eye's line where the view is shifted)
  const from = lens([-1, -1, ahead], _edge), left = from.x, low = from.y;
  const to = lens([1, 1, ahead], _edge);
  const edge = { x: (to.x - left) / 2, y: (to.y - low) / 2 };
  const middle = { x: (to.x + left) / 2, y: (to.y + low) / 2 };
  const { zoom, x: along, y: down } = state.view;
  const lies = { wide: 2 * state.wide * edge.x, tall: 2 * state.tall * edge.y };
  middle.x += (along + (zoom - 1) / 2) * lies.wide;
  middle.y -= (down + (zoom - 1) / 2) * lies.tall;
  const wide = lies.wide * zoom, tall = lies.tall * zoom;
  const leaf = wide / FOLDS.across, half = tall / FOLDS.down;
  // (what shows of it across, turned as it is, kept in the middle: in his hands the closed concertina nearer and
  // lower, drawn out to where the sheet lies as it's drawn apart; the fold across it half a panel under the view's
  // middle till it's raised to it)
  const shows = fold.turns.reduce((sum, turn) => sum + Math.cos(turn) * leaf, 0);
  const lifted = flat ? state.fade! : fold.lifted;
  const closed = inHands ? 1 - shows / wide : 0;
  const under = (1 - fold.raised) * half / 2 + (1 - lifted) * (edge.y + tall * 0.75) + closed * HELD.lower;
  s.pivot.position.set(middle.x, middle.y - under, -ahead + closed * HELD.nearer);
  s.pivot.rotation.x = -fold.lean;
  const night = inHands ? (G.arena.village?.night ?? 0) * 0.6 : 0;
  const seen = state.seen * (flat ? state.fade! : 1);
  const tone = inHands ? 1 : TONE;
  _corner.set(-shows / 2, 0, 0);
  fold.turns.forEach((turn, column) => {
    const node = s.leaves[column], flap = s.flaps[column];
    node.position.copy(_corner);
    laid.corners[column].copy(_corner).add(s.pivot.position);
    _corner.x += Math.cos(turn) * leaf;
    _corner.z -= Math.sin(turn) * leaf;
    node.rotation.y = turn;
    // (a leaf not yet drawn out is edge on behind the one before it: unseen, and its lower half would drop out
    // of its side)
    node.visible = fold.opened[column] > 0;
    // (the half folded flat against a leaf's back lies just behind it, never in its face; it hangs from the fold
    // across, turned up about it and away)
    const against = Math.min(1, Math.max(0, fold.flap / (Math.PI / 2) - 1));
    flap.position.set(0, 0, -against * HELD.behind);
    flap.rotation.x = fold.flap;
    // (a leaf turned its far edge away is the darker, one turned its far edge nearer catches the light)
    // (in his hands a sheet opened out never lies dead flat: every other leaf keeps a little of its fold's shade,
    // and the lower half, tipped to the ground, a little more. From a review of it open, "flat as a board")
    const rest = inHands && column % 2 === 0 ? SHADE.rest : 0;
    const turned = Math.max(rest, (turn > 0 ? SHADE.leaf : SHADE.toward) * Math.abs(Math.sin(turn)));
    const swung = SHADE.flap * Math.abs(Math.sin(fold.flap));
    const lower = inHands ? SHADE.lower : 0;
    lie.leaf = leaf;
    lie.half = half;
    lie.margin = Math.min(wide, tall) * EDGE * BACK_IN;
    lie.left = column === 0;
    lie.right = column === FOLDS.across - 1;
    // (the upper half's panel: the sheet's top is its far edge from the crease; the lower's, hung under the
    // crease: the sheet's foot)
    lie.foot = 0;
    lie.low = false;
    lie.high = true;
    layPanel(s.panels[column], lie, tone * (1 - Math.min(0.8, turned)), night, seen);
    lie.foot = -half;
    lie.low = true;
    lie.high = false;
    const dropped = tone * (1 - Math.min(0.8, turned + swung + lower));
    layPanel(s.panels[column + FOLDS.across], lie, dropped, night, seen);
  });
  for (const panel of s.panels) {
    panel.front.layers.set(layer);
    panel.back.layers.set(layer);
  }
  layDim(s, state.dim, lens, ahead + tall + leaf);
  laid.origin.copy(s.pivot.position);
  laid.fold = fold;
  laid.leaf = leaf;
  laid.half = half;
  laid.paper = fold.opened.reduce((sum, share) => sum + share * leaf, 0);
  laid.beside = (1 - state.wide) * edge.x;
  return laid;
}

/** The dark behind the sheet, `dim` dark, over the whole view `behind` the eye. */
function layDim(s: Sheet, dim: number, lens: Lens, behind: number): void {
  s.dim.visible = dim > 0.004;
  if (!s.dim.visible) return;
  const from = lens([-1, -1, behind], _edge), low = from.y, left = from.x;
  const to = lens([1, 1, behind], _edge);
  s.dim.position.set((left + to.x) / 2, (low + to.y) / 2, -behind);
  s.dim.scale.set((to.x - left) * 1.1, (to.y - low) * 1.1, 1);
  (s.dim.material as UnlitMaterial).opacity = dim;
}

const _clip = new Vec3();

/** The lens of `camera`'s view as it's drawn (its zoom and view offset in it). */
function lensOf(camera: PerspectiveCamera): Lens {
  return ([across, up, ahead], out) => {
    _clip.set(across, up, 0.5).applyMatrix4(camera.projectionMatrixInverse);
    return out.copy(_clip).multiplyScalar(-ahead / _clip.z);
  };
}

/** The sheet shown before `camera` as `state` has it: laid in the camera's own space, so it's drawn where the flat
 *  one lies whatever the view. Called once the camera is placed for the frame. */
export function leavesBeforeCamera(state: MapLeaves, camera: PerspectiveCamera): void {
  const node = leavesNode(state.paper);
  if (node.parent !== G.scene) G.scene.add(node);
  camera.updateMatrixWorld();
  node.position.setFromMatrixPosition(camera.matrixWorld);
  camera.getWorldQuaternion(node.quaternion);
  node.scale.setScalar(1);
  layLeaves(state, lensOf(camera), AHEAD, WORLD_LAYER, false);
  node.updateMatrixWorld(true);
}
