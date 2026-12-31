// `lab handover`: the fight handed on with its last word still on the way. A guest shows the fight a little behind
// what it has been told (net/timeline.ts), so as the game that simulates it goes, up to a fifth of a second of it is
// waiting: foes felled, an item found, the wave won. And that game was still counting some of it out: a won wave's
// reward comes item by item over seconds. One page plays a guest of the fight's server (or of the room's host), told
// by hand (handoverServer.ts), and the server goes. All it was told must have happened here, each kill counted once,
// the wave must hold as many foes as the server said, and the hero must get all he won. `--canary` hands the fight on
// as it was handed on before: each case must read wrong.
import { G } from '../../../src/state';
import { continueRun, startRun } from '../../../src/game/run';
import { LOOT } from '../../../src/data/waves';
import { shortId } from '../../../src/loot/itemId';
import { fairTrainingOpts } from '../../../src/types';
import { fight, role, type Role } from '../../../src/net/role';
import { fightEnded, fightHandedOn, serverGoneMidRun, takeoverFaults } from '../../../src/net/fightTakeover';
import { onWorld, playWorld, stopSync, type WorldMessage } from '../../../src/net/sync';
import {
  BEFORE, FELLED, FOE, FOUND_ID, LAST_MS, LATE, SHOWN_MS, STANDING, WAVE, boss, fall, lastOfFight, loot,
  standings, waveUnderWay, waveWon,
} from './handoverServer';
import type { Fixture, Lab, Report } from './lab';

/** Network conditions for handing over an active fight. */
export interface HandoverOptions {
  fixture: Fixture;
  /** The fight handed on as it was before, which every case must catch. */
  canary: boolean;
}

/** the frames played after the fight is handed on: a wave's whole reward is counted in by then, and no foe has
 *  reached him */
const FRAMES_AFTER = 75;
/** what wave 5's reward and its boss give */
const REWARD = LOOT.waveRewards(WAVE);
const DROPS = LOOT.bossDrops;

/** What this game has of the run. */
interface Standing {
  phase: string;
  wave: number;
  kills: number;
  /** the wave's foes left, up and to come, and those up: by number, and how many are this game's own */
  left: number;
  up: string;
  own: number;
  /** the item found, and all in the hero's bag */
  found: number;
  bag: number;
}

function standingNow(): Standing {
  const run = G.run!;
  const up = G.enemies.filter((foe) => foe.alive && foe.type === FOE);
  const coming = run.queue.reduce((sum, group) => sum + group.length, 0) + (run.boss?.length ?? 0);
  return {
    phase: run.phase,
    wave: run.wave,
    kills: run.kills,
    left: role.current === 'host' ? up.length + coming : run.remaining,
    up: up.map((foe) => foe.id).sort().join(' '),
    own: up.filter((foe) => !foe.net).length,
    found: run.bag.filter((item) => item.id === shortId(FOUND_ID)).length,
    bag: run.bag.length,
  };
}

/** What `now` has other than `meant`, in words ('' where it's all as meant). */
function apart(now: Standing, meant: Partial<Standing>): string {
  const wrong = (Object.keys(meant) as (keyof Standing)[]).filter((key) => now[key] !== meant[key]);
  return wrong.map((key) => `${key} ${now[key] || 'none'}, not ${meant[key] || 'none'}`).join('; ');
}

const said = (now: Standing): string => `${now.phase} on wave ${now.wave}, ${now.kills} kills, ${now.left} left in the `
  + `wave, up ${now.up || 'none'} (${now.own} its own), ${now.bag} in the bag`;

/** A way a fight is handed on, and what this game must have of it. */
interface Case {
  name: string;
  /** this game's part in the room */
  as: Role;
  /** what it has been shown, and what it has been told since */
  shown: () => WorldMessage[];
  waiting?: () => WorldMessage[];
  /** what the player does before the server goes */
  press?: () => void;
  /** how it goes (none said: the fight's server left the room) */
  goes?: () => void;
  /** what it has at once, and `FRAMES_AFTER` on */
  atOnce: Partial<Standing>;
  later: Partial<Standing>;
}

/** The room's host gone, whose game ran the fight, and the room this game's now (net/hostHandover.ts). */
function roomIsOurs(): void {
  role.current = 'host';
  fightHandedOn(true);
}

