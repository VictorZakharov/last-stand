// `lab footprints`: whether the circles round each seat laid along a length (a bench, a log, a fallen shaft) cover
// what's drawn of it (tools/lab, #1634's pilot of facts and what follows from them). Every drawn vertex of the seat
// above its foot is read in the world, as the frame draws it: one outside every circle is where a body or a shot
// passes through the prop. Its top over the circles' height is where a shot flies through it. Every battleground is
// readied first, so the crypt's and the forest's seats are read beside the village's, and every house's room (the
// tavern's benches). `--canary` shrinks the first
// seat's circles to half their size: the vertices left outside them must be found.
import { InstancedMesh, Mat4, Mesh, Vec3, type Node } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import { G } from '../../../src/state';
import { readyEveryBiome } from '../../../src/game/biomeReady';
import { readyEveryRoom } from '../../../src/game/rooms';
import type { Seat } from '../../../src/world/seatKit';
import type { Obstacle } from '../../../src/types';

/** Seat layout to inspect for overlapping footprints. */
export interface FootprintsOptions {
  canary: boolean;
}

/** a vertex this far (m) over the seat's foot is drawn above the floor (a log's underside lies in it) */
const ABOVE_FOOT = 0.05;
/** how far (m) a vertex may stand outside every circle: a body's own radius covers less than this */
const OUTSIDE_MOST = 0.1;
/** how far (m) the drawn top may stand over the circles' height before a shot flies through what's drawn */
const OVER_MOST = 0.1;

/** What one seat's circles read against what's drawn of it. */
interface Read {
  name: string;
  circles: number;
  vertices: number;
  /** the vertices outside every circle */
  outside: number;
  /** the farthest one stands outside them (m) */
  worst: number;
  /** the drawn top over the circles' height (m: under 0, the circles stand taller) */
  over: number;
}

/** The world positions of every vertex a seat's outline names: a mesh whole, or its one instance. */
function drawnOf(seat: Seat): Vec3[] {
  const points: Vec3[] = [];
  const matrix = new Mat4();
  const instance = new Mat4();
  for (const target of seat.outline) {
    target.root.updateMatrixWorld(true);
    target.root.traverse((node: Node) => {
      const mesh = node as Mesh;
      if (!mesh.isMesh) return;
      matrix.copy(mesh.matrixWorld);
      if (mesh instanceof InstancedMesh) {
        if (target.instance === undefined) return;
        mesh.getMatrixAt(target.instance, instance);
        matrix.multiply(instance);
      }
      const position = mesh.geometry.attributes.position;
      for (let i = 0; i < position.count; i++)
        points.push(new Vec3().fromBufferAttribute(position, i).applyMatrix4(matrix));
    });
  }
  return points;
}

/** How far (m) a point stands outside every circle (0 inside one). */
function outsideBy(point: Vec3, circles: readonly Obstacle[]): number {
  let least = Infinity;
  for (const c of circles) least = Math.min(least, Math.hypot(point.x - c.x, point.z - c.z) - c.r);
  return Math.max(0, least);
}

function readSeat(seat: Seat, name: string): Read {
  const points = drawnOf(seat);
  const foot = Math.min(...points.map((p) => p.y));
  const above = points.filter((p) => p.y > foot + ABOVE_FOOT);
  const distances = above.map((p) => outsideBy(p, seat.circles));
  const top = Math.max(...points.map((p) => p.y));
  const height = Math.max(...seat.circles.map((c) => c.h));
  return {
    name,
    circles: seat.circles.length,
    vertices: above.length,
    outside: distances.filter((d) => d > 0).length,
    worst: Math.max(0, ...distances),
    over: top - height,
  };
}

/** Every place's seats and every house's room's, by its name. */
function seatsByPlace(): (readonly [string, readonly Seat[]])[] {
  const places = (['village', 'crypt', 'forest'] as const).map((place) => [place, G.arena.seatsOf(place)] as const);
  const rooms = Object.entries(G.arena.rooms).map(([id, room]) => [id, room?.seats ?? []] as const);
  return [...places, ...rooms];
}

/** The seats laid along a length, a line sat on (a stone's, a stool's and a chair's are a point, whatever its
 *  circles: a chess chair's are its own and its table's; a fire's is its floor). */
function laidAlong(seats: readonly Seat[]): Seat[] {
  return seats.filter((seat) => {
    const drawn = !seat.ground && !seat.cushion && seat.circles.length > 0 && seat.outline.length > 0;
    const long = seat.ax !== seat.bx || seat.az !== seat.bz;
    return drawn && long;
  });
}

/** Check clearance between neighbouring seat footprints. */
export async function footprintsCheck(_lab: Lab, options: FootprintsOptions): Promise<Report> {
  await readyEveryBiome();
  await readyEveryRoom();
  const lines: string[] = [];
  const problems: string[] = [];
  let canaryLeft = options.canary;
  for (const [place, every] of seatsByPlace()) {
    const seats = laidAlong(every);
    seats.forEach((seat, k) => {
      if (canaryLeft) {
        seat.circles = seat.circles.map((c) => ({ ...c, r: c.r / 2 }));
        canaryLeft = false;
      }
      const name = `${place} seat ${k} (${seat.outline[0]?.root.name || 'unnamed'})`;
      const read = readSeat(seat, name);
      const share = read.vertices ? ((100 * read.outside) / read.vertices).toFixed(1) : '0';
      lines.push(
        `${name}: ${read.circles} circles, ${share}% of ${read.vertices} vertices outside them, ` +
          `the farthest ${(read.worst * 100).toFixed(0)} cm out; its top ${
            (read.over * 100).toFixed(0)
          } cm over their height`
      );
      if (read.worst > OUTSIDE_MOST)
        problems.push(`${name}: drawn ${(read.worst * 100).toFixed(0)} cm outside its circles`);
      if (read.over > OVER_MOST)
        problems.push(`${name}: drawn ${(read.over * 100).toFixed(0)} cm over its circles' height`);
    });
  }
  if (!options.canary) return { text: lines.join('\n'), problems };
  const caught = problems.some((p) => p.startsWith('village seat 0') && p.includes('outside its circles'));
  lines.push(`canary: circles shrunk to half ${caught ? 'found' : 'unseen'}`);
  const others = problems.filter((p) => !p.startsWith('village seat 0'));
  return { text: lines.join('\n'), problems: caught ? others : [...others, 'canary: shrunk circles went unseen'] };
}
