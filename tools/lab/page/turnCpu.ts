// Optional substeps of a measured village frame. Keep this on the lab side so both commits use
// exactly the same boundaries. The engine is nested in the bridge, and the bridge can draw more than once.
import { overFrame } from '../../../src/core/renderer';
import { Skirt } from '../../../src/entities/models/armor';
import { LegIK } from '../../../src/entities/models/ik';
import { Player } from '../../../src/entities/player';
import { PoseApart } from '../../../src/entities/poseApart';
import { RUST } from '../../../src/engine';
import { G } from '../../../src/state';

let frame: string | undefined;

/** Start lab section marks for this frame, or stop at the synchronous end of the step. */
export function frameForCpu(label?: string): void { frame = label; }

/** Add a nested section during a frame measured by Chrome's thread clock. */
export function mark(part: string, edge: string): void {
  const name = `lab-cpu/${frame}/${part}/${edge}`;
  performance.mark(name);
  performance.clearMarks(name);
}

/** Watch the real methods, including any interposed by the lab. Restore inherited methods by removing the override. */
export function watchTurnCpu(crowd = false): () => void {
  const restore: (() => void)[] = [];
  let parent: string | undefined;
  function watch<T extends object, K extends keyof T>(target: T, key: K, part: string,
      enter?: (self: T) => void, inside?: string): void {
    const method = target[key];
    if (typeof method !== 'function') return;
    const own = Object.hasOwn(target, key);
    target[key] = function (this: T, ...args: unknown[]) {
      if (frame === undefined || (inside && inside !== parent)) return Reflect.apply(method, this, args);
      enter?.(this);
      const outer = parent;
      parent = part;
      mark(part, 'start');
      try {
        return Reflect.apply(method, this, args);
      } finally {
        parent = outer;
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
  // The active player now has a separate override. Include remote displays built offstage, whose
  // first pose and detail selection otherwise look like a stall in the preceding mesh upload.
  watch(Player.prototype, 'reset', 'reset hero');
  watch(Player.prototype, 'readyFeet', 'plant feet');
  if (crowd) {
    watch(G.player.model, 'animate', 'hero solve', undefined, 'player');
    watch(Skirt.prototype, 'update', 'hero cloth', undefined, 'hero solve');
    watch(LegIK.prototype, 'update', 'hero legs', undefined, 'hero solve');
    watch(PoseApart.prototype, 'applyReady', 'pose apply', undefined, 'display pose');
    watch(PoseApart.prototype, 'pose', 'pose send', undefined, 'display pose');
  }
  const watched = new WeakSet<Player>();
  watch(Player.prototype, 'update', 'other hero', hero => {
    if (watched.has(hero)) return;
    watched.add(hero);
    watch(hero.farDetail, 'update', 'display detail');
    watch(hero, 'pose', 'display pose');
    if (crowd) {
      watch(hero.model, 'animate', 'pose local', undefined, 'display pose');
      watch(hero.model.root, 'updateMatrixWorld', 'pose matrices', undefined, 'pose apply');
    }
  });
  watch(Player.prototype, 'place', 'place hero');
  watch(G.arena, 'update', 'arena');
  watch(overFrame, 'panels', 'panels');
  if (RUST.bridge) {
    if (crowd) {
      watch(RUST.bridge.ahead, 'walk', 'prepare');
      watch(RUST.bridge.stage, 'place', 'place', undefined, 'bridge');
      watch(RUST.bridge.draws, 'frame', 'draws', undefined, 'bridge');
      watch(RUST.bridge.bodies, 'sync', 'bodies', undefined, 'bridge');
    }
    watch(RUST.bridge, 'draw', 'bridge');
    watch(RUST.bridge.handle, 'render', 'engine');
  }
  return () => {
    frame = undefined;
    for (const undo of restore.reverse()) undo();
  };
}
