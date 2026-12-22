// The Stone Sentinel in the game, the Deepstone Guardian's lesser guardian (its data: data/foes/sentinel.ts; its fight:
// entities/deepstone.ts): its model, its waking's effect and its way of fighting. Loaded with the Guardian as its trial
// begins (game/trialFight.ts), as no battleground's wave sends it.
import { foeAI, foeFx, foeModels } from '../foeKit';
import { buildSentinel } from '../models/deepstone';
import { bossList } from '../models/form/lay';
import { foeMoves } from '../foeMoves';
import { SENTINEL_MOVES, guardianWakeAt, sentinelAI, slashAt, slashWarnAt, stoneAt } from '../deepstone';

declare module '../foeKit' {
  interface FoeFx {
    /** a guardian `id` (a Sentinel or the Guardian) waking at (x, z) over its wake action: its slit kindling, the stone
     *  shuddering, rising off its knee with a stamp, its aura from then on */
    guardianWake(id: number, x: number, z: number): void;
    /** a Sentinel's slash warned from (x, z) along `facing` over `warn` s: its arc burning onto the floor */
    sentinelSlashWarn(id: number, x: number, z: number, facing: number, warn: number): void;
    /** a Sentinel's slash from (x, z) along `facing`, each game's hero struck within its arc */
    sentinelSlash(id: number, x: number, z: number, facing: number, damage: number): void;
    /** a Sentinel's stone from its hand at (ox, oy, oz) to land at (tx, tz) after `flight` s, its landing ringed, each
     *  game's hero struck within its burst */
    sentinelHurl(id: number, ox: number, oy: number, oz: number, tx: number, tz: number, flight: number,
      damage: number): void;
  }
}
declare module '../../combat/damage' { interface EnemyAttacks { slash: true; stone: true } }
declare module '../../types' { interface EnemyAIKinds { sentinel: true } }

/** its list of pieces, which its model's build reads */
export const ready = bossList('sentinel');

foeModels({ sentinel: buildSentinel });
foeAI({ sentinel: (e, dt) => sentinelAI(e, dt) });
foeMoves({ sentinel: SENTINEL_MOVES });
foeFx({
  guardianWake: (id, x, z) => guardianWakeAt(id, x, z),
  sentinelSlashWarn: (id, x, z, facing, warn) => slashWarnAt(id, x, z, facing, warn),
  sentinelSlash: (id, x, z, facing, damage) => slashAt(id, x, z, facing, damage),
  sentinelHurl: (id, ox, oy, oz, tx, tz, flight, damage) => stoneAt(id, ox, oy, oz, tx, tz, flight, damage),
});
