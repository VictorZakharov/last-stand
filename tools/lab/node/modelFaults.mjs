// What's wrong with a finished model, read from its triangles alone: a part that touches nothing standing on the
// floor, and two surfaces in one plane, which flicker as the view moves. A model merged into a few meshes still tells
// its parts apart: a part is the triangles that share corners. (`src/world/propFaults.ts` reads a prop's rows instead,
// for one that's a list of parts.)

/** the side of a cell the surfaces are laid in (m): two parts in one cell, or in two that touch, are held together */
const CELL = 0.004;
/** how high off the floor a part may start and still stand on it (m) */
const ON_FLOOR = 0.004;
/** corners this near are one (m) */
const WELD = 0.00002;
/** two surfaces nearer than this in one plane flicker (m) */
const ONE_PLANE = 0.00015;
/** the least area two surfaces share to count (m²: a square of 6 mm) */
const SHARED = 0.000036;
/** how near one way two surfaces look to lie in one plane (the cosine between them) */
const SAME_WAY = 0.99999;

/**
 * @typedef {object} Triangle
 * @property {number[]} corners nine numbers, its three corners
 * @property {string} look what it's painted with
 */

/** A union-find over `size` things. */
function sets(size) {
  const parent = Int32Array.from({ length: size }, (_, index) => index);
  const find = (index) => {
    let root = index;
    while (parent[root] !== root) root = parent[root];
    while (parent[index] !== root) [index, parent[index]] = [parent[index], root];
    return root;
  };
  return { find, join: (one, two) => { parent[find(one)] = find(two); } };
}

/** Each triangle's part: those that share corners. */
export function partsOfTriangles(triangles) {
  const groups = sets(triangles.length);
  const owner = new Map();
  triangles.forEach(({ corners }, index) => {
    for (let at = 0; at < 9; at += 3) {
      const key = `${Math.round(corners[at] / WELD)},${Math.round(corners[at + 1] / WELD)},` +
        `${Math.round(corners[at + 2] / WELD)}`;
      if (owner.has(key)) groups.join(index, owner.get(key));
      else owner.set(key, index);
    }
  });
  return triangles.map((_, index) => groups.find(index));
}

const cellKey = (x, y, z) => (x + 4096) * 67108864 + (y + 4096) * 8192 + (z + 4096);

/** Numbers kept by a cell's key, in flat arrays: a Map of a million cells took most of a design's time. */
class Cells {
  constructor() {
    this.size = 0;
    this.make(1 << 18);
  }

  make(room) {
    this.mask = room - 1;
    this.shift = 32 - Math.log2(room);
    this.keys = new Float64Array(room).fill(-1);
    this.values = new Int32Array(room);
  }

  slot(key) {
    // (the product's high bits: its low ones put cells in a row beside each other, and each search walked them all)
    let at = Math.imul((key % 4294967296) ^ Math.imul(key / 67108864, 0x85ebca6b), 0x9e3779b1) >>> this.shift;
    while (this.keys[at] !== -1 && this.keys[at] !== key) at = at + 1 & this.mask;
    return at;
  }

  /** What's kept at `key`, or -1. */
  get(key) {
    const at = this.slot(key);
    return this.keys[at] === -1 ? -1 : this.values[at];
  }

  set(key, value) {
    const at = this.slot(key);
    if (this.keys[at] === -1) this.size++;
    this.keys[at] = key;
    this.values[at] = value;
    if (this.size * 2 > this.mask) this.grow();
  }

  grow() {
    const { keys, values } = this;
    this.make(keys.length * 2);
    keys.forEach((key, at) => {
      if (key === -1) return;
      const slot = this.slot(key);
      this.keys[slot] = key;
      this.values[slot] = values[at];
    });
  }

  each(visit) {
    this.keys.forEach((key, at) => { if (key !== -1) visit(key, this.values[at]); });
  }
}

/** The 13 cells round one that, with their opposites, are all it touches. */
const HALF_ROUND = [];
for (let x = -1; x <= 1; x++) {
  for (let y = -1; y <= 1; y++) {
    for (let z = -1; z <= 1; z++) {
      if (x > 0 || (x === 0 && (y > 0 || (y === 0 && z > 0)))) HALF_ROUND.push([x, y, z]);
    }
  }
}

