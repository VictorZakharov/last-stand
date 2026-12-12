// The war table's card (#995): the village's card (ui/villageCard.ts `#vcard`) on the portal's page, as the ghost's is,
// a mode picked first along its top (from play: "lets steer towards different game modes, timed, where you can see
// record, playing with friends of course"; the modes #981's, data/trials.ts): Survival and the Gauntlet, each its
// tile with its best time, the battleground and how it goes on one side and the save slot's best times on the other,
// a line saying who's on the clock; the Challenges (#981's list, data/challenges.ts: "Add all those gamodes, or most,
// add leaderboards as well for each one"), a chip each with its best, the one picked's own board beside them; or a Custom Battle, the training grounds' field and rules on one side and the
// battle's host on the other: how many foes (a step of
// `WAR_TABLE.foes`), how mighty (`might`: their life and their blows), how often a champion comes, the wave's boss or
// none, and which of the battleground's foes come (each a chip, at least one). A line under both says what the battle
// comes to, and Begin the Battle starts it (the training grounds' start, `#btn-start`, the knobs riding its options:
// game/warTable.ts). The host sets it up; a co-op guest's card shows the host's, and picks nothing. From the issue:
// "Add Custom Game Mode With Customizable Waves"; from play, "Make sure menus look amazing, and well thought out".
import { G } from '../state';
import { BIOMES, bossOfWave, type BiomeId } from '../data/biomes';
import { ENEMIES, FOE_ENTRIES, type EnemyId } from '../data/enemies';
import { customGroups, foesAbout, rosterOf, usualKnobs, waveTerms, WAR_TABLE, type KnobStep, type MightStep } from '../data/warTable';
import { partyScale } from '../data/balance';
import { chooseWarTable, setWarChallenge, setWarKnobs, setWarMode, warChallenge, warKnobs, warMode, type WarMode } from '../game/warTable';
import { CHALLENGES, CHALLENGE_IDS, isChallenge, type ChallengeId } from '../data/challenges';
import { boardOf } from '../game/trials';
import { TRIAL, TRIALS, trialClock, type BoardId, type TrialId } from '../data/trials';
import { villageUse } from '../game/villageUses';
import { isGuest } from '../net/role';
import { session } from '../net/session';
import { sfx } from '../core/audio';
import { lobbyChoiceChanged, onLobbyRender, openPanels, selectedTrainingOpts, selectedWave, selectTraining } from './menus';
import { showVillageCard, villageCardOf } from './villageCard';
import type { WaveKnobs } from '../types';
import { CHALLENGE_ICONS, MODE_ICONS } from './warTableIcons';
// (the challenges' reward from Hollis, under the board: ui/warReward.ts writes it as the lobby renders)
import './warReward';

declare module '../data/village' {
  interface VillageUses { warTable: true }
}

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

// (used, the table's battle is the lobby's: the training grounds' run with the table's knobs, the host's told the room)
villageUse('warTable', {
  use(o) {
    if (!isGuest()) {
      chooseWarTable(true);
      selectTraining(true);
    }
    openPanels(null);
    showVillageCard(o);
    if (!isGuest()) lobbyChoiceChanged();
  },
  shows: (o) => villageCardOf() === o,
});

/** Whether the war table's card is the one up. */
const shown = (): boolean => villageCardOf()?.use === 'warTable';

/** The knobs the card shows: the host's (a guest's, off the room), the wave as a run fights it where the host holds
 *  no battle of the table's. */
function knobsShown(): WaveKnobs {
  if (!isGuest()) return warKnobs();
  return (session.training ? selectedTrainingOpts().knobs : undefined) ?? usualKnobs();
}

/** The host changed a knob: kept, the lobby drawn and the room told. */
function change(k: WaveKnobs): void {
  if (isGuest()) return;
  sfx.click();
  setWarKnobs(k);
  lobbyChoiceChanged();
}

/** The mode the card shows: the host's (a guest's, off the room: a timed mode's, or a custom battle where the host
 *  holds knobs). */
function modeShown(): WarMode {
  if (!isGuest()) return warMode();
  const o = session.training ? selectedTrainingOpts() : null;
  return o?.challenge ? 'challenge' : o?.trial ?? (o?.knobs ? 'custom' : 'survival');
}

