// Optional substeps of a measured village frame. Keep this on the lab side so both commits use
// exactly the same boundaries. The engine is nested in the bridge, and the bridge can draw more than once.
import { overFrame } from '../../../src/core/renderer';
import { RUST } from '../../../src/engine';
import { G } from '../../../src/state';

let frame: string | undefined;

/** Start lab section marks for this frame, or stop at the synchronous end of the step. */
export function frameForCpu(label?: string): void { frame = label; }

function mark(part: string, edge: string): void {
  const name = `lab-cpu/${frame}/${part}/${edge}`;
  performance.mark(name);
  performance.clearMarks(name);
}

/** Watch the real methods, including any interposed by the lab. Restore inherited methods by removing the override. */
export function watchTurnCpu(): () => void {
  const restore: (() => void)[] = [];
  function watch<T extends object, K extends keyof T>(target: T, key: K, part: string): void {
    const method = target[key];
    if (typeof method !== 'function') return;
    const own = Object.hasOwn(target, key);
    target[key] = function (this: T, ...args: unknown[]) {
      if (frame === undefined) return Reflect.apply(method, this, args);
      mark(part, 'start');
      try {
        return Reflect.apply(method, this, args);
      } finally {
        mark(part, 'end');
      }
    } as T[K];
    restore.push(() => {
      if (own) target[key] = method;
      else delete target[key];
    });
  }
  watch(G.player, 'update', 'player');
  watch(G.player.farDetail, 'update', 'detail');
  watch(G.arena, 'update', 'arena');
  watch(overFrame, 'panels', 'panels');
  if (RUST.bridge) {
    watch(RUST.bridge, 'draw', 'bridge');
    watch(RUST.bridge.handle, 'render', 'engine');
  }
  return () => {
    frame = undefined;
    for (const undo of restore) undo();
  };
}
