// The renderer, for the fight with nothing drawn: no camera to shake, no frame to measure, no passes to set.
import { Geometry, OrthoCamera } from '../../../engine/api/index.ts';
import type * as Real from '../../../core/renderer';

const FRAME = { left: 0, top: 0, bottom: 0, width: 1920, height: 1080 };

export const addShake: typeof Real.addShake = () => undefined;
export const armsScale: typeof Real.armsScale = () => 1;
export const cameraYaw: typeof Real.cameraYaw = () => 0;
export const drawArms: typeof Real.drawArms = () => undefined;
export const eyesHeld: typeof Real.eyesHeld = () => 0;
export const fightsNow: typeof Real.fightsNow = () => undefined;
export const flashHurt: typeof Real.flashHurt = () => undefined;
export const frameRect: typeof Real.frameRect = () => ({ ...FRAME });
export const kickFov: typeof Real.kickFov = () => undefined;
export const liftView: typeof Real.liftView = () => undefined;
export const lookFacing: typeof Real.lookFacing = () => null;
export const overFrame: typeof Real.overFrame = {
  labels: () => undefined, panels: () => undefined, hidePanels: () => undefined, part: () => undefined,
};
export const passCamera: typeof Real.passCamera = new OrthoCamera(-1, 1, 1, -1, 0, 1);
export const passTriangle: typeof Real.passTriangle = () => new Geometry();
export const pointScale: typeof Real.pointScale = () => FRAME.height;
export const rollView: typeof Real.rollView = () => undefined;
export const tipView: typeof Real.tipView = () => undefined;
export const seenFromArms: typeof Real.seenFromArms = (point, out) => out.copy(point);
export const setBloomShare: typeof Real.setBloomShare = () => undefined;
export const setRenderQuality: typeof Real.setRenderQuality = () => undefined;
export const setResolutionShare: typeof Real.setResolutionShare = () => undefined;
export const setShadowInTurns: typeof Real.setShadowInTurns = () => undefined;
export const viewMode: typeof Real.viewMode = () => 'top';
export const viewPitch: typeof Real.viewPitch = () => 0;
export const viewSettled: typeof Real.viewSettled = () => true;
export const viewShare: typeof Real.viewShare = (view) => (view === 'top' ? 1 : 0);
