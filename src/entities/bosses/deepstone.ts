// The Deepstone Guardian in the game, the stone chamber's guardian (its data: data/foes/deepstone.ts; its fight:
// entities/deepstone.ts): its model, the attack effects every game plays (enemyAI.ts `fx`, which co-op guests replay),
// its way of fighting and the attacks the battle log names. Loaded as its trial begins (game/trialFight.ts).
import { foeMoves } from '../foeMoves';
import { foeAI, foeFx, foeModels } from '../foeKit';
import { buildDeepstone } from '../models/deepstone';
import { bossList } from '../models/form/lay';
import {
  beamAimAt, beamAt, lightsAt, quakeAt, quakeWarnAt, shardFanAt, shardWarnAt, smiteAt, smiteWarnAt, swipeAt, deepstoneAI, GUARDIAN_MOVES,
} from '../deepstone';

declare module '../foeKit' {
  interface FoeFx {
    /** the Guardian `id`'s gauntlet swept from (x, z) along `facing`, each game's hero struck within its arc */
    deepstoneSwipe(id: number, x: number, z: number, facing: number, damage: number): void;
    /** its shard fan's lanes burning onto the floor from (x, z) along `facing` over `warn` s */
    shardWarn(id: number, x: number, z: number, facing: number, warn: number): void;
    /** its shard fan from (x, z) along `facing`, each game's hero struck where a lane's eruption passes him */
    shardFan(id: number, x: number, z: number, facing: number, damage: number): void;
    /** its beam's aim line following its facing over `warn` s */
    beamAim(id: number, warn: number): void;
    /** its beam from its lantern at (x, z) through (ax, az), swinging after this game's hero as it burns, each game's
     *  hero burnt while in it */
    beam(id: number, x: number, z: number, ax: number, az: number, damage: number): void;
    /** its lantern's lights struck ahead of a hero at (px, pz) running at (vx, vz) m/s, the first after `warn` s, each
     *  game's hero hurt where one lands by him */
    deepstoneLights(id: number, px: number, pz: number, vx: number, vz: number, warn: number, damage: number): void;
    /** its stamp's runes round (x, z) over `warn` s */
    quakeWarn(id: number, x: number, z: number, warn: number): void;
    /** its stamp's ring from (x, z), twice in its last phase, each game's hero judged as it reaches him */
    quake(id: number, x: number, z: number, damage: number, twice: number): void;
    /** its smite's warning at (x, z) over `warn` s: gold runes round where its fists will land */
    smiteWarn(id: number, x: number, z: number, warn: number): void;
    /** its smite landing at (x, z): the floor cracked open, each game's hero within its ring struck and thrown */
    smite(id: number, x: number, z: number, damage: number): void;
  }
}
declare module '../../types' { interface EnemyAIKinds { deepstone: true } }
declare module '../../combat/damage' { interface EnemyAttacks { swipe: true; shards: true; beam: true; lights: true; quake: true; smite: true } }

/** its list of pieces, which its model's build reads */
export const ready = bossList('deepstone');

foeModels({ deepstone: buildDeepstone });
foeAI({ deepstone: (e, dt) => deepstoneAI(e, dt) });
foeMoves({ deepstone: GUARDIAN_MOVES });
foeFx({
  deepstoneSwipe: (id, x, z, facing, damage) => swipeAt(id, x, z, facing, damage),
  shardWarn: (id, x, z, facing, warn) => shardWarnAt(id, x, z, facing, warn),
  shardFan: (id, x, z, facing, damage) => shardFanAt(id, x, z, facing, damage),
  beamAim: (id, warn) => beamAimAt(id, warn),
  beam: (id, x, z, ax, az, damage) => beamAt(id, x, z, ax, az, damage),
  deepstoneLights: (id, px, pz, vx, vz, warn, damage) => lightsAt(id, px, pz, vx, vz, warn, damage),
  quakeWarn: (id, x, z, warn) => quakeWarnAt(id, x, z, warn),
  quake: (id, x, z, damage, twice) => quakeAt(id, x, z, damage, twice),
  smiteWarn: (id, x, z, warn) => smiteWarnAt(id, x, z, warn),
  smite: (id, x, z, damage) => smiteAt(id, x, z, damage),
});
