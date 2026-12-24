// What the Ember & Oak's upstairs doors would meet between shut and as they stand open: `lab roomsketch tavern --doors`.
// From play, Kenneth's: "door goes through lantern". Read from the room's triangles, so a lantern, a picture, a coat
// or a washstand set in a door's way is found whatever built it.

/** a door's leaf: how far out from its pins it's read, from where its hinges' irons end to its free edge (m) */
const LEAF = { from: 0.12, to: 1.25 };
/** the heights over the floor it's read between: over the boards and the rugs, under the doorway's head (m) */
const HEIGHTS = { low: 0.05, high: 1.95 };
/** how near its line shut isn't read (m): its frame, and what hangs on the partition past it */
const SHUT_CLEAR = 0.08;
/** what the leaf itself is called, its number after it (src/world/tavernLoft.ts) */
const LEAF_NAME = 'tavern door';
/** how far apart a triangle's points are read (m) */
const STEP = 0.03;
/** a door's pins, out from its partition's middle and from its doorway's (m), and how far open one is that doesn't
 *  say (rad) */
const PINS = { out: 0.084, aside: 0.63 };
const OPEN = 2.94;

/** Points over a triangle, no further apart than `STEP`. */
function pointsOn(corners) {
  const [a, b, c] = [0, 3, 6].map((at) => corners.slice(at, at + 3));
  const longest = Math.max(...[[a, b], [b, c], [c, a]].map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])));
  const rows = Math.max(1, Math.ceil(longest / STEP));
  const points = [];
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= rows - i; j++) {
      const [u, v] = [i / rows, j / rows];
      points.push([0, 1, 2].map((axis) => a[axis] + (b[axis] - a[axis]) * u + (c[axis] - a[axis]) * v));
    }
  }
  return points;
}

/** The lodgers' doors of `house`: each its pins (x, z), the way into its room, its hinge's side and how far it opens. */
export function doorsOf(house) {
  const { corridor, rooms } = house.loft;
  return rooms.map(({ side, door, hinge, open }, index) => {
    const into = side === 'back' ? -1 : 1;
    const hung = hinge ?? (index === 0 ? -1 : 1);
    return { number: index + 1, x: door + hung * PINS.aside, z: corridor[side] + into * PINS.out, into, hung, open: open ?? OPEN };
  });
}

/** Whether a point lies in what a door sweeps: past its line shut, to its line open. */
function swept([x, , z], door) {
  const along = (door.x - x) * door.hung;
  const inward = (z - door.z) * door.into;
  const out = Math.hypot(along, inward);
  if (out < LEAF.from || out > LEAF.to) return false;
  const angle = Math.atan2(inward, along);
  return angle > SHUT_CLEAR / out && angle < door.open;
}

/** What stands in each door's way over the floor at `top`, a line a door, from the room's `triangles`. */
export function doorSweeps(house, top, triangles) {
  return doorsOf(house).flatMap((door) => {
    const met = new Map();
    for (const { corners, called } of triangles) {
      if (called.startsWith(LEAF_NAME)) continue;
      const heights = [corners[1], corners[4], corners[7]].map((y) => y - top);
      if (Math.max(...heights) < HEIGHTS.low || Math.min(...heights) > HEIGHTS.high) continue;
      const reach = LEAF.to + STEP;
      if (Math.min(corners[0], corners[3], corners[6]) > door.x + reach) continue;
      if (Math.max(corners[0], corners[3], corners[6]) < door.x - reach) continue;
      if (Math.min(corners[2], corners[5], corners[8]) > door.z + reach) continue;
      if (Math.max(corners[2], corners[5], corners[8]) < door.z - reach) continue;
      const hit = pointsOn(corners).find((point) => {
        const height = point[1] - top;
        return height > HEIGHTS.low && height < HEIGHTS.high && swept(point, door);
      });
      if (hit && !met.has(called)) met.set(called, hit);
    }
    return [...met].map(([called, at]) =>
      `door ${door.number} would swing into ${called || 'something'} at (${at.map((part) => part.toFixed(2)).join(', ')})`);
  });
}
