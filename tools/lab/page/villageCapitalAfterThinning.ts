// `lab village`'s capitals after a column's thinning (from play: "sometimes column top foundation shows in the front,
// we fixed it once, but the issue is back .. usually happens after looking at it from behind a column (with
// thinning)"): in the hall at night over his shoulder, the camera drawn out, he walks behind a column till it's
// thinned and back out into the aisle. From below a shaft's front near its top stands before its capital's underside,
// so at points there the frame must not change with the capitals taken out: where it does, a capital is drawn over
// its shaft. Read once before he goes (the steady view), then frame by frame as he walks back and after. `canary`
// draws the columns as other blended things while the read after runs (`rust.columnsUnder` 0), the fault as it was.
import { Box3, Material, Mesh, Ray, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { TUNE } from '../../../src/engine/globals';
import { holdHour } from '../../../src/game/clock';
import { faceCamera, lookBy, setZoom, viewMode } from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { HALL, TERRACE } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { drawFrame, type Canvas } from './light';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';
import { CAPITAL_TOP, capitalMaterial, pixelOf } from './villageSeenPast';

/** the frames he's given to walk behind the column, then the column to thin, and all to settle before */
const WALK_FRAMES = 120;
const THINNED = 120;
const SETTLED = 200;
/** the frames read as he walks back and after (2.5 s), every `READ_EVERY`th (each read draws the frame twice) */
const READ_FRAMES = 150;
const READ_EVERY = 3;
/** where he stands in the aisle, and how far in front of the column he goes behind (its z): both looking down the
 *  hall */
const AISLE_Z = HALL.columnZ[0] - 1.5;
const BEFORE_COLUMN = 1;
const COLUMN_Z = HALL.columnZ[1];
const LOOKING_IN = Math.PI;
/** the capital's height (its foot under its top) and the shaft's radius at its top (m: `COLUMN_IN.radius * 0.9` in
 *  world/village.ts) */
const CAPITAL_HIGH = 0.3;
/** how wide a capital is (m: `hallColumns` in world/village.ts) */
const CAPITAL_WIDE = 0.78;
const SHAFT_TOP_RADIUS = 0.288;
/** the points read on a shaft's front: how far under its top, and how far across its face (shares of its radius) */
const UNDER_TOP = [0.04, 0.1, 0.18];
const ACROSS = [-0.5, -0.25, 0, 0.25, 0.5];
/** how far the mouse is moved to look up (px): past the view's least pitch, which it's held to */
const LOOK_UP = -100000;
/** how much a point's colour may change with the capitals taken out (of white, its channels' mean): what light a
 *  capital throws on a shaft moved one point of 45 by 0.012, a capital drawn over it 89 of 90 by over this */
const OVER_APART = 0.02;

/** The capitals' meshes, by their material. */
function capitals(material: Material): Mesh[] {
  const found: Mesh[] = [];
  G.scene.traverse((node) => {
    const mesh = node as Mesh;
    if (mesh.isMesh && mesh.material === material) found.push(mesh);
  });
  if (!found.length) throw new Error('lab: village: no capital\'s mesh found');
  return found;
}

/** Each room column's capital, as the box it fills. */
function capitalBoxes(): Box3[] {
  const half = new Vec3(CAPITAL_WIDE / 2, CAPITAL_HIGH / 2, CAPITAL_WIDE / 2);
  return HALL.columnZ.flatMap((z) => [-1, 1].map((side) => {
    const middle = new Vec3(TERRACE.x + side * HALL.columnX, CAPITAL_TOP - CAPITAL_HIGH / 2, z);
    return new Box3(middle.clone().sub(half), middle.clone().add(half));
  }));
}

/** Whether another column's capital stands before `point` from the camera: down the row a near one's rightly hides a
 *  far one's shaft (its own, box `own`, never may). */
function behindAnother(point: Vec3, boxes: Box3[], own: number): boolean {
  const eye = G.camera.getWorldPosition(new Vec3());
  const away = eye.distanceTo(point);
  const sight = new Ray(eye, point.clone().sub(eye).normalize());
  const met = new Vec3();
  return boxes.some((box, at) => at !== own && sight.intersectBox(box, met) !== null && met.distanceTo(eye) < away);
}

/** Points on each room column's shaft just under its capital, on the side facing the camera, no other's before it. */
function shaftTops(): Vec3[] {
  const camera = G.camera.getWorldPosition(new Vec3());
  const foot = CAPITAL_TOP - CAPITAL_HIGH;
  const points: Vec3[] = [];
  const boxes = capitalBoxes();
  let column = -1;
  for (const z of HALL.columnZ) {
    for (const side of [-1, 1]) {
      column++;
      const middle = new Vec3(TERRACE.x + side * HALL.columnX, 0, z);
      const toward = new Vec3(camera.x - middle.x, 0, camera.z - middle.z).normalize();
      const across = new Vec3(-toward.z, 0, toward.x);
      for (const under of UNDER_TOP) {
        for (const share of ACROSS) {
          const out = Math.sqrt(1 - share * share) * SHAFT_TOP_RADIUS;
          const point = middle.clone().addScaledVector(toward, out).addScaledVector(across, share * SHAFT_TOP_RADIUS);
          point.y = foot - under;
          if (!behindAnother(point, boxes, column)) points.push(point);
        }
      }
    }
  }
  return points;
}

/** At how many of the shafts' points in the frame a capital is drawn over its shaft, and how many were read. */
interface OverRead {
  over: number;
  read: number;
  /** the first point a capital lies over (m from the hall's middle, its height, its z), how far off, by how much */
  where: string;
}

/** The frame now drawn with the capitals and without them, read at the shafts' tops. */
function readOver(lab: Lab, meshes: Mesh[]): OverRead {
  const shown: Canvas = drawFrame(lab);
  const withThem = shown.pixels.slice();
  for (const mesh of meshes) mesh.visible = false;
  const without = drawFrame(lab).pixels;
  for (const mesh of meshes) mesh.visible = true;
  let over = 0;
  let read = 0;
  let where = '';
  for (const point of shaftTops()) {
    const pixel = pixelOf(point, shown.width, shown.height);
    if (pixel === null) continue;
    read++;
    let apart = 0;
    for (let part = 0; part < 3; part++) apart += Math.abs(withThem[pixel + part] - without[pixel + part]);
    if (apart / 3 <= OVER_APART) continue;
    over++;
    where ||= `(${[point.x - TERRACE.x, point.y, point.z].map((at) => at.toFixed(2)).join(', ')}) at `
      + `${G.camera.getWorldPosition(new Vec3()).distanceTo(point).toFixed(1)} m, by ${(apart / 3).toFixed(3)}`;
  }
  return { over, read, where };
}

/** The hero stood at (x, z) looking down the hall, the camera turned behind him. */
function stand(x: number, z: number): void {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), LOOKING_IN);
  faceCamera(LOOKING_IN);
  // (looked up as far as the view goes, so the columns' tops are in the frame, as the player turns the view up)
  lookBy(0, LOOK_UP);
}

