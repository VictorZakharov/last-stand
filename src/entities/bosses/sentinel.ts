// The Stone Sentinel in the game, the Lantern Warden's lesser guardian (its data: data/foes/sentinel.ts; its fight:
// entities/warden.ts): its model, its waking's effect and its way of fighting. Loaded with the Warden as its trial
// begins (game/trialFight.ts), as no battleground's wave sends it.
import { foeAI, foeFx, foeModels } from '../foeKit';
import { buildSentinel } from '../models/warden';
import { sentinelAI, sentinelWakeAt } from '../warden';

declare module '../foeKit' {
  interface FoeFx {
    /** the Sentinel `id` waking at (x, z): its slit kindling, a breath of light at its feet */
    sentinelWake(id: number, x: number, z: number): void;
  }
}
declare module '../../types' { interface EnemyAIKinds { sentinel: true } }

foeModels({ sentinel: buildSentinel });
foeAI({ sentinel: (e, dt) => sentinelAI(e, dt) });
foeFx({ sentinelWake: (id, x, z) => sentinelWakeAt(id, x, z) });
