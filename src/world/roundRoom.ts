// A round room of the rooms' kit (`House.round`; the windmill's inside, from Kenneth: "this should be round inside, just
// like the outside suggests"): its four walls are built flat as every room's are (`shell`, world/rooms.ts), each a
// quarter of the way round long, and then bent, all that's on them with them: the plaster, the panels and rails, the
// windows. So a wall's own frame (x along it, z off its face into the room) reads the same, and each still goes from
// before the camera as a wall does. They lean in as they rise, as a mill's tower does.
import { Geometry, Mat4, Mesh, Node, Vec3, floats } from '../engine/api/index.ts';
import { HOUSES, type RoomId } from '../data/houses';
import { againstWall, type WallSide } from './rooms';

/** how much nearer the middle the walls are a metre up (m) */
export const LEANS = 0.05;
/** how long a flat of the bend is at the most (m) */
const FLAT = 0.16;
const TURNS: Record<WallSide, number> = { back: 0, front: Math.PI, west: Math.PI / 2, east: -Math.PI / 2 };

/** How far off the middle a round room's walls are, `y` up. */
export const roundAt = (r: number, y: number): number => r - LEANS * y;
/** Half the length of what lies across a round room at the height `y`, `off` from its middle. */
export const chordAt = (r: number, y: number, off: number): number => Math.sqrt(Math.max(0, roundAt(r, y) ** 2 - off * off));

/** A place on a round room's wall: x along it from its middle, its face `y` up at z = 0, facing the room's middle. What's
 *  put on it stands flat, and goes with its wall as the camera takes that away. */
export function onRound(g: Node, id: RoomId, side: WallSide, x: number, y = 0): Node {
  const r = HOUSES[id].half[0], a = TURNS[side] - x / r, out = roundAt(r, y), frame = new Node();
  againstWall(frame, side);
  frame.position.set(-Math.sin(a) * out, 0, -Math.cos(a) * out);
  frame.rotation.y = a;
  g.add(frame);
  return frame;
}

interface Corner { p: Vec3; n: Vec3; u: number; v: number }
const mixed = (a: Corner, b: Corner, k: number): Corner => ({ p: a.p.clone().lerp(b.p, k), n: a.n.clone().lerp(b.n, k), u: a.u + (b.u - a.u) * k, v: a.v + (b.v - a.v) * k });

/** `g`, stood by `at` in a wall's frame, cut into flats along the wall and bent round `r`. */
function bent(g: Geometry, at: Mat4, r: number): Geometry {
  const { position, normal, uv } = g.attributes, { index } = g, n = index ? index.count : position.count, turn = new Mat4().extractRotation(at);
  const out = { at: [] as number[], normal: [] as number[], uv: [] as number[] };
  const corner = (i: number): Corner => {
    const k = index ? index.getX(i) : i;
    return { p: new Vec3().fromBufferAttribute(position, k).applyMatrix4(at), n: new Vec3().fromBufferAttribute(normal, k).applyMatrix4(turn), u: uv ? uv.getX(k) : 0, v: uv ? uv.getY(k) : 0 };
  };
  const put = ({ p, n: up, u, v }: Corner): void => {
    const a = p.x / r, off = roundAt(r, p.y) - p.z, c = Math.cos(a), s = Math.sin(a);
    out.at.push(off * s, p.y, r - off * c);
    out.normal.push(up.x * c - up.z * s, up.y, up.x * s + up.z * c);
    out.uv.push(u, v);
  };
  for (let i = 0; i + 2 < n; i += 3) {
    const whole = [corner(i), corner(i + 1), corner(i + 2)], xs = whole.map(({ p }) => p.x), first = Math.floor(Math.min(...xs) / FLAT + 1e-6), last = Math.ceil(Math.max(...xs) / FLAT - 1e-6);
    for (let flat = first; flat < Math.max(last, first + 1); flat++) {
      // (the part of it between two cuts across the wall)
      let part = whole;
      for (const [cut, way] of [[flat * FLAT, 1], [(flat + 1) * FLAT, -1]] as const) {
        if (last - first <= 1) break;
        const kept: Corner[] = [];
        part.forEach((a, k) => {
          const b = part[(k + 1) % part.length], da = (a.p.x - cut) * way, db = (b.p.x - cut) * way;
          if (da >= 0) kept.push(a);
          if (da * db < 0) kept.push(mixed(a, b, da / (da - db)));
        });
        part = kept;
      }
      for (let k = 1; k + 1 < part.length; k++) for (const one of [part[0], part[k], part[k + 1]]) put(one);
    }
  }
  const made = new Geometry();
  made.setAttribute('position', floats(out.at, 3));
  made.setAttribute('normal', floats(out.normal, 3));
  made.setAttribute('uv', floats(out.uv, 2));
  return made;
}

/** All that's in `side`, a wall built flat in its own frame, bent round `r`: but for what's `straight` (the door in its
 *  frame), which stands across the bend. */
export function bendWall(side: Node, r: number): void {
  const found: { mesh: Mesh; at: Mat4 }[] = [];
  const walk = (node: Node, at: Mat4): void => {
    if (node.userData.straight) return;
    node.updateMatrix();
    const here = at.clone().multiply(node.matrix);
    if ((node as Mesh).isMesh) found.push({ mesh: node as Mesh, at: here });
    for (const child of node.children) walk(child, here);
  };
  for (const child of side.children) walk(child, new Mat4());
  for (const child of [...side.children]) if (!child.userData.straight) side.remove(child);
  for (const { mesh, at } of found) {
    const round = new Mesh(bent(mesh.geometry, at, r), mesh.material);
    round.name = mesh.name;
    round.castShadow = mesh.castShadow;
    round.receiveShadow = mesh.receiveShadow;
    Object.assign(round.userData, mesh.userData);
    side.add(round);
  }
}

/** A round floor of `g`, a flat sheet about the middle: what lies past `r` left out, its edge drawn in to the round. */
export function roundSheet(g: Geometry, r: number): Geometry {
  const { index } = g, { position } = g.attributes, kept: number[] = [];
  if (!index) return g;
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (corners.some((k) => Math.hypot(position.getX(k), position.getZ(k)) < r)) kept.push(...corners);
  }
  g.setIndex(kept);
  for (const k of new Set(kept)) {
    const x = position.getX(k), z = position.getZ(k), off = Math.hypot(x, z);
    if (off > r) position.setXYZ(k, x * r / off, position.getY(k), z * r / off);
  }
  return g;
}
