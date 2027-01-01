// The heroes' hands: one sculpted surface (models/handShape.ts: the palm with its mounds, knuckles and pads, the webs,
// three-jointed fingers and thumb with pads at their tips, and nails) skinned to the hand's joints, under a glove over
// the palm and first knuckles (the fingertips bare), or bare (`bare`: no hands item worn). A hand holding something
// stays on its wrist and turns so the handle runs across the palm, the weapon seated in it (`seat`), whatever angle
// it is held at, and wraps its fingers round the handle's actual radius (`hold`).
import {
  Attribute, Bone, Color, Euler, Geometry, LitMaterial, Mat4, Material, Maths,
  mergeGeometries, Mesh, Node, Quat, Skeleton, SkinnedMesh, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { joint } from './rig';
import { onBonesSteps, posedSkin, type FistFinger } from './fistBones';
import { built } from './steps';
import { wholeGeometryOf } from './wholeGeometry';
import { dualQuaternionSkinned } from './dualQuaternion';
import { triplanar } from './triplanar';
import { sameLooks, type KitLooks } from '../../core/materials';
import { packHand, setHandsCoarse, slimOf, sculptHand, unpackHand, type HandGeometries, type PackedHand } from './handShape';
import { clamp } from '../../util';
import { HAND_BUILDS, PLAIN, type HandBuild } from './build';
import { tunable } from '../../core/tuning';
import { pbrMaterialMaps, skin as skinMaps } from '../../core/textures';
import type { JointPoint } from './armor';

export interface Digit { j: Node[]; len: number[]; /** its radius (half its depth, which a grip wraps) */ r: number }
/** A hand as what poses it reads it: its joints alone. All a villager has of the rig's (`jointsOf`): what's seen is the
 *  hand of the body made for him, bent as these are (person/dressed.ts). */
export interface HandJoints {
  /** the posed hand, a child of the rig's hand joint (turned into a grip by `hold`) */
  vis: Node;
  f: Digit[]; thumb: Digit;
  /** +1 the left hand, -1 the right */
  s: number;
  /** its build (`build.ts`): its digits' widths, its palm's breadth and depth */
  build: HandBuild;
  /** how far down it from its wrist the handle it last closed on runs across its middle (its own units), where that isn't
   *  `hold`'s own place (stickGrip.ts) */
  crosses?: number;
  /** and how it leant across the palm there (rad, `hold`'s `slant`; stickGrip.ts) */
  slants?: number;
  /** the handle it's closed on (`hold`): its radius (m), where its middle is in the hand's own frame, and its `slant`; none
   *  once it's posed otherwise */
  holds?: { r: number; y: number; z: number; slant: number } | null;
}

/** A hero's hand: those joints, and what's drawn on them. */
export interface Hand extends HandJoints {
  /** what it was built of (`buildHand`'s), for a copy of it (`handLike`) */
  made: { glove: Material; skin: Material; bareSkin?: Material; k: number; finish?: (h: Hand) => void };
  /** its meshes, each with a copy of its material of its own (skinned): the skin the glove leaves bare (all of it for
   *  `bare` when the hand was built without a bare skin), the skin bare (shown for `bare`, when the hand was built
   *  with a bare skin), the glove, the nails */
  skin: SkinnedMesh;
  bareSkin: SkinnedMesh | null;
  glove: SkinnedMesh;
  nails: SkinnedMesh;
  /** a fighter's hand's bare skin and nails sculpted shut in its fist (`HandBuild.fist`), shown in place of the open
   *  ones while its fist is (`on`: `closeFist` shuts it, any other pose opens it) */
  shut?: { skin: SkinnedMesh; nails: SkinnedMesh; on: boolean };
}
/** Whether anything is drawn on it. */
const isDrawn = (h: HandJoints): h is Hand => 'skin' in h;

/** A digit's place and size: its root joint's place in the hand (u across towards the thumb, y down the hand, z out of
 *  its back), its segments' lengths, and its half-width at its root. */
interface DigitSpec {
  u: number;
  y: number;
  z: number;
  len: [number, number, number];
  width: number;
}

/** the fingers, index (next to the thumb) to little: their knuckles a little apart across the hand (as close as their
 *  roots' widths, the hand was a third narrower than a man's for its length), the middle's furthest down; the index
 *  as stout as the middle finger, as a man's is (from play: "index finger should be thicker"), the ring finger and
 *  the little one each thinner, by a man's joint breadths (about 21.6, 21.9, 20.3 and 17.9 mm at the middle joint) */
// (the knuckles in an arch, the little finger's 14 mm nearer the wrist than the middle's: within 10 mm of a line,
// the hand ended in a straight edge, #425)
const FINGERS: DigitSpec[] = [
  { u: 0.0345, y: -0.1, z: 0.001, len: [0.043, 0.026, 0.021], width: 0.0118 },
  { u: 0.0115, y: -0.103, z: 0.001, len: [0.047, 0.029, 0.022], width: 0.0119 },
  { u: -0.0115, y: -0.099, z: 0.001, len: [0.044, 0.027, 0.021], width: 0.0108 },
  { u: -0.033, y: -0.089, z: 0.001, len: [0.035, 0.021, 0.019], width: 0.0092 },
];
/** the thumb: rooted low on the inner side of the palm, its first segment its bone in the palm's mound; its bones a
 *  man's by X-ray (about 44, 30 and 20 mm, the last under 5 mm of fingertip), to the scale of the fingers here (at
 *  38, 30 and 25 mm, from play: "thumb too short") */
const THUMB: DigitSpec = { u: 0.028, y: -0.022, z: -0.007, len: [0.046, 0.033, 0.027], width: 0.0136 };
/** a digit's depth over its width at its root (a grip wraps its half-depth) */
const DEPTH = 0.86;
/** how far apart the fingers are fanned in the pose the hand is sculpted in (`poseHand`'s spread): apart, so the
 *  field joins them only in the webs at their roots */
const SCULPT_SPREAD = 0.6;
/** the hand's skin, glove and nails, sculpted once for each side and build (a hero built again shares them), by
 *  `handKey` */
const SCULPTED = new Map<string, HandGeometries>();
/** what a side's (`s`) hand of `build` is kept under, and the name its worker is given (`hands.worker.ts` reads it) */
const handKey = (s: number, build: HandBuild, closed = false) => `${s} ${build.name}${closed ? SHUT_NAMED : ''}`;
/** what a sculpt's key (and its worker's name) has in it where its hand is sculpted shut */
const SHUT_NAMED = ' shut';
/** the nails: the fingertip's own skin (its colour times `NAIL_SKIN`, the warmth the sculpt shades a fingertip
 *  with), a little towards the pink of the bed under a nail (`NAIL_PINK` of the way to `NAIL_TINT`), and a little
 *  smoother, and as dark as the skin's map draws it (a nail has none). Nearly half way to a light pink and glossy,
 *  they read as painted: from play, "he should not have painted nails" (#425). At 0.14 of the way and as rough as
 *  the skin, a dark hand's nail was its skin's colour through his own eyes, and the thumbs holding the map read as
 *  having none; at 0.3 it shows as a nail, still the skin's own shade */
const NAIL_TINT = new Color(0xd8a39c);
const NAIL_SKIN = new Color(0.72, 0.6, 0.57);
const NAIL_PINK = 0.3;
const NAIL_ROUGH = 0.42;
/** a fighter's, seen close: the skin's own colour a little towards a nail's pale pink, and smoother (tinted as the
 *  others' it was the skin's colour to within a shade, 0.5 mm off it: no nail was seen on his thumbs at all). 0.6 of
 *  the way read on his sides; with his thumbs' nails turned to his eyes on the map, it was a pale lilac plate stuck
 *  on each thumb, and at 0.15 it's a nail of his own skin's shade */
const NAIL_NEAR = new Color(0xe6b0a6);
const NAIL_PINK_NEAR = 0.15, NAIL_ROUGH_NEAR = 0.34;

/** A digit's joints on the hand (`s` its side), as `spec` places and sizes them, its width by `build`'s. */
function digitOn(vis: Node, s: number, spec: DigitSpec, build: HandBuild): Digit {
  const j: Node[] = [];
  // (across the hand by its breadth: narrower than its digits are wide, they'd press into each other)
  let at = joint(vis, -s * spec.u * build.wide, spec.y, spec.z);
  j.push(at);
  // (the thumb as long as the palm is broad: a plain thumb on the heavy hand's broad, deep fist couldn't reach round
  // onto the fingers' backs, and its end stopped 20 mm short of the middle finger)
  const len = spec.len.map((l) => (spec === THUMB ? l * build.wide * build.reach : l));
  len.forEach((l, n) => {
    if (n < 2) {
      at = joint(at, 0, -l, 0);
      j.push(at);
    }
  });
  return { j, len, r: spec.width * build.digits * slimOf(spec === THUMB) * DEPTH };
}

/** A copy of `material` of its own, for a skinned mesh (its looks its original's, `sameLooks`), its maps read
 *  triplanar (the sculpt has no texture places) and skinned by dual quaternions (models/dualQuaternion.ts: the
 *  thumb's half turn round a handle folded the web). */
function ownCopy(material: Material): Material {
  const copy = material.clone();
  sameLooks(copy, material);
  return dualQuaternionSkinned(triplanar(copy, GRAIN_TILE));
}

/** Light `h`'s outline with `rim`, a colour the model may change each frame: the kit's light at glancing angles
 *  (`uRim`) on the hand's own copies of its materials, the same program as every hand's, a uniform of their own (the
 *  mage's arcana in his free hand: motes drifting off it read as a stray particle effect, not a hand that glows). Call
 *  before the hand is first drawn. `body`, if given, is the glow over the whole of it, its emissive (seen face on, the
 *  outline alone lit almost nothing: a plain hand). The rim is read off the looks each frame (`rim` itself); the
 *  emissive is a colour of the material's own, so call the function returned after each change to `body`. */
export function glowOutline(h: Hand, rim: Color, body?: Color): () => void {
  const lit: LitMaterial[] = [];
  // (the rim not on the nails: thin and turned every way, each glowed nearly whole, five hot dots like lamps at the
  // fingertips)
  for (const mesh of [h.skin, h.bareSkin, h.glove]) {
    if (!mesh) continue;
    const material = mesh.material as LitMaterial;
    lit.push(material);
    // (the kit's rim is read off its looks, these copies' own: engine/looks/kit.ts)
    const { kitLooks } = material as LitMaterial & { kitLooks?: KitLooks };
    if (kitLooks) (material as unknown as { kitLooks: KitLooks }).kitLooks = { ...kitLooks, rim: { value: rim } };
  }
  // (the nails take the even glow alone, no rim: left out of it, they kept their pink under a hand lit green, and
  // read as painted, from play: "why does he have painted nails ?")
  const nails = [h.nails, h.shut?.nails].flatMap((mesh) => (mesh ? [mesh.material as LitMaterial] : []));
  const shine = (): void => {
    if (body) for (const material of [...lit, ...nails]) material.emissive.copy(body);
  };
  shine();
  return shine;
}

/** how deep the bare skin's wrinkles read (its normal map's scale: at 0.6, beside the smooth forearm it's on, from
 *  play "hand has too many wrinkles compared to his forearm", #425) */
const SKIN_RELIEF = 0.25;

/** `material` (a hand's own copy of its skin) in the bare skin's wrinkles and pores (core/pbr.ts `skin`, made once,
 *  shared by every hand), read across it as the glove's grain is: smooth and even, the fingers read as plastic (#425) */
function wrinkled(material: LitMaterial, repeat: number | [number, number] = 1): void {
  material.roughness = 0.81;
  const maps = pbrMaterialMaps(skinMaps(), repeat, SKIN_RELIEF);
  material.map = maps.map;
  material.normalMap = maps.normalMap;
  material.roughnessMap = maps.roughnessMap;
  material.normalScale.copy(maps.normalScale);
}

/** a map's tile across the hand (m): the glove's leather grain at about the size it had on the old palm */
const GRAIN_TILE = 0.12;

/** A copy of `material` for a bare forearm laid by its own texture places (u round it, v along it), in the hands'
 *  skin (`wrinkled`) at the hands' tile: `around` and `along` the tube (m), a whole number of tiles round it so its
 *  seam doesn't show. Left the plain colour, the forearm was smoother and paler than the hand it grew into, and the
 *  hand read as a glove pulled over it at the mage's inked wrist band (from the owner: "why does his forearm look
 *  like he's wearing something, those are tattoos right ?", "yes, it should be same skin ofc"). */
export function armSkin(material: Material, around: number, along: number): Material {
  const copy = material.clone() as LitMaterial;
  sameLooks(copy, material);
  wrinkled(copy, [Math.max(1, Math.round(around / GRAIN_TILE)), along / GRAIN_TILE]);
  copy.userData.armSkin = true;
  return copy;
}

/** A geometry of its own over `shared`'s buffers: its attributes may be swapped without `shared`'s changing. Kept
 *  from a model's dispose as `shared` is: disposed, it would take the buffers they share off the GPU. */
export function ownShell(shared: Geometry): Geometry {
  const shell = new Geometry();
  for (const [name, attribute] of Object.entries(shared.attributes)) shell.setAttribute(name, attribute);
  shell.setIndex(shared.index);
  shell.boundingSphere = shared.boundingSphere?.clone() ?? null;
  shell.userData.shared = true;
  return shell;
}

/** `geometry` in a copy of `material`, on `vis`, skinned to `skeleton`. */
function skinnedOn(vis: Node, geometry: Geometry, material: Material,
  skeleton: Skeleton, shadow: boolean): SkinnedMesh {
  const mesh = new SkinnedMesh(geometry, ownCopy(material));
  // (its sphere the sculpt's, which the aim's rays meet first: posed, every vertex would be)
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  // (its bounds are the pose it was sculpted in)
  mesh.frustumCulled = false;
  // (its bones blended and its maps read as it alone is: a merge of the hero's parts would skin it as the rest)
  mesh.userData.drawsAlone = true;
  vis.add(mesh);
  mesh.bind(skeleton);
  return mesh;
}

/** The hand's joints turned as it's sculpted and bound: open, its fingers a little spread, or `closed` in its fist. */
function poseToSculpt(h: Hand, closed: boolean): void {
  if (!closed) {
    // (a fighter's one hand is sculpted with its thumb part of the way to its fist, `REST_THUMB`: sculpted held wide
    // open and carried all the way across for the fist, the skin from it to the palm was drawn out into a flat sheet,
    // from the hand demo: "it didn't make it better", the thumb a webbed slab)
    const fist = h.build.fist ? closedFistPose(h)[h.f.length] : null;
    poseHand(h, 0, SCULPT_SPREAD);
    if (fist) h.thumb.j.forEach((j, n) => j.quaternion.slerp(fist[n], FIST_SHAPE.restThumb));
    return;
  }
  const turns = closedFistPose(h);
  [...h.f, h.thumb].forEach((digit, i) => digit.j.forEach((j, n) => j.quaternion.copy(turns[i][n])));
}

/** The hand's shape sculpted afresh on its joints, posed as it's sculpted (the lab's `hands` times it). */
export function sculptAfresh(h: Hand, closed = false): HandGeometries {
  poseToSculpt(h, closed);
  const { digits } = h.build;
  const fingers = h.f.map((d, i) => ({ j: d.j, len: d.len, width: FINGERS[i].width * digits }));
  const thumb = { j: h.thumb.j, len: h.thumb.len, width: THUMB.width * digits };
  return sculptHand(h.vis, fingers, thumb, -h.s, h.build, closed);
}

/** A side's hand (`s`) of `build` sculpted on joints of its own, as `buildHand` places them: what a worker sculpts. */
export function sculptSide(s: number, build: HandBuild = PLAIN, closed = false): HandGeometries {
  return sculptedSide(s, build, closed).shape;
}

/** A side's hand by its joints alone, nothing sculpted on it: what a pose is read from. */
export function jointedSide(s: number, build: HandBuild = PLAIN): Hand {
  const vis = new Node();
  const f = FINGERS.map((spec) => digitOn(vis, s, spec, build));
  const thumb = digitOn(vis, s, THUMB, build);
  return { vis, f, thumb, s, build } as Hand;
}

/** `sculptSide`'s shape with the hand it was sculpted on, posed as it was (the hand reference reads its joints:
 *  `tools/handref`). */
export function sculptedSide(s: number, build: HandBuild = PLAIN, closed = false): { shape: HandGeometries; hand: Hand } {
  const hand = jointedSide(s, build);
  return { shape: sculptAfresh(hand, closed), hand };
}

/** The side and build a worker named by `handKey` sculpts. */
export function sideNamed(name: string): { s: number; build: HandBuild; closed: boolean } {
  const [side, build] = name.split(' ');
  return { s: parseInt(side, 10), build: HAND_BUILDS[build] ?? PLAIN, closed: name.includes(SHUT_NAMED) };
}

/** Where each side's hand of each build was sculpted (by `handKey`): by a worker as the game loaded, or on the page
 *  (its worker failed, or the hand was built before it was done). The lab's `hands` reads it. */
export const SCULPTED_BY = new Map<string, 'worker' | 'page'>();

/** `made` kept as the shape of `key`'s hands, shared by every hand of that side and build (a model's dispose keeps
 *  it). */
function keep(key: string, made: HandGeometries, by: 'worker' | 'page'): HandGeometries {
  for (const geometry of Object.values(made)) geometry.userData.shared = true;
  SCULPTED.set(key, made);
  SCULPTED_BY.set(key, by);
  return made;
}

/** The hand's shape, sculpted once for its side and build (by a worker while the game loads, `preloadHands`; here, if
 *  it wasn't) and shared by every hand of it after. */
function sculpted(h: Hand, closed = false): HandGeometries {
  const key = handKey(h.s, h.build, closed);
  return SCULPTED.get(key) ?? keep(key, sculptAfresh(h, closed), 'page');
}

/** The already sculpted hands, cloned for a worker that needs the same detail. */
export function handInputs(fighter: boolean): Map<string, PackedHand> {
  const result = new Map<string, PackedHand>();
  for (const [key, made] of SCULPTED) {
    if (sideNamed(key).build.fist === fighter) result.set(key, packHand(made).packed);
  }
  return result;
}

/** Installed only on a fresh construction worker. */
export function useHandInputs(inputs: Map<string, PackedHand>): void {
  for (const [key, hand] of inputs) keep(key, unpackHand(hand), 'worker');
}

/** what a worker's name ends in where its hand is sculpted coarse (`hands.worker.ts` reads it) */
export const COARSE_NAMED = ' coarse';

/** Both hands sculpted in workers of their own while the game loads (a side took a quarter of a second on the main
 *  thread); a worker that fails leaves its side to the first hand built. Its side is its name, read as it starts: a
 *  message waits for the page's main thread to pass it on (core/textures.ts `preloadTextures`). */
export async function preloadHands(coarse = false): Promise<void> {
  // (the page's own sculpts too: a side whose worker fails, or built before it's done; a coarse one is simplified once
  // its simplifier has loaded, which this waits for too)
  const simplifier = setHandsCoarse(coarse).catch(() => undefined);
  if (typeof Worker === 'undefined') return simplifier;
  const side = (s: number, build: HandBuild, closed = false) => new Promise<void>((resolve) => {
    const key = handKey(s, build, closed);
    let worker: Worker;
    try {
      const name = `${key}${coarse ? COARSE_NAMED : ''}`;
      worker = new Worker(new URL('./hands.worker.ts', import.meta.url), { type: 'module', name });
    } catch {
      resolve();
      return;
    }
    // Let the worker close itself after its cache write.
    worker.onmessage = (e: MessageEvent<PackedHand | null>) => {
      if (e.data && !SCULPTED.has(key)) keep(key, unpackHand(e.data), 'worker');
      resolve();
    };
    worker.onerror = () => {
      worker.terminate();
      resolve();
    };
  });
  // (every build's: each hero is built at boot, `game/warmup.ts`; skip dead shut-fist sculpts while `FIST_SCULPT` is off)
  const builds = Object.values(HAND_BUILDS);
  const sides = builds.flatMap((build) => [1, -1].flatMap((s) => [
    side(s, build),
    ...(FIST_SCULPT && build.fist ? [side(s, build, true)] : []),
  ]));
  await Promise.all([...sides, simplifier]);
}

/** A hand's joints on the rig's hand joint, with nothing drawn on them: `s` +1 left, -1 right, `k` its scale. */
export function jointsOf(hand: Node, s: number, k = 1, build: HandBuild = PLAIN): HandJoints {
  const vis = joint(hand);
  vis.scale.setScalar(k);
  // (the hand as it's drawn, which the body's measures read: `hold` turns it on the joint, which is only the wrist.
  // Found by its meshes' mark, the wrist was read off the joint once they were sculpted: anatomy.ts `drawnHand`)
  vis.userData.drawnHand = true;
  return { vis, f: FINGERS.map((spec) => digitOn(vis, s, spec, build)), thumb: digitOn(vis, s, THUMB, build), s, build };
}

/**
 * Build a hand on the rig's hand joint (forearm along -Y; the palm faces -Z, so a finger curls with +X
 * rotation; `s` +1 left, -1 right, the thumb on the inner side). `glove` covers the palm and first
 * knuckles, `skin` the rest; `k` scales it. With `bareSkin`, the hand can be bare (`bare`). `build` sizes its digits
 * and palm (`build.ts`).
 */
export function buildHand(hand: Node, s: number, glove: Material, skin: Material, k = 1,
  bareSkin?: Material, build: HandBuild = PLAIN, finish?: (h: Hand) => void): Hand {
  const joints = jointsOf(hand, s, k, build), { vis, f, thumb } = joints;
  const h = { ...joints, made: { glove, skin, bareSkin, k, finish } } as Hand;
  // bound to its joints as it was sculpted
  poseToSculpt(h, false);
  const shape = sculpted(h);
  let top: Node = vis;
  while (top.parent) top = top.parent;
  top.updateMatrixWorld(true);
  const bones = [vis, ...f.flatMap((d) => d.j), ...thumb.j] as unknown as Bone[];
  const skeleton = new Skeleton(bones);
  h.skin = skinnedOn(vis, shape.tips, skin, skeleton, true);
  // (a fighter's bare skin a geometry of its own over the sculpt's buffers: its fist swaps its points, normals and
  // colours for the shut ones, `shadeShut`, and on the one geometry every fighter's hand of that side took them with it)
  h.bareSkin = bareSkin ? skinnedOn(vis, build.fist ? ownShell(shape.skin) : shape.skin, bareSkin, skeleton, true) : null;
  h.glove = skinnedOn(vis, shape.glove, glove, skeleton, true);
  // (the skin shaded by the colours its sculpt gave it, `shadeSkin`: each mesh's own copy of the material, which other
  // skin without them shares)
  for (const m of [h.skin, h.bareSkin]) if (m) (m.material as LitMaterial).vertexColors = true;
  for (const m of [h.skin, h.bareSkin]) if (m) {
    const material = m.material as LitMaterial;
    // The fighter's wider hand shows the repeat of the transverse folds at the glove's scale.
    if (build.fist) triplanar(material, GRAIN_TILE * 0.45);
    wrinkled(material);
  }
  h.nails = skinnedOn(vis, shape.nails, skin, skeleton, false);
  const nail = h.nails.material as LitMaterial;
  // (a fighter's bare fists are seen close through his own eyes, each a quarter of the view: tinted as the others'
  // his nails were lost in the skin, from play: "need nails too")
  if (build.fist) nail.color.lerp(NAIL_NEAR, NAIL_PINK_NEAR);
  else nail.color.multiply(NAIL_SKIN).lerp(NAIL_TINT, NAIL_PINK);
  nail.roughness = build.fist ? NAIL_ROUGH_NEAR : NAIL_ROUGH;
  // (its fold, moon and free edge, `nailShade` in handShape.ts)
  nail.vertexColors = true;
  if (build.fist && bareSkin && FIST_SCULPT) shutOf(h, bones, bareSkin, skin);
  bare(h, false);
  // Apply the hero’s surface details in the same bind pose as the sculpt and its studio copy.
  finish?.(h);
  // (unposed, as its joints were before it was sculpted)
  for (const d of [...f, thumb]) for (const j of d.j) j.rotation.set(0, 0, 0);
  return h;
}

/** whether a fighter's fist is a sculpt of its own, shown in place of his hand's while it's shut (`shutOf`). Off: his
 *  one hand, its fingers swept and its skin whole (`handShape.ts`' `universal`), is bent into its fist as into any
 *  pose. The two never matched: the sculpt's fingers, skins of their own, came out from under the back of the hand as
 *  balls with a hard edge where the hand's own skin runs over its knuckles (from the hand demo: "I'm concerned why
 *  this is different on the knuckles"). Its code is kept. */
const FIST_SCULPT = false;

/** `h`'s bare skin and nails sculpted shut, bound to its joints closed in its fist (a skeleton of their own: the
 *  open meshes' is bound open), hidden until it's shut. */
function shutOf(h: Hand, bones: Bone[], bareSkin: Material, skin: Material): void {
  poseToSculpt(h, true);
  const shape = sculpted(h, true);
  h.vis.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  const fist = skinnedOn(h.vis, shape.skin, bareSkin, skeleton, true);
  const material = fist.material as LitMaterial;
  material.vertexColors = true;
  wrinkled(triplanar(material, GRAIN_TILE * 0.45));
  const nails = skinnedOn(h.vis, shape.nails, skin, skeleton, false);
  const nail = nails.material as LitMaterial;
  nail.color.copy(material.color).lerp(NAIL_TINT, 0.45);
  nail.vertexColors = true;
  nail.roughness = NAIL_ROUGH;
  fist.visible = false;
  nails.visible = false;
  h.shut = { skin: fist, nails, on: false };
}

/** The hand's skin as it's drawn bare (or what the glove leaves bare): a fighter's sculpted shut while his fist is. */
export function drawnSkin(h: Hand): SkinnedMesh {
  return h.shut?.on ? h.shut.skin : h.bareSkin ?? h.skin;
}

/** A fighter's bare hand shown shut in its fist (`on`), or open: its sculpt shut in place of its open one. A gloved
 *  hand, or one with no sculpt shut, keeps its own. */
export function shut(h: HandJoints, on: boolean): void {
  if (!isDrawn(h)) return;
  if (!on) {
    fistCore(h, null);
    // (its fingers' roots back where a fist's drop took them from, `fistRoot`)
    for (const digit of h.f) if (digit.j[0].userData.rest) digit.j[0].position.copy(digit.j[0].userData.rest as Vec3);
  }
  const closed = h.shut;
  if (!closed || !h.bareSkin) return;
  const want = on && !h.glove.visible;
  if (closed.on === want) return;
  closed.on = want;
  closed.skin.visible = want;
  closed.nails.visible = want;
  h.bareSkin.visible = !want && !h.glove.visible;
  h.nails.visible = !want;
}

/** A hand built as `h` was (its side, its materials and its scale) on `joint`, bare as `h` is: the lab's `hands`
 *  pictures one alone. */
export function handLike(h: Hand, on: Node): Hand {
  const { glove, skin, bareSkin, k } = h.made;
  const copy = buildHand(on, h.s, glove, skin, k, bareSkin, h.build, h.made.finish);
  bare(copy, !h.glove.visible);
  return copy;
}

/** the hand bare (no hands item worn: no glove, in its bare skin when it was built with one, else its skin whole), or
 *  in its glove */
export function bare(h: Hand, on: boolean): void {
  shut(h, false);
  h.glove.visible = !on;
  if (!h.bareSkin) {
    const shape = SCULPTED.get(handKey(h.s, h.build))!;
    h.skin.geometry = on ? shape.skin : shape.tips;
    return;
  }
  h.bareSkin.visible = on;
  h.skin.visible = !on;
}

/** The hand as capsules from its own joints, each `[from, to, radius]` (what a skirt keeps clear of, `SkirtLimbs`): its palm's
 *  two edges, its index, middle and little fingers and its thumb (one capsule down the wrist missed the palm and the curled
 *  fingers; without the middle finger, the longest, a relaxed hand's fingertips went into the robe beside it) */
export function handCapsules(h: HandJoints): [JointPoint, JointPoint, number][] {
  const end = (o: Node, x = 0, y = 0): JointPoint => [o, new Vec3(x, y, 0)], tip = (d: Digit): JointPoint => end(d.j[d.j.length - 1], 0, -d.len[d.len.length - 1]);
  const [ix, md, , lt] = h.f, edge = (d: Digit): [JointPoint, JointPoint, number] => [end(h.vis, d.j[0].position.x * 0.9, -0.025), end(d.j[0]), 0.02];
  return [edge(ix), edge(lt), ...[ix, md, lt, h.thumb].flatMap((d) => [[end(d.j[0]), end(d.j[1]), d.r], [end(d.j[1]), tip(d), d.r]] as [JointPoint, JointPoint, number][])];
}

/** how far the open hand's thumb is turned about its own length from the fingers' way (rad): a thumb lies about a
 *  quarter turn round from the fingers, its pad towards the palm and the index finger, its nail up and out from
 *  the hand. Unturned, its nail faced the fingers and it bent away from the palm (from play, of the nail: "should
 *  be positioned differently", #425) */
export const THUMB_ROLL = -1.3;

/** A hanging thumb lies beside the index with its pad turned in. Bend mainly at
 * the knuckle, leaving the tip almost straight. Fade out as the hand takes hold. */
export function relaxHand(h: HandJoints, share = 1, dressed = false): void {
  if (share <= 0) return;
  const { s } = h, [base, knuckle, tip] = h.thumb.j;
  // Slightly more flexion toward the little finger, with the tips converging.
  // A partial bowstring hook left the little finger tucked up under the others.
  h.f.forEach(({ j }, i) => {
    // The dressed knuckles sit forward of the finger axes. Start the arc at
    // the palm so the first segment doesn't kick back before the middle joint.
    const root = dressed ? 0.31 + i * 0.035 : 0.04 + i * 0.04;
    const curl = (dressed ? 0.20 : 0.30) + i * 0.035;
    j[0].rotation.x += (root - j[0].rotation.x) * share;
    j[0].rotation.z += (-s * (i - 1.5) * (dressed ? 0.036 : 0.008) - j[0].rotation.z) * share;
    j[1].rotation.x += (curl - j[1].rotation.x) * share;
    j[2].rotation.x += (curl * (dressed ? 0.45 : 0.65) - j[2].rotation.x) * share;
  });
  _q.copy(base.quaternion);
  // The dressed hand turns its thumb back toward the palm in thumbRests.
  // Give it more opposition here, leaving the turn on held objects alone.
  base.rotation.set(dressed ? 0.82 : 0.7, s * 0.16, -s * (h.build.fist ? 0.4 : 0.54));
  base.rotateY(s * THUMB_ROLL);
  if (share < 1) base.quaternion.slerp(_q, 1 - share);
  // The dressed thumb already bends toward the index in its bind pose.
  knuckle.rotation.x += ((dressed ? 0.21 : 0.4) - knuckle.rotation.x) * share;
  tip.rotation.x += (0.06 - tip.rotation.x) * share;
}

/**
 * Pose an open or gesturing hand: `curl` bends every finger into the palm (0 flat, ~1.4 a fist),
 * `spread` fans them, `point` straightens the index and middle fingers (the other two stay curled),
 * `twitch` a tremor. Also lets go of anything held.
 */
export function poseHand(h: HandJoints, curl: number, spread: number, point = 0, t = 0, twitch = 0): void {
  h.holds = null;
  shut(h, false);
  if (h.build.fist && isDrawn(h)) shadeShut(h, false);
  h.vis.position.set(0, 0, 0); h.vis.quaternion.identity();
  const s = h.s;
  h.f.forEach((f, i) => {
    const c = (i < 2 ? curl * (1 - point) : curl + point * 1.1) * (0.9 + i * 0.07) + Math.sin(t * 23 + i * 1.7) * twitch;
    f.j[0].rotation.set(c * 0.8, 0, s * (i - 1.5) * spread * 0.3);
    f.j[1].rotation.set(c * 1.1, 0, 0);
    f.j[2].rotation.set(c * 0.75, 0, 0);
  });
  thumbAcross(h, curl * 0.6 + point * 0.5, spread);
}

/**
 * A book (or any board) pinched at its end, its end in the web of the hand `end` m down the hand from the wrist: the
 * fingers near straight along its far face, `board` m before the palm, and the thumb round its end onto its near face,
 * `thick` m further (m, the world's), its pad on it: its first two bones round the end, the second ending just past it
 * at the near face's level, the last laid along that face. As a person takes a book by its spine: the fingers on one
 * board, the thumb on the other (closed round it as round a handle, the fingers went on round into the book; the thumb
 * straight from its root to the near face, it cut through the book's corner by its spine, 18 mm into a thick one; each
 * bone aimed at the corner, the one that reached it went on past it, the tip 42 mm off the face). A book too thick for
 * its first two bones to reach round (a tome of 75 mm) has them straight at the corner and the last turned down onto the
 * face, its pad at the top of the near board (laid along the face from there, it stood 18 mm into the book). Each
 * finger is curled till its own pad lies on the far face (one curl for all, the little finger stood off the board as
 * the middle one pressed into it). `open` swings the thumb whole at its root off the near face (rad), as a hand lets go
 * (opened by a thicker book's hold instead, its last bone went 5 mm into the board before it left it). `round` brings
 * the thumb from the near face round to the end itself (`RoundEnd`).
 */
export function pinch(h: HandJoints, board: number, thick: number, end: number, open = 0, round: RoundEnd = {}): void {
  const { spine = 0, slant = 0, at = 0, over = THUMB_OVER } = round;
  layFlat(h, board);
  const k = h.vis.scale.x, t = h.thumb, root = t.j[0].position, [a, b] = t.len;
  // (round to the end itself: its last bone turned out along the end first, under the board yet, then all of it up beside
  // the end's middle, near straight along it, wide of both on its way. Up at once, it went through the board's corner)
  const turns = clamp(spine * 2, 0, 1), rises = Maths.smoothstep(spine, 0.5, 1), out = Math.sign(root.x);
  // (where it goes round: past the end by its own round and a hair, at the near face's level, its pad on it)
  const wide = (THUMB_ROUND.wide - Math.max(0, thick - THUMB_ROUND.thick) * THUMB_ROUND.less) * Math.sin(Math.PI * spine), under = -(board + thick) / k - t.r - wide;
  // (the end where the thumb is, slanting across the hand: taken as far down the hand there as at its middle, his tip was
  // 3 mm in under a book, all of him beside its spine, and nothing held it)
  const ends = -end / k - (Math.abs(root.x) - at / k) * Math.tan(slant);
  const clear = wide + (t.r + over * (1 - rises)) / Math.cos(slant);
  const corner = _x.set(root.x, ends + clear, under + rises * (thick / 2 / k + t.r + wide)), alongEnd = _fc.set(out * Math.cos(slant), -Math.sin(slant), 0);
  const from = _y.copy(corner).sub(root), back = from.dot(alongEnd), reach = THUMB_ALONG * (a + b);
  corner.addScaledVector(alongEnd, rises * (Math.sqrt(Math.max(0, back * back - from.lengthSq() + reach * reach)) - back));
  // (its middle knuckle where its first bone from the root and its second to the corner meet, bowed away from the end:
  // the end on the inside of its curl, as round a handle)
  const gap = _z.copy(corner).sub(root), d = gap.length(), way = _d.copy(gap).divideScalar(d);
  const along = clamp((d * d + a * a - b * b) / (2 * d), -a, a);
  const off = Math.sqrt(Math.max(0, a * a - along * along)), middle = _u.set(root.x, ends, -(board + thick / 2) / k);
  const bow = _s.copy(root).addScaledVector(way, along).sub(middle);
  bow.addScaledVector(way, -bow.dot(way)).normalize();
  const knuckle = _y.copy(root).addScaledVector(way, along).addScaledVector(bow, off);
  // (its last bone square in from the end, along the near face)
  const last = _fd.set(-out * Math.sin(slant), -Math.cos(slant), 0), ways = [_fa.copy(knuckle).sub(root), _fb.copy(corner).sub(knuckle), last], turned = _q.identity();
  if (d > a + b) {
    // (short of the corner: the last bone from where the second ends down onto the near face, as far as it reaches)
    const end2 = _y.copy(root).addScaledVector(gap, (a + b) / d), across = clamp((corner.z - end2.z) / t.len[2], -1, 1);
    last.multiplyScalar(Math.sqrt(1 - across * across)).setComponent(2, across);
  }
  last.multiplyScalar(Math.cos(turns * Math.PI / 2)).addScaledVector(alongEnd, Math.sin(turns * Math.PI / 2));
  // (each bone swung the least way from where `poseHand` has it to its way, its roll about its length kept: turned
  // from straight down the hand, it lost the rest thumb's roll, and from the open book's hold to a pinch it turned
  // half round about its length, 10 degrees a frame, its nail to the book)
  ways.forEach((way, n) => {
    const rest = _q2.copy(turned).multiply(t.j[n].quaternion);
    const swing = _q3.setFromUnitVectors(_u.set(0, -1, 0).applyQuaternion(rest), way.normalize());
    const want = swing.multiply(rest);
    t.j[n].quaternion.copy(turned).invert().multiply(want);
    turned.copy(want);
  });
  // (off the near face, or straight back off the end)
  if (open) t.j[0].quaternion.premultiply(_q.setFromAxisAngle(_u.set(1 - rises, 0, rises * out), open));
}
/** how far off a book a thumb goes at most on its way from under it to its end (m): kept to its faces, it was 5 mm in
 *  one, a hand being a few frames behind its hold; 7 mm off them, once it went far enough under one to bear it, it was
 *  7 mm in it still, and 12 mm off, 3 mm in the shortest as he took it up. Past `thick`, it's that much `less` for each
 *  metre more: round a tome of 70 mm 12 mm off, his thumb at its full stretch, its middle joint snapped 24 degrees over a
 *  sixtieth of the way (at 14 mm it snaps round one of 45) */
const THUMB_ROUND = tunable('thumbRound', { wide: 0.013, thick: 0.05, less: 0.2 });
/** A pinching thumb's way from under a book round to its end (`pinch`): a book that lies on another has no room for a
 *  thumb under it. */
export interface RoundEnd {
  /** how much of the way round it is (0 under the board, 1 along the end) */
  spine?: number;
  /** how far the fingers slant from square to the end toward the thumb's side (rad), which the thumb along the end leans
   *  back from: square to the fingers, its tip stood 47 mm off the spine */
  slant?: number;
  /** how far across the hand from its middle the end's place down it is given (m) */
  at?: number;
  /** how far past the end its second bone ends, its own round aside (m): the less, the more of its last is under */
  over?: number;
}
/** how near straight a thumb lies along the end of a book it holds by it (a share of its first two bones' length) */
const THUMB_ALONG = 0.95;
/** how far a pinching hand's fingers curl (`poseHand`'s): near straight, lying along the board */
const PINCH_CURL = 0.04;
/**
 * The hand's fingers laid on a board `board` m before the palm (the world's): each curled (`curlOnto`) till its own pad
 * lies on it, for its own length and its knuckle's place. One curl for every finger, the little one stood off a board as
 * the middle one pressed into it, and fingers given a hand's rest curl went 9 mm into a book held open on them.
 * `slant` (rad) turns the board about the hand's length through the thumb's root, a sheet's edge held there
 * (`sheetHold.ts`): laid on the palm's plane, the fingers furthest from the edge of a sheet turned so went through it.
 */
export function layFlat(h: HandJoints, board: number, slant = 0): void {
  poseHand(h, PINCH_CURL, 0.12);
  const k = h.vis.scale.x, edge = h.thumb.j[0].position;
  const normal = _x.set(Math.sin(slant), 0, Math.cos(slant));
  const level = normal.x * edge.x - normal.z * board / k;
  for (const f of h.f) curlOnto(f, normal, level + f.r);
}

/** A board's face in the world: a point on it and its normal, out of it toward the hand laid on it. */
export interface Board { at: Vec3; normal: Vec3 }

/**
 * The hand's fingers laid on `board` wherever the hand is now (its arm posed): each curled till its own pad lies on the
 * board's face. Laid on a board a fixed way before the palm, as the open book rose to be read and his hands came after
 * it, the board wasn't where the palm's aim had it and his fingertips went 16 mm into its cover.
 */
export function layOn(h: HandJoints, board: Board): void {
  poseHand(h, PINCH_CURL, 0.12);
  h.vis.updateWorldMatrix(true, false);
  _m.copy(h.vis.matrixWorld).invert();
  const at = _y.copy(board.at).applyMatrix4(_m), normal = _x.copy(board.normal).transformDirection(_m);
  for (const f of h.f) curlOnto(f, normal, normal.dot(at) + f.r);
  thumbOff(h, normal, normal.dot(at));
}

/**
 * The thumb turned at its root just far enough off a board (its face `level` along `normal`, in the hand's own frame) that
 * none of it lies in it: a hand at rest tucks its thumb under the palm, and laid on the open book as it rose, the thumb
 * went 6.5 mm into its cover.
 */
function thumbOff(h: HandJoints, normal: Vec3, level: number): void {
  const t = h.thumb, root = t.j[0], rest = _q.copy(root.quaternion);
  const into = () => {
    root.updateMatrixWorld(true);
    let most = 0;
    for (let n = 1; n <= t.j.length; n++) {
      const p = n < t.j.length ? t.j[n].getWorldPosition(_z) : t.j[n - 1].localToWorld(_z.set(0, -t.len[n - 1], 0));
      most = Math.max(most, level + t.r - normal.dot(p.applyMatrix4(_m)));
    }
    return most;
  };
  if (into() <= 0) return;
  // (turned about the way across it and the board's normal, its tip coming up off the board)
  const tip = t.j[t.j.length - 1].localToWorld(_s.set(0, -t.len[t.len.length - 1], 0)).applyMatrix4(_m).sub(root.position);
  const axis = _d.crossVectors(tip, normal).normalize(), turned = _q2;
  let lo = 0, hi = 1.2;
  for (let n = 0; n < 16; n++) {
    const a = (lo + hi) / 2;
    root.quaternion.copy(turned.setFromAxisAngle(axis, a)).multiply(rest);
    if (into() > 0) lo = a; else hi = a;
  }
  root.quaternion.copy(turned.setFromAxisAngle(axis, hi)).multiply(rest);
}
/** a finger's joints' shares of its curl, root to tip (`poseHand`'s) */
const CURL_SHARES = [0.8, 1.1, 0.75];

/** Finger `f` curled (by `poseHand`'s shares, its spread kept) till its tip's middle is `level` along `way` (the hand's
 *  own frame and units; `way` out of the hand's back, +z, gives how far out of it: before the palm is less), found by
 *  halving. */
function curlOnto(f: Digit, way: Vec3, level: number): void {
  const tipAt = (c: number) => {
    const root = f.j[0].position;
    let y = root.y, z = root.z, phi = 0;
    for (let n = 0; n < 3; n++) { phi += c * CURL_SHARES[n]; y -= f.len[n] * Math.cos(phi); z -= f.len[n] * Math.sin(phi); }
    return way.x * root.x + way.y * y + way.z * z;
  };
  let lo = -0.2, hi = 0.8;
  for (let n = 0; n < 24; n++) { const c = (lo + hi) / 2; if (tipAt(c) > level) lo = c; else hi = c; }
  const c = (lo + hi) / 2;
  for (let n = 0; n < 3; n++) f.j[n].rotation.x = c * CURL_SHARES[n];
}

/** The thumb swung across the palm by `tc` as the hand closes, and in from the side (held out at the open hand's 43
 *  degrees, a fist's thumb stood off the fingers, a loop in the air). */
function thumbAcross(h: HandJoints, tc: number, spread: number): void {
  const s = h.s;
  h.thumb.j[0].rotation.set(0.25 + tc * 0.45, s * (0.3 + tc * 0.5), -s * (0.75 - spread * 0.45 - tc * 0.4));
  h.thumb.j[0].rotateY(s * THUMB_ROLL);
  h.thumb.j[1].rotation.set(tc * 0.5, 0, 0);
  h.thumb.j[2].rotation.set(tc * 0.6, 0, 0);
}

/**
 * A fist clenched after `hold` has turned the hand onto its knuckles' line: each finger folded at its knuckle, its
 * middle joint and its last (`bends`, rad: about a real fist's 90, 100 and 55 degrees), each a little more than the
 * one before it from the index, close together, the tips in the palm; the thumb left as `hold` wrapped it round its
 * handle (over the index finger round a thin one), or swung across by `thumb` as `poseHand`'s is; the hand's turn left
 * as `hold` set it. `lab hands --poses clenched` pictures the warrior's from six sides. Wrapped round a handle the fingers hooked round an
 * empty space before the palm, a claw (from play, "like someone with arthritis"); with the thumb left on the handle
 * it stood off the fingers (an adversarial review); `poseHand`'s fist bends the knuckles 0.8 of its curl alone, the
 * fingers hooked from the side.
 */
export function clench(h: HandJoints, bends: readonly number[], thumb: number): void {
  shut(h, false);
  h.f.forEach((f, i) => {
    const more = 1 + 0.04 * i;
    for (let n = 0; n < 3; n++) f.j[n].rotation.set(bends[n] * more, 0, 0);
  });
  if (thumb > 0) thumbAcross(h, thumb, 0);
}

const _fingers = Array.from({ length: 15 }, () => new Quat()), _closed = new Quat();
/** The hand closed `share` of the way from how it is posed to the fist `clench` makes of `bends` and `thumb`. */
export function closeHand(h: HandJoints, bends: readonly number[], thumb: number, share: number): void {
  if (share <= 0) return;
  const joints = [...h.f.flatMap((finger) => finger.j), ...h.thumb.j];
  joints.forEach((joint, i) => _fingers[i].copy(joint.quaternion));
  clench(h, bends, thumb);
  // (the fist's turn taken aside first: blended into itself, the hand stayed open at any share short of the whole)
  if (share < 1) joints.forEach((joint, i) => joint.quaternion.slerpQuaternions(_fingers[i], _closed.copy(joint.quaternion), share));
}

// Keep the index and middle striking face square to the forearm. The old 117 degree fold left a ring under it.
const STRIKE_BEND = Maths.degToRad(96);
/** A fighter's fist (`HandBuild.fist`), tunable (`tools/handref` fits it to a real fist): `strike` its knuckle joints'
 *  bend (degrees); `crease` each finger's tip centre at the palm's middle crease (y, z in metres, index first, with
 *  room for the pads: the little finger has less reach); `fan` each shaft's turn inward (degrees: the index seats
 *  inside the thenar mound and the little finger closes the outer slit). */
// (`shift` moves every finger's `crease` together, y and z)
const FIST_SHAPE = tunable('fistShape', {
  strike: 86,
  crease: [-0.086, -0.011, -0.088, -0.0075, -0.086, -0.011, -0.08, -0.011],
  fan: [3, 1.2, -1.9, -5.8],
  shift: [0, 0.004],
  // the thumb's root turned in over the fingers past where it was solved, and its last joint bent more (degrees)
  // how far towards its fist the thumb is held as the hand is sculpted (0 wide open, 1 shut)
  restThumb: 0.3,
  // how far past the middle finger towards the ring finger the thumb's tip is aimed (a share), and how far along
  // their middle segments it lies
  thumbOn: [0, 0.5],
});
// The thumb laid over the closed fingers as a boxer's lies: its bone in the palm aimed at the fist's corner beside
// the index (`corner` of the way down the index's first phalanx, off its side), so its knuckle and the mound under it
// fill the side of the fist; its middle bone from there onto the front of the index's middle phalanx, at whatever
// point of it the bone reaches; its last bone on across to the middle finger's at the same share; each off the
// finger's bone by their radii summed (`press`, a little under: skin pressed on skin). Aimed at one point on the middle
// finger with its bone in the palm held down the mound, it took up its spare length in an arch, a loop standing off the
// fingers with a hole under it (from play: "he still has sperm in his fist"); with its last joint placed first and its
// knuckle wherever its bones met, the joint stood near the end of its reach, the thumb a straight stick standing off
// the fist from the wrist with the web open under it (from play: "this is not a natural fist shape").
const THUMB_ON = { corner: 1, front: 0.5, round: Math.PI / 3, press: 0.75 };
/** the shares along the index's middle phalanx and the turns round its front its middle bone's end is tried at */
const THUMB_TRIES = { shares: 20, turns: 9 };
// A fingertip's pad's half-depth over its finger's half-width at its root: a thicker finger's tip sits further off
// the palm by the difference (`HandBuild.digits`).
const PAD_DEPTH = 0.58;
// The rest joints and lengths are the same for every hand of a side and build. Solve once, outside the animation
// loop.
const CLOSED_FISTS = new Map<string, Quat[][]>();

/**
 * How a bare fist's outer knuckles drop (`fistRoot`): where their metacarpals turn from, down the hand from its
 * joint (`pivot`, y, m); each finger's turn there, index first (degrees: the index's and the middle finger's
 * metacarpals are fixed to the wrist, the ring's and the little finger's are not, and drop towards the palm as a
 * fist tightens, so the knuckle row is an arch); and how far below the pivot the palm's skin has all of it (`eased`).
 */
const FIST_DROP = tunable('fistDrop', { pivot: -0.032, turns: [0, 0, 5, 11], eased: 0.02 });

/** whether `h`'s fist is its bare skin's: the one whose skin drops with its knuckles (`fistBones.ts`; a glove's
 *  doesn't, so a gloved fist's knuckles stay in their row) */
const fistDrops = (h: Hand): boolean => !!h.build.fist && !!h.bareSkin && !h.glove.visible;

/** finger `i`'s root in `h`'s fist, `pose` its closed pose: its place and its three joints' turns, its metacarpal
 *  dropped (`drops`) or not. */
function fistRoot(h: Hand, i: number, pose: Quat[][], drops: boolean): { at: Vec3; turns: Quat[] } {
  const root = h.f[i].j[0];
  const rest = (root.userData.rest ??= root.position.clone()) as Vec3;
  const turn = drops ? Maths.degToRad(FIST_DROP.turns[i]) : 0;
  if (turn === 0) return { at: rest.clone(), turns: pose[i] };
  const dy = rest.y - FIST_DROP.pivot, c = Math.cos(turn), s = Math.sin(turn);
  const down = new Quat().setFromAxisAngle(new Vec3(1, 0, 0), turn);
  return {
    at: new Vec3(rest.x, FIST_DROP.pivot + c * dy, rest.z + s * dy),
    turns: [down.multiply(pose[i][0]), pose[i][1], pose[i][2]],
  };
}

/** Solve two bent links from their lengths and the distance to their endpoint. */
function linkBend(a: number, b: number, distance: number): number {
  return Math.acos(clamp((distance ** 2 - a ** 2 - b ** 2) / (2 * a * b), -1, 1));
}

/** The warrior's bare fist, solved from the rest joints with the fingertips seated at the palm's crease. */
function closedFistPose(h: Hand): Quat[][] {
  // Leave the first phalanges sloping forward so their folded pads stand clear of the heel of the hand.
  const strike = h.build.fist ? Maths.degToRad(FIST_SHAPE.strike) : STRIKE_BEND;
  const rotations = h.f.map((digit, i) => {
    const root = digit.j[0].position;
    const [a, b, c] = digit.len;
    const yaw = Maths.degToRad(-h.s * FIST_SHAPE.fan[i]);
    // (the crease on a deeper palm deeper, and the tip off it by its pad: the plain hand's numbers for its build)
    const [creaseY, creaseZ] = FIST_SHAPE.crease.slice(i * 2, i * 2 + 2);
    const [y, plainZ] = [creaseY + FIST_SHAPE.shift[0], creaseZ + FIST_SHAPE.shift[1]];
    const { deep, digits } = h.build;
    const z = plainZ * deep - PAD_DEPTH * FINGERS[i].width * (digits - 1);
    // In the finger's plane, start at the end of the proximal phalanx and solve backwards from the tip.
    const dy = y - root.y + a * Math.cos(strike);
    const dz = (z - root.z) / Math.cos(yaw) + a * Math.sin(strike);
    const last = Math.min(Maths.degToRad(80), linkBend(b, c, Math.hypot(dy, dz)));
    const angle = Math.atan2(-dz, -dy) + 2 * Math.PI - Math.atan2(c * Math.sin(last), b + c * Math.cos(last));
    const pip = clamp(angle - strike, 0, Maths.degToRad(110));
    const q = new Quat().setFromEuler(new Euler(strike, yaw, 0, 'YXZ'));
    const bend = (r: number) => new Quat().setFromEuler(new Euler(r, 0, 0));
    return [q, bend(pip), bend(last)];
  });

  // (on the hand's one skin the thumb is laid across the fingers by its own solve, `thumbLaid`)
  const thumb = FIST_SCULPT ? thumbOver(h, rotations) : thumbLaid(h, rotations, thumbOver(h, rotations));
  rotations.push(thumb);
  return rotations;
}

/** where a fist's thumb lies on its fingers (`thumbLaid`): how far along the index's and the middle finger's middle
 *  segments from their middle joints (a share), how hard it presses on them (a share of their radii summed), and its
 *  two joints' ranges (rad) */
const THUMB_LAID = { along: 0.8, press: 0.9, knuckle: [0, 0.96], last: [-0.1, 1.4] };
/** the solve's first steps (rad), halved `THUMB_LAID_ROUNDS` times */
const THUMB_LAID_STEP = 0.35;
const THUMB_LAID_ROUNDS = 9;

/**
 * A fist's thumb laid across its fingers: its last joint on the index's middle segment and its tip on the middle
 * finger's, each off the finger's bone by their radii, its knuckle kept out of the index finger. Its root turned any
 * way and its two joints bent within their ranges, each in turn stepped while the thumb comes nearer, from `from` (the
 * thumb as it was solved for the fist's own sculpt). Posed by eye instead, it lay across the palm in the picture and
 * stood off the fingers in a loop from the side.
 */
function thumbLaid(h: Hand, fingers: Quat[][], from: Quat[]): Quat[] {
  const index = chainOf(h.f[0].j[0].position, h.f[0].len, fingers[0]);
  const middle = chainOf(h.f[1].j[0].position, h.f[1].len, fingers[1]);
  // (on a finger's middle segment, off its front: its nail's side, out of the fist)
  const laidOn = (chain: Chain, finger: Digit) => chain.points[1].clone().lerp(chain.points[2], FIST_SHAPE.thumbOn[1])
    .addScaledVector(new Vec3(0, 0, 1).applyQuaternion(chain.frames[1]), (finger.r + h.thumb.r) * THUMB_LAID.press);
  const jointAt = laidOn(index, h.f[0]);
  // (its tip on past the middle finger's middle, towards the ring finger's: a fist's thumb's nail sits near the fist's
  // middle, and aimed at the middle finger's own middle it stopped over the index, an adversarial review)
  const tipAt = laidOn(middle, h.f[1]).lerp(laidOn(chainOf(h.f[2].j[0].position, h.f[2].len, fingers[2]), h.f[2]), FIST_SHAPE.thumbOn[0]);
  const axes = [new Vec3(1, 0, 0), new Vec3(0, 1, 0), new Vec3(0, 0, 1)];
  const bend = (angle: number) => new Quat().setFromAxisAngle(axes[0], angle);
  // (its root's turn from `from`'s about each of its own axes, then its two joints' bends)
  const posed = (at: number[]): Quat[] => {
    const root = from[0].clone();
    axes.forEach((axis, n) => root.multiply(new Quat().setFromAxisAngle(axis, at[n])));
    return [root, bend(at[3]), bend(at[4])];
  };
  const clear = (h.f[0].r + h.thumb.r) * 0.8;
  const miss = (at: number[]): number => {
    const chain = chainOf(h.thumb.j[0].position, h.thumb.len, posed(at));
    // (its knuckle inside the index finger counts against it, as do its joints past their ranges)
    const inIndex = Math.max(0, clear - chain.points[1].distanceTo(index.points[1]));
    const past = (angle: number, [low, high]: number[]) => Math.max(0, low - angle, angle - high);
    return chain.points[2].distanceTo(jointAt) + chain.points[3].distanceTo(tipAt) + inIndex * 2
      + (past(at[3], THUMB_LAID.knuckle) + past(at[4], THUMB_LAID.last)) * 0.05;
  };
  const at = [0, 0, 0, 0.3, 0.5];
  let best = miss(at);
  let step = THUMB_LAID_STEP;
  for (let round = 0; round < THUMB_LAID_ROUNDS; round++) {
    for (let n = 0; n < at.length; n++) {
      for (const way of [1, -1]) {
        for (;;) {
          const tried = at.slice();
          tried[n] += way * step;
          const missed = miss(tried);
          if (missed >= best) break;
          best = missed;
          at[n] = tried[n];
        }
      }
    }
    step /= 2;
  }
  return posed(at);
}

/** A digit's joints in the hand's frame, its tip last, and each segment's turn there. */
type Chain = { points: Vec3[]; frames: Quat[] };

/** A digit's joints placed by its joints' turns (in the hand's frame, from `root`), with its tip, and each segment's
 *  turn in the hand's frame. */
function chainOf(root: Vec3, lengths: number[], turns: Quat[]): Chain {
  const points = [root.clone()];
  const frames: Quat[] = [];
  let frame = new Quat();
  turns.forEach((turn, n) => {
    frame = frame.clone().multiply(turn);
    frames.push(frame);
    points.push(new Vec3(0, -lengths[n], 0).applyQuaternion(frame).add(points[n]));
  });
  return { points, frames };
}

/** The turn (in the hand's frame) of a segment running along `along`, its back (its nail's side, +z) as near `back`
 *  as it can be. */
function segmentTurn(along: Vec3, back: Vec3): Quat {
  const y = along.clone().normalize().negate();
  const z = back.clone().addScaledVector(y, -back.dot(y)).normalize();
  const x = new Vec3().crossVectors(y, z);
  return new Quat().setFromRotationMatrix(new Mat4().makeBasis(x, y, z));
}

/**
 * The thumb laid over the closed fingers (`fingers`, their joints' turns) as `THUMB_ON` says. Its joints' turns, each
 * in its parent's frame.
 */
function thumbOver(h: Hand, fingers: Quat[][]): Quat[] {
  const [a, b, c] = h.thumb.len;
  const lift = (i: number) => (h.f[i].r + h.thumb.r) * THUMB_ON.press;
  const index = chainOf(h.f[0].j[0].position, h.f[0].len, fingers[0]);
  const middle = chainOf(h.f[1].j[0].position, h.f[1].len, fingers[1]);
  // the middle phalanges' points and their fronts (their nails' side, +z: out of the fist), and the index's outer
  // side, away from the middle finger
  const along = (chain: Chain, share: number) => chain.points[1].clone().lerp(chain.points[2], share);
  const frontOf = (chain: Chain) => new Vec3(0, 0, 1).applyQuaternion(chain.frames[1]);
  const indexFront = frontOf(index);
  const middleFront = frontOf(middle);
  const outer = index.points[1].clone().sub(middle.points[1]);
  outer.addScaledVector(indexFront, -outer.dot(indexFront)).normalize();
  const root = h.thumb.j[0].position;
  // its knuckle: its bone in the palm aimed at the corner
  const corner = along(index, THUMB_ON.corner).addScaledVector(outer, lift(0))
    .addScaledVector(indexFront, THUMB_ON.front * lift(0));
  // In opposition the first metacarpal comes forward out of the palm. Its two free bones can then cross the pads.
  if (h.build.fist) corner.copy(root).add(new Vec3(-h.s * 0.18, -0.64, -0.74));
  const knuckle = corner.sub(root).setLength(a).add(root);
  // its last joint on the index's front where its middle bone reaches it, as near the front's middle as it can
  let joint = along(index, 1).addScaledVector(indexFront, lift(0));
  let share = 1;
  let best = Infinity;
  const roundTo = h.build.fist ? 0 : THUMB_ON.round;
  for (let s = 0; s <= THUMB_TRIES.shares; s++) {
    for (let r = 0; r < THUMB_TRIES.turns; r++) {
      const turn = (Math.PI / 2) * (r / (THUMB_TRIES.turns - 1));
      const round = indexFront.clone().multiplyScalar(Math.cos(turn)).addScaledVector(outer, Math.sin(turn));
      const at = along(index, s / THUMB_TRIES.shares).addScaledVector(round, lift(0));
      const miss = Math.abs(at.distanceTo(knuckle) - b) + Math.abs(turn - roundTo) * 0.004;
      if (miss < best) {
        best = miss;
        joint = at;
        share = s / THUMB_TRIES.shares;
      }
    }
  }
  joint.sub(knuckle).setLength(b).add(knuckle);
  // The thumbnail points diagonally towards the striking knuckles as the pad comes to rest on the middle finger.
  const pad = along(middle, h.build.fist ? 0 : share).addScaledVector(middleFront, lift(1));
  const tip = pad.sub(joint).setLength(c).add(joint);
  const back = indexFront.clone().add(middleFront).normalize();
  const turns = [
    segmentTurn(knuckle.clone().sub(root), back),
    segmentTurn(joint.clone().sub(knuckle), back),
    segmentTurn(tip.clone().sub(joint), back),
  ];
  return [turns[0], turns[0].clone().invert().multiply(turns[1]), turns[1].clone().invert().multiply(turns[2])];
}

/** The ways a bare hand is held that a wrap round it is laid over (`fighterWrap`'s `poses`), each putting it so with
 *  its own turn on the wrist kept: at rest, and closed in a fist (`closeFist`'s fingers). The last leaves it at rest. */
export function wrapPoses(h: Hand): (() => void)[] {
  const rest = () => {
    // (and its fingers' roots back from a fist's drop, `shut`)
    shut(h, false);
    for (const d of [...h.f, h.thumb]) for (const j of d.j) j.rotation.set(0, 0, 0);
  };
  const clenched = () => {
    const turn = h.vis.quaternion.clone(), at = h.vis.position.clone();
    // (as its bare fist is shut, whatever it wears as it's built: a wrap is worn on a bare hand, and a bare fist's
    // outer knuckles drop and its back is laid straight, `fistBones.ts`. Laid over the fist a gloved hand makes, the
    // wrap stood off the bare one's little finger's side, 0.12% of the hand seen through there; and the bare fist's
    // skin, first made at his first punch, held that frame 89 ms)
    const gloved = h.glove.visible;
    h.glove.visible = false;
    closeFist(h, new Vec3(1, 0, 0));
    h.glove.visible = gloved;
    h.vis.quaternion.copy(turn);
    h.vis.position.copy(at);
  };
  return [clenched, rest];
}

/** a fighter's fist's own shading (`shadeShut`): how far out from the skin its closing in is read (m), how near
 *  another part of the skin must lie to a point out there to close it in (of that step), how much darker the skin is
 *  where it closes in wholly, and its colour there, warmer as a fold's is */
const SHUT_SHADE = { steps: [0.003, 0.006, 0.01], near: 0.62, dark: 0.55, warm: [1, 0.86, 0.82] };
const SHUT_COLOURS = new Map<string, ShutSkin>();

/** The worker has already fitted the fist to its bones and shaded its folds. */
export function fittedFists() {
  return [...SHUT_COLOURS].map(([key, { colour, shape }]) => ({
    key, colour: colour.array, position: shape?.position.array, normal: shape?.normal.array,
  }));
}

/** The warm and cold builds still attach the same core joints in readyShutSkinSteps. */
export function keepFists(fists: ReturnType<typeof fittedFists>): void {
  for (const { key, colour, position, normal } of fists) {
    if (!SHUT_COLOURS.has(key)) SHUT_COLOURS.set(key, {
      colour: new Attribute(colour, 3),
      shape: position && normal ? { position: new Attribute(position, 3), normal: new Attribute(normal, 3) } : undefined,
    });
  }
}

/**
 * A fighter's skin shaded for the pose it's in: its sculpt's own colours open (`handShape.ts` `shadeSkin`: where
 * the open hand's skin closes in), and shut, darker and warmer too where the fist's does, between its curled fingers,
 * under them against the palm and under the thumb. Shaded as the open hand alone, his fists were even all over, the
 * fingers inflated tubes with no fold between them (an adversarial review; from play, "can you improve skin as
 * well ?"). The shut colours are made once a sculpt, the first time a hand of it is shut, from the skin as its joints
 * pose it then: each vertex moved out along its normal by each step, closed in where another part of the posed skin
 * lies nearer that point than the vertex itself.
 */
function shadeShut(h: Hand, on: boolean): void {
  const mesh = h.bareSkin ?? h.skin;
  // (a hand still being built is posed to be sculpted before it has a skin)
  if (!mesh) return;
  const geometry = wholeGeometryOf(mesh), kept = geometry.userData as { open?: Attribute; shut?: ShutSkin; shape?: OpenShape; key?: string };
  kept.open ??= geometry.attributes.color as Attribute;
  if (!kept.open) return;
  kept.shape ??= { position: geometry.attributes.position, normal: geometry.attributes.normal };
  // (in the hand's own frame, whatever size the hero is drawn at: read in the world's, a hero hidden at no size as
  // he's built or warmed had no cells to his grid, so his fist was shaded at his first punch instead, 40 to 50 ms of
  // that frame: `lab range --gear bare --skill mouse0`, the pose's time at frame 0 of Savage Fists)
  // (and once a side, build and detail, whichever hero's hand is shut first: kept on the geometry alone, every hero
  // built after the first shaded his own again at his first punch, the wrap's lay, which shuts the fist as he's
  // built, being made once too)
  // (and by whether its knuckles drop, a bare fist's: a glove put on or taken off shuts it another way, `fistRoot`)
  const key = `${handKey(h.s, h.build)} ${kept.open.count} ${fistDrops(h)}`;
  if (on && kept.key !== key) {
    let shut = SHUT_COLOURS.get(key);
    if (!shut) {
      shut = shutSkin(h, mesh, kept.open);
      SHUT_COLOURS.set(key, shut);
    }
    kept.shut = shut;
    kept.key = key;
  }
  const want = on && kept.shut ? kept.shut.colour : kept.open;
  if (geometry.attributes.color !== want) geometry.setAttribute('color', want);
  // (and its points and normals laid on the bones under it, `fistBones.ts`: a geometry of this hand's own alone)
  if (mesh !== h.bareSkin) return;
  const shape = on && kept.shut?.shape ? kept.shut.shape : kept.shape;
  if (geometry.attributes.position === shape.position) return;
  geometry.setAttribute('position', shape.position);
  geometry.setAttribute('normal', shape.normal);
}

/** a skin's points and normals as its sculpt made them */
type OpenShape = { position: Attribute; normal: Attribute };
/** a shut fist's skin: its colours, and its points and normals laid on its bones (none: a skin other hands share) */
type ShutSkin = { colour: Attribute; shape?: { position: Attribute; normal: Attribute } };

/** A fighter's fist's core and webs (`fistCore`) made as he's built, hidden: made at the fist's first shutting
 *  alone, the first hero built with cold caches had them from his build (the wrap's lay shuts his fist) and every one
 *  after had them only at his first punch, so two builds of one hero had different nodes, and a copy posed in the pose
 *  worker (`pose.worker.ts`) could not be laid on the page's (`lab posecheck --class warrior`). */
function fistCoreMade(h: Hand): void {
  const key = handKey(h.s, h.build);
  let pose = CLOSED_FISTS.get(key);
  if (!pose) {
    pose = closedFistPose(h);
    CLOSED_FISTS.set(key, pose);
  }
  fistCore(h, pose);
  fistCore(h, null);
}

/** Pre-build a fighter's bare-fist shut skin in pieces (`SHUT_COLOURS`), so `wrapPoses`'s first `clenched()`
 *  reads it from the cache instead of holding one frame for the whole fist sculpt and shading. */
export function* readyShutSkinSteps(h: Hand): Generator<void, void, undefined> {
  if (!h.build.fist) return;
  const mesh = h.bareSkin ?? h.skin;
  if (!mesh) return;
  const geometry = wholeGeometryOf(mesh), kept = geometry.userData as { open?: Attribute; shut?: ShutSkin; shape?: OpenShape; key?: string };
  kept.open ??= geometry.attributes.color as Attribute;
  if (!kept.open) return;
  kept.shape ??= { position: geometry.attributes.position, normal: geometry.attributes.normal };
  const gloved = h.glove.visible;
  h.glove.visible = false;
  // (bare, as its fist shuts below and in the wrap's lay: its core turned by the bare fist's drops either way)
  fistCoreMade(h);
  const key = `${handKey(h.s, h.build)} ${kept.open.count} ${fistDrops(h)}`;
  if (SHUT_COLOURS.has(key)) { h.glove.visible = gloved; return; }
  const turn = h.vis.quaternion.clone(), at = h.vis.position.clone();
  poseClosedFist(h, new Vec3(1, 0, 0));
  yield;
  const made = yield* shutSkinSteps(h, mesh, kept.open);
  SHUT_COLOURS.set(key, made);
  h.glove.visible = gloved;
  h.vis.quaternion.copy(turn);
  h.vis.position.copy(at);
  shut(h, false);
  for (const d of [...h.f, h.thumb]) for (const j of d.j) j.rotation.set(0, 0, 0);
}

/** `mesh`, `h`'s skin, as its fist is shut now, built in pieces (`readyShutSkinSteps`). */
function* shutSkinSteps(h: Hand, mesh: SkinnedMesh, open: Attribute): Generator<void, ShutSkin, undefined> {
  const placed = mesh.skeleton.bones.map((bone) => {
    const place = placeIn(bone, h.vis);
    if (!place) throw new Error('hands: a bone of the fist is not in its hand');
    return place;
  });
  const posed = posedSkin(mesh, mesh.geometry, placed);
  yield;
  // (a gloved fist's bare skin isn't drawn: its colours alone)
  if (mesh !== h.bareSkin || !fistDrops(h)) return { colour: yield* shutColoursSteps(posed.at, posed.out, open) };
  const bones = mesh.skeleton.bones as unknown[];
  const fingers: FistFinger[] = h.f.map((digit, n) => ({
    joints: digit.j.map((j) => new Vec3().setFromMatrixPosition(placeIn(j, h.vis)!)),
    r: digit.r, bones: digit.j.map((j) => bones.indexOf(j)),
    drop: fistDrops(h) ? Maths.degToRad(FIST_DROP.turns[n]) : 0,
  }));
  const rootZ = (h.f[0].j[0].userData.rest as Vec3 | undefined)?.z ?? h.f[0].j[0].position.z;
  const drop = { y: FIST_DROP.pivot, z: rootZ, eased: FIST_DROP.eased };
  const shape = yield* onBonesSteps(mesh, posed, fingers, bones.indexOf(h.vis), drop);
  yield;
  // (shaded as it lies on them)
  const shaped = ownShell(mesh.geometry);
  shaped.setAttribute('position', shape.position);
  shaped.setAttribute('normal', shape.normal);
  const laid = posedSkin(mesh, shaped, placed);
  // (the sculpt's own shading taken off the fist's closed back, `closedBack`: the grooves between its knuckles'
  // ridges were still painted on the smooth back, their ends finger segments above the knuckles)
  const plain = new Float32Array(open.count * 3);
  if (open.normalized) {
    for (let i = 0; i < open.count; i++) {
      const off = shape.closed[i], i3 = i * 3;
      for (let c = 0; c < 3; c++) {
        const v = open.getComponent(i, c);
        plain[i3 + c] = v + (1 - v) * off;
      }
    }
  } else {
    const openArr = open.array as Float32Array;
    for (let i = 0; i < open.count; i++) {
      const off = shape.closed[i], i3 = i * 3;
      const r = openArr[i3], g = openArr[i3 + 1], b = openArr[i3 + 2];
      plain[i3] = r + (1 - r) * off;
      plain[i3 + 1] = g + (1 - g) * off;
      plain[i3 + 2] = b + (1 - b) * off;
    }
  }
  yield;
  return { colour: yield* shutColoursSteps(laid.at, laid.out, new Attribute(plain, 3)), shape };
}

/** `mesh`, `h`'s skin, as its fist is shut now: its colours over `open`, its sculpt's, and, a skin of its own, its
 *  points and normals laid on the bones under it. */
function shutSkin(h: Hand, mesh: SkinnedMesh, open: Attribute): ShutSkin {
  return built(shutSkinSteps(h, mesh, open));
}

/** `bone`'s place in `root`'s frame, by its own and its parents' turns alone (null: it isn't under `root`). */
function placeIn(bone: Node, root: Node): Mat4 | null {
  const placed = new Mat4();
  for (let at: Node | null = bone; at !== root; at = at.parent) {
    if (!at) return null;
    at.updateMatrix();
    placed.premultiply(at.matrix);
  }
  return placed;
}

/** A skin's colours as its bones pose it (`shadeShut`), built in pieces so warming a hero stays within a frame's slice. */
function* shutColoursSteps(at: Float32Array, out: Float32Array, open: Attribute): Generator<void, Attribute, undefined> {
  const count = open.count;
  // (the posed vertices in a grid, a cell the furthest reach: a point's neighbours are in the 27 cells round it)
  const steps = SHUT_SHADE.steps;
  // (its cells numbered, a list a cell: keyed by a string made for each of a point's 27 cells, 1.2 million a hand, the
  // lookups were most of 190 ms of the build's task a hand, 770 ms with the CPU slowed 4 times: `stalls --scenario
  // boot --js`, the wrap's lay shutting the fist for the first time)
  const cell = steps[steps.length - 1];
  const invCell = 1 / cell;
  let lowX = Infinity, lowY = Infinity, lowZ = Infinity;
  let highX = -Infinity, highY = -Infinity, highZ = -Infinity;
  for (let i = 0, n = count * 3; i < n; i += 3) {
    const vx = at[i], vy = at[i + 1], vz = at[i + 2];
    if (vx < lowX) lowX = vx; if (vx > highX) highX = vx;
    if (vy < lowY) lowY = vy; if (vy > highY) highY = vy;
    if (vz < lowZ) lowZ = vz; if (vz > highZ) highZ = vz;
  }
  // (a cell of margin all round: a point moved out along its normal by a step lies within one cell of the skin)
  const nx = Math.floor((highX - lowX) * invCell) + 3;
  const ny = Math.floor((highY - lowY) * invCell) + 3;
  const nz = Math.floor((highZ - lowZ) * invCell) + 3;
  const strideY = nx, strideZ = nx * ny;
  const grid: (number[] | undefined)[] = new Array(strideZ * nz);
  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const key = (Math.floor((at[i3] - lowX) * invCell) + 1)
      + strideY * (Math.floor((at[i3 + 1] - lowY) * invCell) + 1)
      + strideZ * (Math.floor((at[i3 + 2] - lowZ) * invCell) + 1);
    const list = grid[key];
    if (list) list.push(i3); else grid[key] = [i3];
  }
  yield;
  const closedIn = (x: number, y: number, z: number, near: number): boolean => {
    const cx = Math.floor((x - lowX) * invCell) + 1;
    const cy = Math.floor((y - lowY) * invCell) + 1;
    const cz = Math.floor((z - lowZ) * invCell) + 1;
    const x0 = cx > 0 ? cx - 1 : 0, x1 = cx + 1 < nx ? cx + 1 : nx - 1;
    const y0 = cy > 0 ? cy - 1 : 0, y1 = cy + 1 < ny ? cy + 1 : ny - 1;
    const z0 = cz > 0 ? cz - 1 : 0, z1 = cz + 1 < nz ? cz + 1 : nz - 1;
    for (let iz = z0; iz <= z1; iz++) {
      const zOff = iz * strideZ;
      for (let iy = y0; iy <= y1; iy++) {
        const yzOff = zOff + iy * strideY;
        for (let ix = x0; ix <= x1; ix++) {
          const list = grid[yzOff + ix];
          if (!list) continue;
          for (let j = 0; j < list.length; j++) {
            const n3 = list[j];
            const ex = at[n3] - x, ey = at[n3 + 1] - y, ez = at[n3 + 2] - z;
            if (ex * ex + ey * ey + ez * ez < near) return true;
          }
        }
      }
    }
    return false;
  };
  const openArr = open.array as Float32Array;
  const openNorm = open.normalized ? (openArr instanceof Uint8Array || openArr instanceof Uint8ClampedArray ? 1 / 255 : 1) : 1;
  const dark = SHUT_SHADE.dark, warm0 = SHUT_SHADE.warm[0] - 1, warm1 = SHUT_SHADE.warm[1] - 1, warm2 = SHUT_SHADE.warm[2] - 1;
  const nearK = SHUT_SHADE.near * SHUT_SHADE.near;
  const invSteps = 1 / steps.length;
  const colour = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // Yield every 32 vertices so background hero builds behind a 144 Hz village keep each slice under ~1 ms.
    if (i > 0 && (i & 31) === 0) yield;
    const i3 = i * 3;
    const ax = at[i3], ay = at[i3 + 1], az = at[i3 + 2];
    const ox = out[i3], oy = out[i3 + 1], oz = out[i3 + 2];
    let shutIn = 0;
    for (let s = 0; s < steps.length; s++) {
      const step = steps[s];
      if (closedIn(ax + ox * step, ay + oy * step, az + oz * step, step * step * nearK)) shutIn++;
    }
    const fold = shutIn * invSteps;
    const k = (1 - dark * fold) * openNorm;
    colour[i3] = openArr[i3] * k * (1 + warm0 * fold);
    colour[i3 + 1] = openArr[i3 + 1] * k * (1 + warm1 * fold);
    colour[i3 + 2] = openArr[i3 + 2] * k * (1 + warm2 * fold);
  }
  return new Attribute(colour, 3);
}

