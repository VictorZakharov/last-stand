// `lab village --only eavesClosed`: nothing seen under a cottage's roof from the low views. From play, "Should not be
// able to peek under house roof": the camera low beside a cottage, looking up under its eaves, saw the sky through it,
// as its walls stopped at their plate and its roof's slopes rose from past them, an open band along each long side
// into the empty roof space and out the other side, and a sliver over each gable's slope.
//
// Rays from where a low eye stands round each cottage (out from each side and end, at a knee's, an eye's and over the
// shoulder's height) at points across the band between the walls' tops and the roof, and along each gable's slope just
// under the roof: each must be stopped within `STOPPED_PAST` of the point it's aimed at. Pictured from cottage 0's
// side and end, over the shoulder and through the eyes, looking up under the eaves. `--canary`: what closes the band
// and the slivers (the walls carried up to the roof, the gables up to its underside) let through, as it was.
import { Mat4, Mesh, Quat, Raycaster, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { resolveWorld } from '../../../src/world/collision';
import { G } from '../../../src/state';
import { faceCamera, viewMode, type ViewMode } from '../../../src/core/renderer';
import { holdHour } from '../../../src/game/clock';
import { COTTAGES, type Cottage } from '../../../src/data/village';
import { COTTAGE } from '../../../src/world/villagePlan';
import { groundHeight } from '../../../src/world/ground';
import { MeshBoxes, rayChunks } from './rayChunks';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** how far past the point it's aimed at a ray may go before something stops it (m) */
const STOPPED_PAST = 0.3;
/** how much room an eye needs round it to be a player's (m) */
const EYE_ROOM = 0.1;
/** how far out from a side or an end the eye stands, and how high (m, in the cottage's own size) */
const EYES_OUT = [0.8, 1.6, 2.8];
const EYES_UP = [0.6, 1.6, 2.4];
/** the eye's places along the side it stands at (shares of the side's half length) */
const EYES_ALONG = [-0.8, 0, 0.8];
/** how many points across each band and up it, and along each gable's slope */
const BAND_ACROSS = 7;
const BAND_UP = 3;
const SLOPE_ALONG = 6;
/** how far in from the band's ends and edges its points keep (m), and under the roof a gable's (m) */
const BAND_IN = 0.15;
const UNDER_ROOF = 0.03;
/** the frames he's given to look up under the eaves for a picture */
const LOOK = 60;

/** The roof's underside over a point `along` from the ridge (m, the cottage's own size), as the builder pitches it. */
function undersideAt(along: number): number {
  const { d, h, rise, eave, slate } = COTTAGE;
  const run = d / 2 + eave;
  const pitch = Math.atan2(rise, run);
  return h + rise * (1 - Math.abs(along) / run) - (slate ?? 0.14) / 2 / Math.cos(pitch);
}

/** `c`'s frame: a point of its own (x across, y up, z along, in its own size) into the world's, and back. */
/** A cottage's frame both ways. */
interface CottageFrame {
  toWorld: (x: number, y: number, z: number) => Vec3;
  toOwn: (point: Vec3) => Vec3;
}

function frameOf(c: Cottage): CottageFrame {
  const matrix = new Mat4().compose(
    new Vec3(c.x, 0, c.z),
    new Quat().setFromAxisAngle(new Vec3(0, 1, 0), c.facing),
    new Vec3(c.size, c.size, c.size),
  );
  const inverse = matrix.clone().invert();
  return {
    toWorld: (x, y, z) => new Vec3(x, y, z).applyMatrix4(matrix),
    toOwn: (point) => point.clone().applyMatrix4(inverse),
  };
}

/** A ray to send: from an eye at a point it's aimed at, and what it's for. */
interface Sight { from: Vec3; to: Vec3; where: string }

/** The points across the band under each long side's eave (x across, z out to that side). */
function bandPoints(): { x: number; y: number; z: number; side: string }[] {
  const { w, d, h } = COTTAGE;
  const top = undersideAt(d / 2);
  const points: { x: number; y: number; z: number; side: string }[] = [];
  for (const sz of [-1, 1]) {
    for (let i = 0; i < BAND_ACROSS; i++) {
      const x = -w / 2 + BAND_IN + (w - 2 * BAND_IN) * (i / (BAND_ACROSS - 1));
      for (let j = 0; j < BAND_UP; j++) {
        const y = h + 0.02 + (top - h - 0.04) * (j / (BAND_UP - 1));
        points.push({ x, y, z: sz * (d / 2 + 0.01), side: sz > 0 ? 'its front' : 'its back' });
      }
    }
  }
  return points;
}

/** The points along each gable's slope, just under the roof (outside the gable's face). */
function slopePoints(): { x: number; y: number; z: number; side: string }[] {
  const { w, d } = COTTAGE;
  const points: { x: number; y: number; z: number; side: string }[] = [];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < SLOPE_ALONG; i++) {
      const z = (-d / 2 + BAND_IN) + (d - 2 * BAND_IN) * (i / (SLOPE_ALONG - 1));
      const side = sx > 0 ? 'an end' : 'the other end';
      points.push({ x: sx * (w / 2 + 0.06), y: undersideAt(z) - UNDER_ROOF, z, side });
    }
  }
  return points;
}

