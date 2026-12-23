// Cross-shaped marquetry. Each edge has an eight-file rail and two shorter
// returns carrying the outer coordinates, all read from the adjacent chair.
import { floats, Geometry, type Mesh, Node } from '../engine/api/index.ts';
import { BOARD, boardRim, boardWoods, type ChessTable, veneer } from './chessTable';
import { lampsBy, layShadows, shadeMaterial, shadowCorners, type Stood } from './chessShadows';
import { part } from './decorKit';
import { mergeChildren } from './stillMerge';
import { fittings } from './chessFittings';
import { square, WIDTH, type Man } from '../chess/four';

export const cell = .036, top = BOARD.thick + BOARD.inlay;
const end = 7 * cell, half = 4 * cell;

export function tray(home: boolean) {
  const root = new Node();
  const { pale, dark, frame, stringing } = boardWoods(home);
  for (let y = 0; y < WIDTH; y++) for (let x = 0; x < WIDTH; x++) {
    const at = square(x,y);
    if (at < 0) continue;
    const across = (x + y) % 2 === 0;
    veneer(root, cell, cell, [(x - 6.5)*cell, BOARD.thick, (y - 6.5)*cell], across ? pale : dark, across, at);
  }
  boardRim(root, end, half, frame, stringing);
  fittings(root, cell, WIDTH);
  mergeChildren(root);
  root.traverse(n => { (n as Mesh).castShadow = false; });
  return root;
}

/** how far a piece carried is raised (m) as its shadow is gone: it draws in and fades into the foot as the hand lifts it */
const GONE = 0.055;

/** The pieces' shadows in one draw (world/chessShadows.ts), laid again as they move. */
export function shadows(root: Node, men: Map<Man, Node>, table: ChessTable) {
  const most = shadowCorners(64), index: number[] = [];
  for (let i = 0; i < most; i += 4) index.push(i, i + 2, i + 1, i, i + 3, i + 2);
  const geo = new Geometry(), up = Array.from({ length: most * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0));
  geo.setAttribute('position', floats(new Array<number>(most * 3).fill(0), 3));
  geo.setAttribute('normal', floats(up, 3));
  geo.setAttribute('uv', floats(new Array<number>(most * 2).fill(0), 2));
  geo.setIndex(index);
  const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv');
  const mesh = part(root, geo, shadeMaterial());
  mesh.castShadow = mesh.frustumCulled = false;
  let count = 0;
  return () => {
    const stood: Stood[] = [];
    for (const [man, n] of men) {
      const { x, y, z } = n.position, low = Math.max(0, 1 - (y - top) / GONE);
      // (the cross's arms end at `end` one way and `half` the other: a shadow stops at its own arm's rails)
      const arm = Math.abs(x) > half ? [end, half] : Math.abs(z) > half ? [half, end] : [end, end];
      stood.push({ x, y: top, z, r: (man.kind === 'p' ? 0.0113 : 0.0138) * low, h: table.heights[man.kind] * n.scale.y * low,
        room: (dx, dz) => Math.min((arm[0] + BOARD.frame - Math.sign(dx) * x) / Math.max(1e-6, Math.abs(dx)),
          (arm[1] + BOARD.frame - Math.sign(dz) * z) / Math.max(1e-6, Math.abs(dz))) });
    }
    const laid = layShadows(stood, table.lamps ??= lampsBy(table.board), (i, x, y, z, u, v) => {
      pos.setXYZ(i, x, y, z);
      uv.setXY(i, u, v);
    });
    for (let i = laid; i < count; i++) pos.setXYZ(i, 0, 0, 0);
    count = laid;
    pos.needsUpdate = uv.needsUpdate = true;
  };
}
