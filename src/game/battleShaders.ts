// The shaders a fight alone draws with, asked for before anything that draws with them is built: a compile's at a time
// behind the lobby from its reveal on, and what's left of them at once as the hero comes up to a portal or a fight is
// asked for (game/warmup.ts). Two of the engine's joined modules hold them
// (`group`, engine/custom.ts): the battlegrounds', their skies' and the crowds' looks, and the skills' (what of it no
// skill in the village's yard draws with). Compiled only once the foes and the battleground were built, they were the
// last 3.4 s of a cold portal's 5 s bar on the 4070 Ti (`npm run stalls -- --scenario boot --cold-return`).
import {
  AdditiveBlending, BackSide, DoubleSide, FrontSide, LitMaterial, NormalBlending, type Blending, type Side,
} from '../engine/api/index.ts';
import { RUST } from '../engine';
import { RUST_SHADERS, rustLook, type RustShader } from '../engine/custom';
import { PIPELINES } from '../engine/pipelinesAside';
import { behindTheLobby } from '../core/shaders';
import { buildingWard } from './roomsAhead';

/** What a browser compiles whole: a module's shading for each way of laying it down, and again for a draw of the pool's
 *  (its vertices read by a layout of its own). */
interface Compile {
  group: NonNullable<RustShader['group']>;
  side: Side;
  blending?: Blending;
  depthWrite?: boolean;
  counted?: boolean;
  pooled?: boolean;
}

/**
 * Every pipeline of theirs a fight draws with, those that share a compile together: the skills' solid pieces (the
 * yard's are all light) and the foes' shots, whose shading the yard's skills have just compiled; the battlegrounds'
 * solid pieces, their skies and the crowds' (their own vertex stage); the battlegrounds' glowing ones. All of them, not
 * one a compile: a browser keeps a compile a while, no more. The shots' two, asked for by the fight as it was
 * readied, met theirs thrown out again on a visit that had lingered in the village, and were 3.6 s of its bar.
 */
const COMPILES: readonly (readonly Compile[])[] = [
  [
    { group: 'effects', side: FrontSide, blending: NormalBlending, depthWrite: false },
    { group: 'effects', side: FrontSide, blending: NormalBlending, depthWrite: true },
    { group: 'effects', side: DoubleSide },
  ], [
    { group: 'battle', side: FrontSide, pooled: true }, { group: 'battle', side: DoubleSide, pooled: true },
    { group: 'battle', side: BackSide, depthWrite: false },
    { group: 'battle', side: FrontSide, counted: true }, { group: 'battle', side: DoubleSide, counted: true },
  ], [
    { group: 'battle', side: FrontSide, blending: AdditiveBlending },
    { group: 'battle', side: DoubleSide, blending: AdditiveBlending },
  ],
];

/** those not asked for yet */
const left = [...COMPILES];
/** behind the lobby, more are asked for only while fewer pipelines than this compile: the browser's threads are left
 *  the lobby's own (as the scene's walk asks, `engine/ahead.ts`) */
const BEHIND_MOST = 2;

/** `compile` asked for by a stand-in let go at once and drawn by nothing: the pieces' own, asked for as they're built,
 *  are the engine's already. A browser compiles a module's stage once for all the pipelines of it asked for together
 *  (`engine/compileOnce.ts`). */
function ask({ group, side, blending, depthWrite = blending === undefined, counted, pooled }: Compile): void {
  const ahead = RUST.bridge?.ahead;
  const shader = RUST_SHADERS.find((each) => each.group === group);
  if (!ahead || !shader) return;
  // (cut: a look of either group may leave a pixel out, and a shading that never does is another compile)
  const material = new LitMaterial({ alphaTest: 0.5, side, depthWrite,
    ...(blending === undefined ? {} : { blending, transparent: true }) });
  rustLook(material, { shader, numbers: () => undefined });
  behindTheLobby(true);
  try {
    if (counted) ahead.readyCountedMaterial(material);
    else ahead.readyRigidMaterial(material);
    if (pooled) ahead.readyPooledMaterial(material);
  } finally {
    behindTheLobby(false);
    material.dispose();
  }
}

/** whether those asked for behind the lobby wait: the village tour is being readied, and its wait for its own
 *  pipelines ends only once nothing is compiling */
let waiting = false;
export function battleShadersWait(on: boolean): void { waiting = on; }

/** All of them not asked for yet asked for now. */
export function askBattleShaders(): void {
  for (const together of left.splice(0)) together.forEach(ask);
}

/**
 * Those of a compile asked for together, each compile in its turn, behind the lobby from now until none is left. Asked
 * for only as the hero came up to a portal, 4 to 7 s before a first visit's Start, the fight's bar waited 3.3 s more
 * for them (trace Q3GQ-HMGS, from play: "readying crypt still took a while"), where he had been in the hall and the
 * village for 18.
 */
export async function askBattleShadersBehind(): Promise<void> {
  while (left.length) {
    // pipelinesReady waits for all outstanding requests. Starting the battle's blended
    // pair during a ward upload added 3.14 s to the door. An explicit fight still drains left.
    if (!waiting && PIPELINES.compiling < BEHIND_MOST && !buildingWard()) left.shift()!.forEach(ask);
    await new Promise((next) => { requestAnimationFrame(next); });
  }
  performance.mark('battle shaders asked');
}
