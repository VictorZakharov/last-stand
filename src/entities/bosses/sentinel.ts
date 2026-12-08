// The Stone Sentinel in the game, the Lantern Warden's lesser guardian (its data: data/foes/sentinel.ts; its fight:
// entities/warden.ts): its model, its waking's effect and its way of fighting. Loaded with the Warden as its trial
// begins (game/trialFight.ts), as no battleground's wave sends it.
import { foeAI, foeFx, foeModels } from '../foeKit';
import { buildSentinel } from '../models/warden';
import { guardianWakeAt, sentinelAI } from '../warden';

declare module '../foeKit' {
  interface FoeFx {
    /** a guardian `id` (a Sentinel or the Warden) waking at (x, z) over its wake action: its slit kindling, the stone
     *  shuddering, rising off its knee with a stamp, its aura from then on */
    guardianWake(id: number, x: number, z: number): void;
  }
}
declare module '../../types' { interface EnemyAIKinds { sentinel: true } }

foeModels({ sentinel: buildSentinel });
foeAI({ sentinel: (e, dt) => sentinelAI(e, dt) });
foeFx({ guardianWake: (id, x, z) => guardianWakeAt(id, x, z) });
