// The lab's co-op (`npm run lab -- coop`): the host's game in the side's page and the guest's in a partner page beside
// it (`--party 3` or `4`: the party's other heroes in pages of their own), stepped together a turn of frames at a time
// on the lab's clock, the messages each sends carried to every other as a link of `--ping` and `--jitter` delivers
// them: each way half the ping and up to the jitter later, in the order sent (a WebSocket's TCP never reorders, so a
// late message holds up the ones behind it), and every couple of seconds on average a stall of several times the
// jitter (a mobile network's). The pages play each scenario (page/coop.ts), and what the host and the guest showed is
// judged against each other (coopJudge.mjs); a party's room is judged as it fills (`judgeRoom`).
import { AFK_CANARY } from './coopAfk.mjs';
import { JOIN_CANARY, judgeJoined, judgeReadying } from './coopJoin.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { labError } from './errors.mjs';
import { judgeScenario } from './coopJudge.mjs';
import { lunaCanaryLines } from './coopLuna.mjs';
import { stagCanaryLines } from './coopStag.mjs';
import { touchReviveCanaryLines } from './coopTouchRevive.mjs';
import { firstRunsEnd, floorInHall, lobbyTurns, watchedRun } from './coopEnd.mjs';
import { betasTogether } from './coopBetas.mjs';
import { castleTogether } from './coopCastle.mjs';
import { partnerInHouse } from './coopHouses.mjs';
import { partnerDrawsChair } from './coopChair.mjs';
import { neighboursTogether } from './coopHouseholds.mjs';
import { filmWritten } from './sceneFilm.mjs';
import { chessTogether } from './coopChess.mjs';
import { partnerInBattle, partnerOutlined } from './coopOutline.mjs';
import { choirTogether } from './coopChoir.mjs';
import { partnerEmotes } from './coopEmotes.mjs';
import { keeperCalledToChess } from './coopKeeperChess.mjs';
import { lodgersShared } from './coopLodgers.mjs';
import { partnerOnLadder } from './coopLadder.mjs';
import { partnerOnSeat } from './coopSeats.mjs';
import { partnerThroughWall } from './coopWallTouch.mjs';
import { heroesStrikeEachOther } from './coopHeroFire.mjs';
import { colossusOnBothScreens } from './coopColossus.mjs';
import { limpOnBothScreens } from './coopLimp.mjs';
import { stumbleOnBothScreens } from './coopStumble.mjs';
import { turnaboutOnBothScreens } from './coopTurnabout.mjs';
import { crossbowOnBothScreens } from './coopCrossbow.mjs';
import { marksOnBothScreens } from './coopMarks.mjs';
import { aleBesidePartner, drinkTogether, tavernRecovery } from './coopTavern.mjs';
import { fightDuel } from './coopDuel.mjs';
import { fightPartyDuel } from './coopDuelParty.mjs';
import { duelSpawns } from './coopDuelSpawns.mjs';
import { everyoneBanks } from './coopBanks.mjs';
import { chatKeys } from './coopChatKeys.mjs';
import { floorPick } from './coopFloorPick.mjs';
import { gearBetweenTogether } from './coopGearBetween.mjs';
import { helpersRaise } from './coopHelpers.mjs';
import { inspectOrUse } from './coopInspect.mjs';
import { raisedBetweenWaves } from './coopRaised.mjs';
import { everyoneRestored } from './coopRestore.mjs';
import { runsEnds } from './coopEnds.mjs';
import { joinsToWatch } from './coopWatchJoin.mjs';
import { versusRun } from './coopVersus.mjs';
import { AI_ROOM, aiHeroesRun } from './coopAiHeroes.mjs';
import { tradeTogether } from './coopTrade.mjs';
import { downAsTheWaveEnds } from './coopWaveDown.mjs';
import { fightOnServer } from './coopServer.mjs';
import { hitchesCanaryLines } from './coopHitches.mjs';
import { slowCanaryLines } from './coopSlow.mjs';
import { crowds, runCrowd } from './coopCrowd.mjs';
import { swarmTogether } from './coopSwarm.mjs';
import * as heroColours from '../../../src/data/heroColours.ts';

const { HERO_COLOURS } = heroColours;
import { OUT } from './paths.mjs';

/** where `--pictures` puts each scenario's pictures of the two screens */
const PICTURES = join(OUT, 'coop');

/** the round trip's least and how much later each way may be, ms, unless the command says */
export const DEFAULT_PING = 300;
/** and how far each packet strays from it (ms) */
export const DEFAULT_JITTER = 60;
/** how often on average the link stalls, ms (by time: a message's chance of one is its share of that since the one
 *  before), and how many jitters late a stalled message comes */
