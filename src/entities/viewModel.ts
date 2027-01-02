// First person: the hero's own arms and weapon in view. The body animates as in every other view, so each
// attack moves the same; through the eyes everything but the arms goes on a layer the camera doesn't
// draw, and the model is placed so the camera sits just above its neck, turned and tilted with the view
// and tipped back a little so the hands and weapon sit in the frame. The placement holds until the next
// frame's pose, so skills cast in between leave from the weapon in view (`Player.castPoint`).
import { Camera, Mat4, Mesh, Node, PerspectiveCamera, Quat, Vec3 } from '../engine/api/index.ts';
import type { Model } from '../types';
import { G } from '../state';
import { drawArms, eyesHeld } from '../core/renderer';
import { ARMS_LAYER, HIDDEN_LAYER, WORLD_LAYER } from '../core/layers';
import { AS_THEY_ARE, EYES_FLIP, NECK_CAM, eyesCameraPlaced, type Closer } from './eyesFrame';
// (the eyes' frame's maths, which the heroes' poses read: a module of its own, which a worker loads too)
export {
  AS_THEY_ARE, dirFromEyes, dirIntoEyes, eyesSpace, fromEyes, fromScreen, intoEyes, toEyes, turnTowards, ViewFade,
} from './eyesFrame';
export type { Closer } from './eyesFrame';

const body = new WeakMap<Model, Node[]>(), arms = new WeakMap<Model, Node[]>();
const shown = new WeakSet<Model>();
const bodyHidden = new WeakSet<Model>();
// A head grown after the rig is built has its own arms and visibility.
// Tell it when the camera crosses the body, after the pose but before drawing.
const dressing = new WeakMap<Model, () => void>();
export function onViewLayers(m: Model, update?: () => void): void {
  if (update) dressing.set(m, update); else dressing.delete(m);
}
/** what each model has put by, unseen with his body: on his back, it hung in the air without him */
const gearHidden = new WeakMap<Model, Node[]>();
const armsHidden = new WeakSet<Model>();
const _neckWorld = new Vec3();
/** The pose's own placement of the root, and ours over it: a frame with no new pose (paused) starts again
 *  from the pose's, or the neck would be measured where we put the hero last time */
const placed = new WeakMap<Model, { pos: Vec3; quat: Quat; ourPos: Vec3; ourQuat: Quat }>();
const _eye = new Vec3(), _m = new Mat4(), _t = new Mat4(), _t2 = new Mat4(), _s = new Vec3();

/** The meshes that aren't the arms (with the hands and what they hold). Of what hangs on a shoulder, only
 *  its own meshes (the upper arm) and the elbow's show: a pauldron, on a joint of its own, would fill the
 *  view's edge. */
function bodyOf(m: Model): Node[] {
  let list = body.get(m);
  if (list) return list;
  const j = m.joints, shoulders: Node[] = j ? [j.shoulderL, j.shoulderR] : [], elbows: Node[] = j ? [j.elbowL, j.elbowR] : [];
  list = [];
  const walk = (o: Node, onArm: boolean): void => {
    if (elbows.includes(o)) return;
    if ((o as Mesh).isMesh) { if (!onArm) list!.push(o); }
    else if (onArm) { hideAll(o); return; }
    for (const c of o.children) walk(c, shoulders.includes(o));
  };
  const hideAll = (o: Node): void => o.traverse((c) => { if ((c as Mesh).isMesh) list!.push(c); });
  walk(m.root, false);
  body.set(m, list);
  return list;
}

/** The meshes that are the arms (with the hands and what they hold): every one of the model's not its body's. */
export function armsOf(m: Model): Node[] {
  let list = arms.get(m);
  if (list) return list;
  const hidden = new Set(bodyOf(m));
  list = [];
  m.root.traverse((o) => { if ((o as Mesh).isMesh && !hidden.has(o)) list!.push(o); });
  arms.set(m, list);
  return list;
}

/** how much closer the player's arms are seen than they are (`seeArmsCloser`), or null */
let armsCloser: Readonly<Closer> | null = null;
/** The player's arms and what they hold seen `closer` than they are, through his eyes, or no longer (null): the large map he
 *  holds, brought closer (entities/heldMap.ts). By a camera of their own, whoever he is. */
export function seeArmsCloser(closer: Readonly<Closer> | null): void { armsCloser = closer; }
/** Whether `m`'s arms are drawn by a camera of their own through the eyes. */
const byOwnCamera = (m: Model): boolean => !!m.armsFov || armsCloser !== null;

/** The layer `m`'s arms and what they hold are drawn on: their own through the eyes when their own camera draws
 *  them, else the world's. */
export function armsLayerOf(m: Model): number {
  return shown.has(m) && byOwnCamera(m) ? ARMS_LAYER : WORLD_LAYER;
}
/** the layer each model's arms are on */
const armsOn = new WeakMap<Model, number>();
/** `m`'s arms put on `layer`, where they aren't; `afresh`, whatever else has laid them since. */
function layArms(m: Model, layer: number, afresh: boolean): void {
  if (!afresh && (armsOn.get(m) ?? WORLD_LAYER) === layer) return;
  for (const piece of armsOf(m)) piece.layers.set(layer);
  armsOn.set(m, layer);
}

/** how near his neck the camera gliding to or from the eyes hides his body (m) */
const NEAR_NECK = 0.8;
let nearAnyView = false;
let seatedArms: Model | null = null;
/** Leave the player's hands in world space so the fingers can meet the board. */
export function showSeatedArms(model: Model | null): void { seatedArms = model; }
/** For a harness (tools/lab): the body hidden whenever the camera comes near his neck, in any view, as it was (#601). */
export function hideBodyNearCamera(on: boolean): void { nearAnyView = on; }