/** the flesh inside a fighter's shut fist (`fistCore`): its radius, and how far past the index's and the little
 *  finger's curls it runs (m, at the plain hand's size) */
const FIST_CORE = tunable('fistCore', { r: 0.016, deep: 0.014, past: 0.005 });
const CORE_SHAPE = shapes.sphere(1, 14, 10);
type Core = { at: Vec3; turn: Quat; half: number; webs: Geometry };
const CORES = new Map<string, Core>();
const WEB_SHAPE = shapes.sphere(1, 10, 6);
/** the skin pressed between a shut fist's neighbouring fingers (`fistWebs`): its radius as a share of the thinner
 *  finger's, how far past a segment's ends it runs (a share of the segment), and how far it lies in from the
 *  fingers' fronts towards the palm (a share of that radius) */
// (`fold`: how dark the skin between two fingers is, a fold's. Pads closing the outer fingers' curls at the fist's
// sides, flesh between the first segments and under the thumb, and the bars fuller and nearer the fingers' fronts,
// were tried against an adversarial review and taken out: through his own eyes, which look into the fist's thumb
// side, they stood between and beside the fingers as lumps, from play: "this got worse since last time", and of the
// fist's faults, "curve and knuckles only")
const FIST_WEB = tunable('fistWeb', { r: 0.62, past: 0.25, in: 0.3, fold: 0.5 });
/** a fold's skin's colour, warmer as it's darker (over the skin's own) */
const FOLD_WARM = [1, 0.86, 0.82];

