// `lab coop --scenarios ai-heroes`: a Versus room with an AI hero (game/aiHeroes.ts, entities/heroBrain.ts), every
// player on the foes' side, as the owner put it: "should be possible to put 4 human mob players against 1 AI
// controlled character". The game that simulates the fight drives the AI hero; every other game plays out its copy
// from the simulator's reports. tools/lab/node/coopAiHeroes.mjs drives and judges it. Loaded as it runs (`coop.ts`'s
// `coopAiHeroes`): its game modules aren't main's, and an A/B's other side would stop loading.
import { G } from '../../../src/state';
import { PORTAL_SIDES, showVillageCard } from '../../../src/ui/villageCard';
import { FOES_SHOWN } from '../../../src/ui/versusRoles';
import { renderLobbyOptions } from '../../../src/ui/menus';
import { VILLAGE_OBJECTS } from '../../../src/data/village';
import { aiHandOnFaults, takePortal } from '../../../src/net/session';
import { pickSide, playsMobs, sideOf, versusOn, versusRoom } from '../../../src/net/versus';
import { onExpedition } from '../../../src/net/session';
import { aiHeroes } from '../../../src/game/aiHeroes';
import { BrainKeys } from '../../../src/entities/heroKeys';

/** the battleground and wave the mob team leaves for */
const PORTAL = { biome: 'crypt', wave: 1 } as const;

/** An AI hero as this game has him. */
export interface AiHeroSeen {
  tag: string;
  x: number;
  z: number;
  alive: boolean;
  /** driven on this game (the simulator's), or a copy of the simulator's reports */
  driven: boolean;
}

/** What a game makes of the AI heroes' run now. */
export interface AiHeroesSeen {
  /** the room is Versus here, and the side this game's player picked */
  versus: boolean;
  side: string;
  /** this game is in a departure's group */
  departed: boolean;
  /** the room's AI heroes, as the host's welcome told this game */
  roomAi: number;
  mode: string;
  /** this game plays the foes in the run */
  mob: boolean;
  /** its own hero's way out of the run ('' in it) */
  out: string;
  heroes: AiHeroSeen[];
  /** the life the foes here have lost, and how many stand */
  foesLost: number;
  foes: number;
  /** what a portal's card says under its name, read by the `card` step ('' otherwise) */
  card: string;
  /** what its button says, read by the `card` step ('' otherwise) */
  start: string;
}

/** the canary's idle AI heroes kept up (their Health filled as each step reads the game), so the hand-on after the
 *  fight still has a run to hand on */
let keptUp = false;

/** This page's game as the AI heroes' run has it now. */
function seen(): AiHeroesSeen {
  if (keptUp) for (const p of aiHeroes()) if (p.bot && p.alive) p.life = p.stats.maxLife;
  const foes = G.enemies.filter((e) => !e.ally && !e.def.dummy);
  return {
    card: '',
    start: '',
    versus: versusOn(),
    side: sideOf(),
    departed: onExpedition(),
    roomAi: versusRoom.ai,
    mode: G.mode,
    mob: playsMobs(),
    out: G.player.out ?? '',
    heroes: aiHeroes().map((p) => ({ tag: p.tag, x: p.pos.x, z: p.pos.z, alive: p.alive, driven: p.driven })),
    foesLost: foes.reduce((sum, e) => sum + (e.alive ? e.maxLife - e.life : e.maxLife), 0),
    foes: foes.filter((e) => e.alive).length,
  };
}

/** The canary: every AI hero this game drives handed keys no brain presses, so he stands and does nothing. */
function idleHeroes(): void {
  for (const p of aiHeroes()) {
    if (!p.bot) continue;
    p.driveBy({ keys: new BrainKeys(), tell: p.bot.tell });
  }
  keptUp = true;
}

/** A step of the scenario on this page. */
export type AiHeroesStep =
  | { step: 'seen' }
  | { step: 'side'; side: 'hero' | 'mob' }
  | { step: 'portal' }
  | { step: 'idle' }
  | { step: 'endOnLeave'; on: boolean }
  | { step: 'card'; canary: boolean };

/** A portal's card shown and read: the line under its name (with `canary`, as it said before: the run's rule). */
function portalCardSays(canary: boolean): { card: string; start: string } {
  const portal = VILLAGE_OBJECTS.find((object) => object.use === 'portal' && object.biome);
  if (!portal) return { card: '', start: '' };
  PORTAL_SIDES.said = !canary;
  FOES_SHOWN.on = !canary;
  try {
    showVillageCard(portal);
    renderLobbyOptions();
    const card = document.querySelector('#vcard .vc-sub')?.textContent ?? '';
    const start = document.querySelector('#btn-start')?.textContent ?? '';
    return { card, start };
  } finally {
    showVillageCard(null);
    PORTAL_SIDES.said = true;
    FOES_SHOWN.on = true;
    renderLobbyOptions();
  }
}

/** One step of `lab coop --scenarios ai-heroes` on this page: what the game makes of the run after it. */
export function aiHeroesStep(step: AiHeroesStep): AiHeroesSeen {
  if (step.step === 'side') pickSide(step.side);
  // (a mob team with no hero of its own takes a portal with no party: its heroes are the room's AI's, main.ts)
  if (step.step === 'portal') takePortal([], PORTAL.biome, PORTAL.wave);
  if (step.step === 'idle') idleHeroes();
  if (step.step === 'card') return { ...seen(), ...portalCardSays(step.canary) };
  // (the hand-on's canary: the leader's leaving ends the run, as it did before; off again, nothing kept up)
  if (step.step === 'endOnLeave') {
    aiHandOnFaults.endRun = step.on;
    if (!step.on) keptUp = false;
  }
  return seen();
}
