// Plan a battle on the relief in the Homestead. Both banners pick a battleground.
// The left badge opens rules or challenges, the right opens records and rewards.
// Custom Battle uses the portal's wave controls. The host sets the party's choices.
import { G } from '../state';
import { BIOMES, bossOfWave, type BiomeId } from '../data/biomes';
import { ENEMIES, FOE_ENTRIES, type EnemyId } from '../data/enemies';
import { customGroups, foesAbout, rosterOf, waveTerms, WAR_TABLE, type KnobStep, type MightStep } from '../data/warTable';
import { partyScale } from '../data/balance';
import { chooseWarTable, setWarChallenge, setWarKnobs, setWarMode, warChallenge, warKnobs, warMode, type WarMode } from '../game/warTable';
import { CHALLENGES, CHALLENGE_IDS, type ChallengeId } from '../data/challenges';
import { boardOf } from '../game/trials';
import { TRIAL, TRIALS, WAVE_CHANGES, recordClock, type BoardId, type TrialId } from '../data/trials';
import { villageUse } from '../game/villageUses';
import { isGuest, isHost } from '../net/role';
import { sfx } from '../core/audio';
import { lobbyChoiceChanged, onLobbyRender, openPanels, selectedTrainingOpts, selectedWave, selectTraining } from './menus';
import { showVillageCard, villageCardOf } from './villageCard';
import type { WaveKnobs } from '../types';
import { CHALLENGE_ICONS, MODE_ICONS, RULE_ICONS, TABLE_BIOMES } from './warTableIcons';
import { fieldCrest, LAURELS } from './warTableArt';
import { switchWarTab } from './warTableMotion';
import { animateEmblem } from './warTableEmblems';
import { bindBadges, resetBadges } from './warTableBadges';
import { elementAt } from './kit/forward';
import { pressDragged } from './kit/scroll';
// (the challenges' reward from Hollis, under the board: ui/warReward.ts writes it as the lobby renders)
import './warReward';

declare module '../data/village' {
  interface VillageUses { warTable: true }
}

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

// (used, the table's battle is the lobby's: the training grounds' run with the table's knobs, the host's told the room)
villageUse('warTable', {
  use(o) {
    setWarChallenge(null);
    // (come to from the Sunscour, which has no banner on its map: the first that has)
    if (!TABLE_BIOMES.some((id) => id === G.arena.biome)) G.arena.setBiome(TABLE_BIOMES[0]);
    chooseWarTable(true);
    selectTraining(true);
    openPanels(null);
    showVillageCard(o);
    lobbyChoiceChanged();
  },
  shows: (o) => villageCardOf() === o,
});

/** Whether the war table's card is the one up. */
const shown = (): boolean => villageCardOf()?.use === 'warTable';

function change(k: WaveKnobs): void {
  sfx.click();
  setWarKnobs(k);
  lobbyChoiceChanged();
}

/** The board a mode's time goes on: a timed mode's own, or the challenge's. */
const boardShown = (mode: Exclude<WarMode, 'custom'>, c: ChallengeId | null): BoardId | null => (mode === 'challenge' ? c : mode);

