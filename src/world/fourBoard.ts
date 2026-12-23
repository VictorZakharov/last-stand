// A removable cross-shaped tray on the same pedestal as the normal set.
// Keep a single tray per room. Only the pieces and hints move after the first build.
import { G } from '../state';
import { LitMaterial, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import { ring } from '../engine/api/shapes/index.ts';
import { square, WIDTH, type FourGame, type Man } from '../chess/four';
import { chessPiece } from './chessPieces';
import { cell, shadows, top, tray } from './fourTray';
import { lustre, polishPiece } from './chessFinish';
import { mergeChildren } from './stillMerge';
import { part } from './decorKit';
import { BOARD, guidePiece, type ChessTable } from './chessTable';

export const TINTS = ['#d49892', '#92afcc', '#8cbda7', '#cdcdd0'];
const CARRY_MS = 450;
const tones = [0xad5960, 0x57779e, 0x589881, 0xc9ced2];
const lacquer: LitMaterial[] = [];
function enamel(side: number) {
  if (!lacquer[side]) {
    const surface = lustre(tones[side], false, true);
    surface.vertexColors = true;
    surface.metalness = .26;
    surface.emissiveIntensity = .18;
    surface.roughness = .82;
    surface.envMapIntensity = .08;
    lacquer[side] = surface;
  }
  return lacquer[side];
}
const gold = new LitMaterial({ color: 0xc3a273, metalness: .36, roughness: 1.2, envMapIntensity: .09 });
const pattern = new Map<string, Node>();
function model(piece: Man) {
  const key = piece.side + piece.kind;
  if (!pattern.has(key)) {
    const node = chessPiece(piece.kind, true, { body: enamel(piece.side), trim: gold });
    polishPiece(node, piece.kind === 'n', enamel(piece.side));
    mergeChildren(node);
    node.scale.set(.91, .82, .91);
    node.rotation.y = Math.PI - piece.side * Math.PI / 2;
    node.traverse(p => { (p as Mesh).castShadow = false; });
    pattern.set(key, node);
  }
  return pattern.get(key)!.clone();
}
export function fourPoint(at: number) {
  return new Vec3((at % WIDTH - 6.5) * cell, top, (Math.floor(at / WIDTH) - 6.5) * cell);
}

function build(table: ChessTable) {
  const node = tray(table.venue === 'home');
  node.position.copy(table.board.position);
  node.rotation.y = table.board.rotation.y;
  table.board.parent!.add(node);
  const men = new Map<Man, Node>(), hints: Mesh[] = [];
  const shade = shadows(node, men, table);
  const ink = [0xe4bb74, 0xafd1c1, 0xd48274, 0xe7cf9d].map(color =>
    new LitMaterial({ color, emissive: color, emissiveIntensity: .44 }));
  const rings = [.012, .005, .015, .014].map((r,i) => ring(i === 1 ? 0 : r-.0025,r,32).rotateX(-Math.PI/2));
  let last = -1, selected = -2, game: FourGame | undefined, since = 0;
  let carried: Node | undefined, lifting = false;
  let held: { n: Node; sq: number; take: Reach; origin: Vec3; target: Vec3; lift: number;
    returning: boolean; landing: boolean; since: number; landed?: boolean } | undefined;
  function release() {
    if (!held) return;
    held.n.userData.moving = false;
    if (held.landing) {
      node.remove(held.n);
      if (carried) {
        carried.position.copy(held.target);
        carried.visible = true;
      }
      carried = undefined;
      lifting = false;
      since = -1;
    } else held.n.position.copy(held.origin);
    held = undefined;
    shade();
  }
  function drag(sq: number, target?: Vec3, take?: Reach) {
    if (held?.landing) return;
    if (held && (held.sq !== sq || held.take !== take)) {
      if (!held.lift) release();
      else { held.returning = true; return; }
    }
    if (!target || !take || !game || (game.last && since >= 0)) return;
    const man = game.board[sq], n = man && men.get(man);
    if (!n) return;
    if (!held) {
      held = { n, sq, take, origin: fourPoint(sq), target, lift: 0, returning: false, landing: false, since: G.time };
      n.userData.moving = true;
    }
    held.target = target;
    held.returning = false;
  }
  // Advance the piece before the players solve their arms. Keep the landing and
  // turn change in show(), where the panel sees the last frame of the carry.
  function advance(now: number) {
    if (held) {
      const h = held;
      if (game && game.ply !== last) return;
      if (h.take(h.n, true) || G.time - h.since > .65) {
        const done = guidePiece(h, G.dt, h.returning ? h.origin : h.target, h.landing || h.returning);
        if (done && h.returning) release();
        else if (done && h.landing) {
          h.n.userData.moving = false;
          h.landed = true;
        }
        if (!h.landing) shade();
      }
      return;
    }
    if (!carried || !game?.last || game.ply !== last || lifting) return;
    const m = game.last, t = Math.min(1, (now - since) / CARRY_MS);
    const u = t * t * (3 - 2 * t);
    carried.position.copy(fourPoint(m.from)).lerp(fourPoint(m.to), u);
    carried.position.y += Math.sin(t * Math.PI) * .083;
    if (m.rook !== undefined && m.land !== undefined) {
      const rook = men.get(game.board[m.land]!)!;
      rook.position.copy(fourPoint(m.rook)).lerp(fourPoint(m.land), u);
    }
    if (t === 1) carried.userData.moving = false;
  }
  function show(g: FourGame, choice: number, now: number, reach?: Reach) {
    const changed = last !== g.ply || game !== g || selected !== choice;
    if (changed) {
      if (last !== g.ply || game !== g) {
        if (held) {
          if (game === g && g.ply === last + 1 && g.last?.from === held.sq && held.take === reach) {
            held.landing = true;
            held.returning = false;
            held.target = fourPoint(g.last.to);
          } else release();
        }
        if (carried) carried.userData.moving = false;
        carried = undefined;
        lifting = !!reach;
        since = now;
      }
      last = g.ply;
      game = g;
      selected = choice;
      for (const [p, n] of men) if (!g.board.includes(p)) {
        // A move replaces the man, including on promotion. Keep the hand on
        // the original model until it touches down on the new square.
        if (n !== held?.n) node.remove(n);
        men.delete(p);
      }
      for (const hint of hints) hint.visible = false;
      let used = 0;
      function mark(at: number, i: number) {
        const h = hints[used++] ?? part(node, rings[i], ink[i]);
        if (hints.length < used) hints.push(h);
        h.visible = true;
        h.geometry = rings[i];
        h.material = ink[i];
        h.castShadow = false;
        h.position.copy(fourPoint(at));
        h.position.y += .0006;
      }
      if (g.last) { mark(g.last.from, 3); mark(g.last.to, 3); }
      if (choice >= 0) {
        mark(choice, 2);
        for (const m of g.legal(choice)) mark(m.to, g.board[m.to] ? 2 : 1);
      }
      g.board.forEach((p, at) => {
        if (!p) return;
        if (!men.has(p)) {
          const n = model(p);
          n.userData.piece = { k: p.kind };
          men.set(p, n);
          node.add(n);
        }
        const n = men.get(p)!;
        if (n === held?.n) return;
        n.position.copy(fourPoint(at));
        if (choice === at) n.position.y += .009;
      });
    }
    if (changed && (!g.last || since < 0)) shade();
    if (g.last && since >= 0) {
      const m = g.last, p = g.board[m.to];
      if (p) {
        carried = men.get(p)!;
        if (held?.landing) {
          // Let the panel see movingSide change during show(), as for a click.
          if (held.landed) { release(); return; }
          carried.visible = false;
          carried.position.copy(held.n.position);
          if (m.rook !== undefined && m.land !== undefined) {
            const u = Math.min(1, (now - since) / 200);
            men.get(g.board[m.land]!)!.position.copy(fourPoint(m.rook)).lerp(fourPoint(m.land), u * u * (3 - 2 * u));
          }
          shade();
          return;
        }
        const pos = carried.position;
        if (lifting) {
          pos.copy(fourPoint(m.from));
          carried.userData.moving = true;
          // A stalled pose must never hold up the next turn.
          if (reach && now - since < 600 && !reach(carried, true)) {
            if (changed) shade();
            return;
          }
          lifting = false;
          since = now;
        }
        if (changed) advance(now);
        shade();
        if (now - since >= CARRY_MS) {
          since = -1;
          carried.userData.moving = false;
          carried = undefined;
        }
      }
    }
  }
  return { node, show, advance, table, men, drag, release, get game() { return game; },
    moving: (g: FourGame) => !!g.last && (game !== g || last !== g.ply || since >= 0) };
}
const trays = new WeakMap<ChessTable, ReturnType<typeof build>>();
let current: ReturnType<typeof build> | undefined;
export const shownFour = () => current?.game;
let openedAt: number | undefined;
export function stepFourCarry() { current?.advance(G.time * 1000); }
type Reach = (piece: Node, held: boolean) => boolean;
export function dragFour(sq: number, target?: Vec3, take?: Reach) { current?.drag(sq, target, take); }
export function showFour(table?: ChessTable, g?: FourGame, choice = -1, reach?: Reach) {
  if (current && current.table !== table) {
    current.release();
    current.node.visible = false;
    current.table.board.visible = true;
    current = undefined;
  }
  if (!table || !g) return;
  if (!current) {
    current = trays.get(table) ?? build(table);
    trays.set(table, current);
    current.node.visible = true;
    table.board.visible = false;
    // Expand from the duel rim's width. Keep the same tray through setup and Start.
    openedAt = matchMedia('(prefers-reduced-motion: reduce)').matches ? undefined : G.time;
    current.node.scale.setScalar(1);
  }
  if (openedAt !== undefined) {
    const t = Math.min(1, (G.time - openedAt) / .35);
    const start = (4 * BOARD.sq + BOARD.frame) / (7 * cell + BOARD.frame);
    current.node.scale.setScalar(start + (1 - start) * t * t * (3 - 2 * t));
    if (t === 1) openedAt = undefined;
  }
  current.show(g, choice, G.time * 1000, reach);
}

// A Wisp commits a ply before reaching down. Keep the turn marker on
// the mover and block another pick until the hand sets the piece down.
export function movingSide(g: FourGame) {
  return g.last && current?.moving(g) ? g.board[g.last.to]?.side : undefined;
}

// Use the tray's actual positions, including the rise of a selected or carried piece.
export function pickFour(ray: Vec3, far: Vec3, g: FourGame, piecesOnly: boolean,
  hit: (from: Vec3, dir: Vec3, foot: Vec3, high: number, radius: number) => number | null, aim?: Vec3) {
  if (!current) return -1;
  const n = current.node;
  n.updateWorldMatrix(true, false);
  n.worldToLocal(ray);
  n.worldToLocal(far);
  const dir = far.clone().sub(ray).normalize();
  const { men, table } = current;
  let best = -1, distance = Infinity;
  for (let at = 0; at < g.board.length; at++) {
    const p = g.board[at], piece = p && men.get(p);
    if (!p || !piece || (aim && piece.userData.moving)) continue;
    const d = hit(ray, dir, piece.position, table.heights[p.kind] * piece.scale.y, .01);
    if (d !== null && d < distance) { best = at; distance = d; }
  }
  if (best >= 0 || piecesOnly) {
    if (best >= 0) aim?.copy(fourPoint(best));
    return best;
  }
  const t = (top - ray.y) / (far.y - ray.y);
  if (!(t > 0 && t < 1)) return -1;
  ray.lerp(far, t);
  aim?.copy(ray);
  return square(Math.floor(ray.x/cell + 7), Math.floor(ray.z/cell + 7));
}
