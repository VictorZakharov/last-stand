// `lab scholar`: Brother Hollis at his table and his chair
// (`src/world/scholarRounds.ts` `getUp`, `sitDown`, `CHAIR_OUT`;
// his table and chair built in `src/world/houses/library.ts` `scholarDesk`). From play: "when he sits, he overlaps the
// table lots, I think he needs to pull the chair, sit and then fix the chair position": risen where he sat, his lap
// and his sleeves came up through the table's top. Read here: his body against the table's top whenever he's sat or
// half sat, his chair's feet on the floor and clear of the table and the cases, and his hands on it while it moves.

import { Box3, Mat4, Mesh, Node, SkinnedMesh, Vec3 } from './sceneApi.ts';
import type { Scholar } from '../../../src/entities/models/scholar';
import type { Obstacle } from '../../../src/types';

/** how far into his table's top any of him may go (m), as Bertram's 2 cm at his counter */
export const TABLE_INTO_MOST = 0.02;
/** how far off the floor his chair's feet may be, or into it (m), how far into his table or a case it may go (m), and
 *  how far a hand holding it may be from where it's put on it while it moves (m) */
export const CHAIR = { floor: 0.005, into: 0.01, hand: 0.05 };
/** his table's top in its group's frame (`scholarDesk`'s `TABLE`: 1.2 by
 * 0.72 at 0.62 ahead, its top 6 cm thick at 0.76) */
const TOP = new Box3(new Vec3(-0.6, 0.7, 0.26), new Vec3(0.6, 0.76, 0.98));
/** of him, what's never read against the table: what he reads on it and turns */
const NOT_HIM = /book|page|quill/;

/** his table's group: his root's parent, the frame its things are built in */
const deskOf = (s: Scholar): Node => s.root.parent!;

/** How far into his table's top any part of him is (m), which, and where (from the table's middle, m): each of
 * his meshes near it, every few of its points,
 *  his hands' as their fingers are bent. */
export function intoTable(s: Scholar): { into: number; what: string } {
  const desk = deskOf(s);
  s.root.updateMatrixWorld(true);
  const toDesk = desk.matrixWorld.clone().invert(),
    m = new Mat4(),
    p = new Vec3(),
    near = TOP.clone().expandByScalar(0.05);
  const bounds = new Box3();
  let into = 0, reach = 0, what = '';
  s.root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || !mesh.visible || NOT_HIM.test(mesh.name)) return;
    const pos = mesh.geometry.attributes.position;
    if (!pos) return;
    m.multiplyMatrices(toDesk, mesh.matrixWorld);
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (!bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(m).intersectsBox(near)) return;
    for (let i = 0; i < pos.count; i += 2) {
      if (mesh instanceof SkinnedMesh) mesh.getVertexPosition(i, p);
      else p.fromBufferAttribute(pos, i);
      p.applyMatrix4(m);
      if (!TOP.containsPoint(p)) continue;
      const d = Math.min(
        p.x - TOP.min.x,
        TOP.max.x - p.x,
        p.y - TOP.min.y,
        TOP.max.y - p.y,
        p.z - TOP.min.z,
        TOP.max.z - p.z
      );
      // (the top is 6 cm thick, so nothing is deeper in it than 3: of those as deep, the one furthest in from his edge)
      if (d < into - 0.002 || (d <= into + 0.002 && p.z <= reach)) continue;
      into = Math.max(into, d);
      reach = p.z;
      what = `${mesh.name.replace('scholar ', 'his ')} (${p.x.toFixed(2)} aside, ${(p.y - TOP.max.y).toFixed(2)} up, `
        + `${(p.z - TOP.min.z).toFixed(2)} in from his edge)`;
    }
  });
  return { into, what };
}

/** how far a triangle must reach both sides of the table's upper face to come out through it, and how far in from his
 *  edge (m): a palm laid on it sinks less, and his front stands against the edge */
const OUT_BY = 0.001;
const OUT_FROM = 0.004;
/** a part whose points, one in so many read, come no nearer the face than this (m) is passed over: most of him is his
 *  head's hair */
const NEARBY = { oneIn: 97, within: 0.12 };
/** how far the canary's table stands lower (m): his lap comes out through its top */
export const TABLE_LOWERED = 0.05;

/** What of him comes out through the upper face of his table, where a player sees it, a part each: how far in from his
 *  edge at the most, and how far aside it goes there (m). His lap pressed into the top from its edge and from under it
 *  isn't among them: the wood hides it. `lowered`, against a table that much lower. */