/** Calls `visit` with points all over a triangle, none further than a cell from the next: rows across it, from the
 *  corner opposite its shortest side, so a long thin one takes few. */
function overTriangle(c, visit) {
  const sides = [0, 3, 6].map((at) => {
    const one = (at + 3) % 9, two = (at + 6) % 9;
    return Math.hypot(c[one] - c[two], c[one + 1] - c[two + 1], c[one + 2] - c[two + 2]);
  });
  const shortest = Math.min(...sides), a = sides.indexOf(shortest) * 3, b = (a + 3) % 9, d = (a + 6) % 9;
  const rows = Math.max(1, Math.ceil(Math.max(...sides) / (CELL * 0.7)));
  for (let row = 0; row <= rows; row++) {
    const down = row / rows, points = Math.max(1, Math.ceil(shortest * down / (CELL * 0.7)));
    for (let point = 0; point <= points; point++) {
      const v = down * point / points, u = down - v, w = 1 - down;
      visit(c[a] * w + c[b] * u + c[d] * v, c[a + 1] * w + c[b + 1] * u + c[d + 1] * v,
        c[a + 2] * w + c[b + 2] * u + c[d + 2] * v);
    }
  }
}

/** The box round some triangles, and what they're painted with. */
function describe(triangles) {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (const { corners } of triangles) {
    corners.forEach((value, at) => {
      low[at % 3] = Math.min(low[at % 3], value);
      high[at % 3] = Math.max(high[at % 3], value);
    });
  }
  return {
    low,
    high,
    of: triangles,
    looks: [...new Set(triangles.map(triangle => triangle.look))],
    triangles: triangles.length,
  };
}

/** how far a loose part's gap is looked for (m), and the side of the cells it's looked for in */
const GAP_TO = 0.1;
const GAP_CELL = 0.02;

/** The least distance from `p` to a triangle. */
function toTriangle(p, c) {
  const ab = [c[3] - c[0], c[4] - c[1], c[5] - c[2]], ac = [c[6] - c[0], c[7] - c[1], c[8] - c[2]];
  const dot = (one, two) => one[0] * two[0] + one[1] * two[1] + one[2] * two[2];
  const off = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
  const aa = dot(ab, ab), bb = dot(ac, ac), cross = dot(ab, ac), da = dot(ab, off), db = dot(ac, off);
  const whole = aa * bb - cross * cross;
  const u = (bb * da - cross * db) / whole, v = (aa * db - cross * da) / whole;
  if (whole > 1e-18 && u >= 0 && v >= 0 && u + v <= 1) {
    return Math.hypot(...off.map((value, k) => value - ab[k] * u - ac[k] * v));
  }
  const toEdge = (from, along) => {
    const start = [p[0] - from[0], p[1] - from[1], p[2] - from[2]];
    const share = Math.min(1, Math.max(0, dot(start, along) / (dot(along, along) || 1)));
    return Math.hypot(...start.map((value, k) => value - along[k] * share));
  };
  const bc = [c[6] - c[3], c[7] - c[4], c[8] - c[5]];
  return Math.min(toEdge(c, ab), toEdge(c, ac), toEdge(c.slice(3, 6), bc));
}