const lastFight = { phase: 'fighting', wave: WAVE, kills: BEFORE.kills + FELLED.length, found: 1, bag: 1,
  left: BEFORE.remaining - FELLED.length, up: [...STANDING.slice(FELLED.length), LATE].join(' ') };
const won = { phase: 'cleared', wave: WAVE, kills: BEFORE.kills + STANDING.length, left: 0, up: '', own: 0 };
const upOnHost = STANDING.length - FELLED.length + 1;

const CASES: Case[] = [
  {
    name: 'the host takes the fight on', as: 'host', shown: () => [waveUnderWay()], waiting: lastOfFight,
    atOnce: { ...lastFight, own: upOnHost }, later: { kills: lastFight.kills, bag: 1 },
  },
  {
    name: 'a guest follows', as: 'guest', shown: () => [waveUnderWay()], waiting: lastOfFight,
    atOnce: { ...lastFight, own: 0 }, later: { kills: lastFight.kills, bag: 1 },
  },
  {
    name: 'the room\'s host gone, the fight this game\'s', as: 'guest', shown: () => [waveUnderWay()],
    waiting: lastOfFight, goes: roomIsOurs,
    atOnce: { ...lastFight, own: upOnHost }, later: { kills: lastFight.kills, bag: 1 },
  },
  {
    name: 'two felled after its last count', as: 'host', shown: () => [waveUnderWay()],
    waiting: () => [{ t: LAST_MS, x: FELLED.map(fall) }],
    atOnce: { ...lastFight, found: 0, bag: 0, up: STANDING.slice(FELLED.length).join(' ') },
    later: { kills: lastFight.kills },
  },
  {
    name: 'the host, the wave just won', as: 'host', shown: () => [waveUnderWay()],
    waiting: () => [waveWon(LAST_MS, [loot('found')])],
    atOnce: { ...won, found: 1, bag: 1 }, later: { ...won, bag: 1 + REWARD },
  },
  {
    name: 'a guest, the wave just won', as: 'guest', shown: () => [waveUnderWay()],
    waiting: () => [waveWon(LAST_MS, [loot('found')])],
    atOnce: { ...won, found: 1, bag: 1 }, later: { ...won, bag: 1 + REWARD },
  },
  {
    name: 'its reward half counted in', as: 'guest',
    shown: () => [waveUnderWay(), waveWon(SHOWN_MS - 50), { t: SHOWN_MS, x: [loot('reward'), loot('reward')] }],
    atOnce: { ...won, bag: 2 }, later: { ...won, bag: REWARD },
  },
  {
    name: 'its reward half counted in, a bonus beside it', as: 'guest',
    shown: () => [waveUnderWay(), waveWon(SHOWN_MS - 50), { t: SHOWN_MS, x: [loot('reward'), loot('bonus')] }],
    atOnce: { ...won, bag: 2 }, later: { ...won, bag: REWARD + 1 },
  },
  {
    name: 'the wave won with the hero down', as: 'host',
    shown: () => [waveUnderWay([loot('found'), { k: 'down', s: G.player.slot }])],
    waiting: () => [waveWon(LAST_MS, [{ k: 'raise', s: G.player.slot, end: 1 }])],
    atOnce: { ...won, bag: 0 }, later: { ...won, bag: 0 },
  },
  {
    name: 'a boss felled, one of its drops come', as: 'host', shown: () => [waveUnderWay([boss().comes])],
    waiting: () => [{
      t: LAST_MS,
      x: [boss().falls, loot('boss')],
      s: standings('fighting', { kills: BEFORE.kills + 1, remaining: BEFORE.remaining - 1 }, STANDING),
    }],
    atOnce: { kills: BEFORE.kills + 1, left: BEFORE.remaining - 1, bag: 1 }, later: { bag: DROPS },
  },
  {
    name: 'Continue on its way', as: 'host', shown: () => [waveUnderWay(), waveWon(SHOWN_MS)], press: continueRun,
    atOnce: { ...won, bag: 0 }, later: { phase: 'countdown', wave: WAVE + 1, bag: REWARD },
  },
  {
    name: 'the host gone, no one to take the fight on', as: 'guest', shown: () => [waveUnderWay()],
    waiting: () => [waveWon(LAST_MS, [loot('found')])], goes: fightEnded,
    atOnce: { phase: 'over', found: 1, bag: 1 + REWARD }, later: { phase: 'over', bag: 1 + REWARD },
  },
];

