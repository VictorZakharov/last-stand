// The engine span in lab lobbystart --crypt includes calls through wgpu's WebGL driver.
// Time it uninstrumented and count calls on separate draws of the same view.
import { engineCanvas, RUST } from '../../../src/engine';
import { perfClock } from '../../../src/core/perfClock';
import type { Lab } from './lab';
import { webglBindings } from '../../../src/engine/pkg/runtime/webglBindings';
import { drawFrame, drawNow } from './light';
import { quantile } from './lobbyFrames';
import { type Checked, failed, heldStill, passed } from './rustPixels';

type Gl = WebGL2RenderingContext;

/** Count dispatches to the context and keep the driver intact, including WebglAside's program wrappers. */
function count(gl: Gl, draw: () => void, on: boolean): Map<string, number> {
  const calls = new Map<string, number>();
  const restore: (() => void)[] = [];
  try {
    const names = new Set(Object.getOwnPropertyNames(gl));
    for (const name in gl) names.add(name);
    for (const name of names) {
      const method = gl[name as keyof Gl];
      if (typeof method !== 'function') continue;
      const saved = Object.getOwnPropertyDescriptor(gl, name);
      const value = (...args: unknown[]): unknown => {
        calls.set(name, (calls.get(name) ?? 0) + 1);
        return Reflect.apply(method, gl, args);
      };
      Object.defineProperty(gl, name, { value, configurable: true, writable: true });
      restore.push(() => {
        if (saved) Object.defineProperty(gl, name, saved);
        else Reflect.deleteProperty(gl, name);
      });
    }
    webglBindings(gl, on);
    draw();
    calls.clear();
    draw();
  } finally {
    webglBindings(gl, false);
    for (const back of restore) back();
  }
  return calls;
}

/** Count beneath the state cache, then remove all counters for the paired measurements. */
function census(gl: Gl, lab: Lab): Checked {
  webglBindings(gl, false);
  const raw = count(gl, () => drawNow(lab), false);
  const cached = count(gl, () => drawNow(lab), true);
  const total = (calls: Map<string, number>): number => [...calls.values()].reduce((a, b) => a + b, 0);
  const draws = [...raw].filter(([name]) => /^draw(Arrays|Elements)/.test(name));
  if (!draws.length || draws.some(([name, n]) => cached.get(name) !== n)) return failed('WebGL draw count changed');
  const saved = [...raw].filter(([name, n]) => n > (cached.get(name) ?? 0));
  if (!saved.length) return failed('no repeated state caught');
  const amounts = saved.map(([name, n]) => `${name} ${n} to ${cached.get(name) ?? 0}`);
  return passed(`WebGL driver calls ${total(raw)} to ${total(cached)}: ${amounts.join(', ')}`);
}

/** The same frozen frame with fresh TAA history on each side, then paired CPU times in alternating order. */
export async function webglCalls(lab: Lab): Promise<Checked[]> {
  const bridge = RUST.bridge;
  const gl = engineCanvas()?.getContext('webgl2');
  if (!bridge || !gl || RUST.backend !== 'webgl2') return [failed('webglCalls requires --webgl2')];
  const now = perfClock.now;
  perfClock.now = window.__labClock.realNow;
  const picture = (on: boolean) => {
    webglBindings(gl, on);
    bridge.handle.set_temporal_aa(true, true);
    for (let i = 0; i < 8; i++) drawNow(lab);
    return drawFrame(lab).pixels;
  };
  const runs: number[][] = [[], []];
  const paired: number[] = [], early: number[] = [];
  const median = (times: number[]): number => quantile(times, 0.5);
  const batch = async (on: boolean) => {
    webglBindings(gl, on);
    const batchTimes: number[] = [];
    // Keep the first frames after switching methods separate from sustained play.
    for (let i = 0; i < 24; i++) {
      await window.__labClock.realFrame();
      drawNow(lab);
      batchTimes.push(bridge.stats.engineMs);
    }
    const settled = batchTimes.slice(8);
    runs[Number(on)].push(...settled);
    return { early: median(batchTimes.slice(2, 8)), steady: median(settled) };
  };
  try {
    return await heldStill(async () => {
      const checks = [census(gl, lab)];
      const a = picture(false), b = picture(true);
      const changed = a.reduce((n, v, i) => n + Number(v !== b[i]), 0);
      const varied = a.some((v, i) => i % 4 !== 3 && v !== a[i % 4]);
      if (!varied || a.length !== b.length || changed || gl.getError() !== gl.NO_ERROR) {
        checks.push(failed(`WebGL bindings: ${changed} changed channels, or an empty/error frame`));
      } else checks.push(passed(`WebGL bindings: ${a.length / 4} identical pixels`));
      for (let pair = 0; pair < 24; pair++) {
        const on = pair % 2 === 0;
        const first = await batch(on);
        const second = await batch(!on);
        const sign = on ? 1 : -1;
        early.push(sign * (second.early - first.early));
        paired.push(sign * (second.steady - first.steady));
      }
      const [off, on] = runs.map(median);
      const wins = paired.filter(t => t > 0).length;
      if (!off || !on) checks.push(failed('WebGL bindings: no engine timings'));
      else checks.push(passed(`engine CPU p50 ${off.toFixed(2)} to ${on.toFixed(2)} ms, paired median `
        + `${median(paired).toFixed(2)} ms saved, faster in ${wins}/${paired.length} pairs `
        + `(frames 3-8 saved ${median(early).toFixed(2)} ms)`));
      return checks;
    });
  } finally {
    webglBindings(gl, true);
    perfClock.now = now;
  }
}
