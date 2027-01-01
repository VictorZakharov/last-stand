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
import { clamp } from '../../../util';
import { FACE, FACE_WIDE, LOOKS, withLevels, type Fineness, type GrownFace, type GrownHead, type GrownPart, type PartMesh } from './growing';
import type { LookGroup } from './who';
import { plainFace, type Expression, type OnHim, type RealHead } from './worn';
import { drawnOn, level, wornSample } from './bodyDrawn';
import { poolDraws } from '../heroClusters';
import { onNeck } from './throat';
import { DressedBody } from './dressed';
import { glowing } from './wornGlow';

/** the module's per-group looks, and when they have come: nothing drawn by one may reach the engine before (compiled
 *  as the first such thing is handed over, and an empty look drew nothing of him at all). One module per group lets
 *  WebGPU compile skin, hair, eye+frame and lens in parallel (~1 s total instead of 5–6 s for one monolithic look). */
const ALL_GROUPS: readonly LookGroup[] = [1, 4, 7, 10];
const shaderNamed = (name: string): RustShader => ({ name, hooks: '' });
export const SHADERS: Record<LookGroup, RustShader> = {
  1: shaderNamed('person-skin'), 2: shaderNamed('person-clothes'), 4: shaderNamed('person-hair'),
  7: shaderNamed('person-eye'), 9: shaderNamed('person-hands'), 10: shaderNamed('person-lens'),
};
const looksCome = LOOKS.then((looks) => {
  for (const [group, shader] of Object.entries(SHADERS)) shader.hooks = looks[Number(group) as LookGroup] ?? '';
  SHADERS[2].hooks = glowing(SHADERS[2].hooks);
  SHADERS[4].hooks = wetHair(SHADERS[4].hooks);
});

// Keep rain entirely separate from the face's vertex inputs. Even the small hairs
// around the eyes move with them. Each hero has his own material on the shared mesh.
const WATER = 32;
function wetHair(hooks: string) {
  return hooks.replace('fn surface_hook(', 'fn strand_surface(') + /* wgsl */ `
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let keep = strand_surface(s, in);
  let wet = m.c[${WATER / 4}].x;
  if (wet > 0.0) {
    (*s).base = vec4f((*s).base.rgb * (1.0 - 0.58 * wet), (*s).base.a);
    (*s).roughness = mix((*s).roughness, 0.36, wet);
    (*s).specular *= 1.0 - 0.32 * wet;
  }
  return keep;
}
`;
}
export const KIND = { skin: 1, clothes: 2, shoes: 3, hair: 4, mouth: 6, eye: 7, frame: 8, hands: 9, lens: 10 };
const WHAT: Record<LookGroup, string> = { 1: 'skin', 2: 'clothes', 4: 'hair', 7: 'eye', 9: 'hands', 10: 'lens' };
/** the kinds drawn by another's shader */
const SHARES: Record<number, LookGroup> = { [KIND.shoes]: 2, [KIND.mouth]: 7, [KIND.frame]: 7 };
export const groupOf = (kind: number): LookGroup => SHARES[kind] ?? kind as LookGroup;
const groupsOf = (grown: GrownHead | GrownFace): LookGroup[] =>
  [...new Set([...grown.parts, ...(grown.body?.parts ?? [])].map(({ kind }) => groupOf(kind)))];

function plain(table: Uint8Array, wide: number): DataTexture {
  const map = new DataTexture(table, wide, table.length / 4 / wide);
  map.needsUpdate = true;
  return map;
}
/** How every face moves, one table for them all, once it has come (a texel till then, for what's compiled ahead). */
let faceTable = plain(new Uint8Array(4), 1);
export const faceCome = FACE.then((table) => { faceTable = plain(table, FACE_WIDE); });
/** the game's people beside life: his 1.81 m on the rig's 1.70 */
export const SMALLER = 0.942;
/** how much of an eye's turn the shader takes a unit for (its cue's 0.32 and 0.35 rad) */
const GAZE = { across: 0.32, up: 0.35 };
/** how many pixels a metre of him is drawn in from which he's shown in each fineness: at 1080p, `near` to some 4 m off
 *  and `far` from 10 m. (Left `near` at 2.6 m, his forelock's dark patches were seen to change as he was walked up to) */
