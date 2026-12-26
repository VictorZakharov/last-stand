// What of a house's room stands through something else, and what stands before a window's glass (`lab roomfaults`;
// from Kenneth's play of the library, #1796: the telescope through a window, curtains through the wall and the beam,
// the map over a doorway's edge). Each named piece's edges are met with everything else's surfaces, and theirs with
// its: only what goes on past a surface on both its sides is through it, so a thing that rests on another isn't.

/** how far a piece goes on past a surface on either side of it before it's through it (m) */
const THROUGH = 0.012;
/** the side of the cells the edges are looked for in (m) */
const CELL = 0.12;
/** how far off its glass a window is kept clear, and from where: past its stones, its bars and its sill (m) */
const BEFORE = { from: 0.14, to: 0.6 };
/** how thick a pane lying along a wall may be (m): a slanted slit's, up the stair's tower, is boxed thicker */
const FLAT = 0.12;
/** the glass's points looked from, along and up it, and the share of them that may be covered */
const PANE = { across: 7, up: 11 };
const COVERED = 0.08;

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (a, way, by) => [a[0] + way[0] * by, a[1] + way[1] * by, a[2] + way[2] * by];
const cornersOf = ({ corners: c }) => [c.slice(0, 3), c.slice(3, 6), c.slice(6, 9)];
const leastOf = (points) => [0, 1, 2].map((k) => Math.min(...points.map((point) => point[k])));
const mostOf = (points) => [0, 1, 2].map((k) => Math.max(...points.map((point) => point[k])));

/** The box round some triangles. */
function boxOf(triangles) {
  const box = { low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity] };
  for (const { corners } of triangles) {
    corners.forEach((value, at) => {
      box.low[at % 3] = Math.min(box.low[at % 3], value);
      box.high[at % 3] = Math.max(box.high[at % 3], value);
    });
  }
  return box;
}

/** Whether a triangle comes within `room` of a box. */
function near({ corners: c }, { low, high }, room = 0.02) {
  return [0, 1, 2].every((k) => Math.max(c[k], c[k + 3], c[k + 6]) > low[k] - room
    && Math.min(c[k], c[k + 3], c[k + 6]) < high[k] + room);
}

/** Every edge of some triangles once, by the cells it goes through. */
class Edges {
  constructor(triangles) {
    this.cells = new Map();
    const met = new Set();
    for (const triangle of triangles) {
      const corners = cornersOf(triangle);
      corners.forEach((from, k) => {
        const to = corners[(k + 1) % 3];
        const key = [from, to].map((point) => point.map((value) => Math.round(value * 2000)).join()).sort().join('|');
        if (met.has(key)) return;
        met.add(key);
        this.over(leastOf([from, to]), mostOf([from, to]), (cell) => {
          if (!this.cells.has(cell)) this.cells.set(cell, []);
          this.cells.get(cell).push([from, to]);
        });
      });
    }
  }

  /** Calls `visit` with each cell of a box, till it says something. */
  over(low, high, visit) {
    const [from, to] = [low, high].map((point) => point.map((value) => Math.floor(value / CELL)));
    for (let x = from[0]; x <= to[0]; x++) {
      for (let y = from[1]; y <= to[1]; y++) {
        for (let z = from[2]; z <= to[2]; z++) {
          const said = visit(`${x},${y},${z}`);
          if (said) return said;
        }
      }
    }
    return null;
  }

  /** Where an edge goes through the triangle of `corners`, or nothing. */
  through(corners) {
    return this.over(leastOf(corners), mostOf(corners), (cell) => {
      for (const [from, to] of this.cells.get(cell) ?? []) {
        const met = crossing(from, to, corners);
        if (met) return met;
      }
      return null;
    });
  }
}

/** Where the line from `from` to `to` crosses a triangle, or null. */
function crossing(from, to, [a, b, c]) {
  const way = minus(to, from), one = minus(b, a), two = minus(c, a), across = cross(way, two), det = dot(one, across);
  if (Math.abs(det) < 1e-14) return null;
  const off = minus(from, a), u = dot(off, across) / det;
  if (u < 0 || u > 1) return null;
  const q = cross(off, one), v = dot(way, q) / det;
  if (v < 0 || u + v > 1) return null;
  const t = dot(two, q) / det;
  return t >= 0 && t <= 1 ? along(from, way, t) : null;
}