/** A run of the server's as this game shows it. */
async function guestOfServer(lab: Lab, as: Role, begin: () => void): Promise<void> {
  if (G.mode !== 'run') throw new Error('handover: the set-up left no run to start again');
  role.current = as;
  fight.server = true;
  // (begun again where it stands, as a training round is: the lobby's own start is what turns the page to a run)
  begin();
  lab.letWavesCome();
}

/** Alone again, nothing of the server's kept. */
function backAlone(): void {
  fight.server = false;
  role.current = 'solo';
  stopSync();
}

/** One case played: what the game had at once and a second on, against what it must have. */
async function handedOn(lab: Lab, one: Case): Promise<{ line: string; wrong: string[] }> {
  await guestOfServer(lab, one.as, () => startRun(WAVE));
  try {
    for (const message of one.shown()) onWorld(message);
    playWorld(SHOWN_MS, 1 / 60);
    await lab.step(3);
    const before = standingNow();
    if (!before.up && before.phase === 'fighting') {
      throw new Error(`handover: the server was not heard: ${said(before)}`);
    }
    for (const message of one.waiting?.() ?? []) onWorld(message);
    const untold = apart(standingNow(), before);
    if (untold) throw new Error(`handover: ${one.name}: the server's last word was shown already: ${untold}`);
    one.press?.();
    (one.goes ?? serverGoneMidRun)();
    const now = standingNow();
    await lab.step(FRAMES_AFTER);
    const later = standingNow();
    const wrong = [
      { when: 'at once', off: apart(now, one.atOnce) },
      { when: `${FRAMES_AFTER} frames on`, off: apart(later, one.later) },
    ].filter(({ off }) => off).map(({ when, off }) => `${one.name}, ${when}: ${off}`);
    if (G.run?.sending) wrong.push(`${one.name}: Continue still being sent`);
    const after = `${later.phase} on wave ${later.wave}, ${later.bag} in the bag`;
    return { line: `${one.name}: ${said(now)}; then ${after}`, wrong };
  } finally {
    backAlone();
  }
}

/** A timed mode won in the server's last moment: the game that has the fight now may begin it again (its button), and
 *  one that follows may not. */
async function trialHanded(lab: Lab, as: Role): Promise<{ line: string; wrong: string[] }> {
  const name = `a gauntlet just won, ${as === 'host' ? 'the host' : 'a guest'}`;
  await guestOfServer(lab, as, () => startRun(1, true, null, false, { ...fairTrainingOpts(), trial: 'gauntlet' }));
  try {
    onWorld({ t: LAST_MS, x: [{ k: 'trial', t: 100, w: 1, wave: 10, kills: 60 }] });
    serverGoneMidRun();
    await lab.step(3);
    const shown = !!G.run?.trialEnd && !document.querySelector('#summary')!.classList.contains('hidden');
    const again = shown && !document.querySelector('#btn-fall-restart')!.classList.contains('hidden');
    const line = `${name}: its result ${shown ? 'shown' : 'not shown'}, Try again ${again ? 'offered' : 'not offered'}`;
    return { line, wrong: shown && again === (as === 'host') ? [] : [line] };
  } finally {
    backAlone();
  }
}

/** The fight's server or host gone in the middle of a wave, as it's won and between waves, for the game that takes the
 *  fight on and one that follows. */
export async function handover(lab: Lab, options: HandoverOptions): Promise<Report> {
  await lab.setup(options.fixture);
  const faults = Object.keys(takeoverFaults).filter((name) => name !== 'endRun') as (keyof typeof takeoverFaults)[];
  for (const name of faults) takeoverFaults[name] = options.canary;
  try {
    const played: { line: string; wrong: string[] }[] = [];
    for (const one of CASES) played.push(await handedOn(lab, one));
    for (const as of ['host', 'guest'] as const) played.push(await trialHanded(lab, as));
    const text = played.map((one) => one.line).join('\n');
    if (!options.canary) return { text, problems: played.flatMap((one) => one.wrong) };
    const missed = played.filter((one) => !one.wrong.length);
    return {
      text: `${text}\ncanary: ${played.length - missed.length} of ${played.length} caught`,
      problems: missed.map((one) => `canary missed: ${one.line}`),
    };
  } finally {
    for (const name of faults) takeoverFaults[name] = false;
  }
}
