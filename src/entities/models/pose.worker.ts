// Poses co-op partners' heroes off the main thread (`entities/poseApart.ts`): each a mirror, the same model the page
// built (his class, head and gear), posed from plain numbers (`ApartState`, `poseFromState.ts`) and sent back as his
// pose (`poseMirror.ts`), laid onto the page's model a frame later. It loads its own copy of the engine's module for
// the cloth's drape and the legs (`rustCalls`). Its tunables are its own (`core/tuning.ts`).
import { cutBuffers } from '../../engine/pkg/runtime/rigParts.ts';
import { rigBuilder } from '../../engine/pkg/runtime/rigBuild.ts';
import { heroCuts } from './heroCuts';
import { fittedFists, useHandInputs } from './hands';
import { fittedWraps } from './shapes';
import type { HeroRecipe, HeroPieces, HeroSetup, RestFrame } from './heroBuildKit';
import type { LegIK } from './ik';
import init, * as bulwark from '../../engine/pkg/bulwark.js';
import { rustCallsReady, type RustCalls } from '../../engine/rustCalls';
import { setRelief, type Relief } from '../../world/ground';
import { setDrapeRounds } from './armor';
import { setHeroDetail } from './detail';
import { holdReducedMotion } from '../../core/reducedMotion';
import { mapsAsRecipes } from '../../core/textures';
import { keepHeadShapes, chooseHead, specOfKey } from './head';
import { buildMage } from './mage';
import { buildRanger } from './ranger';
import { buildWarrior } from './warrior';
import { PosedCopy } from './poseFromState';
import { nodeNames, packPose, poseBuffers } from './poseMirror';
import type { ApartAsk, ApartReply } from './poseApartKit';
import type { Model } from '../../types';

/** the heroes' builders by model id (his head is the one the slot names: `chooseHead` is told before each build) */
const BUILDERS: Record<string, () => Model> = { mage: buildMage, ranger: buildRanger, warrior: buildWarrior };

// (a mirror is posed, never drawn: its maps are left unmade. Painted, a hero's face was 4.9 s of a mirror's 6.4 s
// build on this PC, each worker painting every face it built, and the last of 63 partners waited 15 s on the 4080 for
// his mirror: `lab perf --partners 7 --detail-worker --profile` profiles the workers)
mapsAsRecipes();

/**
 * A line drawn on a canvas as the worker starts: a worker's first drawing waits on the browser, 8 s of a cold
 * worker's first mirror with 63 partners loading on the 4080 (the mage's runes, the first canvas his build draws),
 * where one started with the others draws it in the quiet before their mirrors are asked for.
 */
function warmDrawing(): void {
  const context = new OffscreenCanvas(4, 4).getContext('2d');
  if (!context) return;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(4, 4);
  context.stroke();
}
const offstage = self.name === 'offstage';
if (!offstage) warmDrawing();

const mirrors = new Map<number, PosedCopy>();
/** the mirrors whose names go with their next pose */
const named = new Set<number>();

let ready: Promise<void> | null = null;
/** the builds not yet sent back with a pose: what each took */
const builtTimes = new Map<number, NonNullable<ApartReply['built']>>();
/** what the engine's module's load took, sent with the first build that waited for it */
let engineMs = -1;

/** The engine's module loaded, its free functions the models' from now on. */
function engineReady(): Promise<void> {
  if (ready) return ready;
  const began = performance.now();
  ready = init().then((wasm) => {
    rustCallsReady(bulwark as unknown as RustCalls, wasm.memory);
    engineMs = performance.now() - began;
  });
  return ready;
}

