// `lab coop --scenarios versus`: a Versus room (net/versus.ts, game/versus.ts, entities/possessed.ts), the host a hero
// and the guest on the foes' side. The guest's run begins as a free camera in black and white; it possesses a foe, its
// colour comes back, its foe's moves stand on its skill bar, a move made is held to its cooldown (a press again
// within it made nothing), and it lets go, grey again. tools/lab/node/coopVersus.mjs drives and judges it. Loaded as it
// runs (`coop.ts`'s `coopVersus`): its game modules aren't main's, and an A/B's other side would stop loading.
import { G } from '../../../src/state';
import { selfId, takePortal } from '../../../src/net/session';
import {
  askPossess, cannotPossess, letGo, moveReadyIn, pickSide, playsMobs, possessedFoes, possessedHere, refusedWhy,
  versusOn,
} from '../../../src/net/versus';
import { flyTo, pressMove, versusGrey } from '../../../src/game/versus';
import { movesOf } from '../../../src/entities/foeMoves';
import { moveMade } from '../../../src/entities/possessed';
import { input, pointerWanted } from '../../../src/core/input';
import { viewMode, type ViewMode } from '../../../src/core/renderer';
import { framesSeen, killFoe, pressView, sidesShown, type FrameSeen } from './coopVersusSides';
import { enemyById } from '../../../src/entities/enemyAI';
import * as ownFoeLead from '../../../src/net/ownFoeLead';
import type { EnemyId } from '../../../src/data/enemies';
import type { Enemy } from '../../../src/entities/enemy';
import type { Lab } from './lab';

type Muster = typeof import('../../../src/net/versusMuster');
/** the foes waited for (none on a commit without them: named, an import stopped an A/B's other side loading) */
const muster = Object.values(import.meta.glob<Muster>('../../../src/net/versusMuster.ts', { eager: true }))[0] as
  Muster | undefined;

/** the battleground and wave the host's party leaves for */
const PORTAL = { biome: 'crypt', wave: 1 } as const;

/** What a game makes of the Versus run now. */
export interface VersusSeen {
  /** the room is a Versus room here */
  on: boolean;
  /** this game plays the foes in the run */
  mob: boolean;
  /** its hero's way out of the run ('' in it) */
  out: string;
  /** how grey the world is drawn (0 to 1) */
  grey: number;
  /** the foe this game's player plays (-1 none), its name */
  foe: number;
  foeName: string;
  /** every possessed foe here and its player's tag */
  possessed: { id: number; tag: string }[];
  /** why its last ask was refused ('' none) */
  refused: string;
  /** the foe's moves by name, as its kit gives them */
  moves: string[];
  /** the skill bar shown, and its slots: each one's name, its cooldown's words, cooling */
  bar: boolean;
  slots: { name: string; cd: string; cooling: boolean }[];
  /** seconds till the first move is ready again, as the simulator said (the mob player's own) */
  readyIn: number;
  /** the moves this game made for a possessed foe as the fight's simulator (counted from `watch`) */
  made: number;
  /** the foes alive here that could be possessed */
  free: number;
  /** the game wants the pointer for mouse look (the close views in a fight) */
  look: boolean;
  /** the view it shows */
  view: ViewMode;
  /** what this game was told the wave still has to send, by kind, and the kinds somebody waits for */
  coming: [EnemyId, number][];
  waits: EnemyId[];
}

/** the moves the simulator made, counted (`watch`) */
const count = { made: 0, watching: false };
/** the canary's hook: every possessed foe's cooldowns cleared before each frame */
let forgetting: (() => void) | null = null;

/** A slot of the bottom bar as it shows: its move's name, its cooldown's words, whether its sweep is on. */
function slotSeen(slot: HTMLElement): { name: string; cd: string; cooling: boolean } {
  const cd = (slot.querySelector('.cdt')?.textContent ?? '').trim();
  const sweep = slot.querySelector<HTMLElement>('.cd')?.style.getPropertyValue('--p') ?? '';
  return { name: slot.dataset.move ?? '', cd, cooling: sweep !== '' && sweep !== '0%' };
}