/** The challenge the card shows: the host's (a guest's, off the room). */
function challengeShown(): ChallengeId {
  if (!isGuest()) return warChallenge();
  const c = session.training ? selectedTrainingOpts().challenge : undefined;
  return isChallenge(c) ? c : warChallenge();
}

/** The board a mode's time goes on: a timed mode's own, or the challenge's. */
const boardShown = (mode: Exclude<WarMode, 'custom'>, c: ChallengeId): BoardId => (mode === 'challenge' ? c : mode);

/** Every control of the card wired once: the modes, the steppers, the champions' and the boss's rows. */
function wire(): void {
  $('#war-modes').querySelectorAll<HTMLButtonElement>('.war-mode').forEach((b) => {
    $('.wm-icon', b).innerHTML = MODE_ICONS[b.dataset.m as WarMode];
    b.onclick = () => {
      const m = b.dataset.m as WarMode;
      if (isGuest() || m === warMode()) return;
      sfx.click();
      setWarMode(m);
      lobbyChoiceChanged();
    };
  });
  wireChallenges();
  for (const [id, key, list] of [['war-foes', 'foes', WAR_TABLE.foes], ['war-might', 'might', WAR_TABLE.might]] as const) {
    $(`#${id}`).querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      b.onclick = () => {
        const k = warKnobs();
        const to = Math.min(Math.max(k[key] + Number(b.dataset.d), 0), list.length - 1);
        if (to !== k[key]) change({ ...k, [key]: to });
      };
    });
  }
  $('#war-champions').querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    b.onclick = () => change({ ...warKnobs(), champions: Number(b.dataset.v) });
  });
  $('#war-boss').querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    b.onclick = () => change({ ...warKnobs(), boss: b.dataset.v === '1' });
  });
}

/** A stepper's value: its step's name, and what it multiplies, small. */
function drawStep(id: string, html: string, at: number, last: number): void {
  const box = $(`#${id}`), val = $('.wv-val', box);
  if (val.innerHTML !== html) val.innerHTML = html;
  const guest = isGuest();
  box.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    const dis = guest || (Number(b.dataset.d) < 0 ? at <= 0 : at >= last);
    if (b.disabled !== dis) b.disabled = dis;
  });
}

/** A segmented row's buttons marked: the chosen one lit, all of them dead for a guest. */
function mark(row: HTMLElement, chosen: string): void {
  row.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    const on = b.dataset.v === chosen;
    if (b.classList.contains('active') !== on) b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
    if (b.disabled !== isGuest()) b.disabled = isGuest();
  });
}

/** `n` as the card writes a multiplier: ×2, ×1.5. */
const times = (n: number): string => `×${Number(n.toFixed(2))}`;

/** the battleground whose foes the roster's chips are */
let rosterFor: BiomeId | null = null;

/** The roster's chips, one for each of the battleground's foes (its name over its part in a wave), lit while it comes:
 *  made afresh for another battleground, marked otherwise. The last lit one can't be put out. */
function drawRoster(biome: BiomeId, kinds: readonly EnemyId[] | null): void {
  const box = $('#war-roster');
  const roster = rosterOf(biome);
  if (rosterFor !== biome) {
    rosterFor = biome;
    box.innerHTML = '';
    for (const id of roster) {
      const chip = document.createElement('button');
      chip.className = 'war-kind';
      chip.dataset.k = id;
      const name = document.createElement('span');
      name.className = 'wk-name';
      name.textContent = ENEMIES[id].name;
      const role = document.createElement('span');
      role.className = 'wk-role';
      role.textContent = FOE_ENTRIES[id].note?.role ?? '';
      chip.append(name, role);
      chip.onclick = () => {
        const k = warKnobs(), all = rosterOf(G.arena.biome);
        const now = k.kinds?.filter((x) => all.includes(x)) ?? all;
        const next = now.includes(id) ? now.filter((x) => x !== id) : all.filter((x) => x === id || now.includes(x));
        if (!next.length) return;
        change({ ...k, kinds: next.length === all.length ? null : next });
      };
      box.append(chip);
    }
  }
  const on = kinds?.filter((x) => roster.includes(x)) ?? roster;
  const lit = on.length ? on : roster;
  box.querySelectorAll<HTMLButtonElement>('.war-kind').forEach((chip) => {
    const isOn = lit.includes(chip.dataset.k as EnemyId);
    if (chip.classList.contains('on') !== isOn) chip.classList.toggle('on', isOn);
    chip.setAttribute('aria-pressed', String(isOn));
    chip.title = isOn ? (lit.length === 1 ? 'The last foe left: one kind must come' : 'Comes in this battle: click to leave it out')
      : 'Left out: click to bring it';
    const dis = isGuest() || (isOn && lit.length === 1);
    if (chip.disabled !== dis) chip.disabled = dis;
  });
}