/** How far each loose group of triangles is from everything else (m), `GAP_TO` where nothing is nearer. */
function gapsOf(groups, triangles) {
  const cells = new Map();
  const cellsRound = (c, reach, visit) => {
    const range = [0, 1, 2].map((k) => [Math.min(c[k], c[3 + k], c[6 + k]), Math.max(c[k], c[3 + k], c[6 + k])]
      .map((value, end) => Math.floor((value + (end ? reach : -reach)) / GAP_CELL)));
    for (let x = range[0][0]; x <= range[0][1]; x++) {
      for (let y = range[1][0]; y <= range[1][1]; y++) {
        for (let z = range[2][0]; z <= range[2][1]; z++) visit(cellKey(x, y, z));
      }
    }
  };
  for (const triangle of triangles) {
    cellsRound(triangle.corners, 0, (key) => {
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(triangle);
    });
  }
  return groups.map((group) => {
    const own = new Set(group);
    for (const reach of [0.01, 0.03, GAP_TO]) {
      let gap = Infinity;
      for (const { corners } of group) {
        const near = new Set();
        cellsRound(corners, reach, key =>
          cells.get(key)?.forEach(other => {
            if (!own.has(other)) near.add(other);
          })
        );
        for (const other of near) {
          for (let at = 0; at < 9; at += 3) {
            gap = Math.min(gap, toTriangle(corners.slice(at, at + 3), other.corners),
              toTriangle(other.corners.slice(at, at + 3), corners));
          }
        }
      }
      if (gap <= reach) return gap;
    }
    return GAP_TO;
  });
}

/** how many of a loose part's triangles are looked at before it's taken as hidden */
const LOOKED_AT = 40;

/** Whether any of a part can be seen past everything else. */
function shows(group, nearby) {
  const step = Math.max(1, Math.floor(group.length / LOOKED_AT));
  return group.some(({ corners: c }, index) => {
    if (index % step) return false;
    const normal = normalOf(c), length = Math.hypot(...normal);
    if (length < 1e-10) return false;
    const middle = [0, 1, 2].map((k) => (c[k] + c[k + 3] + c[k + 6]) / 3);
    return inSight(middle, normal.map((value) => value / length), nearby);
  });
}

/** The parts, joined where they touch, that nothing holds up: each its box, its looks, its triangles' count and how
 *  far it is from the nearest other part (`gap`). */
export function floating(triangles) {
  const parts = partsOfTriangles(triangles);
  const held = sets(triangles.length + 1);
  const floor = triangles.length;
  const cells = new Cells();
  triangles.forEach(({ corners }, index) => {
    const part = parts[index];
    if (Math.min(corners[1], corners[4], corners[7]) <= ON_FLOOR) held.join(part, floor);
    overTriangle(corners, (x, y, z) => {
      const key = cellKey(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL));
      const other = cells.get(key);
      if (other === -1) cells.set(key, part);
      else if (other !== part) held.join(other, part);
    });
  });
  cells.each((key, part) => {
    for (const [x, y, z] of HALF_ROUND) {
      const other = cells.get(key + x * 67108864 + y * 8192 + z);
      if (other !== -1 && other !== part) held.join(other, part);
    }
  });
  const loose = new Map();
  parts.forEach((part, index) => {
    const root = held.find(part);
    if (root === held.find(floor)) return;
    if (!loose.has(root)) loose.set(root, []);
    loose.get(root).push(triangles[index]);
  });
  // (what nobody can see is no fault: a bed's seam inside its mattress)
  const nearby = loose.size ? new Nearby(triangles) : null;
  const groups = [...loose.values()].filter((group) => shows(group, nearby));
  const gaps = gapsOf(groups, triangles);
  return groups.map((group, index) => ({ ...describe(group), gap: gaps[index] }));
}

/** A triangle's normal, its length twice its area. */
function normalOf(c) {
  const ux = c[3] - c[0], uy = c[4] - c[1], uz = c[5] - c[2];
  const vx = c[6] - c[0], vy = c[7] - c[1], vz = c[8] - c[2];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}

/** A triangle's corners laid flat along the two axes other than `axis`, wound one way. */
function flat(c, axis) {
  const [a, b] = [0, 1, 2].filter((k) => k !== axis);
  const points = [[c[a], c[b]], [c[3 + a], c[3 + b]], [c[6 + a], c[6 + b]]];
  return areaOf(points) < 0 ? points.reverse() : points;
}

function areaOf(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i], [nextX, nextY] = points[(i + 1) % points.length];
    sum += x * nextY - nextX * y;
  }
  return sum / 2;
}

