// The engine's pipelines, for the fight with nothing drawn: nothing to prepare, no work outstanding, no device asked
// for and none made, every wait over at once.
import type * as Real from '../../../engine/pipelinesAside';

export const AHEAD: typeof Real.AHEAD = {
  loadMeshes: null, prepare: null, turnsOf: null, handOver: null, readyQuarters: null, useApart: null, bakeLamps: null, propsRev: 0, baking: null,
  readying: null, passedOver: null, progress: null,
};
export const HANDED: typeof Real.HANDED = { bytes: 0, pausedAt: 0 };
export const handOverPaced: typeof Real.handOverPaced = () => Promise.resolve();
export const PIPELINES: typeof Real.PIPELINES = {
  made: 0, compiling: 0, refused: 0, depthRefused: false, notes: [], waitLeft: Infinity, late: 0, unready: 0,
  hold: false, atOnce: false, behind: false, booting: false,
};
export const WAITED: typeof Real.WAITED = { done: 0, of: 0 };
export const LATE_PIPELINES: typeof Real.LATE_PIPELINES = [];
export const PIPELINES_ASKED: typeof Real.PIPELINES_ASKED = [];
export const DEVICE_ASKED: typeof Real.DEVICE_ASKED = { limits: {}, features: [], gpu: undefined };
export const releaseHeld: typeof Real.releaseHeld = () => undefined;
export const refuseHeld: typeof Real.refuseHeld = () => undefined;
export const engineDevice: typeof Real.engineDevice = () => null;
export const engineWorkDone: typeof Real.engineWorkDone = () => Promise.resolve();
export const pipelinesOf: typeof Real.pipelinesOf = (work) => {
  work();
  return () => true;
};
export const pipelinesBeside: typeof Real.pipelinesBeside = (work) => ({ done: pipelinesOf(work), refused: () => false });
export const asideOn: typeof Real.asideOn = () => undefined;
export const pipelinesAside: typeof Real.pipelinesAside = (boot) => boot();
export const pipelinesReady: typeof Real.pipelinesReady = () => Promise.resolve();
export const sceneReady: typeof Real.sceneReady = (draw) => {
  draw();
  return Promise.resolve();
};
export const REVEAL: typeof Real.REVEAL = { frames: 0, leftOut: 0, without: '' };
export const watchReveal: typeof Real.watchReveal = () => undefined;
export const revealDrawn: typeof Real.revealDrawn = (draw) => draw();