/** `shape` (a ball of `WEB_SHAPE`'s) placed, with a colour a point: `shade` its darkness (0 the skin's own, 1
 *  black) by how far out from its middle the point lies across its first axis (0 to 1). */
function fleshOf(placed: Mat4, shade: (out: number) => number): Geometry {
  const flesh = WEB_SHAPE.clone(), at = flesh.attributes.position, colour = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const light = 1 - shade(Math.min(1, Math.hypot(at.getY(i), at.getZ(i))));
    for (let c = 0; c < 3; c++) colour[i * 3 + c] = light * (1 + (FOLD_WARM[c] - 1) * (1 - light));
  }
  flesh.setAttribute('color', new Attribute(colour, 3));
  return flesh.applyMatrix4(placed);
}

/**
 * The skin pressed between each two neighbouring fingers of a shut fist, `pose` its closed pose: a rounded bar along
 * each pair's middle segments and one along their last, on the line between the two bones, inside the two fingers'
 * own roundness. The fingers are tubes of their own with 0.3 to 1.9 mm between them, where a real fist's press flat
 * on each other, and seen end on, from the fingertips' side, the backdrop showed through two of those slits past the
 * palm (`lab hands --class warrior --poses clenched --wrap=false`: 0.30% of the hand, 0.1% allowed), which neither
 * the bar inside the curls nor the fingers' fan closed: fanned nearer, they sink into each other first. One geometry
 * in the hand's frame, made once a side and build and never disposed: a draw a fist.
 */