/** The part of flat shape `one` inside `two`, both wound one way. */
function overlap(one, two) {
  let shape = one;
  for (let i = 0; i < two.length && shape.length; i++) {
    const [ax, ay] = two[i], [bx, by] = two[(i + 1) % two.length];
    const side = ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    const kept = [];
    shape.forEach((point, at) => {
      const next = shape[(at + 1) % shape.length];
      const here = side(point), there = side(next);
      if (here >= 0) kept.push(point);
      if ((here >= 0) !== (there >= 0)) {
        const share = here / (here - there);
        kept.push([point[0] + (next[0] - point[0]) * share, point[1] + (next[1] - point[1]) * share]);
      }
    });
    shape = kept;
  }
  return shape;
}

/** Whether a line from `from` along `way` meets a triangle within `far`. */
function meets(from, way, far, c) {
  const e1 = [c[3] - c[0], c[4] - c[1], c[5] - c[2]], e2 = [c[6] - c[0], c[7] - c[1], c[8] - c[2]];
  const p = [way[1] * e2[2] - way[2] * e2[1], way[2] * e2[0] - way[0] * e2[2], way[0] * e2[1] - way[1] * e2[0]];
  const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
  if (Math.abs(det) < 1e-14) return false;
  const s = [from[0] - c[0], from[1] - c[1], from[2] - c[2]];
  const u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det;
  if (u < 0 || u > 1) return false;
  const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
  const v = (way[0] * q[0] + way[1] * q[1] + way[2] * q[2]) / det;
  if (v < 0 || u + v > 1) return false;
  const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
  return t > 0 && t < far;
}

/** how far off a surface is looked at from (m), and the side of the cells what's in the way is looked for in */
const SIGHT = 0.5;
const SIGHT_CELL = 0.25;

/** The triangles by the cells their boxes lie in: a line of sight asks those near it alone. Asking every one, a room's
 *  200 thousand held each patch for a second. */
class Nearby {
  constructor(triangles) {
    this.cells = new Map();
    triangles.forEach(({ corners }) => {
      const box = boxOf(corners);
      this.over(box.slice(0, 3), box.slice(3), (key) => {
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push(corners);
      });
    });
  }

  /** Calls `visit` with the key of every cell the box from `low` to `high` lies in, till it says true. */
  over(low, high, visit) {
    const from = low.map((value) => Math.floor(value / SIGHT_CELL));
    const to = high.map((value) => Math.floor(value / SIGHT_CELL));
    for (let x = from[0]; x <= to[0]; x++) {
      for (let y = from[1]; y <= to[1]; y++) {
        for (let z = from[2]; z <= to[2]; z++) if (visit(cellKey(x, y, z))) return true;
      }
    }
    return false;
  }

  /** Whether anything stands within `SIGHT` of `from` along `way` (unit times its lean). */
  blocks(from, way) {
    const end = from.map((value, k) => value + way[k] * SIGHT);
    const low = from.map((value, k) => Math.min(value, end[k]));
    const high = from.map((value, k) => Math.max(value, end[k]));
    return this.over(low, high, (key) => this.cells.get(key)?.some((corners) => meets(from, way, SIGHT, corners)));
  }
}

/** Ways looked from a surface, leaning off its normal: seen along any of them, it's in sight. */
const LEANS = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]];

/** Whether the middle of a shared patch can be seen from half a metre off, past what's `nearby`. */
function inSight(middle, normal, nearby) {
  const side = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const a = [
    normal[1] * side[2] - normal[2] * side[1],
    normal[2] * side[0] - normal[0] * side[2],
    normal[0] * side[1] - normal[1] * side[0],
  ];
  const b = [
    normal[1] * a[2] - normal[2] * a[1],
    normal[2] * a[0] - normal[0] * a[2],
    normal[0] * a[1] - normal[1] * a[0],
  ];
  const from = middle.map((value, k) => value + normal[k] * 0.0005);
  return LEANS.some(([u, v]) => {
    const way = normal.map((value, k) => value + a[k] * u + b[k] * v);
    return !nearby.blocks(from, way);
  });
}

/** how many places of a pair's shared surface are looked at from outside before it's taken as hidden */
const SIGHTS = 12;

/** The box round a triangle: its least x, y, z, then its most. */
const boxOf = (c) => [0, 1, 2].map((k) => Math.min(c[k], c[3 + k], c[6 + k]))
  .concat([0, 1, 2].map((k) => Math.max(c[k], c[3 + k], c[6 + k])));

