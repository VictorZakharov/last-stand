// The village's grass counted as it was last drawn: what `lab village`'s checks of it share.
import type { InstancedGeometry, Mesh } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { engineWorkDone } from '../../../src/engine/pipelinesAside';

/** the fewest frames drawn before the engine's count of the blades it kept is read: it comes back from the GPU a few
 *  frames late */
const COUNT_FRAMES = 6;
/** the readings in a row that must agree for the count to stand */
const STEADY_READS = 3;
/** the frames drawn, each waited for on the GPU and the browser let go, before a count is read: the engine has one
 *  read of its counts in flight at a time, asked for as it draws and read as it draws the next frame after it has
 *  come; none comes while the lab steps frames without letting the browser go, so the read in flight was asked for
 *  in the first frames of a check's settle. Three take it in and bring one asked for by the second (Bulwark's
 *  `copy_placed`, `read_placed`) */
const DRAIN_FRAMES = 3;
/** the most frames drawn waiting for it */
const MOST_FRAMES = 60;

/** The meadow's rings as the frame just drawn lists them: each one's blades, and a blade's points. */
function ringsListed(): { blades: number; points: number }[] {
  const rings: { blades: number; points: number }[] = [];
  G.arena.village!.meadow.traverse((part) => {
    const mesh = part as Mesh;
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry as InstancedGeometry;
    rings.push({ blades: geometry.instanceCount, points: geometry.attributes.position.count });
  });
  return rings;
}

/** The vertices the meadow's rings list in the frame just drawn: each ring's blades listed times a blade's points.
 *  The engine places each blade listed and draws only those it keeps (`grassShaded` has those). */
export function grassVertices(): number {
  return ringsListed().reduce((vertices, ring) => vertices + ring.blades * ring.points, 0);
}

/** The blades the meadow's rings list in the frame just drawn: what the engine counts as it places them. */
export function bladesListed(): number {
  return ringsListed().reduce((blades, ring) => blades + ring.blades, 0);
}

/** The grass as the engine drew it: the blades its pass kept of those it placed. */
export interface GrassShaded {
  /** the blades drawn, and those placed */
  kept: number;
  counted: number;
  /** the vertices shaded: those listed, at the share of the blades kept */
  vertices: number;
}

/** The engine's count of the blades it kept and placed, as one read back gave it. */
export interface GrassCount {
  kept: number;
  counted: number;
}

/** The engine's count of the blades it kept and placed, as last read back. */
export function countRead(): GrassCount {
  const stats = RUST.bridge?.stats;
  if (!stats) throw new Error('lab: grass: no engine drawing the frame (RUST.bridge)');
  return { kept: stats.fieldKept, counted: stats.fieldCounted };
}

/** The engine's read of its counts in flight taken in, and one asked for as the frame stands brought back. */
async function drainReads(lab: Lab): Promise<void> {
  for (let frame = 0; frame < DRAIN_FRAMES; frame++) {
    await lab.step(1);
    await engineWorkDone();
    await window.__labClock.realFrame();
  }
}

/** The grass the engine shades as the frame stands, drawn until its count has come back and held `STEADY_READS`
 *  frames in a row (the browser let go after each: a count comes back on its own time, never within a step), the
 *  read in flight as the reading began taken in first (`drainReads`: from above, every frame lists as many blades,
 *  and High read 84582 vertices at the share a frame of the settle kept, then 76494 once the switches had passed). A
 *  count stands only once it is of a list drawn since the reading began, its blades counted as the rings listed
 *  them in one of its frames (the list sways a little frame to frame with the view, and the count comes back a few
 *  frames late): the engine reads one back at a time, and after a check's change of view it gave the last view's
 *  count for seven frames running, so High over the shoulder read 526434 vertices at the share kept from above,
 *  then 635304 once the switches had passed. Its vertices are those the rings list at the share kept: a ring of more
 *  points a blade kept as often as the others. */
export async function grassShaded(lab: Lab, since?: GrassCount): Promise<GrassShaded> {
  const drawing = lab.drawing;
  lab.drawing = true;
  await drainReads(lab);
  let read = countRead();
  /** the blades each frame drawn since the reading began listed */
  const lists = new Set<number>();
  // (with `since`, the count read before a change, held only once one has come back that differs from it: under the
  // suite's load the count came back later than the steady reads, and High read Very low's 3,594 vertices back)
  let moved = !since || !sameCount(read, since);
  try {
    let same = 0;
    for (let frame = 0; frame < MOST_FRAMES; frame++) {
      await lab.step(1);
      lists.add(bladesListed());
      await window.__labClock.realFrame();
      const now = countRead();
      moved ||= !sameCount(now, since!);
      const current = lists.has(now.counted);
      const held = current && now.kept === read.kept && now.counted === read.counted;
      same = held ? same + 1 : 0;
      read = now;
      if (moved && frame + 1 >= COUNT_FRAMES && same >= STEADY_READS) break;
    }
  } finally {
    lab.drawing = drawing;
  }
  if (!lists.has(read.counted)) {
    throw new Error(`lab: grass: the engine's count never came back for a list drawn in ${MOST_FRAMES} frames `
      + `(${read.counted} blades counted, ${[...lists].join(', ')} listed)`);
  }
  const share = read.counted > 0 ? read.kept / read.counted : 0;
  return { ...read, vertices: Math.round(grassVertices() * share) };
}

/**
 * The engine's count of the blades it kept brought back for the frame as it stands, whatever it is: the read in
 * flight taken in, then frames drawn, the browser let go after each, until the count has held `STEADY_READS` in a
 * row. Unlike `grassShaded`, a frame that places no field (a view or a level with none placed ahead, whose count
 * the engine sets to none) is a count like any other.
 */
export async function countSettled(lab: Lab): Promise<GrassCount> {
  const drawing = lab.drawing;
  lab.drawing = true;
  await drainReads(lab);
  let read = countRead();
  try {
    let same = 0;
    for (let frame = 0; frame < MOST_FRAMES && same < STEADY_READS; frame++) {
      await lab.step(1);
      await window.__labClock.realFrame();
      const now = countRead();
      same = sameCount(now, read) ? same + 1 : 0;
      read = now;
    }
  } finally {
    lab.drawing = drawing;
  }
  return read;
}

/** Whether two counts are the same. */
function sameCount(a: GrassCount, b: GrassCount): boolean {
  return a.kept === b.kept && a.counted === b.counted;
}
