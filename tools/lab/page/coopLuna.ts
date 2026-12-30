// Lunaveil's Moonfall in co-op (tools/lab `coop --scenarios moonfall`): what each game shows of her dive, read for the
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
}

/** her fourth move, Moonfall (`MOVES` in entities/bosses/lunaveil.ts) */
const MOONFALL_MOVE = 3;
let landings: LunaLanding[] = [];

const round = (value: number): number => Math.round(value * 100) / 100;
const moth = () => G.enemies.find((foe) => foe.type === 'lunaveil' && foe.alive);

/** Her sample on this game. */
export function lunaNow(): LunaSample {
  const her = moth();
  return { away: Boolean(her?.invulnerable), doing: her?.action?.name ?? '', landings: [...landings] };
}

/** The host's turn of a frame: her next move is always Moonfall. */
export function lunaHostFrame(): void {
  const her = moth();
  if (her) her.brain.lunaMove = MOONFALL_MOVE;
}

/** Every landing told to this game kept. `deaf` is the canary's: the landing dropped, so its blow never strikes here.
 *  Returns a function that takes it off again. */
export function watchLandings(deaf: boolean): () => void {
  const told = FX.lunaCrash;
  landings = [];
  FX.lunaCrash = (id, x, z, damage) => {
    if (deaf) return;
    const her = enemyById(id);
    landings.push({ spot: [round(x), round(z)], copy: [round(her?.pos.x ?? NaN), round(her?.pos.z ?? NaN)] });
    told(id, x, z, damage);
  };
  return () => {
    FX.lunaCrash = told;
  };
}