function fistWebs(h: Hand, pose: Quat[][], drops: boolean): Geometry {
  const chains = h.f.map((digit, i) => {
    const root = fistRoot(h, i, pose, drops);
    return chainOf(root.at, digit.len, root.turns);
  });
  const webs: Geometry[] = [];
  const placed = new Mat4();
  for (let i = 0; i + 1 < h.f.length; i++) {
    for (const n of [1, 2]) {
      const [a, b] = [chains[i], chains[i + 1]];
      const from = a.points[n].clone().add(b.points[n]).multiplyScalar(0.5);
      const to = a.points[n + 1].clone().add(b.points[n + 1]).multiplyScalar(0.5);
      const along = to.clone().sub(from), r = Math.min(h.f[i].r, h.f[i + 1].r) * FIST_WEB.r;
      // (in from the segments' fronts, their nails' side: the flesh shows in the groove's depth, not on its lips)
      const front = new Vec3(0, 0, 1).applyQuaternion(a.frames[n].clone().slerp(b.frames[n], 0.5));
      const at = from.clone().add(to).multiplyScalar(0.5).addScaledVector(front, -FIST_WEB.in * r);
      const size = new Vec3(along.length() * (0.5 + FIST_WEB.past), r, r);
      const turn = new Quat().setFromUnitVectors(new Vec3(1, 0, 0), along.normalize());
      webs.push(fleshOf(placed.compose(at, turn, size), () => FIST_WEB.fold));
    }
  }
  const merged = mergeGeometries(webs)!;
  for (const web of webs) web.dispose();
  merged.computeVertexNormals();
  // (skinned as the hand's skin is, all of it the palm's: drawn in the skin's own material and program, its colours
  // read as the skin's are; the bones' numbers as floats, as `skinnedNet`'s)
  const count = merged.attributes.position.count, shares = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) shares[i * 4] = 1;
  merged.setAttribute('skinIndex', new Attribute(new Float32Array(count * 4), 4));
  merged.setAttribute('skinWeight', new Attribute(shares, 4));
  merged.deleteAttribute('uv');
  merged.computeBoundingSphere();
  merged.userData.shared = true;
  return merged;
}

