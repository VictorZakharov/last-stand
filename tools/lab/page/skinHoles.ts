// Holes in a grown head's skin (src/entities/models/person/): its one open edge is the foot of its neck, so any other
// is a hole that shows what's behind him. (Three heads came with a triangle missing on each side of the nape, over
// their collars: the neck went down into its collar all the way round, and only a picture from behind showed them.)
import { Attribute, Box3, Vec3 } from './sceneApi.ts';
import type { Node, SkinnedMesh } from './sceneApi.ts';

/** One of them: in which fineness of him, where its middle is and how far across it is (m, in his skin's places). */
export interface Hole { fineness: string; at: Vec3; across: number }

/** Points nearer than this are one (m): the skin's seams have theirs twice, each with its own place on the map. */
const SAME = 1e-5;
/** how far over the highest point of his neck's foot the canary's hole is (m) */
const TORN_OVER = 0.02;

/** His skin in every fineness he's grown in, `head` all of him. */
function skinsOf(head: Node): SkinnedMesh[] {
  const found: SkinnedMesh[] = [];
  head.traverse((piece) => {
    if (piece.name.endsWith(' grown skin')) found.push(piece as SkinnedMesh);
  });
  return found;
}

/** Each of `skin`'s points as the first in its place. */
function firstInPlace(skin: SkinnedMesh): number[] {
  const { position } = skin.geometry.attributes;
  const firsts = new Map<string, number>();
  return Array.from({ length: position.count }, (_, at) => {
    const along = [position.getX(at), position.getY(at), position.getZ(at)];
    const place = along.map((metres) => Math.round(metres / SAME)).join();
    if (!firsts.has(place)) firsts.set(place, at);
    return firsts.get(place)!;
  });
}

/** The edges only one triangle of `skin` has, each as its two points (`first` each point's first in its place). */
function openEdges(skin: SkinnedMesh, first: number[]): [number, number][] {
  const corners = skin.geometry.index!.array;
  const uses = new Map<string, { edge: [number, number]; times: number }>();
  for (let at = 0; at < corners.length; at++) {
    const next = at % 3 === 2 ? at - 2 : at + 1;
    const edge: [number, number] = [first[corners[at]], first[corners[next]]];
    if (edge[0] === edge[1]) continue;
    const key = `${Math.min(...edge)},${Math.max(...edge)}`;
    const used = uses.get(key);
    if (used) used.times++;
    else uses.set(key, { edge, times: 1 });
  }
  return [...uses.values()].filter(({ times }) => times === 1).map(({ edge }) => edge);
}

/** `edges` gathered into those that join: each gathering's points. */
function joined(edges: [number, number][]): number[][] {
  const beside = new Map<number, number[]>();
  for (const [from, to] of edges) {
    beside.set(from, [...(beside.get(from) ?? []), to]);
    beside.set(to, [...(beside.get(to) ?? []), from]);
  }
  const seen = new Set<number>();
  const found: number[][] = [];
  for (const start of beside.keys()) {
    if (seen.has(start)) continue;
    seen.add(start);
    const points = [start];
    for (const point of points) {
      for (const next of beside.get(point)!) {
        if (seen.has(next)) continue;
        seen.add(next);
        points.push(next);
      }
    }
    found.push(points);
  }
  return found;
}

/** Every hole in his skin, in each fineness he's grown in: an open edge none of whose points is his neck's foot's. */
export function holesIn(head: Node): Hole[] {
  return skinsOf(head).flatMap((skin) => {
    const first = firstInPlace(skin);
    const foot = new Set((skin.userData.foot as number[]).map((point) => first[point]));
    const { position } = skin.geometry.attributes;
    const holes = joined(openEdges(skin, first)).filter((points) => !points.some((point) => foot.has(point)));
    return holes.map((points) => {
      const box = new Box3().setFromPoints(points.map((point) => new Vec3().fromBufferAttribute(position, point)));
      return {
        fineness: skin.parent!.name,
        at: box.getCenter(new Vec3()),
        across: box.getSize(new Vec3()).length(),
      };
    });
  });
}

/** One triangle taken out of the back of his neck in each fineness, clear of its foot (one that touches it widens that
 *  edge and is no hole), for a canary: what it gives back mends it. */
export function tear(head: Node): () => void {
  const mends = skinsOf(head).map((skin) => {
    const { geometry, userData } = skin;
    const first = firstInPlace(skin);
    const atFoot = new Set((userData.foot as number[]).map((point) => first[point]));
    const whole = geometry.index!;
    const { position } = geometry.attributes;
    const placeOf = (point: number): Vec3 => new Vec3().fromBufferAttribute(position, point);
    const foot = (userData.foot as number[]).map(placeOf);
    const nape = foot.reduce((back, point) => (point.z < back.z ? point : back)).clone();
    nape.y = Math.max(...foot.map((point) => point.y)) + TORN_OVER;
    let torn = 0;
    let nearest = Infinity;
    for (let at = 0; at < whole.array.length; at += 3) {
      const corners = [...whole.array.slice(at, at + 3)];
      const away = placeOf(corners[0]).distanceTo(nape);
      if (away >= nearest || corners.some((corner) => atFoot.has(first[corner]))) continue;
      nearest = away;
      torn = at;
    }
    const kept = [...whole.array.slice(0, torn), ...whole.array.slice(torn + 3)];
    geometry.index = new Attribute(new Uint32Array(kept), 1);
    return () => { geometry.index = whole; };
  });
  return () => { for (const mend of mends) mend(); };
}

const millimetres = (metres: number): string => (metres * 1000).toFixed(0);

/** `said`'s skin read for holes, each one a problem. */
export function holesSaid(said: string, head: Node, problems: string[]): string {
  const holes = holesIn(head);
  for (const { fineness, at, across } of holes) {
    problems.push(`${said}: a hole ${millimetres(across)} mm across in his skin (${fineness}), `
      + `at ${at.toArray().map(millimetres).join(', ')} mm`);
  }
  const many = `${holes.length || 'no'} hole${holes.length === 1 ? '' : 's'}`;
  return `${said}'s skin: ${many} in ${skinsOf(head).length} finenesses`;
}