/** Every control of the card wired once: the modes, the steppers, the champions' and the boss's rows. */
function wire(): void {
  $('#war-laurels').innerHTML = LAURELS;
  bindBadges();
  $('#war-rules-title').querySelectorAll('button').forEach(button => {
    button.onclick = () => {
      sfx.click();
      showChanges(button.id === 'war-changes');
      renderWarTable();
    };
  });
  for (const [id, art] of Object.entries(RULE_ICONS)) {
    const label = $('#' + id).previousElementSibling!;
    const icon = document.createElement('span');
    icon.className = 'war-rule-icon';
    icon.innerHTML = art;
    label.before(icon);
  }
  const spin = animateEmblem($('#war-reward'), $('.wr-icon'), 'spin');
  const pan = animateEmblem($('#war-feature'), $('#wf-icon'), 'pan');
  // A touch press can be consumed before it reaches the panel. Use the completed tap
  // on the canvas, ignoring a drag to scroll the rules.
  window.addEventListener('click', (e) => {
    if (!e.isTrusted || e.pointerType !== 'touch' || !shown() || pressDragged()) return;
    const target = elementAt(e.clientX, e.clientY);
    if (target?.closest('#war-reward')) spin();
    if (target?.closest('#war-feature')) pan();
  }, true);
  $('#war-modes').querySelectorAll<HTMLButtonElement>('.war-mode').forEach((b) => {
    $('.wm-icon', b).innerHTML = MODE_ICONS[b.dataset.m as WarMode];
    b.onpointerenter = e => b.classList.toggle('lit', e.pointerType === 'mouse' && !b.disabled);
    b.onpointerleave = () => b.classList.remove('lit');
    b.onclick = () => {
      const m = b.dataset.m as WarMode;
      if (m === warMode()) return;
      sfx.click();
      resetBadges();
      showChanges(false);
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
  box.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    const dis = Number(b.dataset.d) < 0 ? at <= 0 : at >= last;
    if (b.disabled !== dis) b.disabled = dis;
  });
}

/** A segmented row's buttons marked: the chosen one lit. */
function mark(row: HTMLElement, chosen: string): void {
  row.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    const on = b.dataset.v === chosen;
    if (b.classList.contains('active') !== on) b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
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
      const stone = document.createElement('span');
      stone.className = 'wk-stone';
      chip.append(stone, name, role);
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
  say($('#war-roster-count'), `${lit.length} / ${roster.length}`);
  box.querySelectorAll<HTMLButtonElement>('.war-kind').forEach((chip) => {
    const isOn = lit.includes(chip.dataset.k as EnemyId);
    if (chip.classList.contains('on') !== isOn) chip.classList.toggle('on', isOn);
    chip.setAttribute('aria-pressed', String(isOn));
    chip.title = isOn ? (lit.length === 1 ? 'The last foe left: one kind must come' : 'Comes in this battle: click to leave it out')
      : 'Left out: click to bring it';
    const dis = isOn && lit.length === 1;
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
    const heading = part('wc-heading', '');
    heading.append(icon, part('wc-name', CHALLENGES[id].name));
    const text = part('wc-text', '');
    text.append(heading, part('wc-line', CHALLENGES[id].line));
    const best = part('wc-best', '');
    best.append(part('wc-best-label', 'Best'), part('wc-clock', ''));
    chip.append(text, best);
    chip.onclick = () => {
      if (id === warChallenge()) return;
      sfx.click();
      setWarChallenge(id);
      lobbyChoiceChanged();
    };
    return chip;
  }));
}

/** The challenges' chips marked: the one held lit, each with the slot's best clear on the battleground. */
function drawChallenges(held: ChallengeId | null, biome: BiomeId): void {
  let cleared = 0;
  $('#war-chals').querySelectorAll<HTMLButtonElement>('.war-chal').forEach((chip) => {
    const id = chip.dataset.c as ChallengeId, on = id === held, best = boardOf(id, biome)[0];
    if (best) cleared++;
    say($('.wc-clock', chip), best ? recordClock(best.t) : '');
    if (chip.classList.contains('on') !== on) chip.classList.toggle('on', on);
    if (chip.classList.contains('done') !== !!best) chip.classList.toggle('done', !!best);
    chip.setAttribute('aria-checked', String(on));
  });
  say($('#war-progress'), `${cleared} / ${CHALLENGE_IDS.length}`);
}

/** Mark the current tab without reading any of the hidden leaderboards. */
function drawModes(mode: WarMode): void {
  $('#war-modes').querySelectorAll<HTMLButtonElement>('.war-mode').forEach((b) => {
    const m = b.dataset.m as WarMode, on = m === mode;
    if (m === 'survival' || m === 'gauntlet') {
      say($('.wm-name', b), TRIALS[m].name);
    }
    if (b.classList.contains('on') !== on) b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
  });
}

