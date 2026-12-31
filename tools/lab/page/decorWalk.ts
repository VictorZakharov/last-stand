// `lab decor`'s walks: every place a hero stands to buy a curio in Odo's shop, and the records' round table, reached on
// foot from the room's door (`walkable.ts`), each one's way pictured from above as a line of markers on the floor. From
// play, Kenneth's: "the hero can't get round the right back table to reach the item behind it" (the plinth behind the
// east stand, which stood clear of every obstacle and was walled off by them). `--canary` rings a place round with
// posts, clear of the place itself, which must be read as walled off.
import { LitMaterial, Mesh, Node, Vec3, shapes } from './sceneApi.ts';
import type { Lab } from './lab';
import { HOUSES, type RoomId } from '../../../src/data/houses';
import type { Obstacle } from '../../../src/types';
import { walkFromDoor, type Walked } from './walkable';
import { shot } from './decorShots';
import type { Findings } from './decorStand';
import { builtRoom } from './roomFrame';

/** a place to reach: its name and where the hero stands (the room's frame) */
export interface Place {
  name: string;
  at: readonly [number, number];
}

/** the canary's ring of posts round a place: their count, the ring's radius and each post's (m) */
const RING = { posts: 14, radius: 0.6, post: 0.14 };
/** a marker every so many cells of a way, and its size (m) */
const MARKER = { every: 6, radius: 0.05 };
/** the picture from above: how high over the room's middle, and its field of view */
const ABOVE = { high: 9.5, fov: 55 };

/** Posts in a ring round (x, z), close enough that no hero passes between them. */
function ringOf(x: number, z: number): Obstacle[] {
  const posts: Obstacle[] = [];
  for (let k = 0; k < RING.posts; k++) {
    const angle = k * Math.PI * 2 / RING.posts;
    posts.push({ x: x + Math.sin(angle) * RING.radius, z: z + Math.cos(angle) * RING.radius, r: RING.post, h: 1 });
  }
  return posts;
}

/** The room's floor filled from its door, with the canary's ring round `ringed` if given. */
function walkedIn(room: RoomId, ringed: Place | null): Walked {
  const obstacles = builtRoom(room).obstacles;
  const planted = ringed ? ringOf(ringed.at[0], ringed.at[1]) : [];
  return walkFromDoor(HOUSES[room].half, [...obstacles, ...planted]);
}

/** Markers along each way, in the room's group: a dot every `MARKER.every` cells, coloured by the place's index. */
function markersOf(group: Node, ways: readonly [number, number][][]): Node {
  const markers = new Node();
  markers.name = 'lab walks';
  ways.forEach((way, i) => {
    const colour = [0xff2050, 0x20ff60, 0x2080ff, 0xffe020, 0xff40ff, 0x20ffff][i % 6];
    const material = new LitMaterial({ color: colour, emissive: colour, emissiveIntensity: 1.5 });
    const dot = shapes.sphere(MARKER.radius, 8, 6);
    way.forEach(([x, z], k) => {
      if (k % MARKER.every && k !== way.length - 1) return;
      const mesh = new Mesh(dot, material);
      mesh.position.set(x, 0.06, z);
      markers.add(mesh);
    });
  });
  group.add(markers);
  return markers;
}

/** Each of `places` in `room` read as reached from the door or walled off, then pictured from above with its way (or
 *  every way, with `label`). `canary` rings the first place round. */
export function placesReached(lab: Lab, f: Findings, room: RoomId, places: readonly Place[], canary: boolean,
  label: string): void {
  const walked = walkedIn(room, canary ? places[0] : null);
  const cut = places.filter(place => !walked.reaches(place.at[0], place.at[1]));
  const lengths = places.map(place => walked.wayTo(place.at[0], place.at[1])?.length ?? 0);
  f.lines.push(
    `${HOUSES[room].name}: ${places.length - cut.length} of ${places.length} buying places reached on foot ` +
      `from the door (${(walked.share * 100).toFixed(0)}% of the open floor reached; longest way ` +
      `${(Math.max(...lengths) * 0.05).toFixed(1)} m in cells)`
  );
  if (cut.length)
    f.problems.push(`walled off from the door in ${HOUSES[room].name}: ${cut.map(p => p.name).join(', ')}`);
  if (canary) return;
  const ways = places.flatMap((place) => {
    const way = walked.wayTo(place.at[0], place.at[1]);
    return way ? [way] : [];
  });
  const group = builtRoom(room).group;
  const markers = markersOf(group, ways);
  try {
    group.updateMatrixWorld(true);
    const middle = group.localToWorld(new Vec3(0, 0, 0));
    f.moments.push(
      shot(lab, label, [`${HOUSES[room].name}: the way from the door to each buying place, a dot a 30 cm`], {
        'from above': { at: middle, from: new Vec3(0, 1, 0.08), distance: ABOVE.high, fov: ABOVE.fov },
      })
    );
  } finally {
    group.remove(markers);
  }
}

/** Whether the walks' canary was caught. */
export function walkCanaries(f: Findings): Record<string, boolean> {
  return { 'a buying place walled off': f.problems.some((p) => p.startsWith('walled off from the door')) };
}
