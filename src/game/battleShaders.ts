// The shaders a fight alone draws with, asked for before anything that draws with them is built: as the hero comes up
// to a portal, or the moment a fight is asked for (game/warmup.ts). Two of the engine's joined modules hold them
// (`group`, engine/custom.ts): the battlegrounds', their skies' and the crowds' looks, and the skills' (what of it no
// skill in the village's yard draws with). Compiled only once the foes and the battleground were built, they were the
// last 3.4 s of a cold portal's 5 s bar on the 4070 Ti (`npm run stalls -- --scenario boot --cold-return`).
import { AdditiveBlending, DoubleSide, FrontSide, LitMaterial, type Blending, type Side } from '../engine/api/index.ts';
import { RUST } from '../engine';
import { RUST_SHADERS, rustLook, type RustShader } from '../engine/custom';
import { behindTheLobby } from '../core/shaders';

let asked = false;

/** What a browser compiles whole: a module's shading for each way of laying it down, and again for a draw of the pool's
 *  (its vertices read by a layout of its own). */
interface Compile { group: NonNullable<RustShader['group']>; side: Side; blending?: Blending; counted?: boolean; pooled?: boolean }

/** solid pieces and glowing ones of the battlegrounds, the crowds' (their own vertex stage), and the skills' solid
 *  pieces (the yard's are all light) */
const COMPILES: readonly Compile[] = [
  { group: 'battle', side: FrontSide, pooled: true }, { group: 'battle', side: DoubleSide, pooled: true },
  { group: 'battle', side: FrontSide, blending: AdditiveBlending },
  { group: 'battle', side: DoubleSide, blending: AdditiveBlending },
  { group: 'battle', side: DoubleSide, counted: true }, { group: 'effects', side: DoubleSide },
];

/**
 * Asked for by stand-ins, one a compile, each let go at once and drawn by nothing: a browser compiles a module's stage
 * once for all its pipelines, so the pieces' own, asked for as they're built, are made in a moment from what these left
 * (`engine/compileOnce.ts`). None on WebGL2, whose links are made under the boot's screen.
 */
export function askBattleShaders(): void {
  const ahead = RUST.bridge?.ahead;
  if (asked || !ahead || RUST.backend !== 'webgpu') return;
  asked = true;
  const standIns = COMPILES.map(({ group, side, blending, counted, pooled }) => {
    // (cut: a look of either group may leave a pixel out, and a shading that never does is another compile)
    const material = new LitMaterial({ alphaTest: 0.5, side,
      ...(blending ? { blending, transparent: true, depthWrite: false } : {}) });
    const shader = RUST_SHADERS.find((each) => each.group === group);
    if (shader) rustLook(material, { shader, numbers: () => undefined });
    return { material, counted, pooled, drawn: !!shader };
  });
  behindTheLobby(true);
  try {
    for (const { material, counted, pooled, drawn } of standIns) {
      if (!drawn) continue;
      if (counted) ahead.readyCountedMaterial(material);
      else ahead.readyRigidMaterial(material);
      if (pooled) ahead.readyPooledMaterial(material);
    }
  } finally {
    behindTheLobby(false);
    for (const { material } of standIns) material.dispose();
  }
}