/** Where edges go on past a triangle on both its sides by `THROUGH`, or null. */
function wentThrough(edges, triangle) {
  const corners = cornersOf(triangle), normal = cross(minus(corners[1], corners[0]), minus(corners[2], corners[0]));
  const size = Math.hypot(...normal);
  if (size < 1e-10) return null;
  const way = normal.map((value) => value / size);
  const [front, back] = [THROUGH, -THROUGH].map((by) => corners.map((corner) => along(corner, way, by)));
  return edges.through(front) && edges.through(back);
}

/** Each of `pieces` (names) that's through something else, once a thing it's through: which, what, where. */
export function throughs(triangles, pieces) {
  const found = [];
  for (const piece of pieces) {
    const own = triangles.filter(({ over }) => over.includes(piece));
    if (!own.length) {
      found.push({ piece, look: null });
      continue;
    }
    const box = boxOf(own);
    const others = triangles.filter((triangle) => !triangle.over.includes(piece) && near(triangle, box));
    const ownEdges = new Edges(own), met = new Map();
    const say = (look, at) => {
      if (at && !met.has(look)) met.set(look, { piece, look, at });
    };
    for (const other of others) if (!met.has(other.look)) say(other.look, wentThrough(ownEdges, other));
    // (and what's thinner than its faces, a rod through a cloth: the others' edges through it, a look at a time)
    for (const [look, group] of Map.groupBy(others, (other) => other.look)) {
      if (met.has(look)) continue;
      const edges = new Edges(group), reach = boxOf(group);
      for (const mine of own) {
        if (met.has(look)) break;
        if (near(mine, reach)) say(look, wentThrough(edges, mine));
      }
    }
    found.push(...met.values());
  }
  return found;
}

/** The panes of the windows in the room's four walls, by their boxes. */
function panesOf(triangles) {
  return [...Map.groupBy(triangles.filter(({ look }) => look.startsWith('room glass')), ({ mesh }) => mesh).values()]
    .map(boxOf)
    .filter(({ low, high }) => Math.min(high[0] - low[0], high[2] - low[2]) < FLAT);
}

/** Each window with more than `COVERED` of its glass behind something, seen square on from the room: where it is, how
 *  much, and behind what. Its curtains (`beside`, a name) may hang before its edges. */
export function covered(triangles, beside) {
  const others = triangles.filter(({ look, over }) => !look.startsWith('room glass') && !over.includes(beside));
  return panesOf(triangles).flatMap((pane) => {
    const size = minus(pane.high, pane.low), flat = size[0] < size[2] ? 0 : 2, wide = 2 - flat;
    const middle = pane.low.map((value, k) => value + size[k] / 2), inward = middle[flat] > 0 ? -1 : 1;
    const whole = { low: [...pane.low], high: [...pane.high] };
    whole[inward > 0 ? 'high' : 'low'][flat] += inward * BEFORE.to;
    const before = others.filter((other) => near(other, whole))
      .map((other) => ({ ...other, points: cornersOf(other) }));
    const behind = new Map();
    let looked = 0;
    for (let i = 0; i < PANE.across; i++) {
      for (let j = 0; j < PANE.up; j++) {
        // (a pointed window's upper corners are wall, not glass: its points are drawn in with its height)
        const up = (j + 0.5) / PANE.up, lean = up > 0.6 ? 1 - (up - 0.6) * 2 : 1;
        const from = [0, 0, 0];
        from[wide] = middle[wide] + ((i + 0.5) / PANE.across - 0.5) * size[wide] * lean;
        from[1] = pane.low[1] + up * size[1];
        from[flat] = middle[flat] + inward * BEFORE.from;
        const to = [...from];
        to[flat] = middle[flat] + inward * BEFORE.to;
        looked++;
        const met = before.find(({ points }) => crossing(from, to, points));
        if (met) behind.set(met.look, (behind.get(met.look) ?? 0) + 1);
      }
    }
    const share = [...behind.values()].reduce((sum, count) => sum + count, 0) / looked;
    return share > COVERED ? [{ at: middle, share, behind: [...behind.keys()] }] : [];
  });
}