/** A frame of the read after that found a capital over its shaft: which, and at how many points of how many. */
interface FrameOver extends OverRead { frame: number }

/** What the read after found: its frames with a capital over its shaft, and the first of them pictured both ways. */
interface WalkBackRead { found: FrameOver[]; pictured: Pictured[] }

/** The frame now pictured as the player sees it, and with the capitals taken out. */
async function pictureBothWays(lab: Lab, meshes: Mesh[], frame: number): Promise<Pictured[]> {
  const shown = await lab.screen(`frame ${frame} after: a capital over its shaft`, []);
  for (const mesh of meshes) mesh.visible = false;
  const without = await lab.screen(`frame ${frame} after, the capitals taken out`, []);
  for (const mesh of meshes) mesh.visible = true;
  return [shown, without];
}

/** The frames as he walks back out into the aisle and after, each read for capitals over their shafts. */
async function readWalkBack(lab: Lab, meshes: Mesh[], canary: boolean): Promise<WalkBackRead> {
  const found: FrameOver[] = [];
  let pictured: Pictured[] = [];
  const kept = TUNE.columnsUnder;
  if (canary) TUNE.columnsUnder = 0;
  try {
    G.player.walkTo = new Vec3(TERRACE.x, 0, AISLE_Z);
    for (let frame = 1; frame <= READ_FRAMES; frame++) {
      await lab.step(1);
      if (frame % READ_EVERY) continue;
      const { over, read, where } = readOver(lab, meshes);
      if (!over) continue;
      found.push({ frame, over, read, where });
      if (!pictured.length && !canary) pictured = await pictureBothWays(lab, meshes, frame);
    }
  } finally {
    G.player.walkTo = null;
    TUNE.columnsUnder = kept;
  }
  return { found, pictured };
}

/** Behind a column till it's thinned, then back into the aisle: no capital drawn over its shaft before or after. */
export async function capitalAfterThinning(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const kept = viewMode();
  holdHour(0);
  try {
    await viewBy(lab, 'third');
    setZoom(CAMERA.maxZoom);
    stand(TERRACE.x, AISLE_Z);
    await lab.step(SETTLED);
    const material = capitalMaterial();
    const meshes = capitals(material);
    const steady = readOver(lab, meshes);
    if (!steady.read) throw new Error('lab: village: no shaft\'s top in the frame from the aisle');
    const shot: Pictured = await lab.screen('the capitals from the aisle', []);
    G.player.walkTo = new Vec3(TERRACE.x + HALL.columnX, 0, COLUMN_Z - BEFORE_COLUMN);
    await lab.step(WALK_FRAMES);
    G.player.walkTo = null;
    await lab.step(THINNED);
    const behind: Pictured = await lab.screen('behind a column, thinned', []);
    const { found: after, pictured } = await readWalkBack(lab, meshes, canary);
    const worst = after.reduce((most, one) => (one.over > most.over ? one : most), { frame: 0, over: 0, read: 0, where: '' });
    const afterSaid = after.length
      ? `${after.length} of ${Math.floor(READ_FRAMES / READ_EVERY)} frames read, the worst frame ${worst.frame} at `
        + `${worst.over} of ${worst.read} points, the first ${worst.where}`
      : 'none';
    const line = `capitals over their shafts from the aisle: ${steady.over} of ${steady.read} points before he went `
      + `behind a column; after: ${afterSaid}`;
    const wrong = steady.over > 0 || after.length > 0;
    if (canary) return { lines: [line], problems: [], caught: after.length > 0, moments: [] };
    return { lines: [line], problems: wrong ? [line] : [], caught: null, moments: [shot, behind, ...pictured] };
  } finally {
    G.player.walkTo = null;
    holdHour(null);
    setZoom(1);
    faceCamera(0);
    await viewBy(lab, kept);
  }
}