/** `el`'s words set where they differ. */
const say = (el: Element, words: string): void => { if (el.textContent !== words) el.textContent = words; };

/** The challenges' chips, one each (its name, its line and the slot's best clear on the battleground), made once. */
function wireChallenges(): void {
  const box = $('#war-chals');
  box.replaceChildren(...CHALLENGE_IDS.map((id) => {
    const chip = document.createElement('button');
    chip.className = 'war-chal';
    chip.dataset.c = id;
    chip.setAttribute('role', 'radio');
    const part = (cls: string, words: string): HTMLSpanElement => Object.assign(document.createElement('span'), { className: cls, textContent: words });
    const icon = part('wc-icon', '');
    icon.innerHTML = CHALLENGE_ICONS[id];
    const text = part('wc-text', '');
    text.append(part('wc-name', CHALLENGES[id].name), part('wc-line', CHALLENGES[id].line), part('wc-best', ''));
    chip.append(icon, text);
    chip.onclick = () => {
      if (isGuest() || id === warChallenge()) return;
      sfx.click();
      setWarChallenge(id);
      lobbyChoiceChanged();
    };
    return chip;
  }));
}

/** The challenges' chips marked: the one held lit, each with the slot's best clear on the battleground. */
function drawChallenges(held: ChallengeId, biome: BiomeId): void {
  $('#war-chals').querySelectorAll<HTMLButtonElement>('.war-chal').forEach((chip) => {
    const id = chip.dataset.c as ChallengeId, on = id === held, best = boardOf(id, biome)[0];
    say($('.wc-best', chip), best ? `Best ${trialClock(best.t)}` : 'Not yet cleared');
    if (chip.classList.contains('on') !== on) chip.classList.toggle('on', on);
    if (chip.classList.contains('done') !== !!best) chip.classList.toggle('done', !!best);
    chip.setAttribute('aria-checked', String(on));
    if (chip.disabled !== isGuest()) chip.disabled = isGuest();
  });
}

/** The mode tiles: each timed mode's name, line and the slot's best on the battleground, the challenges' how many
 *  cleared there, the one held lit. */
function drawModes(mode: WarMode, biome: BiomeId): void {
  $('#war-modes').querySelectorAll<HTMLButtonElement>('.war-mode').forEach((b) => {
    const m = b.dataset.m as WarMode, on = m === mode;
    if (m === 'challenge') {
      const cleared = CHALLENGE_IDS.filter((id) => boardOf(id, biome).length).length;
      say($('.wm-best', b), `${cleared} of ${CHALLENGE_IDS.length} cleared`);
    } else if (m !== 'custom') {
      const def = TRIALS[m], best = boardOf(m, biome)[0];
      say($('.wm-name', b), def.name);
      say($('.wm-line', b), def.line);
      say($('.wm-best', b), best ? `Best ${trialClock(best.t)}` : 'No time yet');
    }
    if (b.classList.contains('on') !== on) b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
    if (b.disabled !== isGuest()) b.disabled = isGuest();
  });
}

/** A timed mode's side: how it goes, a line each (a challenge's own first, then the gauntlet's), and the save slot's
 *  best times on the battleground (a challenge's on its own board). */