/** Whether two boxes are clear of each other. */
const apart = (one, two) => [0, 1, 2].some((k) => one[k] > two[k + 3] + ONE_PLANE || two[k] > one[k + 3] + ONE_PLANE);

/** The pairs of parts with surfaces in one plane, in sight and painted unlike: where, how much they share, and both
 *  looks. With `alike`, those of one look too (`unlike` false): two pieces of one stone, each with its picture laid
 *  from its own corner, flicker as well; but never two faces of one material that is a plain colour (`plain`). */
export function flickering(triangles, { alike = false } = {}) {
  const parts = partsOfTriangles(triangles);
  const nearby = new Nearby(triangles);
  const planes = new Map();
  triangles.forEach(({ corners }, index) => {
    const normal = normalOf(corners), length = Math.hypot(...normal);
    if (length < 1e-7) return;
    const unit = normal.map((value) => value / length);
    const at = unit[0] * corners[0] + unit[1] * corners[1] + unit[2] * corners[2];
    const way = unit.map((value) => Math.round(value * 50)).join(',');
    const step = Math.floor(at / 0.001);
    for (const key of [`${way}|${step}`, `${way}|${step + 1}`]) {
      if (!planes.has(key)) planes.set(key, []);
      planes.get(key).push({ index, unit, at, part: parts[index], look: triangles[index].look, box: boxOf(corners) });
    }
  });
  const found = new Map();
  for (const faces of planes.values()) {
    for (let i = 0; i < faces.length; i++) {
      for (let k = i + 1; k < faces.length; k++) {
        const one = faces[i], two = faces[k];
        if (one.part === two.part || (!alike && one.look === two.look) || apart(one.box, two.box)) continue;
        const first = triangles[one.index], second = triangles[two.index];
        if (first.plain && second.plain && first.material === second.material) continue;
        if (one.unit[0] * two.unit[0] + one.unit[1] * two.unit[1] + one.unit[2] * two.unit[2] < SAME_WAY) continue;
        const sizes = one.unit.map(Math.abs), axis = sizes.indexOf(Math.max(...sizes));
        const shape = overlap(flat(first.corners, axis), flat(second.corners, axis));
        const area = shape.length > 2 ? Math.abs(areaOf(shape)) / sizes[axis] : 0;
        if (area < 1e-8) continue;
        const pair = [parts[one.index], parts[two.index]].sort((a, b) => a - b).join(':');
        const patch = found.get(pair) ?? { area: 0, seen: false, tried: 0, unlike: first.look !== second.look,
          looks: [first.look, second.look], at: null, faces: one.unit };
        const [a, b] = [0, 1, 2].filter((axisAt) => axisAt !== axis);
        const middle = [0, 0, 0];
        middle[a] = shape.reduce((sum, point) => sum + point[0], 0) / shape.length;
        middle[b] = shape.reduce((sum, point) => sum + point[1], 0) / shape.length;
        middle[axis] = (one.at - one.unit[a] * middle[a] - one.unit[b] * middle[b]) / one.unit[axis];
        // (how far apart they lie is read where they overlap: by their planes' distances from the origin, two faces a
        // hair apart in their lean, 7 m out, met there and stood 15 mm from each other)
        const gap = Math.abs(two.unit[0] * middle[0] + two.unit[1] * middle[1] + two.unit[2] * middle[2] - two.at);
        if (gap > ONE_PLANE) continue;
        if (one.unit[1] < -0.9 && middle[1] < ON_FLOOR) continue;
        // (looked at till it's seen, a few places a pair: each asks every triangle)
        if (!patch.seen && patch.tried < SIGHTS) {
          patch.tried++;
          patch.seen = inSight(middle, one.unit, nearby);
          if (patch.seen) patch.at = middle;
        }
        // (each pair of triangles is met twice, once a step of its plane)
        patch.area += area / 2;
        found.set(pair, patch);
      }
    }
  }
  return [...found.values()].filter((patch) => patch.seen && patch.area > SHARED);
}