export const SHOWN_FROM: Readonly<Record<Fineness, number>> = { near: 250, middle: 110, far: 0 };
const FINEST_FIRST: readonly Fineness[] = ['near', 'middle', 'far'];
/** Which of the finenesses `has` has a head `away` metres off is shown in, shown as `shown` now. */
export function shownAt(away: number, shown: Fineness | null, has: (fineness: Fineness) => boolean): Fineness {
  const pixels = pointScale() / away, come = FINEST_FIRST.filter(has);
  // (a tenth larger before he goes back to a finer one, so he never flips on a line)
  const finer = (each: Fineness): boolean => !shown || FINEST_FIRST.indexOf(each) < FINEST_FIRST.indexOf(shown);
  return come.find((each) => pixels >= SHOWN_FROM[each] * (finer(each) ? 1.1 : 1)) ?? come[come.length - 1];
}
/** how often it's asked whether his pipelines are made (ms) */
const ASKED_AGAIN = 30;

const geometries = new WeakMap<PartMesh, Geometry>();
/** A part's geometry, shared by every one of him there is (the room's, his talk's picture). */
export function geometryOf(part: PartMesh): Geometry {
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

type Marked = Pick<GrownFace, 'marks' | 'marksSize'>;
const marksOf = new WeakMap<Marked, DataTexture>();
function marks(head: Marked): DataTexture {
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

/** How much of each frame a head may take as it's handed to the engine (ms): the hero is on his way to its door. */
const HANDED_MS = 4;

/** The page let go for its next frame, between two steps of making him. */
export const nextTask = (): Promise<void> => new Promise((go) => { setTimeout(go, 0); });

const skins = new WeakMap<GrownPart, Geometry>();
/** A head's skin, one for everyone with that head. */
function skinShape(part: GrownPart): Geometry {
  let geometry = skins.get(part);
  if (geometry) return geometry;
  skins.set(part, geometry = new Geometry());
  const shared = geometryOf(part.meshes[0]), { joints, weights } = onNeck(part.follow!);
  for (const name of ['position', 'normal', 'uv', 'color']) geometry.setAttribute(name, shared.attributes[name]);
  geometry.setAttribute('skinIndex', new Attribute(joints, 4));
  geometry.setAttribute('skinWeight', new Attribute(weights, 4));
  geometry.setIndex(shared.index);
  geometry.userData.shared = true;
  return geometry;
}

/** His skin on `skeleton` (the first bone his body's, the third his head's), bent between the two as each point follows his
 *  head (the harness's own shares). */
export function skinOf(part: GrownPart, material: LookMaterial, skeleton: Skeleton): SkinnedMesh {
  const geometry = skinShape(part), skin = new SkinnedMesh(geometry, material);
  skin.bind(skeleton, new Mat4());
  skin.frustumCulled = false;
  skin.userData.foot = Array.from(part.foot!);
  withLevels(part, (levels) => {
    level(geometry, levels);
    skin.redraw();
  });
  return skin;
}

/** A kind of piece's maps: skin's own marks, and how faces move for it and the hair on it. */
function mapsOf(kind: number, head: Marked): (DataTexture | null)[] {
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

/** A part's material: its shader's numbers, and his expression and (an eye's) the way `eye` turns, a frame. */
export function materialOf(part: GrownPart, head: Marked, face: Expression, eye: Node): LookMaterial {
  const { kind, numbers } = part, lens = kind === KIND.lens, hair = kind === KIND.hair;
  const material = Object.assign(new LookMaterial({
    side: hair || lens ? DoubleSide : FrontSide, depthWrite: !lens, transparent: lens,
  }), { vertexColors: true, roughness: 0.73, litBothSides: hair });
  const moves = kind === KIND.skin || kind === KIND.eye || kind === KIND.mouth || hair;
  let last = -1;
  const water = () => Math.round((face.wetHair ?? 0) * 255);
  return rustLook(material, {
    shader: SHADERS[groupOf(part.kind)], casts: false, static: !hair, maps: mapsOf(kind, head),
    temporal: hair,
    moved: hair ? () => water() !== last : undefined,
    numbers(out) {
      out.set(numbers);
      if (hair) {
        last = water();
        out[WATER] = last / 255;
      }
    },
    own(out, to) {
      out.fill(0, to, to + 8);
      if (!moves) return;
      writeFace(face, out, to);
      if (kind !== KIND.eye) return;
      const { rotation } = eye;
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

/** One triangle for a shader group (`1` skin, `4` hair, `7` eye + frame, `10` lens), in what that group is drawn with. */
function sampleOf(group: LookGroup): Mesh {
  const none: Marked = { marks: new Uint8Array(4), marksSize: 1 };
  const worn = group === KIND.clothes || group === KIND.hands;
  const material = worn ? wornSample(group, SHADERS[group])
    : materialOf({ kind: group, what: WHAT[group], numbers: [], meshes: [] }, none, plainFace(), new Node());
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
    asked = pipelinesBeside(() => {
      const sample = sampleOf(group);
      AHEAD.prepare?.([sample]);
      // (what's bound to his bones is the pool's to draw once its levels come, a moment after he's shown)
      if (sample instanceof SkinnedMesh && poolDraws()) RUST.bridge?.readyPooled(sample.geometry, sample.material as LookMaterial);
    });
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
export function underHat(part: PartMesh, holds: (point: Vec3) => boolean, place: Node): Geometry {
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

/** All of `grown` for `him`, on `body` (his hair by where his head is under his hat, `place`): a part at a time, the page
 *  let go between two. */
async function drawn(grown: GrownHead, him: OnHim, face: Expression, place: Node, body: DressedBody): Promise<Node> {
  const all = Object.assign(new Node(), { name: `${him.who} ${grown.fineness}` });
  let eyes = 0;
  await faceCome;
  body.hang(grown.body.cloth);
  for (const piece of drawnOn(body, grown.body.parts, (kind) => SHADERS[groupOf(kind)], him.who)) all.add(piece);
  for (const part of grown.parts) {
    await nextTask();
    // (his left eye is the harness's first, as it is his spot's)
    const material = materialOf(part, grown, face, him.spot.eyes[part.kind === KIND.eye ? eyes++ : 0]);
    if (part.kind === KIND.skin) {
      all.add(Object.assign(skinOf(part, material, body.neckSkeleton), { name: `${him.who} grown skin` }));
      continue;
    }
    for (const mesh of part.meshes) {
      const geometry = him.hat && part.kind === KIND.hair ? underHat(mesh, him.hat.holds, place) : geometryOf(mesh);
      all.add(Object.assign(new Mesh(geometry, material), { name: `${him.who} grown ${part.what}` }));
    }
  }
  return all;
}

/** `all` of `grown` handed to the engine and hung on `root`, unseen: done once what it draws with is compiled. */
export async function handedOver(all: Node, grown: GrownHead | GrownFace, root: Node): Promise<void> {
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
}

/** `first` on `him`, not shown yet, and him in any other fineness as it comes (`add`): each `add` done once all it
 *  draws with is on the GPU and compiled, and shown from then on where he's drawn that large. */
export function realHead(first: GrownHead, him: OnHim, face: Expression): RealHead {
  const place = placeOf(first, him), ready = new Map<Fineness, Node>();
  const body = new DressedBody(first.body, him.body, him.who);
  /** where his head's pieces hang: on his body's head, the size the harness made it for this body */
  const root = Object.assign(new Node(), { name: place.name });
  body.headFrom.decompose(root.position, root.quaternion, root.scale);
  body.head.add(root);
  body.place.visible = false;
  let shown: Fineness | null = null;
  const show = (fineness: Fineness): void => {
    shown = fineness;
    for (const [each, node] of ready) node.visible = each === fineness;
  };
  return {
    root, body,
    putOn() {
      body.place.visible = true;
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
      await handedOver(all, grown, root);
      ready.set(grown.fineness, all);
      if (!shown) show(grown.fineness);
    },
    seenFrom(away) {
      const next = shownAt(away, shown, (each) => ready.has(each));
      if (next !== shown) show(next);
    },
  };
}
