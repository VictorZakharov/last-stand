// One of the village folk's head as Bulwark's people module grew it (grow.worker.ts), on his joints: drawn by the
// module's own look, which moves his jaw, lips, lids, brows and eyes by eight numbers a frame. A chunk of its own,
// loaded as the hero nears his house (puttingOn.ts), so no boot compiles the shader.
import {
  Attribute, Bone, Box3, DataTexture, DoubleSide, FrontSide, Geometry, LookMaterial, Mat4, Mesh, Node,
  Skeleton, SkinnedMesh, Vec3,
} from '../../../engine/api/index.ts';
import { RUST } from '../../../engine/index';
import { rustLook, type RustShader } from '../../../engine/custom';
import { AHEAD, pipelinesBeside, type Beside } from '../../../engine/pipelinesAside';
import { pointScale } from '../../../core/renderer';
import { behindTheLobby } from '../../../core/shaders';
import { clamp, smooth } from '../../../util';
import { FACE, FACE_WIDE, LOOKS, type Fineness, type GrownHead, type GrownPart, type PartMesh } from './growing';
import type { LookGroup } from './who';
import { plainFace, type Expression, type OnHim, type RealHead } from './worn';
import { DressedBody, wornSample } from './dressed';

/** the module's per-group looks, and when they have come: nothing drawn by one may reach the engine before (compiled
 *  as the first such thing is handed over, and an empty look drew nothing of him at all). One module per group lets
 *  WebGPU compile skin, hair, eye+frame and lens in parallel (~1 s total instead of 5–6 s for one monolithic look). */
const ALL_GROUPS: readonly LookGroup[] = [1, 4, 7, 10];
const shaderNamed = (name: string): RustShader => ({ name, hooks: '' });
const SHADERS: Record<LookGroup, RustShader> = {
  1: shaderNamed('person-skin'), 2: shaderNamed('person-clothes'), 4: shaderNamed('person-hair'),
  7: shaderNamed('person-eye'), 9: shaderNamed('person-hands'), 10: shaderNamed('person-lens'),
};
const looksCome = LOOKS.then((looks) => {
  for (const [group, shader] of Object.entries(SHADERS)) shader.hooks = looks[Number(group) as LookGroup] ?? '';
});
const KIND = { skin: 1, clothes: 2, shoes: 3, hair: 4, mouth: 6, eye: 7, frame: 8, hands: 9, lens: 10 };
const WHAT: Record<LookGroup, string> = { 1: 'skin', 2: 'clothes', 4: 'hair', 7: 'eye', 9: 'hands', 10: 'lens' };
/** the kinds drawn by another's shader */
const SHARES: Record<number, LookGroup> = { [KIND.shoes]: 2, [KIND.mouth]: 7, [KIND.frame]: 7 };
const groupOf = (kind: number): LookGroup => SHARES[kind] ?? kind as LookGroup;
const groupsOf = (grown: GrownHead): LookGroup[] =>
  [...new Set([...grown.parts, ...grown.body?.parts ?? []].map(({ kind }) => groupOf(kind)))];

function plain(table: Uint8Array, wide: number): DataTexture {
  const map = new DataTexture(table, wide, table.length / 4 / wide);
  map.needsUpdate = true;
  return map;
}
/** How every face moves, one table for them all, once it has come (a texel till then, for what's compiled ahead). */
let faceTable = plain(new Uint8Array(4), 1);
const faceCome = FACE.then((table) => { faceTable = plain(table, FACE_WIDE); });
/** the game's people beside life: his 1.81 m on the rig's 1.70 */
const SMALLER = 0.942;
/** how far inside his collar's top edge his skin is tucked (m: his neck bends by other shares than the cloth does),
 *  eased in from this much over it, how far down inside it his neck ends, and how many ways round the edge is read */
const INSIDE = 0.006, OVER = 0.03, DEEP = 0.06, WAYS = 48;
/** how much a point follows his head as it begins to leave his collar's hold: his chin hangs lower than its edge */
const LEAVES = 0.98;
/** how much of an eye's turn the shader takes a unit for (its cue's 0.32 and 0.35 rad) */
const GAZE = { across: 0.32, up: 0.35 };
/** how many pixels a metre of him is drawn in from which he's shown in each fineness: at 1080p, `near` to some 4 m off
 *  and `far` from 10 m. (Left `near` at 2.6 m, his forelock's dark patches were seen to change as he was walked up to) */
