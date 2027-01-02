// Check what stands out through each thing hung on the Ember & Oak's walls with `lab roomsketch tavern --hung`: a
// picture, a shelf, a board of pegs, a lantern. Read from the room as its builder leaves it, before its parts are
// merged, so each thing hung is still one of its own (`HUNG`, src/world/tavernPictures.ts): looked at straight on from
// the room, nothing of the wall's (a post, a rail, a curtain) may stand before any of it. What it's nailed to lies
// behind it, and a cloak hangs over the wall's rail.
// From Victor's review, 1 Jan 2027: a post of the wall ran down through the painting of a ship.

/** a cell of the view of a thing hung (m), and how many of them may be covered before it's said */
const CELL = 0.01;
const COVERED = 4;
/** how far before it a thing covers it (m), and how far out past its own front what stands in the room begins */
const BEFORE = 0.002;
const IN_ROOM = 0.06;
/** the least things hung there, or nothing was read */
const LEAST = 25;
/** what's set on a shelf */
const STANDS_ON = /^pot /;

/** `triangles` in the frame of the wall `thing` hangs on: along it, up it, out of it. */
function onWall(triangles, thing, api) {
  const into = thing.matrixWorld.clone().invert();
  const point = new api.Vec3();
  return triangles.map(({ corners, called }) => ({
    called,
    corners: [0, 3, 6].flatMap((at) => point.fromArray(corners, at).applyMatrix4(into).toArray()),
  }));
}

/** Each cell of the wall the triangle `c` is seen in, straight on, with how far out it stands there. */
function seenIn(c, box, visit) {
  const area = (c[3] - c[0]) * (c[7] - c[1]) - (c[4] - c[1]) * (c[6] - c[0]);
  if (Math.abs(area) < 1e-9) return;
  const range = (axis) => {
    const along = [c[axis], c[axis + 3], c[axis + 6]];
    return [Math.ceil(Math.max(Math.min(...along), box.low[axis]) / CELL - 0.5),
      Math.floor(Math.min(Math.max(...along), box.high[axis]) / CELL - 0.5)];
  };
  const [left, right] = range(0);
  const [low, high] = range(1);
  for (let j = low; j <= high; j++) {
    for (let i = left; i <= right; i++) {
      const [x, y] = [(i + 0.5) * CELL, (j + 0.5) * CELL];
      const b = ((x - c[0]) * (c[7] - c[1]) - (y - c[1]) * (c[6] - c[0])) / area;
      const d = ((c[3] - c[0]) * (y - c[1]) - (c[4] - c[1]) * (x - c[0])) / area;
      if (b < 0 || d < 0 || b + d > 1) continue;
      visit(`${i},${j}`, c[2] + b * (c[5] - c[2]) + d * (c[8] - c[2]));
    }
  }
}

/** The box round `triangles` (the wall's frame). */
function boxOf(triangles) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const { corners } of triangles) {
    corners.forEach((part, k) => {
      low[k % 3] = Math.min(low[k % 3], part);
      high[k % 3] = Math.max(high[k % 3], part);
    });
  }
  return { low, high };
}

/** What covers `thing`, whose own triangles are `own`: each other's name and how many cells of it lie before it. */
function covering(own, others) {
  const box = boxOf(own);
  const fronts = new Map();
  for (const { corners } of own) {
    seenIn(corners, box, (cell, out) => {
      if (out > (fronts.get(cell) ?? -Infinity)) fronts.set(cell, out);
    });
  }
  const covered = new Map();
  for (const { corners: c, called } of others) {
    if (Math.max(c[2], c[5], c[8]) < 0 || Math.min(c[2], c[5], c[8]) > box.high[2] + IN_ROOM) continue;
    seenIn(c, box, (cell, out) => {
      const front = fronts.get(cell);
      if (front === undefined || out < front + BEFORE || out > box.high[2] + IN_ROOM) return;
      if (!covered.has(called)) covered.set(called, new Set());
      covered.get(called).add(cell);
    });
  }
  return [...covered].map(([called, cells]) => ({ called, cells: cells.size })).filter(({ cells }) => cells >= COVERED);
}

/** What stands out through each thing hung in room `id`, a line each (`canary`: a post put through every one). */
export async function hungClear(host, api, trianglesOf, id, canary) {
  const { HUNG } = await host.load('/src/world/tavernPictures.ts');
  const { build } = await host.load(`/src/world/houses/${id}.ts`);
  const group = new api.Node();
  const steps = build(group);
  if (steps.next) while (!steps.next().done);
  const things = [];
  const find = (node) => {
    if (node.name.startsWith(HUNG)) things.push(node);
    else node.children.forEach(find);
  };
  find(group);
  const read = things.map((thing) => ({ thing, triangles: trianglesOf(thing, api) }));
  for (const { thing } of read) thing.visible = false;
  const rest = trianglesOf(group, api).filter(({ called }) => !STANDS_ON.test(called));
  const problems = [];
  let missed = 0;
  for (const { thing, triangles } of read) {
    const own = onWall(triangles, thing, api);
    const { low, high } = boxOf(own);
    const middle = [0, 1].map((axis) => (low[axis] + high[axis]) / 2);
    const others = [...rest, ...read.filter((other) => other.thing !== thing)
      .flatMap((other) => other.triangles.map((each) => ({ ...each, called: `the ${other.thing.name}` })))];
    const near = onWall(others, thing, api);
    if (canary) {
      const out = high[2] + BEFORE * 2;
      near.push({ called: 'planted', corners: [middle[0] - 0.1, low[1], out, middle[0] + 0.1, low[1], out,
        middle[0], high[1], out] });
    }
    const met = covering(own, near);
    if (!met.some(({ called }) => called === 'planted')) missed++;
    const at = new api.Vec3(...middle, 0).applyMatrix4(thing.matrixWorld);
    const where = at.toArray().map((part) => part.toFixed(2)).join(', ');
    for (const { called, cells } of met)
      problems.push(`${thing.name} at (${where}): ${called} stands out through it, over ${cells} cm²`);
  }
  if (read.length < LEAST) problems.push(`only ${read.length} things hung were found: nothing read`);
  if (!canary) return { lines: [`${read.length} things hung read`], problems };
  return { lines: [`hung, canary: ${read.length - missed} of ${read.length} caught`],
    problems: missed ? [`a post stood out through ${missed} things hung unseen`] : [] };
}
