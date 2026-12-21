// PR 1674's preview seed (#1351): `?at=auto-waves` sets the graphics to Auto as the lobby opens and offers
// `window.__pr1674`: `dip(s)` makes the GPU read three times as slow for `s` seconds (a heavy moment: start a wave from
// the developer panel, F8, and dip in it: the step is held till the wave is won), and `state()` says Auto's level, what
// it tries, what it holds and the run's phase, so its climb back between the waves can be watched. Developer mode alone
// (a PR's preview, a dev build).
import { G } from '../state';
import { autoHeld, autoTrying, noteGpuFrame, qualityLevel, setQuality } from '../core/quality';
import { loadingLeft } from '../ui/loading';

/** how much slower the GPU reads in a dip */
const SLOW = 3;

export function startPr1674(): void {
  const host = location.hostname;
  if (host !== 'pr-1674.ls.wellscoped.dev' && host !== 'localhost' && host !== '127.0.0.1') return;
  if (new URLSearchParams(location.search).get('at') !== 'auto-waves') return;
  let dipUntil = 0, lastGpu = 4;
  const frame = (): void => {
    // (three a frame, so the window's middle is the dip's whatever the engine's own clock adds, as `lab autowave` does)
    if (performance.now() < dipUntil) for (let i = 0; i < 3; i++) noteGpuFrame(lastGpu * SLOW);
    requestAnimationFrame(frame);
  };
  const dip = (s = 6, gpuMs = 6): string => {
    lastGpu = gpuMs;
    dipUntil = performance.now() + s * 1000;
    return `the GPU read at ${gpuMs * SLOW} ms a frame for ${s} s`;
  };
  const state = (): string => `level ${qualityLevel()}, trying ${autoTrying() || 'nothing'}, held ${autoHeld() ?? 'nothing'}, `
    + `${G.mode === 'run' ? `wave ${G.run?.wave} ${G.run?.phase}` : 'in the village'}`;
  Object.assign(window, { __pr1674: { dip, state } });
  void loadingLeft.then(() => { setQuality('auto'); requestAnimationFrame(frame); });
}
