// Lunaveil's Moonfall and Swoop in co-op (tools/lab `coop --scenarios moonfall`): what each game shows of them, for the
// judge (node/coopLuna.mjs). Loaded as the scenario starts (page/coop.ts), so a tree without her still loads coop's.
import { G } from '../../../src/state';
import { FX, enemyById } from '../../../src/entities/enemyAI';
import '../../../src/entities/bosses/lunaveil';

/** A dive's landing as a game was told it: where it struck, and where that game's own copy of her was. */
export interface LunaLanding {
  spot: [number, number];
  copy: [number, number];
}

/** What a game shows of her in a frame. */
export interface LunaSample {
  /** whether nothing can reach her (she is over the canopy) */
  away: boolean;
  /** what she is doing (her action's name; none: '') */
  doing: string;
  /** the dives landed so far */
  landings: LunaLanding[];
  /** the swoops this game was told of so far, and how far its own hero is from its copy of her (m) */
  swoops: number;
  near: number;
}

/** her second and fourth moves, Swoop and Moonfall (`MOVES` in entities/bosses/lunaveil.ts) */
const SWOOP_MOVE = 1;
const MOONFALL_MOVE = 3;
let landings: LunaLanding[] = [];
let swoops = 0;

const round = (value: number): number => Math.round(value * 100) / 100;
const moth = () => G.enemies.find((foe) => foe.type === 'lunaveil' && foe.alive);

/** Her sample on this game. */
export function lunaNow(): LunaSample {
  const her = moth();
  const { pos } = G.player;
  return {
    away: Boolean(her?.invulnerable),
    doing: her?.action?.name ?? '',
    landings: [...landings],
    swoops,
    near: her ? round(Math.hypot(her.pos.x - pos.x, her.pos.z - pos.z)) : Infinity,
  };
}

/** The host's turn of a frame: a swoop at him from where she comes, then a dive, in turn. */
export function lunaHostFrame(): void {
  const her = moth();
  if (her) her.brain.lunaMove = swoops > landings.length ? MOONFALL_MOVE : SWOOP_MOVE;
}

/** Every landing told to this game kept. `deaf` is the canary's: the landing dropped, so its blow never strikes here.
 *  Returns a function that takes it off again. */
export function watchLandings(deaf: boolean): () => void {
  const told = FX.lunaCrash;
  const flown = FX.lunaSwoop;
  landings = [];
  swoops = 0;
  FX.lunaSwoop = (...swoop) => {
    swoops++;
    flown(...swoop);
  };
  FX.lunaCrash = (id, x, z, damage) => {
    if (deaf) return;
    const her = enemyById(id);
    landings.push({ spot: [round(x), round(z)], copy: [round(her?.pos.x ?? NaN), round(her?.pos.z ?? NaN)] });
    told(id, x, z, damage);
  };
  return () => {
    FX.lunaCrash = told;
    FX.lunaSwoop = flown;
  };
}