/**
 * The flesh that fills a fighter's shut fist, `pose` its closed pose (null: the hand is open, and it's put away). The
 * fingers are four tubes curled round nothing, and through his own eyes, which look into the fist's thumb side, the
 * tunnel they make was open from end to end: the fist read as a claw, hooked fingers over a hole (adversarial reviews,
 * one after another: "the visible hole", "gaps under the curled fingers", "reads as a claw"). A real fist's fingers
 * close on the palm's own flesh. A rounded bar of skin lies along the middle of the curls, from the index finger's to
 * the little finger's, inside them all; drawn always, at no size while the hand is open, so its program is made as
 * the hero is warmed.
 */
function fistCore(h: Hand, pose: Quat[][] | null): void {
  if (!h.build.fist || !h.skin) return;
  let core = h.vis.userData.core as Mesh | undefined;
  if (!core) {
    core = new Mesh(CORE_SHAPE, h.made.bareSkin ?? h.made.skin);
    core.castShadow = false;
    core.scale.setScalar(1e-4);
    h.vis.add(core);
    h.vis.userData.core = core;
  }
  const fills = core.userData.webs as SkinnedMesh | undefined;
  if (!pose) {
    core.scale.setScalar(1e-4);
    if (fills) fills.visible = false;
    return;
  }
  const drops = fistDrops(h), key = `${handKey(h.s, h.build)} ${drops}`;
  let made = CORES.get(key);
  if (!made) {
    // (each finger's curl's middle: the mean of its four joints)
    const middle = (i: number): Vec3 => {
      const root = fistRoot(h, i, pose, drops);
      const points = chainOf(root.at, h.f[i].len, root.turns).points;
      return points[0].clone().add(points[1]).add(points[2]).add(points[3]).multiplyScalar(0.25);
    };
    const from = middle(0), to = middle(3), along = to.clone().sub(from);
    made = {
      at: from.clone().add(to).multiplyScalar(0.5), half: along.length() / 2,
      turn: new Quat().setFromUnitVectors(new Vec3(1, 0, 0), along.normalize()),
      webs: fistWebs(h, pose, drops),
    };
    CORES.set(key, made);
  }
  // (deeper from the back of the hand to its palm than along the fingers, `deep`: the fingers' middle segments lie
  // furthest that way, and round, it stopped short of the slits between them)
  const r = FIST_CORE.r * h.build.digits, deep = FIST_CORE.deep * h.build.digits;
  core.position.copy(made.at);
  core.quaternion.copy(made.turn);
  core.scale.set(made.half + FIST_CORE.past, r, deep);
  // (the skin between and beside its fingers, `fistWebs`: a mesh of the hand's own skin's material and bones, made
  // as the fist first shuts, which is as the hero is built, his wrap laid over his fist)
  const skin = h.bareSkin ?? h.skin;
  const webs = fills ?? new SkinnedMesh(made.webs, skin.material);
  if (!fills) {
    webs.castShadow = false;
    webs.frustumCulled = false;
    webs.userData.drawsAlone = true;
    h.vis.add(webs);
    webs.bind(skin.skeleton, skin.bindMatrix);
    core.userData.webs = webs;
  }
  webs.visible = skin.visible;
}