export const SHOWN_FROM: Readonly<Record<Fineness, number>> = { near: 250, middle: 110, far: 0 };
const FINEST_FIRST: Fineness[] = ['near', 'middle', 'far'];
/** how often it's asked whether his pipelines are made (ms) */
const ASKED_AGAIN = 30;

const geometries = new WeakMap<PartMesh, Geometry>();
/** A part's geometry, shared by every one of him there is (the room's, his talk's picture). */
function geometryOf(part: PartMesh): Geometry {
  const had = geometries.get(part);
  if (had) return had;
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(part.positions, 3));
  geometry.setAttribute('normal', new Attribute(part.normals, 3));
  geometry.setAttribute('uv', new Attribute(part.uv, 2));
  geometry.setAttribute('color', new Attribute(part.colors, 4));
  geometry.setIndex(new Attribute(part.indices, 1));
  geometry.userData.shared = true;
  geometries.set(part, geometry);
  return geometry;
}

const marksOf = new WeakMap<GrownHead, DataTexture>();
function marks(head: GrownHead): DataTexture {
  let map = marksOf.get(head);
  if (!map) {
    map = new DataTexture(head.marks, head.marksSize, head.marksSize);
    map.needsUpdate = true;
    marksOf.set(head, map);
  }
  return map;
}

/** The middle of a pair of spectacles' front, or of a pair of eyes', from the box round them. */
const front = (box: Box3): Vec3 => box.getCenter(new Vec3()).setZ(box.max.z);

/** His collar's top edge: how high it is and how far out from his neck, any way round it (`collar`: his hood's points
 *  as he stands straight, in his chest's frame; `neckZ`: his neck there). */
function edgeOf(collar: Float32Array, neckZ: number): (x: number, z: number) => { top: number; out: number } {
  const tops = new Float32Array(WAYS).fill(-Infinity), outs = new Float32Array(WAYS);
  const round = (x: number, z: number): number => (Math.atan2(x, z - neckZ) / (2 * Math.PI) + 0.5) * WAYS;
  for (let at = 0; at < collar.length; at += 3) {
    const way = Math.floor(round(collar[at], collar[at + 2])) % WAYS;
    if (collar[at + 1] <= tops[way]) continue;
    tops[way] = collar[at + 1];
    outs[way] = Math.hypot(collar[at], collar[at + 2] - neckZ);
  }
  return (x, z) => {
    const at = round(x, z) - 0.5 + WAYS, way = Math.floor(at), share = at - way;
    const between = (of: Float32Array): number => of[way % WAYS] * (1 - share) + of[(way + 1) % WAYS] * share;
    return { top: between(tops), out: between(outs) };
  };
}

/** `onChest`, his skin as he stands straight, tucked inside his collar from `OVER` over its edge down (his neck from
 *  higher, should it end above the edge: Odo's did, and went into his neckcloth as a tube with a ledge round it), and
 *  the foot of his neck (`foot`) carried down inside it, turned out from its middle. Left as it is, his shoulders came through the coat, and the harness's
 *  ragged foot showed in the collar as he looked up; cut where it met the cloth, the edge was ragged too. How far each
 *  point is in his collar's hold (0 to 1). */
function tuck(
  onChest: Float32Array, normals: Float32Array, foot: Uint8Array, collar: Float32Array, neckZ: number,
  headShare: (point: number) => number,
): Float32Array {
  const edge = edgeOf(collar, neckZ), holds = new Float32Array(foot.length);
  let ends = 0;
  for (let point = 0; point < foot.length; point++) {
    if (foot[point]) ends = Math.max(ends, onChest[3 * point + 1] - edge(onChest[3 * point], onChest[3 * point + 2]).top);
  }
  const over = 2 * ends + OVER;
  for (let point = 0; point < foot.length; point++) {
    const x = onChest[3 * point], y = onChest[3 * point + 1], z = onChest[3 * point + 2] - neckZ;
    const { top, out } = edge(x, z + neckZ), far = Math.hypot(x, z);
    const near = (reach: number): number => smooth(clamp((top + reach - y) / reach, 0, 1));
    // (from further up his neck alone: his chin, as low, stays where it is)
    const held = foot[point] ? 1 : Math.max(near(OVER), near(over) * (1 - headShare(point)));
    holds[point] = held;
    if (foot[point]) {
      onChest[3 * point + 1] = top - DEEP;
      normals.set([x / far, 0, z / far], 3 * point);
    }
    const most = out - INSIDE;
    if (far <= most) continue;
    const k = 1 - held * (1 - most / far);
    onChest[3 * point] = x * k;
    onChest[3 * point + 2] = z * k + neckZ;
  }
  return holds;
}