/** This page's game as Versus has it now. */
function seen(): VersusSeen {
  const foe = possessedHere();
  const bar = document.getElementById('versus-bar');
  // (a desktop's moves are the bottom bar's slots, the hero's own bar lent to the foe: ui/screens/versus)
  const slots = foe ? [...document.querySelectorAll<HTMLElement>('#hotbar .slot')].map(slotSeen) : [];
  return {
    on: versusOn(),
    mob: playsMobs(),
    out: G.player.out ?? '',
    grey: versusGrey(),
    foe: foe?.id ?? -1,
    foeName: foe?.def.name ?? '',
    possessed: possessedFoes().map(({ foe: each, tag }) => ({ id: each.id, tag })),
    refused: refusedWhy(),
    moves: foe ? movesOf(foe).map((move) => move.name) : [],
    bar: !!bar && !bar.classList.contains('hidden'),
    slots,
    readyIn: moveReadyIn(0),
    made: count.made,
    free: G.enemies.filter((e) => !cannotPossess(e)).length,
    look: pointerWanted(),
    view: viewMode(),
    coming: [...(muster?.comingFoes() ?? [])],
    waits: muster ? [...muster.comingFoes().keys()].filter((kind) => muster.waitingFor(kind).length > 0) : [],
  };
}

/** The foe this game would take: the nearest to the arena's middle that could be possessed, no boss. */
function foeToTake(): Enemy | null {
  let best: Enemy | null = null;
  let nearest = Infinity;
  for (const e of G.enemies) {
    if (cannotPossess(e) || e.def.boss) continue;
    const far = Math.hypot(e.pos.x, e.pos.z);
    if (far < nearest) {
      nearest = far;
      best = e;
    }
  }
  return best;
}

/** The wave given two more foes to send, held back till `bringNext` (this game the fight's simulator). */
function comeMore(): void {
  const run = G.run!;
  run.queue.push([{ type: 'husk', hero: false }, { type: 'husk', hero: false }]);
  run.nextGroupT = Infinity;
}

/** Every move the simulator makes for a possessed foe counted, from now. */
function watch(): void {
  count.made = 0;
  if (count.watching) return;
  count.watching = true;
  const tell = moveMade.tell;
  moveMade.tell = (e, move, every, energy) => {
    count.made++;
    tell(e, move, every, energy);
  };
}

/** The canary on (`on`): every possessed foe's moves ready again before each frame, as if no cooldown held them,
 *  and its action let go (the Husk's swing, 1.2 s, held it as long as its cooldown: forgetting that alone went unseen).
 *  This game's hero takes no hit from then on: struck so often he fell, at once or in the wave after, and the checks
 *  that follow had no run to read. */
function forgetCooldowns(lab: Lab, on: boolean): void {
  if (forgetting) lab.beforeFrame.splice(lab.beforeFrame.indexOf(forgetting), 1);
  forgetting = null;
  if (!on) return;
  forgetting = () => {
    for (const e of G.enemies) {
      if (!possessedFoes().some(({ foe }) => foe === e)) continue;
      for (const key of Object.keys(e.brain)) if (key.startsWith('vsMove')) e.brain[key] = 0;
      e.action = null;
    }
  };
  G.player.life = G.player.stats.maxLife;
  G.player.takeDamage = () => null;
  lab.beforeFrame.push(forgetting);
}

/** where a foe stood each frame on this page (`track`), and the recorder pushed before each frame (null: none) */
const tracked = { at: [] as { x: number; z: number }[], recorder: null as (() => void) | null };

/** Where foe `id` stands on this page (its own possessed foe for -1) recorded each frame from now, or (`on` false)
 *  no longer: the frames recorded returned. */