/** Pose `h` closed from rest with its knuckle row along `line` (world), without shading its fist skin. */
function poseClosedFist(h: Hand, line: Vec3): void {
  shut(h, true);
  const key = handKey(h.s, h.build);
  let pose = CLOSED_FISTS.get(key);
  if (!pose) {
    pose = closedFistPose(h);
    CLOSED_FISTS.set(key, pose);
  }
  fistCore(h, pose);
  const wrist = h.vis.parent!;
  wrist.updateWorldMatrix(true, false);
  _q2.setFromRotationMatrix(_m.extractRotation(wrist.matrixWorld));
  _u.set(0, 1, 0).applyQuaternion(_q2);
  _d.copy(line).addScaledVector(_u, -line.dot(_u)).normalize();
  if (_d.lengthSq() < 1e-6) _d.set(-h.s, 0, 0).applyQuaternion(_q2);
  fist(h, _d, _u, _q);
  h.vis.position.set(0, 0, 0);
  if (wrist.parent) {
    // Keep the pose's roll but take out its bend. Projecting the line onto the elbow's plane moved the pronation.
    _q.premultiply(wrist.parent.getWorldQuaternion(_q2).invert());
    _q.set(0, _q.y, 0, _q.w).normalize();
    h.vis.quaternion.copy(wrist.quaternion).invert().multiply(_q);
  } else {
    h.vis.quaternion.copy(_q2.invert()).multiply(_q);
  }
  for (let i = 0; i < pose.length; i++) {
    const digit = i < h.f.length ? h.f[i] : h.thumb;
    for (let n = 0; n < digit.j.length; n++) digit.j[n].quaternion.copy(pose[i][n]);
  }
  // (the outer knuckles dropped towards the palm, a bare fist's: `fistRoot`)
  const drops = fistDrops(h);
  h.f.forEach((digit, i) => {
    const root = fistRoot(h, i, pose!, drops);
    digit.j[0].position.copy(root.at);
    digit.j[0].quaternion.copy(root.turns[0]);
  });
}

