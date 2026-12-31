// `lab village`'s hall of heroes judged by what the engine says each pixel shows (seen.ts), one frame a read, no mesh
// hidden and no picture compared. Three plays' reports, a check each:
// `capitalAfterThinning` ("sometimes column top foundation shows in the front ... after looking at it from behind a
// column"): no capital is what shows on a shaft's front just under it, before he goes behind a column and as he comes
// back. Its canary draws the columns as other blended things (`rust.columnsUnder` 0).
// `columnsNotCut` (#948, "thin columns"): over the shoulder nothing is
// drawn nearer than the near plane, which would cut
// it to its edges: the frame drawn with the plane brought in shows nothing nearer than it stood. Its canary holds the
// plane at 0.5 m (`farNearAtWalls`).
// `ghostShowsBehind` ("column disappears briefly, when behind other columns... fire disappears too"): what blends past
// a column shows through it as it fades: a marker of the lab's own on the camera's line through the column, drawn as a
// flame is. Its canary has the columns write
// their depth before what blends is drawn.
import { type Box3, Material, Mesh, NormalBlending, Ray, shapes, UnlitMaterial, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { TUNE } from '../../../src/engine/globals';
import { holdHour } from '../../../src/game/clock';
import { faceCamera, farNearAtWalls, lookBy, setZoom, viewMode } from '../../../src/core/renderer';
import { inHallColumn } from '../../../src/core/seeThrough';
import { CAMERA } from '../../../src/data/balance';
import { HALL, TERRACE } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { ROOM_COLUMNS } from '../../../src/world/village';
import { saidOf, seenNow } from './seen';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';
import { CAPITAL_TOP, capitalMaterial } from './villageSeenPast';

/** What a check found: how many places it read, and a line a fault. */
interface Found { read: number; faults: string[]; moments: Pictured[] }

/** how many faults a check's line names */
const NAMED = 3;

/** A check run at midnight over the shoulder, all it changed put back, and its line: `what` and what it found. */
async function inHall(lab: Lab, canary: boolean, what: string, read: () => Promise<Found>): Promise<LightsChecked> {
  const kept = viewMode();
  holdHour(0);
  try {
    await viewBy(lab, 'third');
    const { read: places, faults, moments } = await read();
    if (!places) throw new Error(`lab: village: ${what}: nothing read`);
    const named = faults.length ? `: ${faults.slice(0, NAMED).join('; ')}` : '';
    const line = `${what}: ${places} read, ${faults.length} wrong${named}`;
    if (canary) return { lines: [line], problems: [], caught: faults.length > 0, moments: [] };
    return { lines: [line], problems: faults.length ? [line] : [], caught: null, moments };
  } finally {
    G.player.walkTo = null;
    holdHour(null);
    setZoom(1);
    faceCamera(0);
    await viewBy(lab, kept);
  }
}

/** How far off `point` is along the camera's way (m). */
const depthOf = (point: Vec3): number => -point.clone().applyMatrix4(G.camera.matrixWorldInverse).z;

/** Whether `mesh` is of the hall's room columns. */
const ofColumn = (mesh: Mesh): boolean => !Array.isArray(mesh.material) && inHallColumn(mesh.material);

/** Him stood at (x, z) looking `facing`, the camera behind him. */
function stand(x: number, z: number, facing: number): void {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
}

// ---- the capitals ----

/** the frames he's given to settle, to walk behind the column and to thin it; those read as he walks back */
const SETTLED = 200;
const WALKED = 120;
const THINNED = 120;
const WALK_BACK = 150;
const READ_EVERY = 3;
/** past the view's most upward look, which it's held to (px of the mouse) */
const LOOK_UP = -100000;
/** a capital's height and its shaft's radius at its top (m: `hallColumns` in world/village.ts) */
const CAPITAL_HIGH = 0.3;
const SHAFT_RADIUS = 0.288;
/** where a shaft's front is read: under its capital (m) and across it (shares of its radius) */
const UNDER = [0.04, 0.1, 0.18];
const ACROSS = [-0.5, -0.25, 0, 0.25, 0.5];

/** Points on each room column's shaft just under its capital, on the side facing the camera. */
function shaftTops(): Vec3[] {
  const eye = G.camera.getWorldPosition(new Vec3());
  return ROOM_COLUMNS.flatMap((column) => {
    const middle = column.getCenter(new Vec3()).setY(CAPITAL_TOP - CAPITAL_HIGH);
    const toward = eye.clone().sub(middle).setY(0).normalize();
    const across = new Vec3(-toward.z, 0, toward.x);
    return UNDER.flatMap((under) => ACROSS.map((share) => middle.clone()
      .addScaledVector(toward, Math.sqrt(1 - share * share) * SHAFT_RADIUS)
      .addScaledVector(across, share * SHAFT_RADIUS)
      .setY(middle.y - under)));
  });
}

/** how much nearer than a shaft's front a capital of a column before it stands (m): it may rightly hide it */
const ANOTHERS = 1;

/** The points of the shafts' tops where their own capital shows: how many were in the frame, and each that's wrong. */
async function capitalsOver(lab: Lab, capital: Material, when: string): Promise<Found> {
  const seen = await seenNow(lab);
  const found: Found = { read: 0, faults: [], moments: [] };
  for (const point of shaftTops()) {
    const pixel = seen.at(point);
    if (!pixel) continue;
    const off = depthOf(point);
    if (pixel.depth < off - ANOTHERS) continue;
    found.read++;
    if (pixel.mesh?.material !== capital) continue;
    found.faults.push(`${when}, a capital over the shaft at ${point.x.toFixed(1)}, ${point.z.toFixed(1)}`);
  }
  return found;
}

/** Check the column capital after the hall walls thin. */
export function capitalAfterThinning(lab: Lab, canary: boolean): Promise<LightsChecked> {
  return inHall(lab, canary, 'shafts\' fronts under their capitals, before and after a column thins', async () => {
    const aisle = new Vec3(TERRACE.x, 0, HALL.columnZ[0] - 1.5);
    setZoom(CAMERA.maxZoom);
    stand(aisle.x, aisle.z, Math.PI);
    lookBy(0, LOOK_UP);
    await lab.settle(SETTLED);
    const capital = capitalMaterial();
    const all = await capitalsOver(lab, capital, 'before');
    G.player.walkTo = new Vec3(TERRACE.x + HALL.columnX, 0, HALL.columnZ[1] - 1);
    await lab.settle(WALKED);
    G.player.walkTo = null;
    await lab.settle(THINNED);
    if (!(await seenNow(lab)).shown((mesh) => ofColumn(mesh)).thinned) {
      throw new Error('lab: village: no column thinned behind it');
    }
    const under = TUNE.columnsUnder;
    if (canary) TUNE.columnsUnder = 0;
    try {
      G.player.walkTo = aisle;
      for (let frame = READ_EVERY; frame <= WALK_BACK; frame += READ_EVERY) {
        await lab.settle(READ_EVERY);
        const now = await capitalsOver(lab, capital, `frame ${frame} after`);
        if (now.faults.length && !all.faults.length && !canary) all.moments.push(await lab.screen(now.faults[0], []));
        all.read += now.read;
        all.faults.push(...now.faults);
      }
    } finally {
      TUNE.columnsUnder = under;
    }
    return all;
  });
}

// ---- the near plane ----

/** the frames each stand settles (the boom springs out), and a plane nearer than anything the camera stands from (m) */
const STAND_SETTLE = 40;
const NEAR_NOTHING = 0.03;
/** the most of the frame that may stand nearer than the plane: a column's edge it rounds off */
const MOST_CUT = 0.001;

/** Stands down the aisle by each pair of columns, along the portico, and the play report's: x, z and facing. */
function nearStands(): [number, number, number][] {
  const quarter = Math.PI / 4;
  const aisle = HALL.columnZ.flatMap((z) => [-0.6, 0, 0.6].flatMap((aside) =>
    [2 * quarter, -2 * quarter, quarter, -quarter].map((facing): [number, number, number] =>
      [TERRACE.x + aside, z, facing])));
  const portico = [1, -1].flatMap((way) => [-3, 3].map((aside): [number, number, number] =>
    [TERRACE.x + aside, (HALL.door + TERRACE.front) / 2, way * 2 * quarter]));
  return [[-1.6, -24, -2 * quarter], ...aisle, ...portico];
}

/** The share of the frame that stands nearer than the game's near plane, the frame drawn with the plane brought in. */
async function cutShare(lab: Lab): Promise<number> {
  const camera = G.camera;
  const near = camera.near;
  camera.near = NEAR_NOTHING;
  camera.updateProjectionMatrix();
  try {
    return (await seenNow(lab)).nearerThan(near);
  } finally {
    camera.near = near;
    camera.updateProjectionMatrix();
  }
}

/** Check that opening the hall leaves the columns intact. */
export function columnsNotCut(lab: Lab, canary: boolean): Promise<LightsChecked> {
  return inHall(lab, canary, 'stands where the near plane may cut a column', async () => {
    farNearAtWalls(canary);
    const found: Found = { read: 0, faults: [], moments: [] };
    try {
      setZoom(CAMERA.lobbyZoom);
      for (const [x, z, facing] of nearStands()) {
        stand(x, z, facing);
        await lab.settle(STAND_SETTLE);
        const cut = await cutShare(lab);
        found.read++;
        if (cut <= MOST_CUT) continue;
        const where = `${x.toFixed(1)}, ${z.toFixed(1)} facing ${facing.toFixed(2)}`;
        found.faults.push(`${(cut * 100).toFixed(2)}% of the frame cut at ${where}`);
        if (!canary && found.moments.length < NAMED) found.moments.push(await lab.screen(found.faults.at(-1)!, []));
      }
    } finally {
      farNearAtWalls(false);
    }
    return found;
  });
}

// ---- what blends past a column's ghost ----

/** the frames he waits in the aisle for the columns to stand whole, and those read as he's stood behind one */
const CLEARED = 120;
const FADE_READ_AT = [3, 9, 15, 21, 27, 33, 180];
/** how far down the row from a column he stands, how far past it the marker is, and its size (m) */
const DOWN_ROW = 1.2;
const MARKER_PAST = 2.4;
const MARKER_SIZE = 0.3;
/** the heights the marker's line may cross the column at (m over the terrace) */
const MARKER_HEIGHTS = Array.from({ length: 13 }, (_, step) => 0.4 + step * 0.3);
/** how far in from the frame's edges it must fall */
const ON_SCREEN = 0.85;

/** A place past `column` on the camera's line through it and through no other column, where nothing solid stands before
 *  it (`clear`: the hero, the floor), or null. */
function pastColumn(column: Box3, clear: (point: Vec3) => boolean): Vec3 | null {
  const eye = G.camera.getWorldPosition(new Vec3());
  const middle = column.getCenter(new Vec3());
  for (const height of MARKER_HEIGHTS) {
    const through = new Vec3(middle.x, TERRACE.high + height, middle.z);
    const way = through.clone().sub(eye).normalize();
    const place = through.clone().addScaledVector(way, MARKER_PAST);
    const met = new Vec3();
    const between = (box: Box3): boolean => new Ray(eye, way).intersectBox(box, met) !== null
      && met.distanceTo(eye) < place.distanceTo(eye);
    const falls = place.clone().project(G.camera);
    if (Math.abs(falls.x) > ON_SCREEN || Math.abs(falls.y) > ON_SCREEN) continue;
    if (between(column) && !ROOM_COLUMNS.some(other => other !== column && between(other)) && clear(place))
      return place;
  }
  return null;
}

/** The room columns writing their depth, thinned or not, and drawn in turn with what blends (the canary's); what puts
 *  them back. Their depth alone hides nothing now: the engine draws what
 * writes it last (Bulwark's `Plan::late_from`). */
function columnsWriteDepth(): () => void {
  const changed: Material[] = [];
  const under = TUNE.columnsUnder;
  TUNE.columnsUnder = 0;
  G.scene.traverse((node) => {
    const material = (node as Mesh).material as Material | undefined;
    if (!material || Array.isArray(material) || !inHallColumn(material) || material.depthWrite) return;
    material.depthWrite = true;
    changed.push(material);
  });
  return () => {
    TUNE.columnsUnder = under;
    for (const material of changed) material.depthWrite = false;
  };
}

/** Whether the marker put past `column` shows, or null where there's no place for it; what hides it, named. */
async function markerHidden(lab: Lab, column: Box3, marker: Mesh, canary: boolean): Promise<string | null> {
  const before = await seenNow(lab, 'through');
  const place = pastColumn(column, (point) => (before.at(point)?.depth ?? Infinity) > depthOf(point) + MARKER_SIZE);
  if (!place) return null;
  marker.position.copy(place);
  marker.visible = true;
  marker.updateMatrixWorld();
  const putBack = canary ? columnsWriteDepth() : () => {};
  try {
    const shows = (await seenNow(lab, 'through')).at(place);
    return shows?.mesh === marker ? '' : `${saidOf(shows)}, the marker ${depthOf(place).toFixed(2)}`;
  } finally {
    putBack();
    marker.visible = false;
  }
}

/** Check whether the ghost shows through from behind. */
export function ghostShowsBehind(lab: Lab, canary: boolean): Promise<LightsChecked> {
  return inHall(lab, canary, 'a marker past a column as it fades to its ghost', async () => {
    const found: Found = { read: 0, faults: [], moments: [] };
    const material = new UnlitMaterial({
      color: 0xff00ff,
      transparent: true,
      blending: NormalBlending,
      depthWrite: false,
    });
    const marker = new Mesh(shapes.box(MARKER_SIZE, MARKER_SIZE, MARKER_SIZE), material);
    marker.name = 'the marker';
    marker.visible = false;
    G.scene.add(marker);
    try {
      for (const column of ROOM_COLUMNS) {
        const { x, z } = column.getCenter(new Vec3());
        stand(TERRACE.x, z - DOWN_ROW, Math.PI);
        await lab.settle(CLEARED);
        stand(x, z - DOWN_ROW, Math.PI);
        let frame = 0;
        for (const at of FADE_READ_AT) {
          await lab.settle(at - frame);
          frame = at;
          const hidden = await markerHidden(lab, column, marker, canary);
          if (hidden === null) continue;
          found.read++;
          if (!hidden) continue;
          found.faults.push(`frame ${at} by the column at ${x.toFixed(1)}, ${z.toFixed(1)}: hidden by ${hidden}`);
          if (!canary && !found.moments.length) found.moments.push(await lab.screen(found.faults[0], []));
        }
      }
    } finally {
      G.scene.remove(marker);
      marker.geometry.dispose();
      material.dispose();
    }
    return found;
  });
}
