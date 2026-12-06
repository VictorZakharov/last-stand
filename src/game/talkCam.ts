// The camera while a talk with one of the village's folk is up (`talkFace` in state.ts, set from the
// talk's object by ui/screens/talk/talk.ts): the talk's card is a modal over the screen, so a press on the open
// world never reaches the game's input as the world's (the card's own backdrop takes it, and the engine's modal
// backdrop takes it too). A press begun on the backdrop instead looks round: left-dragged, the third person turns
// round the hero as mouse look would, first person the same but held near his face (a drag's pull past the share
// put back whole, within it eased). Replies, the close button and his lines are the card's own and never start one.
// From above nothing changes (a drag still walks), on touch the finger's own drag looks round as before.
import { G } from '../state';
import { CAMERA } from '../data/balance';
import { lookBy, cameraYaw, viewMode, viewPitch } from '../core/renderer';
import { groundHeight } from '../world/ground';
import type { VillageObject } from '../data/village';

/** his face above the floor the talk's object stands on: a seated man's eye, a standing one's (an object's `tall`
 *  counts how high a click on it counts: the scholar's 1.5, the keeper's 2.0) */
const FACE_SHARE = 0.8;
/** first person: how far off his face the look may wander (rad), yaw and pitch */
const LOOK_YAW = 0.55, LOOK_PITCH = 0.35;
/** first person: how fast the look eases onto his face (1/s) */
const FACE_EASE = 2;

const wrapPi = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
// (a press begun on the card is the card's: the replies, the close button, what he says)
const onBackdrop = (e: Event): boolean =>
  e.target instanceof Element && e.target.id === 'talk' && !e.target.closest('#talk .tk-box');

let dragging = false, lastX = 0, lastY = 0, listening = false;

/** A talk with `o` begun (or none ended): his face's place held for the camera, a drag let go. */
export function talkAt(o: VillageObject | null): void {
  if (!o) { G.talkFace = null; dragging = false; return; }
  G.talkFace = { x: o.at[0], y: groundHeight(o.at[0], o.at[1]) + o.tall * FACE_SHARE, z: o.at[1] };
  dragging = false;
  if (!listening) {
    listening = true;
    // (the engine's modal backdrop takes the trusted pointer press at the window as it captures, so a bubble
    // `pointerdown` never arrives: the browser's own `mousedown` after it is no pointer event and gets through)
    const begin = (x: number, y: number): void => { dragging = true; lastX = x; lastY = y; };
    const move = (x: number, y: number): void => {
      if (!dragging) return;
      const dx = x - lastX, dy = y - lastY;
      lastX = x; lastY = y;
      if (dx || dy) lookBy(dx, dy);
    };
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !G.talkFace || viewMode() === 'top' || !onBackdrop(e)) return;
      begin(e.clientX, e.clientY);
    });
    window.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || !G.talkFace || viewMode() === 'top' || !onBackdrop(e)) return;
      begin(e.clientX, e.clientY);
    });
    window.addEventListener('pointermove', (e) => {
      if (dragging && e.pointerType === 'mouse') move(e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', (e) => {
      if (dragging) move(e.clientX, e.clientY);
    });
    const letGo = (): void => { dragging = false; };
    window.addEventListener('pointerup', letGo);
    window.addEventListener('mouseup', letGo);
    window.addEventListener('pointercancel', letGo);
    window.addEventListener('blur', letGo);
  }
}

/** The camera for a frame with a talk up. Third person looked round by the drag above; from above nothing.
 *  Through his eyes the look eases onto his face, and may wander a little off it. */
export function talkCamera(dt: number): void {
  const face = G.talkFace;
  if (!face || viewMode() !== 'first') return;
  const eye = G.camera.position;
  const dx = face.x - eye.x, dy = face.y - eye.y, dz = face.z - eye.z;
  const faceYaw = Math.atan2(-dx, -dz);
  const facePitch = Math.atan2(-dy, Math.hypot(dx, dz));
  const yawErr = wrapPi(faceYaw - cameraYaw()), pitchErr = facePitch - viewPitch();
  const pull = Math.min(1, dt * FACE_EASE);
  const yawCorr = yawErr * pull + (yawErr - Math.max(-LOOK_YAW, Math.min(LOOK_YAW, yawErr)));
  const pitchCorr = pitchErr * pull + (pitchErr - Math.max(-LOOK_PITCH, Math.min(LOOK_PITCH, pitchErr)));
  if (yawCorr || pitchCorr) lookBy(-yawCorr / CAMERA.lookSpeed, pitchCorr / CAMERA.lookSpeed);
}