const STALL_EVERY = 2000;
const STALL_JITTERS = 3;
/** the most frames a turn runs (a turn can't be longer than the quickest message takes, or it would come late) */
const MOST_TURN = 8;
/** the frames the guest has to join, and the run to start on both, before the command gives up */
export const JOIN_FRAMES = 1800;
/** the frames the guest's lobby has to become practice */
const PRACTICE_FRAMES = 60;
const START_FRAMES = 900;
/** how long the guest is kept readying the run after the host's is under way (frames): past the countdown's 3.5 s */
const READYING_FRAMES = 360;
/** how far along the guest's warm-up is set halfway through its readying: its bar and the host's frame of it say so */
const READYING_SHARE = 0.5;
/** the seed the link's delays are drawn from */
const LINK_SEED = 0x9e3779b9;
/** each page's name tag: the host's, the guest's, the party's others' (the third first joins as the guest's) */
export const PARTY_TAGS = ['Host', 'Guest', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
/** the most heroes a party has (the game's `COOP.maxPlayers`) */
export const PARTY_MOST = 4;
/** the most a room's village holds (the game's `COOP.villagePlayers`): `load` alone fills one past a party */
export const ROOM_MOST = 8;

/** Random numbers in [0, 1) from `seed`, the same every time (mulberry32). */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** One way of the link: each message sent (page/coop.ts `Sent`) given the time it arrives, in the order sent. */
export class Way {
  constructor({ delay, jitter, random }) {
    this.delay = delay;
    this.jitter = jitter;
    this.random = random;
    this.last = 0;
    this.lastSent = 0;
  }

  /** The messages `sent`, as they arrive (page/coop.ts `Arriving`). */
  carry(sent) {
    return sent.map((message) => {
      const stalled = this.random() < (message.at - this.lastSent) / STALL_EVERY;
      this.lastSent = message.at;
      const late = this.jitter * this.random() * (stalled ? STALL_JITTERS : 1);
      const due = Math.max(this.last, message.at + this.delay + late);
      this.last = due;
      return { due, name: message.name, data: message.data };
    });
  }
}

/** Calls `fn` of page/coop.ts in `page` with the page's lab and `args`; a failure names the call and its page's
 *  address (a page that navigated away said only "Execution context was destroyed"). */
export async function callPage(page, fn, args = {}) {
  // (a party with no page, the fight's server: node/coopServer.mjs)
  if (page.labPeer) return page.labPeer.call(fn, args);
  try {
    return await page.evaluate(async ([fn, args]) => {
      const coop = await import('/tools/lab/page/coop.ts');
      return coop[fn](window.__lab, args);
    }, [fn, args]);
  } catch (error) {
    throw labError(`coop: ${fn} on ${page.url()}: ${error.message}`);
  }
}

/**
 * The room as each of a party's pages knows it (page/coop.ts `CoopState`, the host's first): the problems with it.
 * Every page must have every other as a partner, each in a slot of its own, and know each by its name tag.
 */
export function judgeRoom(states, tags) {
  const problems = [];
  const slots = states.map((state) => state.slot);
  if (new Set(slots).size !== slots.length) problems.push(`two players share a slot (${slots.join(', ')})`);
  states.forEach((state, index) => {
    const others = states.filter((_, other) => other !== index);
    if (state.partners !== others.length) {
      problems.push(`${tags[index]}'s game has ${state.partners} partners, not ${others.length}`);
      return;
    }
    const expected = others.slice().sort((a, b) => a.slot - b.slot);
    const wantTags = expected.map((other) => other.tag).join(', ');
    if (state.partnerTags.join(', ') !== wantTags) {
      problems.push(`${tags[index]}'s game names its partners ${state.partnerTags.join(', ')}, not ${wantTags}`);
    }
    const wantSlots = expected.map((other) => other.slot).join(', ');
    if (state.partnerSlots.join(', ') !== wantSlots) {
      const slots = state.partnerSlots.join(', ');
      problems.push(`${tags[index]}'s game has its partners in slots ${slots}, not ${wantSlots}`);
    }
  });
  return problems;
}

/**
 * The heroes' colours as each of a party's pages shows them (page/coop.ts `CoopState`, the host's first), each
 * player having picked `picked` (null: none): the problems with them, or null for an older tree that has none.
 * Every player wears a colour, none the same as another's, its pick where no one before it had it; every page
 * knows each partner's colour as that partner's own game has it, and draws its cloth as that game draws it.
 */
export function judgeColours(states, tags, picked) {
  if (states[0].colour === undefined) return null;
  const problems = [];
  const colours = states.map((state) => state.colour);
  colours.forEach((colour, index) => { if (!colour) problems.push(`${tags[index]} wears no colour`); });
  if (new Set(colours).size !== colours.length) problems.push(`two players wear one colour (${colours.join(', ')})`);
  states.forEach((state, index) => {
    const free = !picked.slice(0, index).includes(picked[index]);
    if (picked[index] && free && state.colour !== picked[index]) {
      problems.push(`${tags[index]} picked ${picked[index]}, free, and wears ${state.colour}`);
    }
    const others = states.filter((_, other) => other !== index).sort((a, b) => a.slot - b.slot);
    const want = others.map((other) => other.colour).join(', ');
    if ((state.partnerColours ?? []).join(', ') !== want) {
      problems.push(`${tags[index]}'s game has its partners in ${state.partnerColours.join(', ')}, not ${want}`);
    }
    const drawn = others.map((other) => other.worn).join(', ');
    if ((state.partnerWorn ?? []).join(', ') !== drawn) {
      problems.push(`${tags[index]}'s game draws its partners' cloth otherwise than their own games do`);
    }
  });
  return problems;
}

/** The colours line and problems of a room (`judgeColours`), pushed onto `lines` and returned. */
function colourLines(states, picked, lines, tags = PARTY_TAGS.slice(0, states.length)) {
  const problems = judgeColours(states, tags, picked);
  if (!problems) {
    lines.push('colours: none (an older tree)');
    return [];
  }
  const wore = (state, index) => `${tags[index]} ${state.colour} (picked ${picked[index] ?? 'none'})`;
  lines.push(`colours: ${states.map(wore).join(', ')}`);
  return problems;
}

/** The belt's canary's verdict (the guest's game never laying a skull where it landed), its line pushed onto
 *  `lines`: caught, its problem is the canary's and none of the scenario's; missed, a problem of its own. */
function beltCanary(problems, lines) {
  const caught = problems.some((problem) => problem.includes('lying'));
  lines.push(`canary: the guest's skulls never laid ${caught ? 'caught' : 'missed'}`);
  return caught ? problems.filter((problem) => !problem.includes('lying'))
    : ['canary missed: no skull lying went unseen'];
}

/** The canary's verdict, its line pushed onto `lines`: the guest in the host's colour must have been caught. */
function canaryLines(problems, lines) {
  const caught = problems.some((problem) => problem.includes('wear one colour'));
  lines.push(`canary: the guest dressed in the host's colour ${caught ? 'caught' : 'missed'}`);
  return caught ? [] : ['canary missed: the guest in the host\'s colour went unseen'];
}

/** each party page's pick, by place: the host's honoured, the guest's none (one at random, not the host's), the
 *  third's the host's (taken: one at random), the fourth's none */
export const PARTY_PICKS = ['red', null, 'red', null, null, null, null, null];

/** Where each page stood when a wait gave up: its status, slot and the partners it had. */
function describeStates(states) {
  const described = states.map((state, index) => {
    const partners = state.partnerTags?.length ? state.partnerTags.join(', ') : `${state.partners} partners`;
    return `${PARTY_TAGS[index]}: ${state.status} in slot ${state.slot} with ${partners}`;
  });
  return described.join('; ');
}

/** The party's games (the host's, the guest's, any others') and the links between them, stepped together. */
export class Pair {
  constructor({ pages, ping, jitter, frameMs, relay = false }) {
    this.pages = pages;
    this.frameMs = frameMs;
    this.random = seededRandom(LINK_SEED);
    this.link = { delay: ping / 2, jitter };
    // (one way from each page to each other, all drawing from one stream: with two, the host's way to the guest
    // and back, as a pair has always had them)
    this.ways = pages.map((_, from) => pages.map((__, to) => (from === to ? null : this.way())));
    // Each player has their own round trip to the server. Order each leg independently.
    if (relay) this.downlinks = pages.map(() => this.way());
    this.inboxes = pages.map(() => []);
    // (how far behind the host's each page's time on the link runs, ms: a page counts from when it joined)
    this.behind = pages.map(() => 0);
    // (a turn's messages are handed over after it, so none may be due before the next turn ends)
    this.turnFrames = Math.max(1, Math.min(MOST_TURN, Math.floor(ping / 2 / frameMs)));
  }

  /**
   * The link's jitter, and so its stalls, taken away while `on` (its ping kept), and put back after: a scenario that
   * reads the games' own lateness (`hitches`) reads it with none of the link's, whose stalls moved the play-out's wait
   * by 60 ms from one run to the next.
   */
  steady(on) {
    for (const ways of this.ways) {
      for (const way of ways) {
        if (way) way.jitter = on ? 0 : this.link.jitter;
      }
    }
  }

  /** A way of the link, drawing its delays from the party's one stream. */
  way() {
    return new Way({ ...this.link, random: this.random });
  }

  /**
   * Another game stepped with the party's from now on, a way to and from each of the others (a player who comes
   * later: `coopEnds.mjs`'s joiner in the middle of a run). It has just joined the room, so its time on the link
   * counts from now and the host's from long before: each message's times are carried in the host's and handed over
   * in the page's own (left in the host's, the joiner's welcome was due a minute after it came and never read).
   */
  async add(page) {
    const [hostTime, pageTime] = await Promise.all([this.host, page].map((each) => callPage(each, 'coopLinkTime')));
    for (const ways of this.ways) ways.push(this.way());
    this.pages.push(page);
    this.ways.push(this.pages.map((_, to) => (to === this.pages.length - 1 ? null : this.way())));
    this.inboxes.push([]);
    this.behind.push(hostTime - pageTime);
  }

  /**
   * Each page's time on the link measured against the host's again, after a page stepped frames of its own (a
   * scenario's play on one page, `floor-pick`'s views): its clock ran on alone, and what it sent then was due on the
   * host's as many frames late, past what the scenario gave it (the guest's second pick never reached the host).
   */
  async resync() {
    const times = await Promise.all(this.pages.map((page) => (page.labPeer ? null : callPage(page, 'coopLinkTime'))));
    times.forEach((time, index) => {
      if (index > 0 && time !== null) this.behind[index] = times[0] - time;
    });
  }

  get host() {
    return this.pages[0];
  }

  /** The parties that are pages (the fight's server, a party of the link, is none). */
  pageParties() {
    return this.pages.filter((page) => !page.labPeer);
  }

  /** `callPage`, for a scenario's module handed the pair. */
  call(page, fn, args) {
    return callPage(page, fn, args);
  }

  get guest() {
    return this.pages[1];
  }

  /** Runs `frames` frames on both games, a turn at a time, playing `scenario` (none: standing). */
  async run(frames, scenario) {
    let states = null;
    for (let done = 0; done < frames; done += this.turnFrames) {
      if (this.socket && scenario && done % (60 * this.turnFrames) === 0) {
        console.error(`relay ${scenario}: ${done} / ${frames} frames`);
      }
      states = await this.turn(Math.min(this.turnFrames, frames - done), scenario);
    }
    return states;
  }

  /**
   * Runs frames until `done(hostState, guestState, states)` (`states`: every page's, the host's first), at most
   * `limit`, and returns every page's states; throws, saying `what` failed, if it never is.
   */
  async until(done, limit, what) {
    let states = [];
    for (let frames = 0; frames < limit; frames += this.turnFrames) {
      states = await this.turn(this.turnFrames);
      if (done(states[0], states[1], states)) return states;
    }
    throw labError(`coop: ${what} (not within ${limit} frames; ${describeStates(states)})`);
  }

  /** Runs `frames` frames on every page, then carries what each sent to every other. Returns every page's state. */
  async turn(frames, scenario) {
    const stepOne = (page, index) => {
      const arriving = this.inboxes[index].splice(0);
      return callPage(page, 'coopFrames', { arriving, frames, scenario });
    };
    // (`oneByOne`: each page's frames stepped while the others wait, so each is timed with the machine to itself, as
    // a player's is: `load` times eight games on one PC, coopLoad.mjs)
    const turns = [];
    if (this.oneByOne) for (const [index, page] of this.pages.entries()) turns.push(await stepOne(page, index));
    else turns.push(...await Promise.all(this.pages.map(stepOne)));
    if (this.socket) await this.socket.exchange(turns);
    turns.forEach((turn, from) => {
      // (the link's channel, as the pages name it: the fight's server posts on it too)
      this.channel ??= turn.sent[0]?.name;
      const sent = turn.sent.map((message) => ({ ...message, at: message.at + this.behind[from] }));
      // (what each page sent, in the host's time, to a scenario that counts the link's traffic: coopLoad.mjs)
      this.onSent?.(from, sent);
      this.ways[from].forEach((way, to) => {
        if (!way) return;
        const up = way.carry(sent);
        const arrived = this.downlinks ? this.downlinks[to].carry(up.map(m => ({ ...m, at: m.due }))) : up;
        this.inboxes[to].push(...arrived.map((message) => ({ ...message,
          due: message.due - this.behind[to] })));
      });
    });
    return turns.filter((_, index) => !this.pages[index].labPeer).map((turn) => turn.state);
  }

  /**
   * Runs `frames` frames playing `scenario`, picturing both screens at each of `at` (frames from the start, as drawn:
   * the frame before is drawn as the game draws it) into `PICTURES`. Returns the pictures' files.
   */
  async runPicturing(frames, scenario, at) {
    mkdirSync(PICTURES, { recursive: true });
    const files = [];
    let done = 0;
    for (const frame of [...at].sort((a, b) => a - b)) {
      if (frame <= done || frame > frames) continue;
      await this.run(frame - 1 - done, scenario);
      await Promise.all([this.host, this.guest].map((page) => callPage(page, 'coopDrawing', { on: true })));
      await this.turn(1, scenario);
      for (const [role, page] of [['host', this.host], ['guest', this.guest]]) {
        const file = join(PICTURES, `${scenario}-${frame}-${role}.png`);
        await page.screenshot({ path: file });
        files.push(file);
      }
      await Promise.all([this.host, this.guest].map((page) => callPage(page, 'coopDrawing', { on: false })));
      done = frame;
    }
    await this.run(frames - done, scenario);
    return files;
  }

  /** Pictures the host's and the guest's screens as they stand, a frame drawn as the game draws it, into `PICTURES`
   *  as `<name>-<role>.png`. Returns the files. */
  async picture(name) {
    mkdirSync(PICTURES, { recursive: true });
    const pages = [['host', this.host], ['guest', this.guest]];
    await Promise.all(pages.map(([, page]) => callPage(page, 'coopDrawing', { on: true })));
    await this.turn(1);
    const files = [];
    for (const [role, page] of pages) {
      const file = join(PICTURES, `${name}-${role}.png`);
      await page.screenshot({ path: file });
      files.push(file);
    }
    await Promise.all(pages.map(([, page]) => callPage(page, 'coopDrawing', { on: false })));
    return files;
  }

  /** Readies every page's random numbers again, as a command does. */
  async reseed() {
    await Promise.all(this.pages.map((page) => page.evaluate(() => window.__lab.begin())));
  }
}

/**
 * The host's run under way while the guest readies it, slow to (its fight's programs cold, `READYING_FRAMES` past the
 * host's start): the host's countdown must hold, no wave coming, until the guest is in, and then go on. From play,
 * "readying the fight for slower device takes forever, and first wave already launched, we should display waiting for
 * player instead.. and dont deploy the wave". Returns its lines and problems; `canary`: the host told no guest is
 * readying, whose wave must be found coming.
 */
async function slowGuestStart(pair, canary) {
  await callPage(pair.guest, 'coopSlowToReady');
  await callPage(pair.guest, 'coopJoinAfresh');
  if (canary) await callPage(pair.host, 'coopForgetReadying');
  if (canary) await callPage(pair.guest, 'coopHideJoining');
  await callPage(pair.host, 'coopStart');
  const hostInRun = (host) => host.mode === 'run';
  await pair.until(hostInRun, START_FRAMES, 'the host\'s run never started');
  // (halfway, the guest's warm-up half done: its bar fills, and its reports tell the host's frame of it)
  await pair.run(READYING_FRAMES / 2);
  await callPage(pair.guest, 'coopReadyingShare', { share: READYING_SHARE });
  const [host, guest] = await pair.run(READYING_FRAMES / 2);
  if (canary) await callPage(pair.host, 'coopRememberReadying');
  const seconds = (READYING_FRAMES / 60).toFixed(1);
  const held = host.held ? ', held, "Waiting for players"' : '';
  const guestIs = guest.mode === 'run' ? 'in it' : 'still readying';
  const lines = [`the guest readying for ${seconds} s past the host's start: the host's run ${host.phase}`
    + `${held}, the guest ${guestIs}`];
  const problems = [];
  if (guest.mode === 'run') problems.push('coop: the guest kept readying was in the run already (nothing measured)');
  if (host.phase !== 'countdown') {
    problems.push(`coop: the host's wave came while the guest readied the run (${host.phase})`);
  }
  else if (!host.held) problems.push('coop: the host\'s countdown wasn\'t held for the guest readying the run');
  const guestTag = PARTY_TAGS[1];
  const readied = judgeReadying({ host, guest, guestTag, share: READYING_SHARE });
  lines.push(...readied.lines);
  problems.push(...readied.problems);
  if (canary) {
    // (the bar under a panel laid over it, read as the hidden bar can't be: shown, it must read as covered)
    const covered = await callPage(pair.guest, 'coopCoverJoining');
    await pair.resync();
    const caught = covered.shown && !covered.onTop;
    lines.push(`canary: a panel over the joining bar ${caught ? `caught (under ${covered.cover})` : 'went unseen'}`);
    if (!caught) problems.push('coop: the canary\'s panel over the joining bar went unseen');
  }
  await callPage(pair.guest, 'coopReady');
  const inRun = (h, g) => h.mode === 'run' && g.mode === 'run';
  await pair.until(inRun, START_FRAMES, 'the guest never joined the run once ready');
  const goesOn = (h) => h.phase === 'fighting' || (h.phase === 'countdown' && !h.held);
  const [after, guestAfter] = await pair.until(goesOn, START_FRAMES,
    'the host\'s countdown never went on once the guest was in');
  if (canary) await callPage(pair.guest, 'coopShowJoining');
  lines.push(`the guest in: the host's countdown ${after.held ? 'still held' : 'goes on'}`);
  const seen = await callPage(pair.guest, 'coopJoinSeen');
  const joined = judgeJoined({ host: after, guest: guestAfter, guestTag, seen, what: 'cold' });
  lines.push(...joined.lines);
  problems.push(...joined.problems);
  return { lines, problems };
}

/**
 * The room opened on the host, the guest in it practising in its lobby while it waits (as a player does), and the
 * run started on both, the guest slow to ready it (`slowGuestStart`). Returns the lines and problems of the start: a
 * game whose hero casts freely in the run, as the guest's did, begun in practice; a wave that came without the guest.
 */
async function startTogether(pair, link, lines, canary) {
  const { problems } = await openTogether(pair, link, lines, canary);
  await callPage(pair.guest, 'coopPractise');
  const practising = (host, guest) => guest.stowed && !guest.free;
  await pair.until(practising, PRACTICE_FRAMES, 'the guest\'s lobby never became practice');
  await pair.reseed();
  const slow = await slowGuestStart(pair, canary);
  lines.push(...slow.lines);
  const inRun = (host, guest, states) => states.every((state) => state.mode === 'run');
  const states = await pair.until(inRun, START_FRAMES, 'the run never started on every game');
  const free = states.flatMap((state, index) => (state.free ? [PARTY_TAGS[index]] : []));
  problems.push(...free.map((tag) => `${tag}'s run kept the lobby's free casting (no costs or cooldowns)`));
  return { problems: [...problems, ...slow.problems], free: free.length > 0 };
}

/** Open the party without starting a fight, so colour checks need no combat scenarios. */
async function openTogether(pair, link, lines, canary, tags = PARTY_TAGS.slice(0, pair.pages.length)) {
  await pair.reseed();
  const opening = (index) => ({ tag: tags[index], colour: PARTY_PICKS[index], ...link });
  // (a room past a party's four is opened for them all, as the create dialog's size opens one)
  const max = pair.pages.length > PARTY_MOST ? pair.pages.length : undefined;
  const code = await callPage(pair.host, 'coopOpen', { role: 'host', max, ...opening(0) });
  await callPage(pair.guest, 'coopOpen', { role: 'guest', code, ...opening(1) });
  const joined = (host, guest) => guest.status === 'joined' && host.partners > 0 && guest.partners > 0;
  let pairStates = await pair.until(joined, JOIN_FRAMES, 'the guest never joined the room');
  if (canary && pairStates[0].colour !== undefined) {
    await callPage(pair.guest, 'coopWearColour', { colour: pairStates[0].colour });
    pairStates = await pair.until(() => true, 1, 'no frame ran');
  }
  let problems;
  if (pair.pages.length > 2) problems = await fillTheRoom(pair, code, link, lines);
  else {
    const colours = colourLines(pairStates, PARTY_PICKS.slice(0, 2), lines, tags);
    problems = canary ? canaryLines(colours, lines) : colours;
  }
  return { problems, code };
}

/** the look and hair colour the host picks in `looks` (another than his first, and a colour of the palette's) */
const HOST_LOOK = { warrior: 'veteran', mage: 'sage', ranger: 'tracker' };
const HOST_HAIR = 'ginger';
/** the best wave the host's save is given as it picks its look, which the room is told with it (`Look.best`) */
const HOST_BEST = 17;
/** how long a guest may take to make a look it hadn't (real ms: a face painted and a head made by its workers) */
const LOOK_MADE_MS = 90000;

/**
 * The host picks another look and hair colour on its hero selection screen, then a hair colour alone: every partner
 * must build its copy of him in that look (`look/hair` as his own game has it) and draw his face with the same hair
 * shift. The canary picks a look the room is never told of, which must be caught.
 */
async function changeLooks(pair, link, lines, canary, pictures) {
  const { problems } = await openTogether(pair, link, lines, false);
  const settled = () => pair.run(Math.ceil((link.ping + link.jitter * 8 + 3000) / pair.frameMs));
  let states = await pair.run(1);
  if (states[0].look === undefined) {
    lines.push('looks: none (an older tree)');
    return { text: lines.join('\n'), problems };
  }
  const heroClass = await pair.host.evaluate(() => window.__G.profile.classId);
  const judge = (label) => {
    const found = [];
    states.slice(1).forEach((state, index) => {
      const seen = state.partnerLooks?.[0];
      if (seen !== states[0].look)
        found.push(`${label}: ${PARTY_TAGS[index + 1]} sees the host as ${seen}, not ${states[0].look}`);
      // (a tree whose partners' looks carry no best wave says none: `partnerBests` undefined)
      if (state.partnerBests && state.partnerBests[0] !== states[0].best) {
        found.push(`${label}: ${PARTY_TAGS[index + 1]} has the host's best wave as ${state.partnerBests[0]}, not `
          + `${states[0].best}`);
      }
      if (state.partnersHairDrawn?.[0] !== states[0].hairDrawn) {
        found.push(`${label}: ${PARTY_TAGS[index + 1]} draws the host's hair in ${state.partnersHairDrawn?.[0]}, `
          + `not ${states[0].hairDrawn}`);
      }
    });
    const seen = states.slice(1).map((state) => `${state.partnerLooks?.[0]} (best wave ${state.partnerBests?.[0]})`);
    lines.push(`${label}: the host ${states[0].look} (his hair drawn in ${states[0].hairDrawn}, `
      + `best wave ${states[0].best}); `
      + `seen as ${seen.join(', ')}`);
    return found;
  };
  await callPage(pair.host, 'coopPickLook',
    { preset: HOST_LOOK[heroClass], hair: HOST_HAIR, quiet: canary, best: HOST_BEST });
  states = await settled();
  // (a look the guest hasn't made yet shows in one it has, and again in the host's once its workers have painted its
  // face and made its head, in real time: waited for, up to `LOOK_MADE_MS`)
  const shown = () => states.slice(1).every((state) => state.partnerLooks?.[0] === states[0].look);
  const until = Date.now() + LOOK_MADE_MS;
  while (!shown() && Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    states = await pair.run(Math.ceil(500 / pair.frameMs));
  }
  const picked = judge('a look and a hair colour picked');
  if (canary) {
    const caught = picked.some((problem) => problem.includes('sees the host'));
    lines.push(`canary: a look the room was never told of ${caught ? 'caught' : 'went unseen'}`);
    if (!caught) problems.push('coop: looks: the canary\'s untold look went unseen');
    return { text: lines.join('\n'), problems };
  }
  problems.push(...picked);
  await callPage(pair.host, 'coopPickLook', { preset: HOST_LOOK[heroClass], hair: 'blond' });
  states = await settled();
  problems.push(...judge('a hair colour alone'));
  if (pictures) {
    mkdirSync(PICTURES, { recursive: true });
    const file = join(PICTURES, 'looks-guest.png');
    await callPage(pair.guest, 'coopFacePartner', { on: true });
    await pair.turn(1, 'looks');
    await pair.guest.screenshot({ path: file });
    await callPage(pair.guest, 'coopFacePartner', { on: false });
    lines.push(`pictured: the host's copy as the guest's game draws him, ${file}`);
  }
  return { text: lines.join('\n'), problems };
}

/** Real picker changes plus conflicting requests over the same delayed link as combat. */
/** the colour the host picks on the wheel in `changeColours` (hue, saturation, lightness: a dusky teal) */
const WHEEL_PICK = { h: 0.48, s: 0.5, l: 0.3 };

async function changeColours(pair, link, lines, canary) {
  const { problems, code } = await openTogether(pair, link, lines, false);
  const tags = PARTY_TAGS.slice(0, pair.pages.length);
  const settled = async () => {
    const states = await pair.run(Math.ceil((link.ping + link.jitter * 8 + 1000) / pair.frameMs));
    problems.push(...(judgeColours(states, tags, states.map(state => state.colour)) ?? []));
    return states;
  };
  let states = await pair.run(1);
  const available = () => HERO_COLOURS.slice(6).find(colour => !states.some(state => state.colour === colour.id)).id;
  const hostColour = available();
  await callPage(pair.host, 'coopPickColour', { colour: hostColour });
  states = await settled();
  if (states[0].colour !== hostColour) problems.push('the host could not change colour without leaving');
  // (a colour picked on the wheel, #732: its #rrggbb sent and worn on every game; none in a tree from before it)
  if (heroColours.customColourId) {
    const wheelColour = heroColours.customColourId(WHEEL_PICK.h, WHEEL_PICK.s, WHEEL_PICK.l);
    await callPage(pair.host, 'coopPickColour', { colour: wheelColour, request: true });
    states = await settled();
    if (states[0].colour !== wheelColour) problems.push(`the host's wheel colour ${wheelColour} was not worn`);
    else lines.push(`a wheel colour: the host wears ${wheelColour}, agreed on every game`);
    await callPage(pair.host, 'coopPickColour', { colour: hostColour, request: true });
    states = await settled();
  }
  const guestColour = available();
  await callPage(pair.guest, 'coopPickColour', { colour: guestColour });
  states = await settled();
  if (states[1].colour !== guestColour) problems.push('the guest could not change colour without leaving');
  const contested = available();
  const ask = page => callPage(page, 'coopPickColour', { colour: contested, request: true });
  await Promise.all(pair.pages.slice(0, 2).map(ask));
  states = await settled();
  if (states.filter(state => state.colour === contested).length !== 1) {
    problems.push('competing requests did not reserve exactly one colour');
  }
  if (states[1].colour !== guestColour) problems.push('a rejected request replaced the guest\'s existing colour');
  if (pair.pages.length > 2) {
    const previous = states.map(state => state.colour);
    const contested = available();
    const ask = page => callPage(page, 'coopPickColour', { colour: contested, request: true });
    await Promise.all(pair.pages.slice(1, 3).map(ask));
    states = await settled();
    if (states.slice(1, 3).filter(state => state.colour === contested).length !== 1) {
      problems.push('two guests did not resolve their colour race');
    }
    for (const index of [1, 2]) {
      if (states[index].colour !== contested && states[index].colour !== previous[index]) {
        problems.push('a losing guest lost its previous colour');
      }
    }
    await callPage(pair.pages[2], 'coopRejoin', { code, tag: PARTY_TAGS[2] });
    const rejoined = (host, guest, all) => all.every(state =>
      state.status !== 'joining' && state.partners === pair.pages.length - 1);
    await pair.until(rejoined, JOIN_FRAMES, 'rejoining after live colour changes lost a party member');
    states = await settled();
    lines.push('two guests racing resolved uniquely; rejoining after changes preserved the authoritative roster');
  }
  await callPage(pair.guest, 'coopPickColour', { colour: null });
  states = await settled();
  if (states.some(state => state.status !== 'hosting' && state.status !== 'joined')) {
    problems.push('a colour change left the party');
  }
  lines.push('live colours: picker changes, competing requests and Any stayed unique and agreed on every game');
  await callPage(pair.host, 'coopStart');
  const inRun = (host, guest, all) => all.every(state => state.mode === 'run');
  await pair.until(inRun, START_FRAMES, 'the colour test run never started');
  const runColour = available();
  await callPage(pair.guest, 'coopPickColour', { colour: runColour });
  states = await settled();
  if (states[1].colour !== runColour || states.some(state => state.mode !== 'run')) {
    problems.push('a live Settings colour change failed during a run');
  }
  lines.push('during the run: Settings changed the guest\'s colour without leaving the party or interrupting the run');
  if (canary) {
    await callPage(pair.guest, 'coopWearColour', { colour: states[0].colour });
    const broken = await pair.until(() => true, 1, 'no canary frame ran');
    const found = judgeColours(broken, tags, broken.map(state => state.colour)) ?? [];
    if (!found.some(problem => problem.includes('two players wear one colour'))) {
      problems.push('canary: duplicate live colour went undetected');
    }
    lines.push('canary: an unannounced duplicate colour was detected');
  }
  return { text: lines.join('\n'), problems };
}

/** the frames the lobby's practice has to show its bar */
const SETTLE_LOBBY_FRAMES = 30;

/**
 * The run's end (`firstRunsEnd`: the guest banks, the host leaves, every game back in the lobby by itself), every
 * game's camera turned there by a middle drag, and practising there (its panels stowed). Returns the problems: a game
 * whose lobby's practice shows no skill bar (after a co-op run, the run's watching look hid it in the lobby, through
 * the hero selection screen too), the hall of heroes showing a partner or the lobby's floor, a hero shown without its
 * name tag; then the second run, watched (`watchedRun`).
 */
async function backToLobby(pair, lines, canary, pictures) {
  const tags = PARTY_TAGS.slice(0, pair.pages.length);
  const problems = await firstRunsEnd(pair, callPage, lines, { canary, tags });
  problems.push(...await lobbyTurns(pair, callPage, lines, { tags, when: 'its panels shown', pictures }));
  for (const page of pair.pages) await callPage(page, 'coopPractiseAgain');
  problems.push(...await lobbyTurns(pair, callPage, lines, { tags, when: 'practising' }));
  await pair.run(SETTLE_LOBBY_FRAMES);
  const bars = await Promise.all(pair.pages.map((page) => callPage(page, 'coopLobbyBar')));
  const said = bars.map((bar, index) => {
    const shown = bar.bar && bar.skills > 0;
    if (!bar.practising) problems.push(`${PARTY_TAGS[index]}'s lobby never became practice after the run`);
    else if (!shown) {
      problems.push(`${PARTY_TAGS[index]}'s lobby practice after the run shows no skill bar (#hud.${bar.hud})`);
    }
    return `${PARTY_TAGS[index]} ${shown ? `${bar.skills} skills` : 'no skill bar'}`;
  });
  lines.push(`back in the lobby after leaving the run, practising: ${said.join(', ')}`);
  problems.push(...await hallWithPartners(pair, lines));
  problems.push(...await tagsShown(pair, lines));
  const picture = pictures ? join(PICTURES, 'watching-guest.png') : null;
  if (picture) mkdirSync(PICTURES, { recursive: true });
  problems.push(...await watchedRun(pair, callPage, lines, { tags, picture, canary }));
  return problems;
}

/**
 * Every game's name tags over the whole of it (the scenarios, the lobby after them): each hero it showed in its
 * camera's view, its own too, must have had its tag drawn over it every frame. Returns the problems.
 */
async function tagsShown(pair, lines) {
  const problems = [];
  const seen = await Promise.all(pair.pages.map((page) => callPage(page, 'coopTagsSeen')));
  const said = seen.map((tags, index) => {
    const who = PARTY_TAGS[index];
    if (!tags.lobbyFrames || !tags.runFrames) problems.push(`${who}'s game never showed both a lobby and a run`);
    if (tags.untagged) {
      problems.push(`${who}'s game showed ${tags.untagged} of ${tags.heroes} heroes without a tag (${tags.first})`);
    }
    const own = tags.ownUntagged ? `, ${tags.ownUntagged} of them its own` : '';
    return `${who} ${tags.untagged} of ${tags.heroes}${own}`;
  });
  const frames = `${seen[0].runFrames} frames in a run, ${seen[0].lobbyFrames} in the lobby`;
  lines.push(`heroes shown without their name tag (${frames}): ${said.join(', ')}`);
  return problems;
}

/** how long the host's hall stays open as its partners cast in their lobbies (frames) */
const HALL_FRAMES = 180;
/** the most frames the host's hall is given to open or close: its screen (the hero selection, its Back) shows on the
 *  page's own time, once its heroes are ready, frames after the hall itself is up. On the lent laptops it came after
 *  the hall's 180 frames: Back was pressed on nothing, the hall stayed up, and the floor's name lay behind its camera
 *  ("Host's lobby showed no name on its floor to drag from", on main too). */
const HALL_TURN_MOST = 900;

/** The pair stepped together until the host's hall and its screen are `open` (or both shut), throwing past
 *  `HALL_TURN_MOST`. Stepped on the host's page alone, its link's clock would run ahead of its partners'. */
async function untilHall(pair, open) {
  for (let frames = 0; frames < HALL_TURN_MOST; frames += pair.turnFrames) {
    const hall = await callPage(pair.host, 'coopHallSeen');
    if (open ? hall.open && hall.screen : !hall.open && !hall.screen) return;
    await pair.run(pair.turnFrames);
  }
  throw labError(`coop: the host's hall of heroes never ${open ? 'opened' : 'closed'} (${HALL_TURN_MOST} frames)`);
}

/** The host's hall's Back pressed once a press would reach it, the pair stepped together till then, throwing past
 *  `HALL_TURN_MOST` with what lay over it. */
async function pressBack(pair) {
  let over = '';
  for (let frames = 0; frames < HALL_TURN_MOST; frames += pair.turnFrames) {
    over = await callPage(pair.host, 'coopCloseHall');
    if (over === true) return;
    await pair.run(pair.turnFrames);
  }
  throw labError(`coop: the host's hall's Back never took a press (${over} over it, ${HALL_TURN_MOST} frames)`);
}

/**
 * The host throws an item on the lobby's floor and opens the hall of heroes (Change hero) as every partner casts in
 * its lobby: the hall must show none of them, play none of their casts and show none of the floor. Returns the
 * problems.
 */
async function hallWithPartners(pair, lines) {
  const [host, ...partners] = pair.pages;
  let seen = null;
  const floor = await floorInHall(pair, callPage, lines, async (floorNow) => {
    for (const page of partners) await callPage(page, 'coopCastInLobby', { on: true });
    await callPage(host, 'coopOpenHall');
    await untilHall(pair, true);
    await pair.run(HALL_FRAMES);
    seen = await callPage(host, 'coopHallSeen');
    const shown = await floorNow();
    await pressBack(pair);
    await untilHall(pair, false);
    for (const page of partners) await callPage(page, 'coopCastInLobby', { on: false });
    await pair.run(SETTLE_LOBBY_FRAMES);
    return shown;
  });
  const problems = [...floor];
  // (the host's, which threw it before itself: a press on a drop's name is the floor's, which took every button)
  const fromName = { tags: PARTY_TAGS, when: 'from a name on the floor', onName: true, pages: [host] };
  problems.push(...await lobbyTurns(pair, callPage, lines, fromName));
  if (!seen.frames) problems.push('the host\'s hall of heroes never opened');
  if (seen.shown) {
    problems.push(`the host's hall of heroes showed a partner in ${seen.shown} of its ${seen.frames} frames`);
  }
  if (seen.casting) problems.push(`the host's hall of heroes played a partner's casts in ${seen.casting} frames`);
  const said = `a partner shown in ${seen.shown}, casting in ${seen.casting}`;
  lines.push(`the host's hall of heroes open ${seen.frames} frames as the others cast in their lobbies: ${said}`);
  return problems;
}

/**
 * In a party of more, the others join the room the host and the guest are in: the third first as the guest's name
 * tag, which the host must refuse and ask it to rename, then as its own, and the fourth. Returns the problems: a tag
 * taken twice let in, or the room as any game knows it wrong (`judgeRoom`).
 */
async function fillTheRoom(pair, code, link, lines) {
  const problems = [];
  if (pair.pages.length < 3) return problems;
  const third = pair.pages[2];
  const asTheGuest = { role: 'guest', code, tag: PARTY_TAGS[1], colour: PARTY_PICKS[2], extra: 0, ...link };
  await callPage(third, 'coopOpen', asTheGuest);
  // (its time on the link counts from now, the host's from before: left unread, all it was sent came as late)
  await pair.resync();
  const answered = (host, guest, states) => states[2].status !== 'joining';
  let states = await pair.until(answered, JOIN_FRAMES, 'the third never heard from the host');
  const taken = states[2];
  if (taken.status === 'joined') problems.push(`the third joined as ${PARTY_TAGS[1]}, the guest's name tag`);
  else if (!taken.renameAsked) problems.push(`the third, refused as ${PARTY_TAGS[1]}, wasn't asked to rename`);
  lines.push(`the third joining as the guest's name tag: ${taken.renameAsked ? 'asked to rename' : taken.status}`);
  await callPage(third, 'coopRejoin', { code, tag: PARTY_TAGS[2] });
  for (let index = 3; index < pair.pages.length; index++) {
    const picked = PARTY_PICKS[index];
    const opening = { role: 'guest', code, tag: PARTY_TAGS[index], colour: picked, extra: index - 2, ...link };
    await callPage(pair.pages[index], 'coopOpen', opening);
  }
  await pair.resync();
  const everyone = pair.pages.length - 1;
  const full = (host, guest, all) => all.every((state) => state.status !== 'joining' && state.partners === everyone);
  states = await pair.until(full, JOIN_FRAMES, `the room never held all ${pair.pages.length}`);
  const tags = PARTY_TAGS.slice(0, pair.pages.length);
  problems.push(...judgeRoom(states, tags));
  problems.push(...colourLines(states, PARTY_PICKS.slice(0, states.length), lines));
  const seenBy = (state, index) => `${tags[index]} in slot ${state.slot} sees ${state.partnerTags.join(', ')}`;
  const seen = states.map(seenBy);
  lines.push(`a room of ${pair.pages.length}: ${seen.join('; ')}`);
  return problems;
}

/** ms, to a tenth */
const tenth = (ms) => ms.toFixed(2);

/**
 * What every hero's update cost each game a frame (`page/coopCost.ts`), in a run and in the lobby: lines that differ
 * from run to run, as the browser's clock does.
 */
async function heroCostLines(pair) {
  const costs = await Promise.all(pair.pages.map((page) => callPage(page, 'coopHeroCost')));
  return costs.map((cost, index) => {
    const place = (name) => {
      const { frames, own, perCopy } = cost[name];
      if (!frames) return `${name} none`;
      return `${name} its own ${tenth(own)} ms, a partner's ${tenth(perCopy)} (${frames} frames)`;
    };
    const places = ['run', 'lobby', 'hall'].map(place).join('; ');
    return `the heroes' update a frame on ${PARTY_TAGS[index]}'s game: ${places}`;
  });
}
/** the canary's problem: the wave came while the guest readied */
const SLOW_GUEST_CANARY = 'the host\'s wave came while the guest readied the run';

/** the scenarios that play the warrior's own strikes: another hero has nothing they could measure */
const WARRIORS = ['duel-feint', 'stumble', 'turnabout'];

/** Refuses a scenario of the warrior's strikes on another hero's page. */
async function refuseOthersThanWarrior(side, scenarios) {
  const his = scenarios?.find((name) => WARRIORS.includes(name));
  if (!his) return;
  const played = await side.page.evaluate(() => window.__G.profile.classId);
  if (played !== 'warrior') throw labError(`coop: ${his} is the warrior's, not the ${played}'s: --class warrior`);
}

/**
 * Runs `scenarios` (names of page/coop.ts's) on a side as host, a partner page as guest, over a link of `ping` and
 * `jitter` (ms). Returns the report: each scenario judged, and the problems found.
 */
export async function runCoop(side, options) {
  const { scenarios, ping = DEFAULT_PING, jitter = DEFAULT_JITTER, pictures = false, party = 2, canary } = options;
  if (options.profiled && !scenarios?.some((name) => name === 'load' || name === 'load-servers')) {
    throw labError('coop: --profiled goes with load or load-servers');
  }
  const hiddenHost = scenarios?.includes('hidden-host');
  const watch = scenarios?.find(s => s === 'wordwatch' || s === 'wordwatch-home');
  if (watch && scenarios.length !== 1) throw labError('coop: wordwatch runs alone');
  const swarm = scenarios?.find((name) => name === 'swarm' || name === 'outline-battle');
  if (swarm && (scenarios.length !== 1 || party !== 2)) throw labError(`coop: ${swarm} runs alone, on a pair`);
  await refuseOthersThanWarrior(side, scenarios);
  const duelDamage = scenarios?.includes('duel-damage');
  const duelFeinted = scenarios?.includes('duel-feint');
  if (duelFeinted && (scenarios.length !== 1 || party !== 2)) throw labError('coop: duel-feint runs alone, on a pair');
  if (scenarios?.includes('colours') && scenarios.length !== 1) {
    throw labError('coop: colours runs alone, without combat');
  }
  if (scenarios?.includes('duel') && scenarios.length !== 1) throw labError('coop: duel runs alone');
  if (duelDamage && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: duel-damage runs alone, on a pair');
  }
  if (scenarios?.includes('outline') && scenarios.length !== 1) throw labError('coop: outline runs alone');
  if (scenarios?.includes('betas') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: betas runs alone, on a pair (no --party)');
  }
  if (scenarios?.includes('castle') && scenarios.length !== 1) throw labError('coop: castle runs alone');
  if (scenarios?.includes('houses') && scenarios.length !== 1) throw labError('coop: houses runs alone');
  if (scenarios?.includes('households') && (scenarios.length !== 1
    || party !== 2)) throw labError('coop: households runs alone on a pair');
  if (scenarios?.includes('tour') && (scenarios.length !== 1
    || party !== 2)) throw labError('coop: tour runs alone on a pair');
  if (scenarios?.includes('emotes') && scenarios.length !== 1) throw labError('coop: emotes runs alone');
  if (scenarios?.some(s => s === 'chess' || s === 'chess-drag') && scenarios.length !== 1)
    throw labError('coop: chess runs alone');
  if (scenarios?.includes('lodgers') && scenarios.length !== 1) throw labError('coop: lodgers runs alone');
  if (scenarios?.includes('ladder') && scenarios.length !== 1) throw labError('coop: ladder runs alone');
  if (scenarios?.includes('seats') && scenarios.length !== 1) throw labError('coop: seats runs alone');
  if (scenarios?.includes('chess-chair') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: chess-chair runs alone, on a pair');
  }
  if (scenarios?.includes('inspect') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: inspect runs alone, on a pair, in the lobby');
  }
  if (scenarios?.includes('wall-touch') && scenarios.length !== 1) throw labError('coop: wall-touch runs alone');
  if (scenarios?.includes('hero-fire') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: hero-fire runs alone, on a pair');
  }
  if (scenarios?.includes('choir') && scenarios.length !== 1) throw labError('coop: choir runs alone, in the crypt');
  if (scenarios?.includes('colossus') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: colossus runs alone, on a pair (--class warrior)');
  }
  if (scenarios?.includes('limp') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: limp runs alone, on a pair (--class ranger)');
  }
  if (scenarios?.includes('stumble') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: stumble runs alone, on a pair (--class warrior)');
  }
  if (scenarios?.includes('turnabout') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: turnabout runs alone, on a pair (--class warrior)');
  }
  if (scenarios?.includes('crossbow') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: crossbow runs alone, on a pair (--class ranger)');
  }
  if (scenarios?.includes('marks') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: marks runs alone, on a pair');
  }
  if (hiddenHost && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: hidden-host runs alone, on a pair');
  }
  const tavern = scenarios?.find((name) => name === 'tavern' || name === 'tavern-recovery');
  if (tavern && (scenarios.length !== 1 || party !== 2))
    throw labError(`coop: ${tavern} runs alone, starting on a pair`);
  if (scenarios?.includes('keeper-chess') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: keeper-chess runs alone, on a pair');
  }
  if (scenarios?.includes('ends') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: ends runs alone, on a pair (no --party)');
  }
  if (scenarios?.includes('watch-join') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: watch-join runs alone, on a pair (no --party)');
  }
  if (scenarios?.includes('ai-heroes') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: ai-heroes runs alone, on a pair (no --party)');
  }
  if (scenarios?.includes('versus') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: versus runs alone, on a pair (no --party)');
  }
  if (scenarios?.includes('trade') && scenarios.length !== 1) throw labError('coop: trade runs alone, in the lobby');
  if (scenarios?.includes('floor-pick') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: floor-pick runs alone, on a pair, in the lobby');
  }
  if (scenarios?.includes('chat-keys') && (scenarios.length !== 1 || party !== 2)) {
    throw labError('coop: chat-keys runs alone, on a pair, in the lobby');
  }
  if (scenarios?.includes('looks') && scenarios.length !== 1) {
    throw labError('coop: looks runs alone, without combat');
  }
  const banks = scenarios?.includes('banks');
  if (banks && scenarios.length !== 1) throw labError('coop: banks runs alone');
  const restore = scenarios?.includes('restore');
  if (restore && scenarios.length !== 1) throw labError('coop: restore runs alone');
  const gearBetween = scenarios?.includes('gear-between');
  if (gearBetween && (scenarios.length !== 1 || party !== 2))
    throw labError('coop: gear-between runs alone, on a pair');
  const raised = scenarios?.includes('raised');
  if (raised && (scenarios.length !== 1 || party !== 2)) throw labError('coop: raised runs alone, on a pair');
  const waveDown = scenarios?.includes('wave-down');
  if (waveDown && (scenarios.length !== 1 || party !== 2)) throw labError('coop: wave-down runs alone, on a pair');
  const helpers = scenarios?.includes('helpers');
  if (helpers && (scenarios.length !== 1 || party < 3)) throw labError('coop: helpers runs alone, --party 3 or 4');
  const duelSpawned = scenarios?.includes('duel-spawns');
  if (duelSpawned && (scenarios.length !== 1 || party !== 3)) throw labError('coop: duel-spawns runs alone, --party 3');
  const loadServers = scenarios?.includes('load-servers');
  const roomLoad = scenarios?.includes('load') || loadServers;
  if (roomLoad && scenarios.length !== 1) throw labError('coop: load runs alone, --party 2 to 8');
  if (loadServers && party <= PARTY_MOST) throw labError('coop: load-servers needs a room past four (--party 5+)');
  if (canary && party !== 2 && !banks && !restore && !helpers && !duelSpawned && !roomLoad) {
    throw labError('coop: --canary is a pair\'s alone (no --party)');
  }
  const most = roomLoad ? ROOM_MOST : PARTY_MOST;
  if (party < 2 || party > most) throw labError(`coop: --party is 2 to ${most}${roomLoad ? '' : ' (8 with load)'}`);
  const partners = [];
  const mixed = options.relay || options.film || scenarios?.includes('reactions');
  const guestClass = mixed ? (side.heroClass === 'mage' ? 'ranger' : 'mage') : side.heroClass;
  /** each partner's boot, s (said as the run's first line: 7 of them were most of a room's run) */
  const bootSeconds = [];
  for (let index = 1; index < party; index++) {
    const started = Date.now();
    partners.push(await side.openPartner(pictures && scenarios?.[0] === 'tour' ? 'warrior' : guestClass));
    bootSeconds.push(((Date.now() - started) / 1000).toFixed(1));
  }
  const guest = partners[0];
  if (options.relay) console.error('relay: both games booted, joining the fight');
  let socket;
  try {
    const frameMs = await side.page.evaluate(() => window.__labClock.frame);
    const about = await side.page.evaluate(async () => (await import('/tools/lab/page/coop.ts')).COOP_SCENARIOS);
    const settle = await side.page.evaluate(async () => (await import('/tools/lab/page/coop.ts')).SETTLE_FRAMES);
    const pair = new Pair({ pages: [side.page, ...partners], ping, jitter, frameMs, relay: options.relay });
    const lines = [`a link of ${ping} ms round trip, each way up to ${jitter} ms later`];
    lines.push(`partners booted in ${bootSeconds.join(', ')} s`);
    if (watch) {
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      const { wordwatch } = await import('./coopWordwatch.mjs');
      problems.push(...await wordwatch(pair, lines, pictures, watch === 'wordwatch-home'));
      return { text: lines.join('\n'), problems };
    }
    if (roomLoad) {
      // (what a room's size costs each game and the relay, in the village and in its fights: node/coopLoad.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      const { measureLoad } = await import('./coopLoad.mjs');
      const profiled = options.profiled ?? null;
      problems.push(...await measureLoad(pair, lines, { canary, pictures, servers: loadServers, profiled, side }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'colours') {
      return await changeColours(pair, { ping, jitter }, lines, canary);
    }
    if (scenarios?.length === 1 && scenarios[0] === 'trade') {
      // (a trade is the lobby's, no run: node/coopTrade.mjs)
      if (party > 2) throw labError('coop: trade is for a pair (no --party)');
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await tradeTogether(pair, callPage, lines, { canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'floor-pick') {
      // (a partner's gear picked off the village's floor with Alt in the close views: node/coopFloorPick.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await floorPick(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'inspect') {
      // (E at an object with a partner bunched up beside, in the lobby: node/coopInspect.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await inspectOrUse(pair, callPage, lines, { canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'chat-keys') {
      // (the chat's Enter as a keyboard sends it, in the lobby: node/coopChatKeys.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await chatKeys(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.some(name => ['server', 'server-duel', 'server-versus'].includes(name))) {
      // (the run's fight on our server, a party of the link: node/coopServer.mjs)
      if (scenarios.length !== 1 || party !== 2) throw labError('coop: server runs alone, on a pair');
      const versus = scenarios[0] === 'server-versus';
      const { problems } = await openTogether(pair, { ping, jitter, versus }, lines, false);
      const tags = PARTY_TAGS.slice(0, 2);
      const pvp = versus ? versusRun : scenarios[0] === 'server-duel' ? fightDuel : null;
      problems.push(...await fightOnServer(pair, callPage, lines, { tags, canary, pvp }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'duel-spawns') {
      // (a duel's start and its Ready after it, two fighting and one watching: node/coopDuelSpawns.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await duelSpawns(pair, callPage, lines, { canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (duelDamage || duelFeinted || scenarios?.[0] === 'duel') {
      // (a duel is a run of its own, set up at the weapons rack: node/coopDuel.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      // (a party's: three games, one of them watching a 1 v 1; four, a 2 v 2)
      if (party > 2) problems.push(...await fightPartyDuel(pair, callPage, lines, { pictures }));
      else problems.push(...await fightDuel(pair, callPage, lines,
        { canary, pictures, damageOnly: duelDamage, feintOnly: duelFeinted }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'looks') {
      return await changeLooks(pair, { ping, jitter }, lines, canary, pictures);
    }
    if (scenarios?.[0] === 'chess' || scenarios?.[0] === 'chess-drag') {
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await chessTogether(pair, callPage, lines, canary, options.film, pictures,
        scenarios[0] === 'chess-drag'));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.[0] === 'chess-chair') {
      // (in the library, no run: a partner drawing a chess chair out and back, node/coopChair.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      const film = options.film ? (side.name === 'this tree' ? '' : 'main-') : null;
      problems.push(...await partnerDrawsChair(pair, callPage, lines, { canary, film }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.[0] === 'betas') {
      // (in the village, no run: a beta feature as the host has it, node/coopBetas.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await betasTogether(pair, callPage, lines, { tags: PARTY_TAGS, canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.[0] === 'castle') {
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await castleTogether(pair, callPage, lines, { canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.[0] === 'households') {
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await neighboursTogether(pair, callPage, lines, canary, options.visits));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.[0] === 'tour') {
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false, pictures ? ['Elara', 'Bram']
        : undefined);
      const [host, guest] = pair.pages;
      const read = (page, action) => callPage(page, 'coopTour', { action });
      await pair.run(100);
      for (const viewer of [guest, host]) {
        const other = viewer === host ? guest : host;
        const before = await read(other);
        const { cuts } = await read(viewer, 'begin');
        await pair.run(60);
        const failures = [];
        for (const cut of [...cuts, 'skip']) {
          await read(viewer, cut);
          await pair.run(40);
          const here = await read(viewer), there = await read(other);
          if (here.on !== (cut !== 'skip') || there.on || here.room || !there.visible || there.away ||
              Math.hypot(there.x - before.x, there.z - before.z) > 0.05) failures.push(cut);
        }
        lines.push(`${viewer === host ? 'Host'
          : 'Guest'} touring: checked ${cuts.join(', ')} and Skip, failures ${failures.join(', ') || 'none'}`);
        if (!cuts.length || failures.length) problems.push('Tour did not stay local to the viewer');
      }
      if (pictures) {
        const { recordTourParty } = await import('./coopTourFilm.mjs');
        lines.push(await recordTourParty(pair, PICTURES, START_FRAMES));
      }
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'houses') {
      // (in the village, no run: a partner gone into a house, node/coopHouses.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await partnerInHouse(pair, callPage, lines, { tags: PARTY_TAGS, canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'outline') {
      // (in the village, no run: a partner hidden behind a prop is outlined, node/coopOutline.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await partnerOutlined(pair, callPage, lines, { canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'emotes') {
      // (in the village, no run: an emote a partner plays, node/coopEmotes.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await partnerEmotes(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'ladder') {
      // (in the village, no run: a partner climbing a watchtower, node/coopLadder.mjs)
      const { problems, code } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await partnerOnLadder(pair, callPage, lines, { canary, pictures, code }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'lodgers') {
      // (in the tavern, no run: a partner sat or lain upstairs, node/coopLodgers.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await lodgersShared(pair, callPage, lines, { canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'seats') {
      // (in the village, no run: a seat a partner sits on, node/coopSeats.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await partnerOnSeat(pair, callPage, lines, { canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'ai-heroes') {
      // (a Versus room with an AI hero, both players on the foes' side: node/coopAiHeroes.mjs)
      const { problems } = await openTogether(pair, { ping, jitter, versus: true, ...AI_ROOM }, lines, false);
      problems.push(...await aiHeroesRun(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'versus') {
      // (a Versus room, the guest playing a foe: node/coopVersus.mjs)
      const { problems } = await openTogether(pair, { ping, jitter, versus: true }, lines, false);
      problems.push(...await versusRun(pair, callPage, lines, { tags: PARTY_TAGS.slice(0, 2), canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'wall-touch') {
      // (in the village, no run: a ranger's wall broken by a partner's touch, node/coopWallTouch.mjs)
      if (party > 2) throw labError('coop: wall-touch is for a pair (no --party)');
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await partnerThroughWall(pair, callPage, lines, { canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'tavern') {
      // (in the village's tavern, no run: its keeper and mugs, the host's word, node/coopTavern.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await aleBesidePartner(pair, callPage, lines, { canary, pictures }));
      problems.push(...await drinkTogether(pair, callPage, lines, { canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'keeper-chess') {
      // (in the village's tavern, no run: its keeper called from his wipe to the board, node/coopKeeperChess.mjs)
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      problems.push(...await keeperCalledToChess(pair, callPage, lines, { canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (tavern === 'tavern-recovery') {
      const { problems, code } = await openTogether(pair, { ping, jitter }, lines, false);
      const late = {
        open: () => side.openPartner(side.heroClass),
        opening: { role: 'guest', tag: PARTY_TAGS[2], colour: PARTY_PICKS[2], extra: 0, ping, jitter },
      };
      problems.push(...await tavernRecovery(pair, callPage, lines, { code, late, canary }));
      return { text: lines.join('\n'), problems };
    }
    if (swarm) {
      const { problems } = await openTogether(pair, { ping, jitter }, lines, false);
      await callPage(pair.host, 'coopStart');
      await pair.until((host, guest) => host.mode === 'run' && guest.mode === 'run', START_FRAMES,
        'the swarm pair never entered the run');
      try {
        const fight = swarm === 'outline-battle' ? partnerInBattle : swarmTogether;
        problems.push(...await fight(pair, lines, { experimental: side.isRepo, canary, pictures }));
      } finally {
        await Promise.all(pair.pages.map((page) => callPage(page, 'coopSwarmRestore')));
      }
      return { text: lines.join('\n'), problems };
    }
    // The hidden-host canary needs the ordinary startup to reach an unheld countdown, and hero-fire's a countdown no
    // wave has come in yet.
    const startCanary = canary && !hiddenHost && !scenarios?.includes('hero-fire') && !scenarios?.includes('marks')
      && !scenarios?.includes('colossus') && !scenarios?.includes('stumble') && !scenarios?.includes('limp')
      && !scenarios?.includes('turnabout') && !scenarios?.includes('crossbow');
    // The slow-join check permits reaching the fighting phase. This check needs the original countdown.
    const start = hiddenHost ? await openTogether(pair, { ping, jitter }, lines, false)
      : await startTogether(pair, { ping, jitter }, lines, startCanary);
    if (hiddenHost) {
      await pair.host.bringToFront();
      await callPage(pair.host, 'coopStart');
      await pair.until((host, guest) => host.mode === 'run' && guest.mode === 'run'
        && host.phase === 'countdown' && !host.held, START_FRAMES, 'no shared unheld countdown before hiding');
    } else {
      const casting = start.free ? 'free casting' : 'a run\'s costs and cooldowns';
      lines.push(`the guest practising in its lobby as the host started; in the run: ${casting}`);
    }
    const problems = [...start.problems];
    if (startCanary) {
      const caught = problems.some((problem) => problem.includes(SLOW_GUEST_CANARY));
      lines.push(`canary: the host told no guest readies ${caught ? 'caught' : 'went unseen'}`);
      if (!caught) problems.push('coop: the canary\'s wave without the guest went unseen');
      else problems.splice(0, problems.length, ...problems.filter((p) => !p.includes(SLOW_GUEST_CANARY)));
      const hidden = problems.some((problem) => problem.includes(JOIN_CANARY));
      lines.push(`canary: the guest's joining bar hidden ${hidden ? 'caught' : 'went unseen'}`);
      if (!hidden) problems.push('coop: the canary\'s hidden joining bar went unseen');
      else problems.splice(0, problems.length, ...problems.filter((p) => !p.includes(JOIN_CANARY)));
    }
    if (scenarios?.length === 1 && scenarios[0] === 'hero-fire') {
      // (friendly fire between the heroes, in the run's countdown: node/coopHeroFire.mjs)
      problems.push(...await heroesStrikeEachOther(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'colossus') {
      // (the guest's Colossus Form on both screens, in the run's countdown: node/coopColossus.mjs)
      problems.push(...await colossusOnBothScreens(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'limp') {
      // (a foe the guest shoots in the leg and the shoulder, in the run's countdown: node/coopLimp.mjs)
      problems.push(...await limpOnBothScreens(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'stumble') {
      // (a foe the guest's Maul sends off its balance, in the run's countdown: node/coopStumble.mjs)
      problems.push(...await stumbleOnBothScreens(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'turnabout') {
      // (a foe the guest seizes and turns, in the run's countdown: node/coopTurnabout.mjs)
      problems.push(...await turnaboutOnBothScreens(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'crossbow') {
      // (the crossbow's own skills on both screens, in the run's countdown: node/coopCrossbow.mjs)
      problems.push(...await crossbowOnBothScreens(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'marks') {
      // (a skill's mark on both screens, in the run's countdown: node/coopMarks.mjs)
      problems.push(...await marksOnBothScreens(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'choir') {
      // (the Cantor's ring and stones, in the crypt: node/coopChoir.mjs)
      problems.push(...await choirTogether(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (hiddenHost) {
      const parkedAt = await callPage(pair.host, 'coopLinkTime');
      const { started, spawned, unchanged, moving } = await callPage(pair.host, 'coopHiddenHost', { canary });
      const progressed = started && spawned;
      if (canary) {
        const caught = !started && !spawned && unchanged;
        lines.push(`canary: an absent worker leaves the parked host at its countdown ${caught ? 'caught' : 'unseen'}`);
        if (!caught) problems.push('hidden-host: the wave progressed with both tick sources held');
      } else if (!progressed) {
        problems.push('hidden-host: the wave failed to start and spawn on worker ticks');
      } else {
        const { checkHiddenReports } = await import('./coopHiddenReports.mjs');
        const reports = [];
        // The wire clock is parked while the host runs on worker ticks. Exclude ordinary frames after it returns.
        pair.onSent = (from, sent) => {
          if (from === 0) reports.push(...sent.filter(message => message.at === parkedAt));
        };
        try {
          const fighting = (_own, guest) => guest.phase === 'fighting';
          const [own] = await pair.until(fighting, 90, 'the guest never received the wave start');
          problems.push(...checkHiddenReports(reports, own.slot, moving, lines));
        } finally {
          pair.onSent = null;
        }
        let first;
        let moved = false;
        for (let frames = 0; frames < 120 && !moved; frames += 6) {
          const [host, guest] = await pair.turn(6);
          if (!host.out || guest.out || guest.phase !== 'fighting') break;
          const now = await callPage(pair.guest, 'coopChase', { id: moving });
          if (!now) continue;
          first ??= now;
          moved = Math.hypot(now.x - first.x, now.z - first.z) > 0.15;
        }
        if (!moved) problems.push('hidden-host: the guest did not see the chase after host death');
        else lines.push('worker ticks carried the host through bleed-out, the same foe moved on both games');
      }
      return { text: lines.join('\n'), problems };
    }
    if (banks) {
      // (the choice after a wave, every player banking: node/coopBanks.mjs)
      const banking = { tags: PARTY_TAGS.slice(0, party), canary, pictures };
      problems.push(...await everyoneBanks(pair, callPage, lines, banking));
      return { text: lines.join('\n'), problems };
    }
    if (gearBetween) {
      // (gear traded and picked off the floor between waves: node/coopGearBetween.mjs)
      problems.push(...await gearBetweenTogether(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (raised) {
      // (a hero down between waves holds the next wave: node/coopRaised.mjs)
      problems.push(...await raisedBetweenWaves(pair, callPage, lines, { canary }));
      return { text: lines.join('\n'), problems };
    }
    if (waveDown) {
      // (a hero down as the wave is won gets up while his clock runs: node/coopWaveDown.mjs)
      problems.push(...await downAsTheWaveEnds(pair, callPage, lines, { canary, pictures }));
      return { text: lines.join('\n'), problems };
    }
    if (helpers) {
      // (two raising one faster, and a hero raising the partner he pointed at: node/coopHelpers.mjs)
      const shots = { canary, pictures, side: side.sha ? side.sha.slice(0, 9) : 'this' };
      problems.push(...await helpersRaise(pair, callPage, lines, shots));
      return { text: lines.join('\n'), problems };
    }
    if (restore) {
      // (Continue makes every hero whole on his own game: node/coopRestore.mjs)
      const restoring = { tags: PARTY_TAGS.slice(0, party), canary };
      problems.push(...await everyoneRestored(pair, callPage, lines, restoring));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'ends') {
      const late = {
        tag: PARTY_TAGS[2],
        open: () => side.openPartner(side.heroClass),
        opening: { role: 'guest', tag: PARTY_TAGS[2], colour: PARTY_PICKS[2], extra: 0, ping, jitter },
      };
      const ends = { tags: PARTY_TAGS.slice(0, 2), canary, pictures, late };
      problems.push(...await runsEnds(pair, callPage, lines, ends));
      return { text: lines.join('\n'), problems };
    }
    if (scenarios?.length === 1 && scenarios[0] === 'watch-join') {
      // (a third player joining the run under way and watching it: node/coopWatchJoin.mjs)
      const late = {
        tag: PARTY_TAGS[2],
        open: () => side.openPartner(side.heroClass),
        opening: { role: 'guest', tag: PARTY_TAGS[2], colour: PARTY_PICKS[2], extra: 0, ping, jitter },
      };
      const watch = { tags: PARTY_TAGS.slice(0, 2), canary, pictures, late };
      problems.push(...await joinsToWatch(pair, callPage, lines, watch));
      return { text: lines.join('\n'), problems };
    }
    const hz = options.hz ?? 60, step = hz === 60 ? frameMs : 1000 / hz;
    if (options.relay) {
      const { openLink } = await import('./coopLink.mjs');
      pair.socket = socket = await openLink(pair.pages, callPage);
      lines.push(`local WebSocket relay, ${ping} ms RTT per player, jitter ${jitter} ms per leg, ${hz} Hz`);
    }
    const extra = ['response', 'reactions', 'pressure', ...crowds];
    for (const name of scenarios ?? Object.keys(about).filter(key => !extra.includes(key))) {
      if (!about[name]) throw labError(`coop: no scenario ${name} (there are ${Object.keys(about).join(', ')})`);
      const unplayable = await callPage(guest, 'coopUnplayable', { name });
      if (unplayable && scenarios) throw labError(`coop: ${name}: ${unplayable} (--class picks a hero that has)`);
      if (unplayable) {
        lines.push(`${name}: not played (${unplayable})`);
        continue;
      }
      const threads = options.threads;
      await Promise.all(pair.pages.map((page) => callPage(page, 'coopScenario', { name, canary, threads })));
      // (the canary of `afk`: the guest's state never says it's away, which the host's screen must miss)
      if (canary && name === 'afk') await callPage(guest, 'coopAfkQuiet', { quiet: true });
      const { frames, pictures: at } = await callPage(side.page, 'coopScenarioFrames', { name });
      // (the games' own hitches read on a link of no jitter: node/coopHitches.mjs)
      pair.steady(name === 'hitches');
      if (extra.includes(name) || (name === 'walk' && (socket || scenarios?.includes('response')))) {
        const film = options.film && (name === 'reactions' || (socket && name === 'walk'));
        const draw = on => Promise.all(pair.pages.map(page => callPage(page, 'coopDrawing',
          { on, film, relay: !!socket, frame: on ? step : frameMs, hz })));
        await draw(true);
        try {
          const total = settle + Math.ceil(frames * hz / 60);
          if (crowds.includes(name)) lines.push(await runCrowd(pair, guest, name, total, threads ? total - settle : 0));
          else await pair.run(total, name);
        } finally { await draw(false); }
        if (film) {
          const moments = [];
          for (const [page, label] of [[side.page, guestClass], [guest, side.heroClass]]) {
            const captures = await callPage(page, 'coopResponsesFilm');
            const tiles = captures.map(frame => ({ png: `data:image/jpeg;base64,${frame}` }));
            moments.push({ label, tiles });
          }
          const filePrefix = side.name === 'this tree' ? '' : 'main-';
          const both = socket && scenarios.includes('walk') && name === 'reactions';
          lines.push(filmWritten([[{ filePrefix }, { moments }]], both ? join(PICTURES, name) : PICTURES, 30));
        }
      } else if (pictures && at.length) {
        const files = await pair.runPicturing(settle + frames, name, at.map((frame) => settle + frame));
        lines.push(`${name}: pictured ${files.length} screens in ${PICTURES}`);
      } else await pair.run(settle + frames, name);
      pair.steady(false);
      const samplesOf = (page) => callPage(page, 'coopSamples');
      const [hostSamples, guestSamples] = await Promise.all([side.page, guest].map(samplesOf));
      if (socket && name === 'walk') {
        const frames = samples => samples.map(({ motion, roots }) => ({ motion, roots }));
        const walk = { hz, host: frames(hostSamples), guest: frames(guestSamples) };
        const file = join(PICTURES, `${side.name === 'this tree' ? '' : 'main-'}walk-${hz}.json`);
        mkdirSync(PICTURES, { recursive: true });
        writeFileSync(file, JSON.stringify(walk));
        lines.push(`received walk reports for replay in ${file}`);
      }
      if (name === 'reactions' && ![hostSamples, guestSamples].some(samples =>
        samples.some(s => s.acts.self.landed.includes('blink')))) {
        throw labError('reactions needs a mage to blink');
      }
      const judged = judgeScenario({ name, about: about[name], host: hostSamples, guest: guestSamples, frameMs: step });
      lines.push(...judged.lines);
      // (a scenario's own canary, which must be caught: the belt's skulls, the Stag's stakes)
      if (canary && name === 'belt') problems.push(...beltCanary(judged.problems, lines));
      else if (canary && name === 'stag') problems.push(...stagCanaryLines(judged.problems, lines));
      else if (canary && name === 'moonfall') problems.push(...lunaCanaryLines(judged.problems, lines));
      else if (canary && name === 'down-touch') problems.push(...touchReviveCanaryLines(judged.problems, lines));
      else if (canary && name === 'hitches') problems.push(...hitchesCanaryLines(judged.problems, lines));
      else if (canary && name === 'slow') problems.push(...slowCanaryLines(judged.problems, lines));
      else problems.push(...judged.problems);
      if (canary && name === 'afk') {
        await callPage(guest, 'coopAfkQuiet', { quiet: false });
        const missed = problems.some((problem) => problem.includes(AFK_CANARY));
        lines.push(`canary: the guest never saying it's away ${missed ? 'caught' : 'went unseen'}`);
        if (!missed) problems.push('coop: the canary\'s silent away went unseen');
        else problems.splice(0, problems.length, ...problems.filter((problem) => !problem.includes(AFK_CANARY)));
      }
    }
    if (socket) {
      lines.push(socket.summary());
      if (scenarios?.includes('walk')) {
        await Promise.all(pair.pages.map(page => callPage(page, 'coopScenario', { name: 'walk' })));
        const draw = on => Promise.all(pair.pages.map(page => callPage(page, 'coopDrawing',
          { on, relay: true, frame: frameMs })));
        await draw(true);
        try {
          console.error('relay: timing the receiving worker through the first drawn frame');
          for (const rate of [60, 144]) lines.push(...await socket.delivery(pair.inboxes, rate));
          await pair.resync();
          console.error('relay: live walk complete, checking the return to the lobby');
        } finally {
          await draw(false);
        }
      }
      await socket.close();
      socket = pair.socket = undefined;
    }
    problems.push(...await backToLobby(pair, lines, canary, pictures));
    lines.push(...await heroCostLines(pair));
    return { text: lines.join('\n'), problems };
  } finally {
    if (socket) await socket.close();
    await side.closePartner();
  }
}