function showChanges(on: boolean): void {
  $('#war-rules-title').querySelectorAll('button').forEach(button => {
    button.setAttribute('aria-pressed', String(on === (button.id === 'war-changes')));
  });
}

/** A timed mode's side: how it goes, a line each (a challenge's own first, then the gauntlet's), and the save slot's
 *  best times on the battleground (a challenge's on its own board). */
function drawTrial(mode: Exclude<WarMode, 'custom'>, held: ChallengeId | null, biome: BiomeId): void {
  const trial: TrialId = mode === 'challenge' ? 'gauntlet' : mode;
  const def = TRIALS[trial], board = boardShown(mode, held);
  // Keep the changing modifier in the illustrated panel. The rules below it stay in place.
  const how = $('#war-changes').getAttribute('aria-pressed') === 'true' ? WAVE_CHANGES : def.how;
  say($('#wf-rule'), mode === 'challenge' && held ? CHALLENGES[held].how.join(' ')
    : mode === 'challenge' && isGuest() ? 'Choose a challenge to play solo and stay in the party.' : '');
  if (!board) return;
  const lines = $('#war-lines');
  const said = how.join('\n');
  if (lines.dataset.said !== said) {
    lines.dataset.said = said;
    lines.replaceChildren(...how.map((line) => Object.assign(document.createElement('div'), { className: 'wh-line', textContent: line })));
  }
  say($('#war-board-head'), `${def.board} · ${BIOMES[biome].title}`);
  const rows = boardOf(board, biome);
  say($('#war-best'), rows.length ? `Best  ·  ${recordClock(rows[0].t)}` : 'No time yet');
  if (mode !== 'challenge') say($('#ws-best'), rows[0] ? recordClock(rows[0].t) : '–:––');
  const key = board + JSON.stringify(rows.map((r) => [r.t, r.at, r.hero]));
  const box = $('#war-rows');
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  const part = (cls: string, words: string): HTMLSpanElement => Object.assign(document.createElement('span'), { className: cls, textContent: words });
  box.classList.toggle('empty', !rows.length);
  if (!rows.length) {
    const wreath = part('wb-wreath', '');
    wreath.innerHTML = LAURELS;
    box.replaceChildren(wreath, part('wb-empty', 'No records yet'), part('wb-hint', trial === 'survival'
      ? 'Survive as long as you can to set a time.' : `Clear all ${TRIAL.gauntlet.waves} waves to set the first time.`));
    return;
  }
  box.replaceChildren(...rows.map((r, i) => {
    const row = document.createElement('div');
    row.className = `wb-row r${i + 1}${i === 0 ? ' first' : ''}`;
    const reached = trial === 'survival' ? `level ${r.reached}` : `${TRIAL.gauntlet.waves} waves`;
    const who = r.with.length ? `${r.hero} with ${r.with.join(' & ')}` : r.hero;
    const when = r.at ? new Date(r.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    const entry = document.createElement('div');
    entry.className = 'wb-entry';
    entry.append(part('wb-who', who), part('wb-when', [reached, when].filter(Boolean).join(' · ')));
    row.append(part('wb-rank', String(i + 1)), entry, part('wb-time', recordClock(r.t)));
    return row;
  }));
}

/** The selected challenge has its own rule here. Other timed modes show three figures. */
function drawFeature(mode: WarMode, held: ChallengeId | null, biome: BiomeId): void {
  const chal = mode === 'challenge' ? held : null;
  $('#war-feature').classList.toggle('needs-choice', mode === 'challenge' && !held);
  const icon = $('#wf-icon'), mark = chal ? CHALLENGE_ICONS[chal] : MODE_ICONS[mode];
  const key = `${biome}-${chal ?? mode}`;
  if (icon.dataset.mark !== key) {
    icon.dataset.mark = key;
    icon.innerHTML = `<span class="wf-crest">${fieldCrest(mark, biome)}</span>`;
  }
  if (mode === 'challenge') {
    say($('#wf-name'), held ? CHALLENGES[held].name : 'Challenges');
    say($('#wf-line'), held ? 'Change challenge' : 'Choose a challenge');
    return;
  }
  if (mode === 'custom') {
    say($('#wf-name'), 'Custom Battle');
    say($('#wf-line'), 'Choose your foes and rules.');
    return;
  }
  say($('#wf-name'), TRIALS[mode].name);
  say($('#wf-line'), TRIALS[mode].line);
  const survival = mode === 'survival';
  say($('#ws-goal'), survival ? `${TRIAL.survival.every}s` : String(TRIAL.gauntlet.waves));
  say($('#ws-goal-label'), survival ? 'Per level' : 'Waves');
  say($('#ws-third'), survival ? 'None' : `${TRIAL.between}s`);
  say($('#ws-third-label'), survival ? 'Bosses' : 'Between waves');
}

/** Who a timed mode puts on the clock: the hero alone, or his party together. */
function partyLine(): string {
  if (isGuest()) return 'Play solo and stay in the party. Only the host can start for everyone.';
  const partners = G.players.filter((p) => !p.local).map((p) => p.tag || 'a partner');
  if (!partners.length) return 'Solo run  ·  Invite friends through Co-op.';
  return `Party of ${partners.length + 1}  ·  Start together to share a time, or play solo.`;
}

/** The card's war table rows drawn as the lobby's choice stands. */
function renderWarTable(): void {
  if (!shown()) return;
  const k = warKnobs(), t = waveTerms(k);
  const biome = G.arena.biome;
  const mode = warMode(), trial = mode !== 'custom';
  drawModes(mode);
  const card = $('#vcard');
  const held = warChallenge();
  card.querySelectorAll<HTMLElement>('.war-trial').forEach((e) => e.classList.toggle('hidden', !trial || (mode === 'challenge' && !held)));
  card.querySelectorAll<HTMLElement>('.war-custom, .vc-wave').forEach((e) => e.classList.toggle('hidden', trial));
  card.querySelectorAll<HTMLElement>('.war-challenge').forEach((e) => e.classList.toggle('hidden', mode !== 'challenge'));
  switchWarTab(card, mode);
  const rules = $('.war-how'), side = $(mode === 'challenge' ? '#war-board' : '.vc-field');
  if (rules.parentElement !== side) side.append(rules);
  for (const button of document.querySelectorAll<HTMLButtonElement>('#opt-biome button')) {
    button.setAttribute('aria-pressed', String(button.dataset.b === biome));
  }
  drawFeature(mode, held, biome);
  if (mode !== 'custom') {
    if (mode === 'challenge') drawChallenges(held, biome);
    drawTrial(mode, held, biome);
    say($('#war-sum'), partyLine());
    return;
  }
  const wave = selectedWave();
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
 *  might's blows land; and what it stakes. */
function summary(biome: BiomeId, wave: number, k: WaveKnobs, boss: string | null): string {
  const count = foesAbout(biome, wave, k);
  const foes = isHost() && G.players.length > 1
    ? `${Math.round(count)} foes solo or ${Math.round(count * partyScale(G.players.length).foes)} together`
    : `${Math.round(count)} foes`;
  const groups = customGroups(wave, waveTerms(k).foes);
  const led = boss ? `, led by ${boss}` : '';
  const harmless = !selectedTrainingOpts().harm && k.might !== WAR_TABLE.usual.might ? ' Their blows land only with Foe damage on.' : '';
  return `About ${foes} in ${groups} ${groups === 1 ? 'group' : 'groups'}${led}.${harmless} No loot, score or progress.`;
}

onLobbyRender(renderWarTable);

let wired = false;
/** The card shown for the war table (ui/villageCard.ts): its controls wired the first time, its rows drawn afresh. */
export function showWarTable(): void {
  if (!wired) { wired = true; wire(); }
  showChanges(false);
  resetBadges();
  rosterFor = null;
  renderWarTable();
}