export function outThroughTop(s: Scholar, lowered = 0): { what: string; inBy: number; aside: [number, number] }[] {
  s.root.updateMatrixWorld(true);
  const toDesk = deskOf(s).matrixWorld.clone().invert();
  const toTable = new Mat4();
  const point = new Vec3();
  const found: { what: string; inBy: number; aside: [number, number] }[] = [];
  s.root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !seen(mesh) || NOT_HIM.test(mesh.name)) return;
    const { index, attributes: { position } } = mesh.geometry;
    if (!position) return;
    toTable.multiplyMatrices(toDesk, mesh.matrixWorld);
    const placed = (vertex: number): Vec3 => {
      if (mesh instanceof SkinnedMesh) mesh.getVertexPosition(vertex, point);
      else point.fromBufferAttribute(position, vertex);
      return point.applyMatrix4(toTable);
    };
    const reached = new Box3();
    for (let vertex = 0; vertex < position.count; vertex += NEARBY.oneIn) reached.expandByPoint(placed(vertex));
    if (!reached.expandByScalar(NEARBY.within).intersectsBox(TOP)) return;
    const at = new Float32Array(position.count * 3);
    for (let vertex = 0; vertex < position.count; vertex++) placed(vertex).toArray(at, vertex * 3);
    const out = {
      what: mesh.name.replace('scholar ', 'his '),
      inBy: 0,
      aside: [Infinity, -Infinity] as [number, number],
    };
    const face = TOP.max.y - lowered;
    if (HANDS.test(mesh.name)) {
      for (let vertex = 0; vertex < at.length; vertex += 3) {
        const x = at[vertex], y = at[vertex + 1], inBy = at[vertex + 2] - TOP.min.z;
        const inWood = y < face - PALM_IN && y > TOP.min.y - lowered + PALM_IN;
        if (!inWood || Math.abs(x) > TOP.max.x || inBy < OUT_FROM || inBy > TOP.max.z - TOP.min.z) continue;
        out.inBy = Math.max(out.inBy, inBy);
        out.aside = [Math.min(out.aside[0], x), Math.max(out.aside[1], x)];
      }
      if (out.inBy) found.push(out);
      return;
    }
    const count = index?.count ?? position.count;
    for (let corner = 0; corner < count; corner += 3) {
      const a = 3 * (index ? index.getX(corner) : corner);
      const b = 3 * (index ? index.getX(corner + 1) : corner + 1);
      const c = 3 * (index ? index.getX(corner + 2) : corner + 2);
      const lowest = Math.min(at[a + 1], at[b + 1], at[c + 1]), highest = Math.max(at[a + 1], at[b + 1], at[c + 1]);
      if (lowest > face - OUT_BY || highest < face + OUT_BY) continue;
      const x = (at[a] + at[b] + at[c]) / 3, inBy = (at[a + 2] + at[b + 2] + at[c + 2]) / 3 - TOP.min.z;
      if (x < TOP.min.x || x > TOP.max.x || inBy < OUT_FROM || inBy > TOP.max.z - TOP.min.z) continue;
      out.inBy = Math.max(out.inBy, inBy);
      out.aside = [Math.min(out.aside[0], x), Math.max(out.aside[1], x)];
    }
    if (out.inBy) found.push(out);
  });
  return found.sort((one, other) => other.inBy - one.inBy);
}

/** his hands' own skin, and how far into the wood a palm may be that's laid on it (m): one coming to rest beside his
 *  book dips a few millimetres in, which nobody sees; one passed up through the top is deeper on its way */
const HANDS = /dressed 9$/;
const PALM_IN = 0.012;

/** One of those in words. */
export const outSaid = ({ what, inBy, aside }: { what: string; inBy: number; aside: [number, number] }): string =>
  `${what} ${(inBy * 100).toFixed(1)} cm in from his edge, ${(aside[0] * 100).toFixed(0)} to ` +
  `${(aside[1] * 100).toFixed(0)} cm aside`;

/** whether `node` is drawn, all it hangs from shown */
function seen(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** His chair as it stands now: how far its feet are off the floor (or into it, m), how far it goes into his table's top
 *  or a case's circle (m, and which), and how far out from the table it is (m). */
export function chairRead(
  s: Scholar,
  cases: readonly Obstacle[]
): { floor: number; into: number; intoWhat: string; out: number } {
  const desk = deskOf(s),
    chair = desk.getObjectByName('scholar chair')!;
  chair.updateMatrixWorld(true);
  const toDesk = desk.matrixWorld.clone().invert(), p = new Vec3(), m = new Mat4();
  let lowest = Infinity, into = 0, intoWhat = '';
  chair.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.attributes.position;
    m.multiplyMatrices(toDesk, mesh.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m);
      if (mesh.name === 'scholar chair leg') lowest = Math.min(lowest, p.y);
      if (TOP.containsPoint(p)) {
        const d = Math.min(
          p.x - TOP.min.x,
          TOP.max.x - p.x,
          p.y - TOP.min.y,
          TOP.max.y - p.y,
          p.z - TOP.min.z,
          TOP.max.z - p.z
        );
        if (d > into) {
          into = d;
          intoWhat = 'his table';
        }
      }
      // (and the cases, by their circles on the floor)
      const w = p.clone().applyMatrix4(desk.matrixWorld);
      for (const c of cases) {
        if (w.y > c.h) continue;
        const d = c.r - Math.hypot(w.x - c.x, w.z - c.z);
        if (d > into) {
          into = d;
          intoWhat = 'a case';
        }
      }
    }
  });
  return { floor: Math.abs(lowest), into, intoWhat, out: -chair.position.z };
}

/** While his chair moves: how far each hand holding it (its reach most of the way) is from where it's put on it (m, the
 *  nearer's), or Infinity with none holding it. */
export function chairHandOff(s: Scholar): number {
  let off = Infinity;
  for (const [aim, reach, name] of [
    [s.act.handL, s.act.reachL, 'scholar handL'],
    [s.act.handR, s.act.reachR, 'scholar handR'],
  ] as const) {
    if (!aim || reach < 0.5) continue;
    off = Math.min(off, s.root.getObjectByName(name)!.getWorldPosition(new Vec3()).distanceTo(aim.at));
  }
  return off;
}