function track(lab: Lab, id: number, on: boolean): { x: number; z: number }[] {
  if (tracked.recorder) lab.beforeFrame.splice(lab.beforeFrame.indexOf(tracked.recorder), 1);
  tracked.recorder = null;
  const at = tracked.at;
  if (!on) return at;
  tracked.at = [];
  tracked.recorder = () => {
    const foe = id < 0 ? possessedHere() : enemyById(id);
    if (foe) tracked.at.push({ x: foe.pos.x, z: foe.pos.z });
  };
  lab.beforeFrame.push(tracked.recorder);
  return [];
}

/** The lead's canary (`on` false): this game's own foe shown as the reports have it, a round trip late. Main has no
 *  lead, and nothing to turn off there. */
function leadOn(on: boolean): void {
  const lead = (ownFoeLead as { OWN_LEAD?: { on: boolean } }).OWN_LEAD;
  if (lead) lead.on = on;
}

/** A step of the scenario on this page. */
export type VersusStep =
  | { step: 'seen' }
  | { step: 'side'; side: 'hero' | 'mob' }
  | { step: 'portal' }
  | { step: 'take' }
  | { step: 'press'; move: number }
  | { step: 'watch' }
  | { step: 'forget'; on: boolean }
  | { step: 'letGo' }
  | { step: 'steer'; x: number; z: number }
  | { step: 'track'; id: number; on: boolean }
  | { step: 'lead'; on: boolean }
  | { step: 'view'; view: ViewMode }
  | { step: 'pressView' }
  | { step: 'kill'; id: number }
  | { step: 'shown'; ghost: boolean; roles: boolean }
  | { step: 'comeMore' }
  | { step: 'bringNext' }
  | { step: 'wish'; kind: EnemyId | null }
  | { step: 'answers'; on: boolean }
  | { step: 'frames' };

/** What a step returns: what the game makes of Versus after it, and for `take` the foe asked for. */
export interface VersusAfter extends VersusSeen {
  asked?: { id: number; name: string } | null;
  /** for `track` turned off, where the foe stood each frame */
  track?: { x: number; z: number }[];
  /** for `frames`, the party's frames as the page has them */
  frames?: FrameSeen[];
}

/** One step of `lab coop --scenarios versus` on this page. */
export function versusStep(lab: Lab, step: VersusStep): VersusAfter | Promise<VersusAfter> {
  // (by V, as a player changes it, and a frame for the game's own view to take it: `syncView` in main.ts)
  if (step.step === 'view') return lab.useView(step.view).then(() => lab.step(2)).then(seen);
  if (step.step === 'pressView') return pressView(lab).then(seen);
  if (step.step === 'kill') killFoe(step.id);
  if (step.step === 'shown') sidesShown(step.ghost, step.roles);
  if (step.step === 'frames') return { ...seen(), frames: framesSeen() };
  if (step.step === 'side') pickSide(step.side);
  if (step.step === 'portal') takePortal([selfId()], PORTAL.biome, PORTAL.wave);
  if (step.step === 'press') pressMove(step.move);
  if (step.step === 'watch') watch();
  if (step.step === 'forget') forgetCooldowns(lab, step.on);
  if (step.step === 'letGo') letGo();
  if (step.step === 'comeMore') comeMore();
  if (step.step === 'bringNext') G.run!.nextGroupT = 0;
  if (step.step === 'wish') muster?.wishFor(step.kind);
  if (step.step === 'answers' && muster) muster.MUSTER_KEPT.answers = step.on;
  // (the touch stick's steering, which the mob player's controls read where no key is held)
  if (step.step === 'steer') Object.assign(input.stick, { x: step.x, y: step.z });
  if (step.step === 'lead') leadOn(step.on);
  if (step.step === 'track') return { ...seen(), track: track(lab, step.id, step.on) };
  if (step.step !== 'take') return seen();
  const foe = foeToTake();
  if (foe) {
    flyTo(foe.pos);
    askPossess(foe);
  }
  return { ...seen(), asked: foe ? { id: foe.id, name: foe.def.name } : null };
}