/** Every ray round `c`: from eyes out from each side at its band, and out from each end at its gable's slope. */
function sightsAt(c: Cottage): Sight[] {
  if (c.open) return [];
  const { toWorld } = frameOf(c);
  const { w, d } = COTTAGE;
  const sights: Sight[] = [];
  for (const point of [...bandPoints(), ...slopePoints()]) {
    const onSide = Math.abs(point.z) > d / 2;
    for (const out of EYES_OUT) {
      for (const up of EYES_UP) {
        for (const along of EYES_ALONG) {
          const eye = onSide
            ? toWorld(along * w / 2, up, Math.sign(point.z) * (d / 2 + out))
            : toWorld(Math.sign(point.x) * (w / 2 + out), up, along * d / 2);
          eye.y += groundHeight(eye.x, eye.z);
          sights.push({ from: eye, to: toWorld(point.x, point.y, point.z), where: point.side });
        }
      }
    }
  }
  return sights;
}

/** Whether a point of `c`'s own frame lies on what closes the band and the slivers (`--canary` lets it through). */
function onTheClosing(own: Vec3): boolean {
  const { w, d, h, rise } = COTTAGE;
  const wallTop = Math.abs(Math.abs(own.z) - d / 2) < 0.06 && own.y > h - 0.01 && Math.abs(own.x) < w / 2 + 0.01;
  const oldGable = h + rise * (1 - (2 * Math.abs(own.z)) / d);
  const gableTop = Math.abs(Math.abs(own.x) - w / 2) < 0.07 && own.y > oldGable - 0.01;
  return wallTop || gableTop;
}

/** Whether a player's eye can be at `eye`: not inside a wall (the library's tower stands where an eye was placed). */
function eyeFits(eye: Vec3): boolean {
  const body = { x: eye.x, z: eye.z };
  resolveWorld(body, EYE_ROOM);
  return Math.hypot(body.x - eye.x, body.z - eye.z) < 0.01;
}

/** Every mesh shown, as chunks for rays. */
function shownMeshes(): Mesh[] {
  const meshes: Mesh[] = [];
  G.scene.traverseVisible((object) => {
    if ((object as Mesh).isMesh) meshes.push(object as Mesh);
  });
  return rayChunks(meshes);
}

/** Whether `sight` goes on past its point, under the roof or out through the house: nothing stopping it within
 *  `STOPPED_PAST` past the point (`canary`: what closes the band and slivers let through). */
function peeks(sight: Sight, index: MeshBoxes, c: Cottage, canary: boolean): boolean {
  const { toOwn } = frameOf(c);
  const way = sight.to.clone().sub(sight.from);
  const reach = way.length() + STOPPED_PAST * c.size;
  way.normalize();
  // (sent at the meshes whose boxes it passes alone: `MeshBoxes`)
  const meshes = index.along(sight.from, way, reach);
  const hits = new Raycaster(sight.from, way, 0, reach).intersectObjects(meshes, false);
  const stops = canary ? hits.filter((hit) => !onTheClosing(toOwn(hit.point))) : hits;
  return stops.length === 0;
}

/** A look up under the eaves of cottage 0, in `view`, from a side or an end, pictured. */
async function lookUnder(lab: Lab, view: ViewMode, end: boolean): Promise<Pictured> {
  const c = COTTAGES[0];
  const { toWorld } = frameOf(c);
  const { w, d, h } = COTTAGE;
  // (stood back a little and looking up at the band under the eave, or at a gable's slope near its wall)
  const at = end ? toWorld(w / 2 + 1.4, 0, d / 2 - 1.2) : toWorld(0.6, 0, d / 2 + 1.5);
  const target = end
    ? toWorld(w / 2 + 0.06, undersideAt(d / 2 - 0.5) - 0.05, d / 2 - 0.5)
    : toWorld(0, (h + undersideAt(d / 2)) / 2, d / 2);
  await viewBy(lab, view);
  const facing = Math.atan2(target.x - at.x, target.z - at.z);
  G.player.walkTo = null;
  G.player.place(new Vec3(at.x, groundHeight(at.x, at.z), at.z), facing);
  faceCamera(facing);
  await lab.step(LOOK, () => ({ sight: target }));
  return lab.screen(`under cottage 0's eaves from ${end ? 'its end' : 'its front'}, ${view}`, []);
}

/** No ray from a low eye gets in under a cottage's roof, by its sides' eaves or over its gables. */
export async function eavesClosed(lab: Lab, canary: boolean): Promise<LightsChecked> {
  holdHour(12);
  const kept = viewMode();
  try {
    const boxes = new MeshBoxes(shownMeshes());
    let sent = 0;
    let walled = 0;
    const seen: string[] = [];
    COTTAGES.forEach((cottage, index) => {
      const placed = sightsAt(cottage);
      const sights = placed.filter((sight) => eyeFits(sight.from));
      sent += sights.length;
      walled += placed.length - sights.length;
      const through = sights.filter((sight) => peeks(sight, boxes, cottage, canary));
      if (through.length === 0) return;
      const sides = [...new Set(through.map((sight) => sight.where))].join(', ');
      const { toOwn } = frameOf(cottage);
      const own = (point: Vec3): string => toOwn(point).toArray().map((metres) => metres.toFixed(2)).join(', ');
      const first = `first from ${own(through[0].from)} to ${own(through[0].to)}`;
      seen.push(`cottage ${index}: ${through.length} (${sides}; ${first})`);
    });
    const line = `${sent} rays from low eyes at the bands under the cottages' eaves and over their gables: `
      + `${seen.length ? seen.join('; ') : 'none'} went on under a roof (${walled} from eyes in a wall left out)`;
    if (canary) return { lines: [line], problems: [], caught: seen.length > 0, moments: [] };
    const moments: Pictured[] = [];
    for (const view of ['third', 'first'] as const) {
      for (const end of [false, true]) moments.push(await lookUnder(lab, view, end));
    }
    return { lines: [line], problems: seen.length ? [line] : [], caught: null, moments };
  } finally {
    holdHour(null);
    await viewBy(lab, kept);
  }
}
