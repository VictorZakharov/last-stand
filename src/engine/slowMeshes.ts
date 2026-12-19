// The frames whose new meshes the engine took slowly: each frame whose `add_mesh` calls took over
// `SLOW_MESHES.over` ms together, with the meshes it took by name, vertices and time, the last `SLOW_MESHES.kept` such
// frames. A lobby traced with the CPU 4 times slower held frames of 100 to 170 ms in `add_mesh` under the reveal's
// frames, many meshes of a few ms each, and its profile could say no more than that meshes were new:
// `npm run stalls -- --scenario lobby --cpu-slowdown 4 --read "window.__slowMeshes()"` names them. No imports.

/** how long a frame's meshes must take together to be kept (ms), how many such frames are kept, and the most meshes
 *  named in one */
export const SLOW_MESHES = { over: 8, kept: 32, named: 24 };

/** One mesh the engine took. */
export interface MeshTaken {
  /** its geometry's name, or what draws it's and its parents' where it has none */
  readonly name: string;
  readonly vertices: number;
  readonly indices: number;
  /** how long its `add_mesh` took (ms) */
  readonly ms: number;
  /** what made it: `new` (a geometry the engine hadn't met), or what changed of one it had (`version`, `shape`) */
  readonly why: string;
}

/** A frame whose new meshes took long. */
export interface SlowMeshFrame {
  /** when (the frame's time, ms from the page's start) */
  readonly at: number;
  /** whether the loading screens were done with */
  readonly shown: boolean;
  /** how long its meshes took together (ms), and how many */
  ms: number;
  count: number;
  /** its slowest meshes, the slowest first */
  readonly meshes: MeshTaken[];
}

/** Every mesh the engine took, summed by name and why (`name [why]`): how many, their vertices and bytes (a measure clears it as it starts,
 *  `lab perf --detail-worker` the wait for its partners' first frames). */
export const MESHES_ADDED = new Map<string, { count: number; vertices: number; bytes: number }>();

const slow: SlowMeshFrame[] = [];
/** the frame being summed, and its time */
let frame: SlowMeshFrame | null = null;
let frameAt = -1;

/** The frame's time: the same for every task of one rendered frame. */
const frameTime = (): number => Number(document.timeline?.currentTime ?? performance.now());

/** A geometry handed over in `ms`, summed with its frame's. */
export function meshTaken(name: string, vertices: number, indices: number, ms: number, shown: boolean,
  why: string, bytes = 0): void {
  const key = `${name} [${why}]`;
  const sum = MESHES_ADDED.get(key);
  if (sum) {
    sum.count++;
    sum.vertices += vertices;
    sum.bytes += bytes;
  } else {
    MESHES_ADDED.set(key, { count: 1, vertices, bytes });
  }
  const at = frameTime();
  if (at !== frameAt) {
    if (frame && frame.ms > SLOW_MESHES.over) keep(frame);
    frame = { at: Math.round(at), shown, ms: 0, count: 0, meshes: [] };
    frameAt = at;
  }
  const into = frame!;
  into.ms += ms;
  into.count++;
  into.meshes.push({ name, vertices, indices, ms: Math.round(ms * 10) / 10, why });
  if (into.meshes.length > SLOW_MESHES.named * 2) trim(into);
}

/** `into`'s meshes cut to its slowest. */
function trim(into: SlowMeshFrame): void {
  into.meshes.sort((a, b) => b.ms - a.ms);
  into.meshes.length = Math.min(into.meshes.length, SLOW_MESHES.named);
}

/** `done` kept among the slow frames, its meshes cut to its slowest. */
function keep(done: SlowMeshFrame): void {
  trim(done);
  done.ms = Math.round(done.ms * 10) / 10;
  slow.push(done);
  if (slow.length > SLOW_MESHES.kept) slow.shift();
}

/** `owner` named by its own name and its parents' up to the third (`warrior > spine > tunic`), unnamed ones
 *  skipped. */
export function ownerName(owner: { name: string; parent: unknown } | undefined): string {
  const names: string[] = [];
  for (let at = owner; at && names.length < 3; at = at.parent as typeof owner) if (at.name) names.unshift(at.name);
  return names.join(' > ');
}

/** The slow frames kept, oldest first, the frame being summed among them if it's slow already. */
export function slowMeshes(): readonly SlowMeshFrame[] {
  if (!frame || frame.ms <= SLOW_MESHES.over) return slow;
  const slowest = [...frame.meshes].sort((a, b) => b.ms - a.ms).slice(0, SLOW_MESHES.named);
  return [...slow, { ...frame, meshes: slowest }];
}

if (typeof window !== 'undefined') Object.assign(window, { __slowMeshes: slowMeshes });