/** Whether first-person view-model layer routing is currently active for `m`. */
export const isViewModelActive = (m: Model): boolean => shown.has(m) || bodyHidden.has(m);

/** What `m` has put by as he sits (`sitMotion.ts` marks it), on his back or beside him. */
export function putByOf(m: Model): Node[] {
  const pieces: Node[] = [];
  m.root.traverse((o) => { if (o.userData.hung) pieces.push(o); });
  return pieces;
}

/** What `m` has put by to sit at a board hidden with his body, or shown again. */
function hideGear(m: Model, hide: boolean): void {
  const was = gearHidden.get(m);
  if (hide === !!was) return;
  const gear = was ?? putByOf(m);
  for (const piece of gear) piece.traverse((o) => {
    if (!(o as Mesh).isMesh) return;
    o.layers.set(hide ? HIDDEN_LAYER : WORLD_LAYER);
    o.userData.castsUnseen = hide;
  });
  if (hide) gearHidden.set(m, gear);
  else gearHidden.delete(m);
}

/** Show `m` through the camera's eyes (`on`), or as a whole body; `gliding`: the camera is gliding into the eyes or
 *  out of them; `inPlace`: the arms left where his pose put them, the camera at his own eyes (a hero at a book: what
 *  his hands hold is in the world, and placed under the camera they left it behind). A weight from 0 to 1 eases
 *  from camera space into the world on a reach. Call after the camera has moved. */
export function viewArms(m: Model, on: boolean, cam: Camera, gliding = on, inPlace = eyesHeld() > 0 ? 1 : 0): void {
  // (a model that has its arms drawn by their own camera has them on its layer, `armsFov`)
  const ownCamera = on && byOwnCamera(m);
  // Hide the body before the gliding camera enters the head, at any simulation speed. Only on its way to or from the
  // eyes: over the shoulder by a wall the camera comes over his head within 0.5 m of his neck and stays, and by nearness
  // alone his head and body went, his arms and weapons left, as a broken view through the eyes (from play, in the hall's
  // door, #601)
  const near = (gliding || nearAnyView) && !!m.joints;
  const nearHead = near && m.joints!.neck.getWorldPosition(_neckWorld).distanceTo(cam.position) < NEAR_NECK;
  const hideBody = on || nearHead || seatedArms === m;
  if (G.player?.model === m && G.player.ladder) G.player.onBack?.show(!hideBody);
  const changed = hideBody !== bodyHidden.has(m);
  if (changed) {
    // (unseen, it still casts his shadow: `castsUnseen`, the engine's bridge)
    for (const o of bodyOf(m)) { o.layers.set(hideBody ? HIDDEN_LAYER : WORLD_LAYER); o.userData.castsUnseen = hideBody; }
    if (hideBody) bodyHidden.add(m); else bodyHidden.delete(m);
  }
  hideGear(m, seatedArms === m && !on);
  const turned = on !== shown.has(m);
  if (turned) {
    if (on) shown.add(m); else shown.delete(m);
    m.firstPerson?.(on);
  }
  const away = on && !!m.armsAway?.(), putBy = away !== armsHidden.has(m);
  if (putBy) {
    for (const o of armsOf(m)) o.userData.castsUnseen = away;
    if (away) armsHidden.add(m); else armsHidden.delete(m);
  }
  layArms(m, away ? HIDDEN_LAYER : ownCamera ? ARMS_LAYER : WORLD_LAYER, turned || putBy);
  if (changed || turned) dressing.get(m)?.();
  const armsLens = ownCamera ? m.armsFov?.() ?? (cam as PerspectiveCamera).fov : null;
  drawArms(armsLens, armsCloser ?? AS_THEY_ARE);
  const root = m.root, parent = root.parent;
  let p = placed.get(m);
  if (p && p.ourPos.equals(root.position) && p.ourQuat.equals(root.quaternion)) { root.position.copy(p.pos); root.quaternion.copy(p.quat); }
  if (!on || !parent || inPlace === 1) return;
  if (!p) placed.set(m, p = { pos: new Vec3(), quat: new Quat(), ourPos: new Vec3(), ourQuat: new Quat() });
  p.pos.copy(root.position); p.quat.copy(root.quaternion);
  root.updateWorldMatrix(true, false);
  cam.updateMatrixWorld();
  // (the view the arms are drawn with: their own camera's, or the world's)
  eyesCameraPlaced(cam, armsLens);
  // the camera sits just above the neck, wherever the pose has taken it: the head rides the spine, so a
  // lean or a crouch doesn't bring the shoulders up under the camera
  const neck = m.joints?.neck;
  if (neck) root.worldToLocal(neck.getWorldPosition(_eye)).add(NECK_CAM);
  else root.worldToLocal(_eye.setFromMatrixPosition(cam.matrixWorld));
  _m.copy(cam.matrixWorld).multiply(EYES_FLIP);
  // (the model's own scale kept: the heroes are built a little over life size, and reach reads it)
  _m.multiply(_t.makeScale(root.scale.x, root.scale.y, root.scale.z)).multiply(_t2.makeTranslation(-_eye.x, -_eye.y, -_eye.z));
  _m.premultiply(_t.copy(parent.matrixWorld).invert());
  _m.decompose(root.position, root.quaternion, _s);
  if (inPlace) {
    root.position.lerp(p.pos, inPlace);
    root.quaternion.slerp(p.quat, inPlace);
  }
  p.ourPos.copy(root.position); p.ourQuat.copy(root.quaternion);
}
