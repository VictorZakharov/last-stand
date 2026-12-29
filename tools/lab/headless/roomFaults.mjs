// `lab roomfaults`: a house's room built in Node by the game's own builder, before anything of it is merged, and read
// from its triangles: two surfaces in one plane where they can be seen, which flicker as the view moves (from Kenneth's
// play of the library: "The stairs and frames have overlapping/glitchy materials"; `node/modelFaults.mjs`), a piece
// through something else, a window with something before its glass (`roomClear.mjs`), and a part built inside out
// (`roomWinding.mjs`). Each is told by what it's part of and where it is. What's drawn many times over (the
// shelves' books) is left out of the first.
import { flickering } from '../node/modelFaults.mjs';
import { gameHost } from './host.mjs';
import { covered, throughs } from './roomClear.mjs';
import { PIECES } from './roomPieces.mjs';
import { trianglesOf } from './roomTriangles.mjs';
import { weighed } from './roomWeight.mjs';
import { insideOut, plantedInsideOut } from './roomWinding.mjs';

/** two surfaces of one material flicker only as their pictures differ: a patch is a fault from this size (m²) */
const ALIKE_LEAST = 0.0012;
/** the side of a square planted as a canary (m) */
const PLANTED = 0.2;

/** Two squares lying in one plane in the open of the room, unlike or alike. */
function planted(material) {
  const half = PLANTED / 2;
  const square = (x, look, mesh) => {
    const [a, b, c, d] = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => [x + u * half, 2.4, v * half]);
    return [[...a, ...b, ...c], [...a, ...c, ...d]].map((corners) => ({ corners, look, material, mesh }));
  };
  return [...square(0, 'planted', -1), ...square(0.05, 'planted too', -2)];
}

/** The two triangles of a square of corners. */
const squareOf = ([a, b, c, d], told) => [[...a, ...b, ...c], [...a, ...c, ...d]]
  .map((corners) => ({ corners, ...told }));

/** A pane laid across the middle of the first of `pieces`, and a board stood before the first window's glass. */
function plantedInTheWay(triangles, pieces) {
  const boxed = (own) => [0, 1, 2].map((k) => {
    const values = own.flatMap(({ corners }) => [corners[k], corners[k + 3], corners[k + 6]]);
    return [Math.min(...values), Math.max(...values)];
  });
  const told = (look, mesh) => ({ look, material: {}, mesh, plain: true, over: [] });
  const [x, y, z] = boxed(triangles.filter(({ over }) => over.includes(pieces[0])));
  const half = (y[0] + y[1]) / 2;
  const across = [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]].map(([u, v]) => [u, half, v]);
  const glass = triangles.find(({ look }) => look.startsWith('room glass'));
  const pane = boxed(triangles.filter(({ mesh }) => mesh === glass.mesh));
  const flat = pane[0][1] - pane[0][0] < 0.1 ? 0 : 2;
  const off = pane[flat][0] > 0 ? pane[flat][0] - 0.3 : pane[flat][1] + 0.3;
  const board = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => {
    const corner = [off, pane[1][v], off];
    corner[2 - flat] = pane[2 - flat][u];
    return corner;
  });
  return [
    ...squareOf(across, told('planted across', -3)),
    ...squareOf(board, told('planted before a window', -4)),
  ];
}

/** What of the room is through something else, and what stands before its windows, told in words. */
function inTheWay(triangles, room) {
  const { clear, beside } = PIECES[room] ?? { clear: {}, beside: '' };
  const through = throughs(triangles, Object.keys(clear))
    .filter(({ piece, look }) => !clear[piece].some((start) => look?.startsWith(start)))
    .map(({ piece, look, at }) => (look ? `${piece} goes through ${look} at (${metres(at)})`
      : `no ${piece} was built`));
  const before = covered(triangles, beside).map(({ at, share, behind }) =>
    `the window at (${metres(at)}) has ${(share * 100).toFixed(0)}% of its glass behind ${behind.join(', ')}`);
  return [...through, ...before];
}