/** His mirror built as the page built his model (`ask.build`), his gear on. */
function build(id: number, ask: NonNullable<ApartAsk['build']>): void {
  const began = performance.now();
  setHeroDetail(ask.detail);
  if (ask.head) chooseHead(ask.model, specOfKey(ask.head));
  const copy = new PosedCopy(BUILDERS[ask.model](), ask.classId);
  if (ask.gear) copy.setGear(ask.gear);
  mirrors.get(id)?.dispose();
  mirrors.set(id, copy);
  named.add(id);
  builtTimes.set(id, {
    ms: performance.now() - began, engineMs: Math.max(0, engineMs), model: ask.model, at: performance.timeOrigin + began,
  });
  engineMs = 0;
}

/** One message: settings, the relief, a build, a gear, a drop or a pose, in that order. */
async function take(ask: ApartAsk): Promise<void> {
  await engineReady();
  if (ask.settings) {
    setDrapeRounds(ask.settings.drapeRounds);
    holdReducedMotion(ask.settings.reducedMotion);
  }
  if (ask.relief !== undefined) setRelief(ask.relief as Relief | null);
  if (ask.build) build(ask.id, ask.build);
  const mirror = mirrors.get(ask.id);
  if (!mirror) return;
  if (ask.drop) {
    mirror.dispose();
    mirrors.delete(ask.id);
    return;
  }
  if (ask.gear) {
    mirror.setGear(ask.gear);
    named.add(ask.id);
  }
  if (!ask.state) return;
  const began = performance.now();
  mirror.pose(ask.state);
  const packed = packPose(mirror.parts);
  const plant = ask.state.plant;
  if (plant !== undefined && plant < packed.nodes.length) packed.nodes[plant] += 0.01;
  const reply: ApartReply = {
    id: ask.id, frame: ask.frame, pose: packed, legs: mirror.legs, took: performance.now() - began,
  };
  if (named.delete(ask.id)) reply.names = nodeNames(mirror.parts, mirror.model.joints);
  const built = builtTimes.get(ask.id);
  if (built) reply.built = built;
  builtTimes.delete(ask.id);
  self.postMessage(reply, { transfer: poseBuffers(packed) });
}

/** the messages taken in turn: a build's engine load awaited before the poses after it */
let queue = Promise.resolve();
if (offstage) {
  // The display must run the entire sequence. Keep these jobs off the real-time partner queue.
  const run = rigBuilder<HeroRecipe, HeroPieces, HeroSetup, RestFrame>({
    async build(recipe) {
      await engineReady();
      setHeroDetail(recipe.detail);
      chooseHead(recipe.model, specOfKey(recipe.head));
      keepHeadShapes(recipe.shapes);
      useHandInputs(recipe.hands);
      let copy!: PosedCopy;
      const parts = heroCuts.record(() => { copy = new PosedCopy(BUILDERS[recipe.model](), recipe.classId); });
      return {
        transfer: cutBuffers(parts),
        built: {
          parts, fists: fittedFists(), wraps: fittedWraps(),
        },
        bind(setup) {
          setRelief(setup.relief as Relief | null);
          setDrapeRounds(setup.drapeRounds);
          holdReducedMotion(setup.reducedMotion);
          copy.setGear(setup.gear);
          const names = nodeNames(copy.parts, copy.model.joints);
          if (names.length !== setup.names.length || names.some((name, i) => name !== setup.names[i])) {
            const i = names.findIndex((name, j) => name !== setup.names[j]);
            throw Error(`joint ${i}/${names.length}: ${names[i]} vs ${setup.names[i]}`);
          }
          const legs = copy.model.joints?.root.userData.legs as LegIK | undefined;
          legs?.measureFeet();
          return copy.parts;
        },
        advance({ reset, state }) {
          if (reset) copy.model.reset?.();
          copy.pose(state);
        },
      };
    },
  }, (reply, transfer) => self.postMessage(reply, { transfer }));
  self.onmessage = event => { void run(event.data); };
} else self.onmessage = (event: MessageEvent<ApartAsk>) => {
  queue = queue.then(() => take(event.data)).catch((error: unknown) => {
    self.postMessage({ id: event.data.id, frame: event.data.frame, error: String((error as Error)?.stack ?? error) });
  });
};