/** `points` moved by `by`, as plain sums: some 20,000 of them as vectors took 10 ms. */
function moved(points: Float32Array, by: Mat4): Float32Array {
  const m = by.elements, out = new Float32Array(points.length);
  for (let at = 0; at < points.length; at += 3) {
    const x = points[at], y = points[at + 1], z = points[at + 2];
    out[at] = m[0] * x + m[4] * y + m[8] * z + m[12];
    out[at + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
    out[at + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
  }
  return out;
}

/** How much of each frame a head may take as it's handed to the engine (ms): the hero is on his way to its door. */
const HANDED_MS = 4;

/** The page let go for its next frame, between two steps of making him. */
const nextTask = (): Promise<void> => new Promise((go) => { setTimeout(go, 0); });

/** Its place moved as its joint stands at rest, unturned. */
const unturned = ({ position }: Node): Mat4 => new Mat4().makeTranslation(position.x, position.y, position.z);

/** The bone `name` on `joint`, made once for each of him. */
function boneOn(joint: Node, name: string): Bone {
  const had = joint.getObjectByName(name) as Bone | undefined;
  if (had) return had;
  const bone = Object.assign(new Bone(), { name });
  joint.add(bone);
  return bone;
}

/** His skin, bent between his chest and his head as each point follows his head (`follow`, the harness's own), but for
 *  what is in his collar's hold, which his neck carries as it does the collar's edge: by the harness's shares his
 *  neck's front went with his head, its foot 33 mm out over the collar as he looked up, and its back came through the
 *  collar as he bowed over his book. */
function skinOf(part: GrownPart, material: LookMaterial, him: OnHim, place: Node): SkinnedMesh {
  const [whole] = part.meshes, follow = part.follow!, points = follow.length;
  const onNeckOf = unturned(him.head).multiply(place.matrix), onChestOf = unturned(him.neck).multiply(onNeckOf);
  const onChest = moved(whole.positions, onChestOf);
  const geometry = new Geometry(), shared = geometryOf(whole);
  for (const name of ['uv', 'color']) geometry.setAttribute(name, shared.attributes[name]);
  const foot = new Uint8Array(points);
  for (const point of part.foot!) foot[point] = 1;
  const normals = whole.normals.slice(), headShare = (point: number): number => smooth(clamp((follow[point] - LEAVES) / (1 - LEAVES), 0, 1));
  const holds = tuck(onChest, normals, foot, him.collar, him.neck.position.z, headShare);
  geometry.setAttribute('normal', new Attribute(normals, 3));
  const joints = new Uint16Array(4 * points), weights = new Float32Array(4 * points);
  for (let point = 0; point < points; point++) {
    const held = holds[point] * (1 - headShare(point));
    // (his chest, his neck and his head, the third: the shader turns what it moves by that one)
    joints[4 * point + 1] = 1;
    joints[4 * point + 2] = 2;
    weights[4 * point] = (1 - held) * (1 - follow[point]);
    weights[4 * point + 1] = held;
    weights[4 * point + 2] = (1 - held) * follow[point];
  }
  geometry.setAttribute('skinIndex', new Attribute(joints, 4));
  geometry.setAttribute('skinWeight', new Attribute(weights, 4));
  geometry.setAttribute('position', new Attribute(moved(onChest, onChestOf.clone().invert()), 3));
  geometry.setIndex(shared.index);
  const skin = new SkinnedMesh(geometry, material);
  const chest = boneOn(him.chest, `${him.who} grown chest`), neck = boneOn(him.neck, `${him.who} grown neck`);
  const head = new Bone();
  place.add(head);
  skin.bind(new Skeleton([chest, neck, head], [onChestOf, onNeckOf, new Mat4()]), new Mat4());
  skin.frustumCulled = false;
  // (where his neck ends, for the lab: none of it may show over his collar)
  skin.userData.foot = Array.from(part.foot!);
  return skin;
}

/** His skin on his own body: bent between his back and his head by the harness's own shares. */
function skinOnBody(part: GrownPart, material: LookMaterial, body: DressedBody): SkinnedMesh {
  const geometry = new Geometry(), shared = geometryOf(part.meshes[0]), follow = part.follow!, points = follow.length;
  for (const name of ['position', 'normal', 'uv', 'color']) geometry.setAttribute(name, shared.attributes[name]);
  const joints = new Uint16Array(4 * points), weights = new Float32Array(4 * points);
  for (let point = 0; point < points; point++) {
    joints[4 * point + 1] = 2;
    weights[4 * point] = 1 - follow[point];
    weights[4 * point + 1] = follow[point];
  }
  geometry.setAttribute('skinIndex', new Attribute(joints, 4));
  geometry.setAttribute('skinWeight', new Attribute(weights, 4));
  geometry.setIndex(shared.index);
  const skin = new SkinnedMesh(geometry, material);
  skin.bind(body.neckSkeleton, new Mat4());
  skin.frustumCulled = false;
  skin.userData.foot = Array.from(part.foot!);
  return skin;
}

/** A kind of piece's maps: skin's own marks, and how faces move for it and the hair on it. */
function mapsOf(kind: number, head: GrownHead): (DataTexture | null)[] {
  if (kind === KIND.skin) return [marks(head), faceTable];
  return kind === KIND.hair ? [null, faceTable] : [];
}

/** `face` as the shader takes it, eight numbers at `to` of `out`: his mouth, his lids, and nine moves of his face three
 *  to a number (`face_moves` and `face_numbers` in Bulwark's people module, its face.rs: 170 steps a unit). */
function writeFace({ moves, open, blink }: Expression, out: Float32Array, to: number): void {
  const step = (amount: number): number => Math.round(clamp(amount, 0, 1.5) * 170);
  const three = (at: number): number => step(moves[at]) + 256 * step(moves[at + 1]) + 65536 * step(moves[at + 2]);
  out[to] = open;
  out[to + 1] = three(0);
  out[to + 2] = blink;
  out[to + 4] = three(3);
  out[to + 5] = three(6);
}

/** A part's material: its shader's numbers, and his expression and gaze a frame. */
function materialOf(part: GrownPart, head: GrownHead, face: Expression, him: OnHim, eye: number): LookMaterial {
  const { kind, numbers } = part, lens = kind === KIND.lens, hair = kind === KIND.hair;
  const material = Object.assign(new LookMaterial({
    side: hair || lens ? DoubleSide : FrontSide, depthWrite: !lens, transparent: lens,
  }), { vertexColors: true, roughness: 0.73, litBothSides: hair });
  const moves = kind === KIND.skin || kind === KIND.eye || kind === KIND.mouth || hair;
  return rustLook(material, {
    shader: SHADERS[groupOf(part.kind)], casts: false, static: true, maps: mapsOf(kind, head),
    numbers: (out) => out.set(numbers),
    own(out, to) {
      out.fill(0, to, to + 8);
      if (!moves) return;
      writeFace(face, out, to);
      if (kind !== KIND.eye) return;
      const { rotation } = him.spot.eyes[eye];
      out[to + 6] = rotation.y / GAZE.across;
      out[to + 7] = rotation.x / GAZE.up;
    },
  });
}

/** a triangle, and which way round it is, for a part with nothing grown yet */
const TRIANGLE: PartMesh = {
  positions: new Float32Array([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0]), normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
  colors: new Float32Array(12), uv: new Float32Array(6), indices: new Uint32Array([0, 1, 2]),
};
const nothing = (): Node => new Node();

/** One triangle for a shader group (`1` skin, `4` hair, `7` eye + frame, `10` lens), in what that group is drawn with. */
function sampleOf(group: LookGroup): Mesh {
  const spot = { place: nothing(), eyes: [nothing(), nothing()], front: new Vec3() } as const;
  const him: OnHim = {
    who: 'hollis', root: nothing(), chest: nothing(), neck: nothing(), head: nothing(), spot, collar: new Float32Array(),
  };
  const face = plainFace();
  const none: GrownHead = { who: 'hollis', fineness: 'middle', marks: new Uint8Array(4), marksSize: 1, parts: [], ms: 0 };
  const worn = group === KIND.clothes || group === KIND.hands;
  const material = worn ? wornSample(group, SHADERS[group])
    : materialOf({ kind: group, what: WHAT[group], numbers: [], meshes: [] }, none, face, him, 0);
  if (group !== KIND.skin && !worn) return new Mesh(geometryOf(TRIANGLE), material);
  const geometry = new Geometry(), bone = new Bone();
  Object.assign(geometry.attributes, geometryOf(TRIANGLE).attributes);
  geometry.setIndex(geometryOf(TRIANGLE).index);
  geometry.setAttribute('skinIndex', new Attribute(new Uint16Array(12), 4));
  geometry.setAttribute('skinWeight', new Attribute(new Float32Array(12).fill(0.25), 4));
  const skin = new SkinnedMesh(geometry, material);
  skin.add(bone);
  skin.bind(new Skeleton([bone]), new Mat4());
  return skin;
}

const groupCompiled = new Map<LookGroup, Promise<void>>();
async function compileGroup(group: LookGroup): Promise<void> {
  await looksCome;
  if (RUST.backend !== 'webgpu') await nextTask();
  let asked: Beside;
  behindTheLobby(true);
  try {
    asked = pipelinesBeside(() => AHEAD.prepare?.([sampleOf(group)]));
  } finally {
    behindTheLobby(false);
  }
  while (!asked.done()) await new Promise((again) => { setTimeout(again, ASKED_AGAIN); });
  if (asked.refused()) throw new Error('this device refused what the grown heads are drawn with');
}
function readyGroup(group: LookGroup): Promise<void> {
  let pending = groupCompiled.get(group);
  if (!pending) {
    pending = compileGroup(group);
    groupCompiled.set(group, pending);
  }
  return pending;
}

/** What `groups` are drawn with compiled, once per group per visit: on WebGPU each group has its own shader module so
 *  skin, hair, eye+frame and lens compile in parallel (~1 s total instead of 5–6 s monolithic). On WebGL2 each group
 *  yields a frame between compiles so the main thread stays responsive. Waited for however long a device takes;
 *  refused by one, it throws, and he is never shown there. */
export function shadersReady(groups: readonly LookGroup[] = ALL_GROUPS): Promise<void> {
  const unique = [...new Set(groups)];
  if (RUST.backend !== 'webgpu') {
    return (async () => {
      for (const group of unique) await readyGroup(group);
    })();
  }
  return Promise.all(unique.map(readyGroup)).then(() => undefined);
}

/** Where his spectacles (his eyes, where he wears none) are in the harness's figure, and so where that stands on the
 *  game's. */
function placeOf(grown: GrownHead, him: OnHim): Node {
  const place = Object.assign(new Node(), { name: `${him.who} grown head` }), glasses = new Box3();
  const seenBy = grown.parts.some(({ kind }) => kind === KIND.frame) ? KIND.frame : KIND.eye;
  for (const { kind, meshes: [{ positions }] } of grown.parts) {
    if (kind !== seenBy) continue;
    for (let at = 0; at < positions.length; at += 3) glasses.expandByPoint(new Vec3().fromArray(positions, at));
  }
  const { place: spot, front: at } = him.spot, size = SMALLER * spot.scale.x;
  spot.updateMatrix();
  place.scale.setScalar(size);
  place.position.copy(at).applyMatrix4(spot.matrix).addScaledVector(front(glasses), -size);
  place.updateMatrix();
  return place;
}

/** `part`, hair of the head at `place`, with none of what his hat `holds`: it would come through the felt. */
function underHat(part: PartMesh, holds: (point: Vec3) => boolean, place: Node): Geometry {
  const { positions, indices } = part, held = new Uint8Array(positions.length / 3), point = new Vec3();
  for (let at = 0; at < held.length; at++) held[at] = +holds(point.fromArray(positions, 3 * at).applyMatrix4(place.matrix));
  const kept: number[] = [];
  for (let at = 0; at < indices.length; at += 3) {
    const [a, b, c] = [indices[at], indices[at + 1], indices[at + 2]];
    if (!held[a] && !held[b] && !held[c]) kept.push(a, b, c);
  }
  const whole = geometryOf(part), geometry = new Geometry();
  for (const [name, values] of Object.entries(whole.attributes)) geometry.setAttribute(name, values);
  geometry.setIndex(new Attribute(Uint32Array.from(kept), 1));
  return geometry;
}

/** All of `grown`, its skin bent by `him`, for `place`: a part at a time, the page let go between two. */
async function drawn(grown: GrownHead, him: OnHim, face: Expression, place: Node, body: DressedBody | null): Promise<Node> {
  const all = Object.assign(new Node(), { name: `${him.who} ${grown.fineness}` });
  let eyes = 0;
  await faceCome;
  if (body && grown.body) {
    body.hang(grown.body.cloth);
    for (const piece of body.drawn(grown.body.parts, (kind) => SHADERS[groupOf(kind)], him.who)) all.add(piece);
  }
  for (const part of grown.parts) {
    await nextTask();
    // (his left eye is the harness's first, as it is his spot's)
    const material = materialOf(part, grown, face, him, part.kind === KIND.eye ? eyes++ : 0);
    if (part.kind === KIND.skin) {
      all.add(Object.assign(body ? skinOnBody(part, material, body) : skinOf(part, material, him, place), { name: `${him.who} grown skin` }));
      continue;
    }
    for (const mesh of part.meshes) {
      const geometry = him.hat && part.kind === KIND.hair ? underHat(mesh, him.hat.holds, place) : geometryOf(mesh);
      all.add(Object.assign(new Mesh(geometry, material), { name: `${him.who} grown ${part.what}` }));
    }
  }
  return all;
}

/** `first` on `him`, not shown yet, and him in any other fineness as it comes (`add`): each `add` done once all it
 *  draws with is on the GPU and compiled, and shown from then on where he's drawn that large. */
export function realHead(first: GrownHead, him: OnHim, face: Expression): RealHead {
  const place = placeOf(first, him), ready = new Map<Fineness, Node>();
  const body = first.body && him.body ? new DressedBody(first.body, him.body, him.who) : null;
  /** where his head's pieces hang: on his head's joint, or on his own body's head */
  const root = body ? Object.assign(new Node(), { name: place.name }) : place;
  if (body) {
    // (his head the size the harness made it for this body: the larger one was for the rig's broader shoulders)
    body.headFrom.decompose(root.position, root.quaternion, root.scale);
    body.head.add(root);
    body.place.visible = false;
  }
  let shown: Fineness | null = null;
  const show = (fineness: Fineness): void => {
    shown = fineness;
    for (const [each, node] of ready) node.visible = each === fineness;
  };
  return {
    root, body,
    putOn() {
      if (!body) return;
      body.place.visible = true;
      body.puton();
      if (!him.hat) return;
      // (his hat over the points of his head it was shaped round)
      const { place: spot } = him.spot, onHead = place.matrix.clone().invert();
      spot.updateMatrix();
      onHead.multiply(spot.matrix);
      for (const piece of him.hat.pieces) {
        piece.updateMatrix();
        const matrix = onHead.clone().multiply(piece.matrix);
        root.add(piece);
        matrix.decompose(piece.position, piece.quaternion, piece.scale);
      }
    },
    has: (fineness) => ready.has(fineness),
    async add(grown) {
      const all = await drawn(grown, him, face, place, body);
      await looksCome;
      const shaders = shadersReady(groupsOf(grown));
      // (a refusal is thrown where it's waited for below: come before that, it was an error of the page's nobody caught)
      shaders.catch(() => undefined);
      await nextTask();
      behindTheLobby(true);
      try {
        await AHEAD.handOver?.([all], HANDED_MS);
      } finally {
        behindTheLobby(false);
      }
      // (on him only now: in the scene as he was handed over, a frame's own walk met a piece of his before its turn and
      // handed all of it over at once, and the page stood still for it)
      all.visible = false;
      root.add(all);
      // (his own alone: waiting for whatever the game compiled just then, he came with a room's too)
      await shaders;
      ready.set(grown.fineness, all);
      if (!shown) show(grown.fineness);
    },
    seenFrom(away) {
      const pixels = pointScale() / away;
      const come = FINEST_FIRST.filter((each) => ready.has(each));
      // (a tenth larger before he goes back to a finer one, so he never flips on a line)
      const finer = (each: Fineness): boolean => !shown || FINEST_FIRST.indexOf(each) < FINEST_FIRST.indexOf(shown);
      const next = come.find((each) => pixels >= SHOWN_FROM[each] * (finer(each) ? 1.1 : 1)) ?? come[come.length - 1];
      if (next !== shown) show(next);
    },
  };
}