function drawTrial(mode: Exclude<WarMode, 'custom'>, held: ChallengeId, biome: BiomeId): void {
  const trial: TrialId = mode === 'challenge' ? 'gauntlet' : mode;
  const def = TRIALS[trial], board = boardShown(mode, held);
  const how = mode === 'challenge' ? [...CHALLENGES[held].how, ...def.how] : def.how;
  const lines = $('#war-lines');
  const said = how.join('\n');
  if (lines.dataset.said !== said) {
    lines.dataset.said = said;
    lines.replaceChildren(...how.map((line) => Object.assign(document.createElement('div'), { className: 'wh-line', textContent: line })));
  }
  say($('#war-board-head'), `${def.board} · ${BIOMES[biome].title}`);
  const rows = boardOf(board, biome);
  const key = board + JSON.stringify(rows.map((r) => [r.t, r.at, r.hero]));
  const box = $('#war-rows');
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  const part = (cls: string, words: string): HTMLSpanElement => Object.assign(document.createElement('span'), { className: cls, textContent: words });
  const open = Array.from({ length: Math.max(0, TRIAL.kept - rows.length) }, (_, j) => {
    const i = rows.length + j, row = document.createElement('div');
    row.className = `wb-row open r${i + 1}`;
    row.append(part('wb-rank', String(i + 1)), part('wb-time', '–:––'),
      part('wb-who', i === 0 ? 'Set the first time on this board' : 'An open place'), part('wb-when', ''));
    return row;
  });
  box.replaceChildren(...rows.map((r, i) => {
    const row = document.createElement('div');
    row.className = `wb-row r${i + 1}${i === 0 ? ' first' : ''}`;
    const reached = trial === 'survival' ? `level ${r.reached}` : `${TRIAL.gauntlet.waves} waves`;
    const who = r.with.length ? `${r.hero} with ${r.with.join(' & ')}` : r.hero;
    const when = r.at ? new Date(r.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    row.append(part('wb-rank', String(i + 1)), part('wb-time', trialClock(r.t)),
      part('wb-who', who), part('wb-when', [reached, when].filter(Boolean).join(' · ')));
    return row;
  }), ...open);
}

/** The left side's banner over a timed mode: its mark, its name and line (a challenge's own), and three figures: the
 *  save slot's best on the battleground, what it takes to win, and how much of its board (or of the challenges) is
 *  held. */
function drawFeature(mode: Exclude<WarMode, 'custom'>, held: ChallengeId, biome: BiomeId): void {
  const chal = mode === 'challenge' ? CHALLENGES[held] : null;
  const def = TRIALS[mode === 'challenge' ? 'gauntlet' : mode];
  const icon = $('#wf-icon'), mark = chal ? CHALLENGE_ICONS[held] : MODE_ICONS[mode];
  if (icon.dataset.mark !== (chal ? held : mode)) {
    icon.dataset.mark = chal ? held : mode;
    icon.innerHTML = mark;
  }
  say($('#wf-kicker'), chal ? 'Challenge' : 'Timed trial');
  say($('#wf-name'), chal?.name ?? def.name);
  say($('#wf-line'), chal?.line ?? def.line);
  const rows = boardOf(boardShown(mode, held), biome);
  say($('#ws-best'), rows[0] ? trialClock(rows[0].t) : '–:––');
  say($('#ws-goal'), mode === 'survival' ? 'Outlast' : `${TRIAL.gauntlet.waves} waves`);
  say($('#ws-goal-label'), mode === 'survival' ? `Harder every ${TRIAL.survival.every} s` : 'To clear');
  if (mode === 'challenge') {
    const cleared = CHALLENGE_IDS.filter((id) => boardOf(id, biome).length).length;
    say($('#ws-third'), `${cleared} / ${CHALLENGE_IDS.length}`);
    say($('#ws-third-label'), 'Challenges cleared');
  } else {
    say($('#ws-third'), `${rows.length} / ${TRIAL.kept}`);
    say($('#ws-third-label'), 'Places held');
  }
}

/** Who a timed mode puts on the clock: the hero alone, or his party together. */
function partyLine(): string {
  if (isGuest()) return 'The host picks the mode and begins it. Your time is kept too.';
  const partners = G.players.filter((p) => !p.local).map((p) => p.tag || 'a partner');
  if (!partners.length) return 'You alone on the clock. Bring friends through Co-op and race it together.';
  return `You and ${partners.join(' & ')}, together on the clock. Every hero's time is kept.`;
}

/** The card's war table rows drawn as the lobby's choice stands (the host's, or the room's for a guest). */
function renderWarTable(): void {
  if (!shown()) return;
  const guest = isGuest(), k = knobsShown(), t = waveTerms(k);
  const biome = (guest ? session.biome : null) ?? G.arena.biome;
  const mode = modeShown(), trial = mode !== 'custom';
  drawModes(mode, biome);
  const card = $('#vcard');
  card.querySelectorAll<HTMLElement>('.war-trial').forEach((e) => e.classList.toggle('hidden', !trial));
  card.querySelectorAll<HTMLElement>('.war-custom, .vc-wave').forEach((e) => e.classList.toggle('hidden', trial));
  card.querySelectorAll<HTMLElement>('.war-challenge').forEach((e) => e.classList.toggle('hidden', mode !== 'challenge'));
  card.dataset.mode = mode;
  if (mode !== 'custom') {
    const held = challengeShown();
    if (mode === 'challenge') drawChallenges(held, biome);
    drawFeature(mode, held, biome);
    drawTrial(mode, held, biome);
    say($('#war-sum'), partyLine());
    return;
  }
  const wave = guest ? session.wave : selectedWave();
  const foes: KnobStep = WAR_TABLE.foes[Math.min(k.foes, WAR_TABLE.foes.length - 1)];
  const might: MightStep = WAR_TABLE.might[Math.min(k.might, WAR_TABLE.might.length - 1)];
  drawStep('war-foes', `${foes.name} <small>${times(foes.mult)}</small>`, k.foes, WAR_TABLE.foes.length - 1);
  drawStep('war-might', might.life === 1 ? might.name : `${might.name} <small>${times(might.life)}</small>`, k.might,
    WAR_TABLE.might.length - 1);
  mark($('#war-champions'), String(Math.min(k.champions, WAR_TABLE.champions.length - 1)));
  // (a boss wave names its boss, to keep or send away; another wave has none to choose)
  const boss = bossOfWave(biome, wave);
  const bossRow = $('#war-boss');
  bossRow.classList.toggle('hidden', !boss);
  if (boss) {
    const name = $<HTMLButtonElement>('button[data-v="1"]', bossRow);
    if (name.textContent !== boss.short) name.textContent = boss.short;
    mark(bossRow, k.boss ? '1' : '0');
  }
  const none = $('.war-noboss');
  none.classList.toggle('hidden', !!boss);
  const noneSays = `None on wave ${wave}`;
  if (none.textContent !== noneSays) none.textContent = noneSays;
  drawRoster(biome, t.kinds);
  $('#war-sum').textContent = summary(biome, wave, k, !!boss && t.boss ? boss.short : null);
}

/** What the battle comes to, in a line: about how many foes, in how many groups, led by its boss; whether their
 *  might's blows land; and what it stakes. A guest's while the host holds another choice says so. */
function summary(biome: BiomeId, wave: number, k: WaveKnobs, boss: string | null): string {
  if (isGuest() && !(session.training && selectedTrainingOpts().knobs)) return 'The host sets up the battle at the war table.';
  const party = partyScale(Math.max(1, G.players.length)).foes;
  const foes = Math.round(foesAbout(biome, wave, k) * party);
  const groups = customGroups(wave, waveTerms(k).foes);
  const led = boss ? `, led by ${boss}` : '';
  const harmless = !selectedTrainingOpts().harm && k.might !== WAR_TABLE.usual.might ? ' Their blows land only with Foe damage on.' : '';
  return `About ${foes} foes in ${groups} ${groups === 1 ? 'group' : 'groups'}${led}.${harmless} No loot, score or progress.`;
}

onLobbyRender(renderWarTable);

let wired = false;
/** The card shown for the war table (ui/villageCard.ts): its controls wired the first time, its rows drawn afresh. */
export function showWarTable(): void {
  if (!wired) { wired = true; wire(); }
  rosterFor = null;
  renderWarTable();
}