/** Close from rest and aim the knuckle row along `line` (world), keeping the hand along the forearm. */
export function closeFist(h: Hand, line: Vec3): void {
  h.holds = null;
  poseClosedFist(h, line);
  if (h.build.fist) shadeShut(h, true);
}

/** each finger's bends in a strained, spread hand (rad: the knuckle, the middle joint, the last), the index's first:
 *  a claw, as reference photographs of a hand straining against a force hold it (#425), the knuckle nearly straight
 *  and the middle joint bent hard, graded from the index, nearly straight, to the little finger, most; bent gently
 *  at every joint, the fingers read as hoses, and curled alike, through the eyes every tip pointed at the camera and
 *  the fingers read as stubs (an adversarial review); so every finger is held back at its knuckle, the index most,
 *  as a hand pushed open against a force is, and they fan out long across the view) */
const STRAIN = [[-0.3, 0.45, 0.3], [-0.24, 0.9, 0.55], [-0.14, 1.18, 0.72], [-0.04, 1.38, 0.86]];
/** how far each finger leans out from the middle of the hand as it spreads (the index furthest, the ring and the
 *  little finger close together: an adversarial review read an even fan as fake) */
const STRAIN_FAN = [-1.5, -0.4, 0.6, 1.6];
/** the thumb's turn at its root in a strained hand (rad about x, y and z, z less the spread's share), and its bends at
 *  its two outer joints, back the other way (below 0: a tense thumb's tip curls back, away from the palm), further
 *  back as the hand hooks, within what a thumb's joints allow: its last joint bends back 10 to 25 degrees, its middle
 *  one hardly at all (52 degrees, taken from a generated "photograph", was a bend no thumb makes: from play, "this is
 *  NOT a real hand"; lab `--tune strainThumb.root=...`) */
const STRAIN_THUMB = tunable('strainThumb', { root: [0.2, -0.9, 1.2], spreadShare: 0.65, bends: [-0.05, -0.3],
  hooked: [0, -0.1] });

/**
 * A hand strained open against a force, as a caster's holding a spell back (#425; from play, through the eyes, an open
 * palm with its fingers straight and parallel "looks lame"): the fingers splayed (`spread`, as `poseHand`'s), each
 * bent at its own joints, the little finger most, and hooked further at the tips by `hook` (0 to 1); the thumb out and
 * a little bent. `t` and `twitch` tremble the fingers as `poseHand`'s do.
 */