/** Whether a patch is the back of the room's shell, looking out where nobody stands (its house outside is another
 *  build: a door's leaf has only its inner face dressed). */
function looksOut({ at, faces }, [halfWide, halfDeep]) {
  return (Math.abs(at[0]) > halfWide && at[0] * faces[0] > 0.5)
    || (Math.abs(at[2]) > halfDeep && at[2] * faces[2] > 0.5);
}

const metres = (point) => point.map((value) => value.toFixed(2)).join(', ');

/** Room `id` read: what to say and what's wrong; with `weigh`, its so many heaviest parts said too. */
export async function roomFaults({ room, canary, most, weigh }) {
  const began = performance.now();
  const host = await gameHost({ width: 1280, height: 720 });
  try {
    const { Node, Vec3, Mat4 } = await host.load('/src/engine/api/index.ts');
    const { HOUSES } = await host.load('/src/data/houses.ts');
    const { build } = await host.load(`/src/world/houses/${room}.ts`);
    const group = new Node();
    const steps = build(group);
    for (let step = steps.next(); !step.done; step = steps.next()) if (step.value) await step.value;
    const triangles = trianglesOf(group, { Vec3, Mat4 });
    const all = trianglesOf(group, { Vec3, Mat4 }, { instances: true });
    const winding = await host.load('/tools/lab/page/windingParts.ts');
    const built = performance.now();
    if (canary) {
      triangles.push(...planted({ side: 0 }), ...plantedInsideOut());
      all.push(...plantedInTheWay(all, Object.keys(PIECES[room].clear)));
    }
    const met = inTheWay(all, room);
    const cleared = performance.now();
    const turned = insideOut(triangles, winding);
    const patches = flickering(triangles, { alike: true })
      .filter((patch) => (patch.unlike || patch.area > ALIKE_LEAST) && !looksOut(patch, HOUSES[room].half))
      .sort((one, two) => two.area - one.area);
    const lines = [`${room}: ${triangles.length} triangles, built in ${((built - began)
      / 1000).toFixed(0)} s and read in ${
      ((performance.now() - built) / 1000).toFixed(0)} s, ${patches.length} places flicker`,
    `${Object.keys(PIECES[room]?.clear ?? {}).length} pieces and every window met with ${all.length} triangles in ${
      ((cleared - built) / 1000).toFixed(0)} s, ${met.length} in the way`,
    `${turned.length} parts are inside out`];
    if (weigh) lines.push(...weighed(all, weigh));
    if (canary) {
      const caught = {
        'two squares in one plane': patches.some(({ looks }) => looks.includes('planted')),
        'a pane across a piece': met.some((line) => line.includes('planted across')),
        'a board before a window': met.some((line) => line.includes('planted before a window')),
        'a box inside out': turned.some(({ look }) => look === 'planted inside out'),
      };
      const missed = Object.keys(caught).filter((plant) => !caught[plant]);
      const told = Object.keys(caught).map((plant) => `canary: ${plant}, ${caught[plant] ? 'caught' : 'missed'}`);
      return { lines: [...lines, ...told], problems: missed.map((plant) => `canary missed: ${plant}`) };
    }
    const told = patches.map(({ looks, at, area,
      faces }) => `${looks[0]} and ${looks[1]} in one plane at (${metres(at)}), `
      + `facing ${metres(faces)}, ${(area * 1e4).toFixed(0)} cm²`);
    const problems = told.slice(0, most).map((line) => `${room}: ${line}`);
    if (told.length > most) problems.push(`${room}: ${told.length - most} more (--most)`);
    problems.push(...met.map((line) => `${room}: ${line}`));
    problems.push(...turned.map(({ look, at, size }) =>
      `${room}: a part of ${look} at (${metres(at)}), ${size.toFixed(2)} m, is inside out`));
    return { lines, problems };
  } finally {
    await host.close();
  }
}