export function strainHand(h: Hand, spread: number, hook: number, t = 0, twitch = 0): void {
  h.vis.position.set(0, 0, 0); h.vis.quaternion.identity();
  const s = h.s;
  h.f.forEach((f, i) => {
    const [knuckle, middle, last] = STRAIN[i];
    const shake = Math.sin(t * 23 + i * 1.7) * twitch;
    // (fanned a little wider than `poseHand` spreads them, the outer fingers furthest)
    f.j[0].rotation.set(knuckle + shake, 0, s * STRAIN_FAN[i] * spread * 0.42);
    f.j[1].rotation.set(middle * (1 + 0.15 * hook) + shake, 0, 0);
    f.j[2].rotation.set(last * (1 + 0.25 * hook), 0, 0);
  });
  // (the thumb out from the side and pointing down along the fingers, as reference photographs of a braced hand hold
  // it, and tense as the fingers are, its tip bent back: straight out sideways and curled in, it read as a peg, and
  // curled in at all, as a limp thumb on a tense hand, the owner's "it should be bent the other way")
  const [rootX, rootY, rootZ] = STRAIN_THUMB.root;
  const [middle, last] = STRAIN_THUMB.bends;
  const [middleHooked, lastHooked] = STRAIN_THUMB.hooked;
  h.thumb.j[0].rotation.set(rootX, s * rootY, -s * (rootZ - spread * STRAIN_THUMB.spreadShare));
  h.thumb.j[1].rotation.set(middle + middleHooked * hook, 0, 0);
  h.thumb.j[2].rotation.set(last + lastHooked * hook, 0, 0);
}

const _d = new Vec3(), _u = new Vec3(), _s = new Vec3(), _x = new Vec3(), _y = new Vec3(), _z = new Vec3();
const _m = new Mat4(), _q = new Quat(), _q2 = new Quat();
const _fa = new Vec3(), _fb = new Vec3(), _fc = new Vec3(), _fd = new Vec3();
/** how far a hand may hold a handle diagonally across its palm (rad, either way: `hold`'s slant) */
export const SLANT = 0.44;
/** where a held handle's axis runs across the hand (its own space): against the lower palm and the knuckles */
const GRIP_Y = -0.092;
export const GRIP_GAP = 0.011;
const crossesOf = (h: HandJoints): number => (h.crosses === undefined ? GRIP_Y : -h.crosses);
/** how far down the hand from its wrist a handle it holds runs across it (the hand joint's units) */
export const fistLength = (h: HandJoints) => -GRIP_Y * h.vis.scale.x;
/** how far a finger joint bends at most */
const BEND = 1.65;
/** the thumb wraps a little clear of the handle, over the fingers' ends */
const THUMB_OVER = 0.006;

/**
 * Curl a digit round a handle running across the hand (along x) through (cy, cz) in the hand's space,
 * its centre-line on a circle of radius `rho`: each segment bends just enough for its end to land on
 * the circle, so it hugs the handle however thick that is. The fingers curl one way round from the
 * knuckles (`sense` 1); the thumb (-1) comes the other way, over the top from its root, which turns freely.
 */
function wrap(f: Digit, cy: number, cz: number, rho: number, sense = 1): void {
  let py = f.j[0].position.y, pz = f.j[0].position.z, phi = 0;   // phi: the curl so far (0 hangs down -y)
  for (let n = 0; n < 3; n++) {
    const l = f.len[n], wy = py - cy, wz = pz - cz, M = Math.max(1e-6, Math.hypot(wy, wz));
    // the segment's direction (-cos φ, -sin φ) points at the handle's axis at φ0; its end lands on the
    // circle at φ0 ∓ acos(K / M), and the one short of φ0 keeps it outside the handle. A segment too
    // short to reach the circle runs along the tangent to it, so the next can go on round.
    let a0 = Math.atan2(wz, wy) - phi;
    a0 -= Math.round(a0 / (2 * Math.PI)) * 2 * Math.PI;
    const K = (M * M + l * l - rho * rho) / (2 * l);
    const off = l * l < M * M - rho * rho ? Math.asin(clamp(rho / M, -1, 1)) : Math.acos(clamp(K / M, -1, 1));
    const to = a0 - sense * off;
    // (turned round its length, the thumb's joints bend it the other way)
    if (sense < 0 && n === 0) { phi = to; f.j[0].rotation.set(phi, Math.PI, 0); }
    else { const bend = clamp(sense * to, 0, BEND); f.j[n].rotation.set(bend, 0, 0); phi += sense * bend; }
    py -= l * Math.cos(phi); pz -= l * Math.sin(phi);
  }
}

/** Something round held across the palm (`wrapRound`): its radius (m) by where along it a digit's root is (the hand's
 *  own x), its radius `r` (m) where it rests against the palm's middle, `cy` down the hand from the wrist and `gap`
 *  off the palm's plane (the hand's own units: the palm's heel and mounds stand proud of it). */
export interface Round { radiusAt: (x: number) => number; r: number; cy: number; gap: number }

/**
 * Wrap the fingers and the thumb round something round (`round`) lying across the palm (along the hand's x), its side
 * against the palm: a jar's belly held from its side, the fingers spread along it as their knuckles are and each curled
 * only as far as its round at its own place along it (a belly narrows above and below its widest), the thumb from the
 * other side. The hand's turn on its wrist is left at rest. (`roundSeat` says where the round's axis runs.)
 */
export function wrapRound(h: HandJoints, round: Round): void {
  h.holds = null;
  shut(h, false);
  if (h.build.fist && isDrawn(h)) shadeShut(h, false);
  h.vis.position.set(0, 0, 0);
  h.vis.quaternion.identity();
  const k = h.vis.scale.x, cz = -(round.r / k + round.gap);
  const rho = (d: Digit) => round.radiusAt(d.j[0].position.x) / k + d.r;
  for (const f of h.f) wrap(f, round.cy, cz, rho(f));
  wrap(h.thumb, round.cy, cz, rho(h.thumb) + THUMB_OVER, -1);
}

/** Where the axis of what `wrapRound` wraps runs, in the hand joint's frame. */
export function roundSeat(h: HandJoints, round: Round, out: Vec3): Vec3 {
  const k = h.vis.scale.x;
  return out.set(0, round.cy, -(round.r / k + round.gap)).multiplyScalar(k);
}

/**
 * The fist's turn for a handle along `d` (normalized): the handle runs across the palm with the thumb
 * towards +d (the blade, the staff's head), and the hand's length keeps to `up` (towards the wrist) as
 * far as that allows, the wrist bending only as the handle needs. `d` and `up` in one space, the turn in it.
 * `slant` turns the hand about its palm on the handle (rad): the handle runs diagonally across the palm, as a
 * real hand can hold it, which spares the wrist that much of its bend.
 */
function fist(h: HandJoints, d: Vec3, up: Vec3, out: Quat, slant = 0): Quat {
  // across the palm: the handle (the thumb is on -s x); up the hand (+y): `up`, square to the handle
  _x.copy(d).multiplyScalar(-h.s);
  _y.copy(up).addScaledVector(_x, -_x.dot(up));
  if (_y.lengthSq() < 1e-6) _y.set(0, 0, 1).addScaledVector(_x, -_x.z);
  _y.normalize();
  _z.crossVectors(_x, _y);
  out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  return slant ? out.multiply(_q3.setFromAxisAngle(Z, slant)) : out;
}
const Z = new Vec3(0, 0, 1), _q3 = new Quat();

/** the turn `hold` gives the hand (`vis`, on its joint) round what `grip` holds (a child of the hand's joint, its +Y along the handle) with the hand's length along the forearm: known before the arm is posed */
export function gripTurn(h: HandJoints, grip: Node, out: Quat, slant = 0): Quat {
  return fist(h, _d.set(0, 1, 0).applyQuaternion(grip.quaternion), _u.set(0, 1, 0), out, slant);
}

/** the fist's turn round a handle along `dir` with the hand's length towards `up` (both world), as `hold` turns it (world) */
export function fistTurn(h: HandJoints, dir: Vec3, up: Vec3, out: Quat, slant = 0): Quat {
  return fist(h, _d.copy(dir).normalize(), _u.copy(up).normalize(), out, slant);
}

/**
 * How a hand holds a handle (the lab reads it, `Model.fists`): how far the handle's axis passes from where the fist
 * closes round it (m, world: a fist closed on thin air reads as an open hand beside the handle), how far along the
 * handle that is from where it holds it (m, up the handle positive: a fist slid off its grip, or past the handle's end,
 * is as far off it as one beside it), and how far its fingers are curled (their joints' mean bend, rad: 0 straight).
 * `handle` as `seat`'s grip, its +Y along the handle, its origin where the fist holds it.
 */
/** A hand's fingers let go of what they're wrapped round by `by` (0 to 1: open), their bends eased towards straight:
 *  a fist loosened for a blade to swing round in it. */
export function loosen(h: HandJoints, by: number, index = by): void {
  h.f.forEach((f, i) => {
    for (const j of f.j) j.rotation.x *= 1 - (i === 0 ? index : by);
  });
}

export function fistOn(h: HandJoints, handle: Node, r: number): { off: number; along: number; curl: number; across: number } {
  h.vis.updateWorldMatrix(true, false);
  const from = h.vis.localToWorld(_fa.set(0, crossesOf(h), -(r / h.vis.scale.x + GRIP_GAP))).sub(handle.getWorldPosition(_fc));
  const axis = _fb.set(0, 1, 0).transformDirection(handle.matrixWorld);
  let bend = 0, joints = 0;
  for (const f of h.f) for (const j of f.j) { bend += j.rotation.x; joints++; }
  const along = from.dot(axis);
  // (the handle's way against the way across the palm: a fist closed on another way than its handle has it between
  // its fingers, however curled they are)
  const palm = _fc.set(1, 0, 0).transformDirection(h.vis.matrixWorld);
  const across = Math.acos(Math.min(1, Math.abs(palm.dot(axis))));
  return { off: from.addScaledVector(axis, -along).length(), along, curl: bend / joints, across };
}

/** where the handle's axis runs through that fist, from its wrist (unscaled: the hand joint's own units) */
function fistAxis(h: HandJoints, q: Quat, r: number, out: Vec3): Vec3 {
  const k = h.vis.scale.x;
  return out.set(0, crossesOf(h), -(r / k + GRIP_GAP)).multiplyScalar(k).applyQuaternion(q);
}

/** Where a handle of radius `r` runs through the fist, in the hand's own frame (`h.vis`'s: its palm its -z), as `hold` closes it
 *  (the point `seatHeld` seats a held thing on). */
export function fistAxisLocal(h: HandJoints, r: number, out: Vec3): Vec3 {
  return out.set(0, crossesOf(h), -(r / h.vis.scale.x + GRIP_GAP));
}

/**
 * Seat a held thing in the fist: `grip` (a child of the hand's joint, turned so its +Y runs along the
 * handle, its origin where the hand holds it) moves so the handle runs through the palm of the hand on
 * the wrist, its length along the forearm. Call whenever the grip's turn changes.
 */
export function seat(h: HandJoints, grip: Node, r: number, slant = 0): void {
  fistAxis(h, fist(h, _d.set(0, 1, 0).applyQuaternion(grip.quaternion), _u.set(0, 1, 0), _q, slant), r, grip.position);
}

/** Seat a held thing in the fist as `hold` last closed it (after it): `grip`, a child of the hand's joint, on the fist's axis */
export function seatHeld(h: HandJoints, grip: Node, r: number): void {
  fistAxis(h, h.vis.quaternion, r, grip.position);
}

/**
 * For a hand reaching a grip it doesn't carry (a two-hander's lower grip): from its wrist to where a
 * handle of radius `r` along `dir` runs through the fist, the hand's length along `up` (world, towards
 * the wrist; the line from the grip to the shoulder, say). Put the wrist there and `hold` with the same `up` (and `slant`).
 */
export function fistReach(h: HandJoints, dir: Vec3, up: Vec3, r: number, out: Vec3, slant = 0): Vec3 {
  const hand = h.vis.parent!;
  hand.updateWorldMatrix(true, false);
  return fistAxis(h, fist(h, _d.copy(dir).normalize(), _u.copy(up).normalize(), _q, slant), r, out).multiplyScalar(_s.setFromMatrixScale(hand.matrixWorld).x);
}

/**
 * Close the hand round a handle of radius `r` running along `dir` (world): the hand stays on its wrist and
 * turns so the handle lies across its palm (where `seat` or `fistReach` put it), its length along the
 * forearm (or `up`, world), and the fingers and thumb wrap round it. Call after the arm is posed and the
 * model's world matrices are up to date.
 */
export function hold(h: HandJoints, dir: Vec3, r: number, up?: Vec3, slant = 0): void {
  shut(h, false);
  const hand = h.vis.parent!;
  hand.updateWorldMatrix(true, false);
  _q2.setFromRotationMatrix(_m.extractRotation(hand.matrixWorld));
  if (up) _u.copy(up).normalize(); else _u.set(0, 1, 0).applyQuaternion(_q2);
  fist(h, _d.copy(dir).normalize(), _u, _q, slant);
  h.vis.position.set(0, 0, 0);
  h.vis.quaternion.copy(_q2.invert()).multiply(_q);
  // (the handle's radius in the hand's own units, which its scale `k` scales)
  const rh = r / h.vis.scale.x, cz = -(rh + GRIP_GAP);
  // the fingers close snugly round it
  // (across a slanted grip each finger meets the handle a little higher or lower)
  const tan = Math.tan(slant);
  h.holds = { r, y: GRIP_Y, z: cz, slant };
  for (const f of h.f) wrap(f, GRIP_Y - f.j[0].position.x * tan, cz, rh + f.r);
  // the thumb closes over them from the other side
  wrap(h.thumb, GRIP_Y - h.thumb.j[0].position.x * tan, cz, rh + h.thumb.r + THUMB_OVER, -1);
}
