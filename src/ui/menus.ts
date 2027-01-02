// The lobby's panels (the inventory: equipment, attributes, skills and what the hero carries; with the village's chest,
// the stash under it), summary, pause and help modals. The village's objects open them (game/village.ts); I opens the inventory anywhere.
import { shownBox } from './kit/press';
import { kitFrame, onFrame } from './kit/kitCounts';
import { perfClock } from '../core/perfClock';
import { scrollToTop } from './kit/drawn';
import { dialog } from './dialogs';
import { preparePause } from './pauseSheet';
import { G } from '../state';
import { holdToConfirm, resetHold } from './holdButton';
import { trainingPending } from '../game/training';
import { focusedSpare, hallFocus, hallSlots } from '../game/hall';
import { prepareBag } from './lobbyPanels';
import { choosingChallenge, warChallenge, warKnobs, warMode, warTableChosen } from '../game/warTable';
import { CHALLENGES, isChallenge } from '../data/challenges';
import { TRIAL, TRIALS, recordClock } from '../data/trials';
import { restartTutorial, startStation, stationDone, stationSteps, tutorialStepDone } from '../game/tutorial';
import { TUTORIAL } from '../data/tutorial';
import { SLOTS, SLOT_INFO } from '../data/items';
import { RUN } from '../data/balance';
import { WAVES } from '../data/waves';
import { CLASSES } from '../data/classes/index';
import { basesFor, rarityOf, rarityIndex, itemPower, byValue, isTwoHanded, OFFHAND_WEAPON } from '../loot/items';
import { cloudTouched } from '../loot/cloud';
import { SKILL_KEYS } from '../loot/loadout';
import { cellsOf, equipItem, unequip, discard, discardEquipped, exchangeItems, handsOf, isFull, moveItem, placeWithin, resetProfile, roomOf, slotToWear, slotsFor, storeOf, swapWorn } from '../loot/profile';
import { placesOff, slotToSwap, takenOff } from '../loot/wear';
import { dragCompare, dragCompareEnd } from './dragCompare';
import { hoveredAt, liftEnd, liftFollow, liftStart } from './dragLift';
import { floatText } from './floaters';
import { tradeLocked } from '../loot/trade';
import { itemsByCell, otherStore, type StoreId } from '../loot/stores';
import { throwItem, floorAt, floorOpen, previewDrop } from '../game/groundItems';
import { saveSlot } from '../loot/saveSlots';
import { openSaves } from './saves';
import { bindTooltip, hideTooltip, itemTooltip } from './tooltip';
import { rarityChips } from './hud';
import { warmHallSkill } from './hotbarPanel';
import { bankGroups, grouped, groupTooltip, groupWords } from './bankGroups';
import { BANK_TITLE } from './bankArt';
import { photoAllowed } from './photo';
import { coverTables, dialogOpen } from './dialogs';
import { tourAllowed } from '../game/tour';
import { skillArt, skillIconHTML } from './skillArt';
import { renderLoadoutEditor, openBook } from './loadoutEditor';
import { itemIconSVG, slotPlaceholderSVG } from './itemIcons';
import { renderAttributes } from './attributes';
import { initStoreSort } from './storeSort';
import { initStoreSplit } from './storeSplit';
import { initWhatsNew, seeWhatsNew } from './whatsNew';
import { lobbyStowed, watchLobbyStowed } from './lobbyStowed';
import { initStashFilter, renderStashFilter, openStashFilter, sortStash, matchesFilter, filterSet } from './stashFilter';
import { setVolumes, sfx, volumeSettings, type Volumes } from '../core/audio';
import { isTouch } from './touch';
import { perfHudSize, setPerfHudSize, type PerfHudSize } from './perfHud';
import { netHudEnabled, setNetHud } from './netHud';
import { battleLogEnabled, setBattleLog } from './battleLog';
import {
  advancedSetting, qualitySetting, qualityLevel, resolutionSetting, sceneShareNow, setAdvanced, setQuality,
  setResolution,
} from '../core/quality';
import { colourPickerHtml, bindColourPicker, closeColourWheel, refreshColourPickers } from './colourPicker';
import { readCookie, writeCookie } from '../core/cookies';
import { gearGlow, setGearGlow } from '../core/materials';
import { eyesPortal, setEyesPortal } from '../core/eyesEffects';
import { floorTags, setFloorTags } from '../game/groundItems';
import { partyOutlineChosen } from './overlay/partyOutline';
import { AUTO_KEY, renderFloorAutoOptions, setAutoPickup } from '../game/floorAuto';
import { EMOTE } from '../data/emotes';
import { screenShakeOn, setScreenShake } from '../core/screenShake';
import { hdrSettings, hdrStatus, onHdrChange, setHdrSettings, type HdrMode, type HdrStatus } from '../core/hdr';
import { QUALITY, type QualitySetting } from '../data/quality';
import { BIOMES } from '../data/biomes';
import { bestStart, type Bests } from '../game/biome';
import { cachedId, classNameKept, idOpen, showId, idHas, setIdClass, readWhenWritten } from './domCache';
import { morphInto } from './morph';
import { heldHour, holdHour, hourNow } from '../game/clock';
import { heldWeather, holdWeather, WEATHER } from '../world/villageWeather';
import { isCoop, isGuest, isHost, runsOthersFight } from '../net/role';
import { sideOf, versusOn, versusRoom } from '../net/versus';
import { FOES_SHOWN } from './versusRoles';
import { extendedParty, partnerInRun } from '../net/session';

import type { RunSummary } from '../game/run';
import { readTrainingOpts, type TrainingOpts } from '../types';
import { setTraceConsent, traceConsent, type TraceConsent } from '../perf/consent';
import { playStats, setPlayStats } from '../stats/heartbeat';
import { initProfileTab } from './profileTab';
import { initRecordingTab } from './recordingTab';
import { initBetaOptions, renderBetaOptions } from './betaOptions';
import { initRendererTab } from './rendererTab';
import { recorder } from '../perf/recorder';
import { fullScreenChosen, leaveFullScreen } from './autoFullScreen';
import { showBuildStatus } from './buildStatus';
import { overlaysPlaced } from './overlayPlace';
import type { GuideSection } from './guide/index';

import type { Item, Slot, SkillKey } from '../types';

/** Commit and build time, set by vite.config.ts. */
declare const __BUILD__: { ref: string; time: string };

/** querySelector that asserts the element exists (menu markup is static). */
const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

export interface MenuHooks {
  start(): void;
  startSolo(): void;
  toMenu(): void;
  resume(): void;
  abandon(): void;
  profileChanged(): void;
  /** the hero selection screen opened from the lobby (ui/heroSelect.ts) */
  changeHero(): void;
  /** the summary's button: back to the lobby, or to watching the rest of a co-op run */
  summaryDone(): void;
  /** the training fall's Rise button: back on his feet, whole, where he fell */
  reviveTraining(): void;
  /** the training fall's Begin-again button: the wave from its countdown, on every game */
  restartTraining(): void;
  /** the training fall's Continue button: the next wave from its countdown, on every game */
  continueTraining(): void;
  /** the battleground or starting wave changed (a co-op host shows its guests) */
  lobbyChanged(): void;
  /** the inventory or the stash opened or put away (`open`: which, or null): the chest's lid follows it */
  panels(open: Panels): void;
  /** the guide opened (ui/guide/), on a section if given, over the pause menu */
  guide(section?: GuideSection): void;
  /** the pause menu's Photo mode (ui/photo.ts) */
  photo(): void;
  /** the pause menu's Tour the village (game/tour.ts) */
  tour(): void;
}

/** What the lobby's panels show: the inventory (equipment, attributes, skills and what he carries), the stash's chest
 *  (the inventory and the stash under it), or nothing (the hero walks the village). */
export type Panels = 'inventory' | 'chest' | null;

let hooks: MenuHooks;
const newIds = new Set<string>();
/** Gear given up in the lobby is thrown on the floor, where it can be picked up again. */
const toss = (it: Item | undefined, at?: { x: number; z: number } | null): void => { if (it) throwItem(it, at ?? undefined); };

// Replacing identical diagrams discards the panels and SVGs prepared for the first Escape. Where a skill changed, its
// key alone is written (`morph.ts`): written afresh, a weapon taken off in the bag had all 299 panels of the closed
// pause menu's diagrams made again, 25 ms of the frame after the drop.
const controlsMarkup = new WeakMap<Element, string>();
function setControlsHelp(el: Element, html: string, diagrams: boolean): void {
  if (controlsMarkup.get(el) === html) return;
  el.classList.toggle('diagrams', diagrams);
  morphInto(el, html);
  controlsMarkup.set(el, html);
}

/** Controls help reflects the current key bindings (or the touch controls, when a finger is the input). Pass `scope`
 *  (`#pause` or `#help`) to update only the visible container rather than mutating closed dialogs. */
export function renderControlsHelp(scope: ParentNode = document, player = G.player): void {
  const targets = scope.querySelectorAll('.controls-help');
  if (!targets.length) return;
  if (isTouch()) {
    const rows = [['Left half', 'Drag to move'], ['Big button', 'Attack (hold to keep attacking)'],
      ['Skill buttons', 'Tap: cast at the nearest foe'], ['', 'Drag, then let go: cast where you aim'], ['', 'Hold a channelled skill to keep it going'],
      ['Pinch', 'Zoom'], ['❚❚', 'Pause'], ['Guide', "Every foe, hero and tip: the pause menu's Guide tab"],
      ...(G.mode === 'menu'
        ? [['Use', 'What the hero is near (a tap on it walks him there)'], ['Bag', 'The inventory'], ['Map', 'The map of where you are'],
          ['Item pile', 'Tap it: show every item · its pouch: pick up all (tap twice)'], ['Autopickup', 'Settings: walking over an item picks it up']]
        : [['Bank / Continue', 'The buttons after each wave'], ['Revive', 'Hold it by a downed partner (co-op)']])];
    const html = rows.map(([k, v]) => `<span class="k">${k}</span><span>${v}</span>`).join('');
    targets.forEach((el) => setControlsHelp(el, html, false));
    return;
  }
  // each copy (pause menu, How to play) gets its own SVG ids: a hidden copy's gradients don't paint
  const kb = keyboardDiagram(player);
  targets.forEach((el) => {
    const inPause = !!el.closest('#pause');
    const heading = (name: string) => inPause ? `<h3 class="pb-diagram">${name}</h3>` : '';
    setControlsHelp(el, heading('Keyboard') + kb + heading('Mouse') + mouseDiagram(inPause ? 'ms0' : 'ms1', player), true);
  });
}

/** What a skill key does, for the diagrams: the skill's icon (an element, and its picture if it has one), name and whether it is held. */
function skillOn(k: SkillKey, player: typeof G.player): { icon: string; art?: string; color: string; name: string; hold: boolean } | null {
  const s = player.skillAt(k);
  return s ? { icon: skillIconHTML(s.def), art: skillArt(s.def), color: s.def.icon.color, name: s.def.name, hold: !!s.def.channel } : null;
}

/** A control's icon drawn, where no glyph says it (#519): one path in the key's colour, its holes cut by even-odd. */
const drawn = (d: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`;
const CONTROL_ICONS = {
  /** View: a camera, its lens a ring round a dot */
  view: drawn('M9 4.5 7.6 7H5a2.5 2.5 0 0 0-2.5 2.5v8A2.5 2.5 0 0 0 5 20h14a2.5 2.5 0 0 0 2.5-2.5v-8A2.5 2.5 0 0 0 19 7h-2.6L15 4.5Z'
    + 'M12 9a4.2 4.2 0 1 0 0 8.4a4.2 4.2 0 1 0 0-8.4ZM12 11.2a2 2 0 1 0 0 4a2 2 0 1 0 0-4Z'),
  /** Bank: a chest shut on the spoils, its lock on the front */
  bank: drawn('M3 11V9.5A5.5 5.5 0 0 1 8.5 4h7A5.5 5.5 0 0 1 21 9.5V11ZM3 12.5h18V19a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19Z'
    + 'M10.5 12.5h3v3.2a1.5 1.5 0 0 1-3 0Z'),
  /** Ping: a map's pin */
  ping: drawn('M12 2.5a7 7 0 0 0-7 7c0 5 7 12 7 12s7-7 7-12a7 7 0 0 0-7-7ZM12 6.8a2.7 2.7 0 1 0 0 5.4a2.7 2.7 0 1 0 0-5.4Z'),
  /** Guide: an open book */
  guide: drawn('M12 6.2C10 4.6 7.3 4 3.5 4.3V18.5c3.6-.3 6.3.3 8.5 1.9 2.2-1.6 4.9-2.2 8.5-1.9V4.3C16.7 4 14 4.6 12 6.2Z'
    + 'M11.2 7.6c-1.8-1.1-3.8-1.6-6.2-1.5v10.6c2.4 0 4.4.5 6.2 1.4ZM12.8 7.6v10.5c1.8-.9 3.8-1.4 6.2-1.4V6.1c-2.4-.1-4.4.4-6.2 1.5Z'),
  /** Use: an open hand (drawn as the others are: the emoji came in the system's own colours, a yellow hand among them) */
  use: drawn('M7 13.6V5.2a1.2 1.2 0 0 1 2.4 0V11h.7V3.7a1.2 1.2 0 0 1 2.4 0V11h.7V4.7a1.2 1.2 0 0 1 2.4 0V11h.7V7.1a1.1 1.1 0 0 1 2.2 0V15.5'
    + 'a6 6 0 0 1-6 6h-1.2c-2 0-3.4-1-4.6-2.8L3.3 13.7a1.35 1.35 0 0 1 2.2-1.55Z'),
};

/** a key that unfolds the large map (villageMap.ts) */
const MAP_KEY = { icon: '⌖', cap: 'Map', tip: 'The map of where you are' };

/**
 * The left of a keyboard, rows staggered like the real thing: the keys the game uses are lit and
 * show what they do (a skill's icon in its colour, or a word), the rest are dim.
 */
function keyboardDiagram(player: typeof G.player): string {
  // (`icon` a glyph, `skill` a skill's icon element, `art` its picture: the whole key, the labels over it)
  type Cap = { k: string; w?: number; icon?: string; skill?: string; art?: string; color?: string; cap?: string; tip?: string; hold?: boolean };
  const used: Record<string, Omit<Cap, 'k'>> = {
    esc: { cap: 'Pause', tip: 'Pause' },
    w: { icon: '▲', cap: 'Move', tip: 'Move' }, a: { icon: '◀', cap: 'Move', tip: 'Move' },
    s: { icon: '▼', cap: 'Move', tip: 'Move' }, d: { icon: '▶', cap: 'Move', tip: 'Move' },
    v: { icon: CONTROL_ICONS.view, cap: 'View', tip: 'View: top-down, over the shoulder, first person' },
    b: { icon: CONTROL_ICONS.bank, cap: 'Bank', tip: 'Bank after a wave' }, c: { icon: '➜', cap: 'Continue', tip: 'Continue after a wave' },
    e: { icon: '✚', cap: 'Revive', tip: 'Revive a downed partner (co-op), or sit on a seat once the cursor has rested on it 2 s and outlined it, '
      + 'between waves (again to stand up)', hold: true },
    shift: { icon: CONTROL_ICONS.ping, cap: 'Ping', tip: 'Ping the party (co-op), the left one: held, the mark follows the cursor onto a foe or the ground; let go, it pings there', hold: true },
    tab: { icon: '☰', cap: 'Scores', tip: "The party's scores and pings", hold: true },
    alt: { icon: '⇱', cap: 'Cursor', tip: 'A cursor over mouse look, the view held still: click the HUD with it, or a village object to use it', hold: true },
    g: { icon: CONTROL_ICONS.guide, cap: 'Guide', tip: 'The guide: every foe, boss and hero, and tips' },
    p: { icon: '◉', cap: 'Photo', tip: 'Photo mode: the UI hidden, a free camera and the look set, the shot saved' },
  };
  // (in the village E uses what the hero is near, I and M open the inventory and the map; a run's keys shown still,
  // as the game's: left out there, B and C were missed beside the rules' Bank and Continue)
  if (G.mode === 'menu') {
    Object.assign(used, {
      e: { icon: CONTROL_ICONS.use, cap: 'Use', tip: 'Use what the hero is near (a click on it walks him there)' },
      i: { icon: '⛉', cap: 'Inventory', tip: 'Inventory: equipment, attributes and skills' },
      m: MAP_KEY,
      // (the party's scores in co-op)
      ...(isCoop() ? {} : { tab: MAP_KEY }),
      [AUTO_KEY]: { icon: '⤓', cap: 'Autopickup', tip: 'Autopickup on or off: walking over an item on the floor picks it up' },
      [EMOTE.key]: { icon: '☺', cap: 'Emotes', tip: 'Emotes: hold, flick and let go on the wheel to wave, cheer, clap, dance or sit down (moving ends one)' },
    });
  }
  for (const k of SKILL_KEYS) {
    if (k.startsWith('mouse')) continue;
    const sk = skillOn(k, player);
    used[k] = sk ? { skill: sk.icon, art: sk.art, color: sk.color, cap: sk.name, tip: sk.name, hold: sk.hold } : { cap: '—', tip: 'No skill bound' };
  }
  // (as far as P and M, in their places, each row on to the diagram's faded edge: from play, I and M set beside Alt
  // were "not a real keyboard layout")
  const keys = (s: string): Cap[] => s.split('').map((k) => ({ k }));
  const rows: Cap[][] = [
    [{ k: 'esc' }],
    [{ k: '`' }, ...keys('1234567890')],
    [{ k: 'tab', w: 1.5 }, ...keys('qwertyuiop')],
    [{ k: 'caps', w: 1.75 }, ...keys('asdfghjkl')],
    [{ k: 'shift', w: 2.25 }, ...keys('zxcvbnm,.')],
    [{ k: 'ctrl', w: 1.25 }, { k: 'win', w: 1.25 }, { k: 'alt', w: 1.25 }, { k: 'space', w: 6.25 }],
  ];
  const cap = (c: Cap): string => {
    const u = used[c.k];
    const label = c.k.length > 1 ? c.k[0].toUpperCase() + c.k.slice(1) : c.k.toUpperCase();
    const style = `--w:${c.w ?? 1}${u?.color ? `;--c:${u.color}` : ''}`;
    if (!u) return `<span class="kb-key" style="${style}"><b>${label}</b></span>`;
    return `<span class="kb-key on${u.art ? ' art' : ''}" style="${style}" title="${label}: ${u.tip}${u.hold ? ' (hold)' : ''}"><b>${label}</b>` +
      (u.skill ?? (u.icon ? `<i>${u.icon}</i>` : '')) + `<small>${u.cap}</small>${u.hold ? '<em>hold</em>' : ''}</span>`;
  };
  return `<div class="kb" aria-label="Keyboard controls">${rows.map((r) => `<div class="kb-row">${r.map(cap).join('')}</div>`).join('')}</div>`;
}

/** A mouse with callouts: each button's skill, the wheel (zoom, drag to turn the camera) and aiming. */
function mouseDiagram(id: string, player: typeof G.player): string {
  const btn = (k: SkillKey, side: string): string => {
    const sk = skillOn(k, player);
    return `<div class="ms-label ${side}" style="--c:${sk?.color ?? 'var(--ink-dim)'}"><span class="ms-what">${side === 'lb' ? 'Left' : 'Right'} click${sk?.hold ? ' <em>hold</em>' : ''}</span>` +
      `<span class="ms-do${sk?.art ? ' art' : ''}">${sk ? `${sk.icon}${sk.name}` : '—'}</span></div>`;
  };
  const l = skillOn('mouse0', player)?.color ?? '#555', r = skillOn('mouse2', player)?.color ?? '#555';
  // (keyed for the kit: its drawing, made again as a button's colour changes, leaves the callouts' panels as they are)
  return `<div class="ms" data-kit-keyed="" aria-label="Mouse controls">
    <svg viewBox="0 0 460 170" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3026"/><stop offset="1" stop-color="#110d0a"/></linearGradient>
        <radialGradient id="${id}-l" cx=".6" cy=".7" r=".9"><stop offset="0" stop-color="${l}" stop-opacity=".75"/><stop offset="1" stop-color="${l}" stop-opacity=".12"/></radialGradient>
        <radialGradient id="${id}-r" cx=".4" cy=".7" r=".9"><stop offset="0" stop-color="${r}" stop-opacity=".75"/><stop offset="1" stop-color="${r}" stop-opacity=".12"/></radialGradient>
      </defs>
      <path d="M230 12 C 196 12 184 36 184 64 L 184 118 C 184 146 204 162 230 162 C 256 162 276 146 276 118 L 276 64 C 276 36 264 12 230 12 Z" fill="url(#${id}-body)" stroke="#a07c46" stroke-width="2"/>
      <path d="M228 14 C 198 16 187 38 186 66 L 228 66 Z" fill="url(#${id}-l)"/>
      <path d="M232 14 C 262 16 273 38 274 66 L 232 66 Z" fill="url(#${id}-r)"/>
      <path d="M185 67 L 275 67 M 230 12 L 230 67" stroke="#a07c46" stroke-width="1.5"/>
      <rect x="224" y="26" width="12" height="26" rx="6" fill="#e2c07e" stroke="#15100a" stroke-width="2"/>
      <path d="M226 33 h8 M226 39 h8 M226 45 h8" stroke="#6a4f2a" stroke-width="1.5"/>
      <g fill="none" stroke="#d8a856" stroke-width="1.2">
        <path d="M230 137Q216 122 208 119M223 130l-3 -9m-2 5l-8 -1m7 -2l-2 -7M230 137Q244 122 252 119M237 130l3 -9m2 5l8 -1m-7 -2l2 -7"/>
        <path d="M204 42 L 150 42"/><path d="M256 42 L 310 42"/><path d="M236 50 L 262 100 L 310 100"/><path d="M200 130 L 150 130"/>
      </g>
      <g fill="#e2c07e"><circle cx="204" cy="42" r="3"/><circle cx="256" cy="42" r="3"/><circle cx="236" cy="50" r="3"/><circle cx="200" cy="130" r="3"/></g>
    </svg>
    ${btn('mouse0', 'lb')}${btn('mouse2', 'rb')}
    <div class="ms-label wheel"><span class="ms-what">Wheel</span><span class="ms-do">Scroll to zoom · drag to turn the camera</span></div>
    <div class="ms-label move"><span class="ms-what">Move</span><span class="ms-do">Aim</span></div>
  </div>`;
}

/** The hall itself shows how far along each hero is, including while its shaders warm up. */
export const changeHero = (): void => hooks.changeHero();

export function initMenus(h: MenuHooks): void {
  hooks = h;
  watchLobbyStowed($('#menu'));
  $('#war-solo').onclick = () => { sfx.click(); hooks.startSolo(); };
  onFrame(fitClosedPause);
  onFrame(fitClosedBag);
  $('#btn-start').onclick = () => { sfx.click(); hooks.start(); };
  $('#btn-summary').onclick = () => { sfx.click(); hooks.summaryDone(); };
  $('#btn-fall-revive').onclick = () => { sfx.click(); hooks.reviveTraining(); };
  $('#btn-fall-restart').onclick = () => { sfx.click(); hooks.restartTraining(); };
  $('#btn-fall-next').onclick = () => { sfx.click(); hooks.continueTraining(); };
  // (a click or a tap anywhere on the summary but its buttons opens every cache still to open, #734)
  $('#summary').addEventListener('pointerdown', (event) => {
    if (!(event.target as Element).closest('#btn-summary,#btn-fall-revive,#btn-fall-restart,#btn-fall-next')) revealAllNow();
  });
  $('#btn-resume').onclick = () => { sfx.click(); hooks.resume(); };
  initProfileTab();
  initRecordingTab();
  initRendererTab();
  initWhatsNew();
  $('#hero-colour-settings').innerHTML = colourPickerHtml();
  bindColourPicker($('#hero-colour-settings'));
  const built = new Date(__BUILD__.time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  $('#pause .build-info').textContent = `Build ${__BUILD__.ref} · ${built}${import.meta.env.DEV ? ' (dev server)' : ''}`;
  // held, never a click: a stray click or tap lost the run's spoils
  holdToConfirm($('#btn-abandon'), { ms: ABANDON_HOLD_MS, hint: 'Hold to leave', done: () => { sfx.click(); hooks.abandon(); } });
  document.querySelectorAll<HTMLElement>('[data-pause-tab]').forEach((b) => {
    b.onclick = () => { sfx.click(); choosePauseTab(b.dataset.pauseTab as PauseTab); };
  });
  document.querySelectorAll<HTMLElement>('#opt-traces button').forEach((b) => {
    b.onclick = () => { sfx.click(); setTraceConsent(b.dataset.t as TraceConsent); renderTraceOptions(); };
  });
  $<HTMLInputElement>('#opt-stats').onchange = (e) => setPlayStats((e.target as HTMLInputElement).checked ? 'on' : 'off');
  document.querySelectorAll<HTMLElement>('#opt-perf button').forEach((b) => {
    b.onclick = () => { sfx.click(); setPerfHudSize(b.dataset.perf as PerfHudSize); renderPerfOptions(); };
  });
  $<HTMLInputElement>('#opt-net').onchange = (e) => setNetHud((e.target as HTMLInputElement).checked);
  $<HTMLInputElement>('#opt-blog').onchange = (e) => setBattleLog((e.target as HTMLInputElement).checked);
  // (the slider's first step, under the hours, is Auto: the clock followed again)
  $<HTMLInputElement>('#opt-hour').oninput = (e) => {
    const h = Number((e.target as HTMLInputElement).value);
    holdHour(h < 0 ? null : h);
    renderHourOption();
  };
  const weather = $<HTMLInputElement>('#opt-weather');
  weather.max = String(WEATHER.length - 1);
  weather.oninput = () => {
    holdWeather(weather.valueAsNumber);
    renderWeatherOption();
  };
  document.querySelectorAll<HTMLElement>('#opt-quality button').forEach((b) => {
    b.onclick = () => {
      sfx.click();
      setQuality(b.dataset.q as QualitySetting);
      // (a recording keeps the level chosen and the share of the screen's pixels its scene is drawn at)
      recorder.mark(`quality ${qualityLevel()}, the scene at ${Math.round(sceneShareNow() * 100)}%`);
      renderQualityOptions();
      renderGearGlowOptions();
    };
  });
  document.querySelectorAll<HTMLElement>('#opt-resolution button').forEach((button) => {
    button.onclick = () => {
      sfx.click();
      const choice = button.dataset.r;
      setResolution(choice === 'auto' ? 'auto' : Number(choice));
      recorder.mark(`resolution ${choice}, the scene at ${Math.round(sceneShareNow() * 100)}%`);
      renderResolutionOptions();
    };
  });
  document.querySelectorAll<HTMLElement>('#opt-gear-glow button').forEach((b) => {
    b.onclick = () => { sfx.click(); setGearGlow(b.dataset.g === 'on'); renderGearGlowOptions(); };
  });
  renderGearGlowOptions();
  initBetaOptions();
  for (const key of ['bloomShare', 'grassSpread', 'floorPlants', 'simpleTrees', 'particles', 'lampShadows', 'airCells'] as const) {
    document.querySelectorAll<HTMLElement>(`#opt-adv-${key} button`).forEach((b) => {
      b.onclick = () => { sfx.click(); setAdvanced(key, advancedValue(b.dataset.v ?? '') as never); renderAdvancedOptions(); };
    });
  }
  renderAdvancedOptions();
  document.querySelectorAll<HTMLElement>('#opt-eyes-portal button').forEach((b) => {
    b.onclick = () => { sfx.click(); setEyesPortal(b.dataset.g === 'on'); renderEyesPortalOptions(); };
  });
  renderEyesPortalOptions();
  document.querySelectorAll<HTMLElement>('#opt-floor-tags button').forEach((b) => {
    b.onclick = () => { sfx.click(); setFloorTags(b.dataset.g === 'on'); renderFloorTagsOptions(); };
  });
  renderFloorTagsOptions();
  document.querySelectorAll<HTMLElement>('#opt-floor-auto button').forEach((b) => {
    b.onclick = () => { sfx.click(); setAutoPickup(b.dataset.g === 'on'); renderFloorAutoOptions(); };
  });
  renderFloorAutoOptions();
  document.querySelectorAll<HTMLElement>('#opt-shake button').forEach((b) => {
    b.onclick = () => { sfx.click(); setScreenShake(b.dataset.g === 'on'); renderShakeOptions(); };
  });
  renderShakeOptions();
  document.querySelectorAll<HTMLElement>('#opt-hdr button').forEach((b) => {
    b.onclick = () => { sfx.click(); setHdrSettings({ mode: b.dataset.hdr as HdrMode }); renderHdrOptions(); };
  });
  $<HTMLInputElement>('#opt-hdr-paper').oninput = (e) => { setHdrSettings({ paper: Number((e.target as HTMLInputElement).value) }); renderHdrOptions(); };
  $<HTMLInputElement>('#opt-hdr-peak').oninput = (e) => { setHdrSettings({ peak: Number((e.target as HTMLInputElement).value) }); renderHdrOptions(); };
  // (it starts, stops or fails on its own: a window moved to another monitor, the WebGPU device lost)
  onHdrChange(renderHdrOptions);
  initVolumeOptions();
  const waves = $('#opt-wave');
  waves.querySelectorAll<HTMLElement>('button').forEach((b) => {
    b.onclick = () => { sfx.click(); stepWave(Number(b.dataset.d)); };
  });
  waves.addEventListener('wheel', (e) => { e.preventDefault(); stepWave(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  // Custom Battle options belong to this player's plan.
  for (const [id, key] of [['opt-harm', 'harm'], ['opt-nocd', 'noCd'], ['opt-inf', 'inf'], ['opt-ghost', 'ghosts']] as const) {
    document.querySelectorAll<HTMLElement>(`#${id} button`).forEach((b) => {
      b.onclick = () => {
        sfx.click();
        const o = selectedTrainingOpts();
        const on = b.dataset.v === '1';
        pickTrainingOpts(key === 'harm' ? on : o.harm, key === 'noCd' ? on : o.noCd, key === 'inf' ? on : o.inf, key === 'ghosts' ? on : o.ghosts);
      };
    });
  }
  // short screens: the rail picks the one panel of the inventory shown
  const menu = $('#menu');
  // Lay out the first bag the way it opens. Setting these root selectors on the first I
  // invalidated every settled inventory panel and even prepared the chest we wouldn't draw.
  menu.dataset.open = 'inventory';
  menu.dataset.tab = 'gear';
  const pickTab = (t: string) => {
    if (menu.dataset.tab !== t) menu.dataset.tab = t;
    document.querySelectorAll<HTMLElement>('#lobby-rail [data-lt]').forEach((b) => b.classList.toggle('active', b.dataset.lt === t));
  };
  document.querySelectorAll<HTMLElement>('#lobby-rail [data-lt]').forEach((b) => {
    b.onclick = () => {
      sfx.click();
      pickTab(b.dataset.lt!);
    };
  });
  $('#rail-close').onclick = () => { sfx.click(); openPanels(null); };
  // fullscreen: the browser's bars take a lot of a phone's screen
  const fs = $('#btn-fullscreen');
  const syncFs = () => { fs.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen'; };
  fs.classList.toggle('hidden', !document.fullscreenEnabled);
  fs.onclick = () => {
    sfx.click();
    if (!document.fullscreenElement) fullScreenChosen();
    if (document.fullscreenElement) leaveFullScreen();
    else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  };
  document.addEventListener('fullscreenchange', syncFs);
  syncFs();
  $('#btn-photo').onclick = () => { sfx.click(); hooks.photo(); };
  $('#btn-village-tour').onclick = () => { sfx.click(); hooks.tour(); };
  $('#btn-help-close').onclick = () => hideHelp();
  // (the guide's doors: How to play's and the pause menu's Guide tab; G anywhere, main.ts)
  $('#btn-help-guide').onclick = () => { sfx.click(); hideHelp(); hooks.guide(); };
  document.querySelectorAll<HTMLElement>('[data-guide-open]').forEach((b) => {
    b.onclick = () => { sfx.click(); hooks.guide(b.dataset.guideOpen as GuideSection); };
  });
  $('#btn-reset').onclick = () => {
    const name = CLASSES[G.profile.classId].name;
    if (!confirm(`Reset the ${name} of save slot ${saveSlot()}? Their stash, equipment and records will be erased (other classes and slots keep theirs).`)) return;
    G.profile = resetProfile(G.profile.classId);
    hooks.profileChanged();
    renderMenu();
  };
  document.querySelectorAll<HTMLElement>('.menu-right .tab').forEach((tab) => {
    tab.onclick = () => {
      sfx.click();
      document.querySelectorAll('.menu-right .tab').forEach((t) => t.classList.toggle('active', t === tab));
      document.querySelectorAll<HTMLElement>('.menu-right .tab-page').forEach((pg) => pg.classList.toggle('off', pg.dataset.page !== tab.dataset.tab));
      if (tab.dataset.tab === 'attrs') renderAttributes($('#stats'));
    };
  });
  initStashFilter(renderMenu);
  initStoreSort({ together: atChest, redraw: () => renderMenu(false) });
  initStoreSplit();
  for (const grid of document.querySelectorAll<HTMLElement>('#menu .store')) {
    const into = grid.dataset.store as StoreId;
    grid.addEventListener('contextmenu', (e) => e.preventDefault());
    // (a drop over an item of another grid or a slot, whose cell's drawn here meanwhile, is the document's)
    const mine = (e: DragEvent): boolean => !awayFrom(e) || awayFrom(e)?.closest('.store') === grid;
    grid.addEventListener('dragover', (e) => {
      if (mine(e) && takesDrop(into, ontoIn(e, into))) e.preventDefault();
    });
    grid.addEventListener('drop', (e) => {
      if (!mine(e)) return;
      e.preventDefault();
      dropOnStore(into, ontoIn(e, into), cellUnder(e.target));
    });
  }
  // an item dragged out of the panels onto the game field is thrown on the floor (with a landing preview while held)
  const field = (t: EventTarget | null): boolean => t === G.renderer.domElement;
  document.addEventListener('dragover', (e) => {
    if (!drag) return;
    liftFollow(e, moverFor);
    if (drag.from === 'equip') dragCompare(swapsWith(e), drag.item, e);
    // (a slot or an item whose place another's drawn in meanwhile still takes the drop)
    const away = awayFrom(e);
    if (away && takesAt(away)) { e.preventDefault(); return; }
    if (field(e.target) && throwsAllowed()) {
      e.preventDefault();
      e.dataTransfer!.dropEffect = 'move';
      previewDrop(drag.item, floorAt(e.clientX, e.clientY));
    } else {
      previewDrop(null);
    }
  });
  document.addEventListener('dragleave', (e) => {
    if (drag && field(e.target)) previewDrop(null);
  });
  document.addEventListener('drop', (e) => {
    const away = drag ? awayFrom(e) : null;
    if (away && takesAt(away)) {
      e.preventDefault();
      const store = away.closest<HTMLElement>('.store')?.dataset.store as StoreId | undefined;
      if (away.dataset.slot) dropOnSlot(away.dataset.slot as Slot);
      else if (store) dropOnStore(store, away.dataset.item!, undefined);
      return;
    }
    if (!drag || !field(e.target) || !throwsAllowed()) return;
    e.preventDefault();
    const { from, item } = drag;
    newIds.delete(item.id);
    // it lands where it was let go (within a throw)
    toss(from === 'equip' ? discardEquipped(G.profile, drag.slot) : discard(G.profile, item.id), floorAt(e.clientX, e.clientY));
    sfx.salvage();
    endDrag(true);
    changed();
  });
  // holding Shift in the sanctuary marks the stores' items: Shift-click throws one on the floor
  const setShift = (on: boolean): void => { if (on !== shiftHeld) { shiftHeld = on; syncDiscard(); } };
  window.addEventListener('keydown', (e) => { if (e.key === 'Shift') setShift(true); });
  window.addEventListener('keyup', (e) => { if (e.key === 'Shift') setShift(false); });
  window.addEventListener('blur', () => setShift(false));
}

/** A class switch has already fitted the gear. Start and the wave are live immediately. The bag's
 *  panels are stowed, so let the village draw before filling them. I or the chest can ask sooner. */
let waitingBag: (() => void) | null = null;

function stowAfterHall(menu: HTMLElement): void {
  renderStart();
  renderWaveOptions();
  menu.classList.add('from-hall');
  const picked = kitFrame();
  const stop = onFrame(() => {
    if (kitFrame() > picked + 1) renderMenu(false);
  });
  waitingBag = () => {
    stop();
    menu.classList.remove('from-hall');
    waitingBag = null;
  };
}

export function showMenu(v: boolean, from?: 'hall'): void {
  const menu = $('#menu');
  waitingBag?.();
  setIdClass('menu', 'hidden', !v);
  if (v) {
    toggleMenuStowed(true);
    openBook(false);
    if (from === 'hall') stowAfterHall(menu);
    else renderMenu();
  } else openSaves(false);   // a co-op host can start the run while the save slots are open
  syncDiscard();
}

/** How to play (the notice board's, whose `board` offers the training again, or the pause menu's link). */
export function showHelp(board = false): void {
  renderControlsHelp(cachedId('help') ?? document);
  renderTour(board);
  showId('help', true);
}

/** The tutorial on the notice board (`board`; game/tutorial.ts): its stations above the controls, each with how far it
 *  was walked, and one button at the foot beside Got it, where the first visit's Restart training stood: Start the
 *  tutorial, Go on with it from the first station not walked, or Walk it again from the start once every one is done.
 *  From review: "remove one of the Start/Restart buttons, showing 2 at the same time is lame" (a button at the top, a
 *  link for each station and Restart training at the foot had all started something). */
function renderTour(board: boolean): void {
  const tour = $('.help-tour'), go = $('#btn-tour');
  tour.classList.toggle('hidden', !board);
  go.classList.toggle('hidden', !board);
  if (!board) return;
  const next = TUTORIAL.find((s) => !stationDone(s.id));
  go.textContent = !next ? 'Walk it again' : next === TUTORIAL[0] && !TUTORIAL[0].steps.some((t) => tutorialStepDone(t.id))
    ? 'Start the tutorial' : 'Go on with the tutorial';
  go.onclick = () => {
    sfx.click();
    if (next) startStation(next.id);
    else restartTutorial();
    hideHelp();
  };
  $('.ht-stations', tour).replaceChildren(...TUTORIAL.map((s) => {
    const steps = stationSteps(s), walked = steps.filter((t) => tutorialStepDone(t.id)).length;
    const row = document.createElement('div');
    row.className = 'ht-station';
    row.classList.toggle('done', walked === steps.length);
    const name = document.createElement('b'), state = document.createElement('i');
    name.textContent = s.name;
    // (what it covers said on hover: the row has room for its name alone)
    row.title = s.covers;
    state.textContent = walked === steps.length ? 'Done' : walked ? `${walked} of ${steps.length}` : '';
    row.append(name, state);
    return row;
  }));
}

/** Whether how to play is up. */
export const helpOpen = (): boolean => idOpen('help');
dialog({ open: () => helpOpen(), close: () => hideHelp() });

/** How to play put away. */
export function hideHelp(): void { showId('help', false); }

/** What the lobby's panels show now (`Panels`). */
export function panelsOpen(): Panels {
  const menu = cachedId('menu');
  if (!menu || idHas('menu', 'hidden') || idHas('menu', 'stowed')) return null;
  return menu.dataset.open === 'chest' ? 'chest' : 'inventory';
}

/** The inventory or the stash's chest shown, or nothing (`open` null: the hero walks the village). The inventory is
 *  the hero's equipment, attributes, skills and what he carries; the chest's adds the stash under them. */
export function openPanels(open: Panels): void {
  if (open && waitingBag) renderMenu(false);
  const menu = $('#menu');
  const was = panelsOpen();
  setIdClass('menu', 'stowed', open === null);
  // (unseen, its panels take no click, key or focus: hidden by opacity alone, a button is still clicked where it
  // lies, and a focused one pressed by Space or Enter. The village's card shows while they're stowed. Not by
  // `inert`, which restyled every element under them: `lobbyStowed.ts`)
  lobbyStowed(menu, open === null);
  if (open && menu.dataset.open !== open) menu.dataset.open = open;
  focusSlot(null);
  hideTooltip();
  if (open !== 'chest') openStashFilter(false);
  if (!open) {
    if (drag) endDrag();
    openBook(false);
  }
  // (a short screen opens on the gear, the stash's or the equipment's)
  if (open && !was) $<HTMLElement>('#lobby-rail [data-lt="gear"]').click();
  syncDiscard();
  if (open !== was) hooks.panels(open);
}

/** Whether the run's bottom bar is the bag's skill bar here: a desktop's lobby, laid out with its panels side by side
 *  and played with the mouse. A short or upright screen's one panel at a time, and touch (whose HUD has no bar but
 *  buttons), keep the loadout's own key bar in its panel. */
export const barLayout = (): boolean => !onePanel.matches && !isTouch();

/** Whether the bag is open where the run's bottom bar is its skill bar (`barLayout`). */
export function barInBag(): boolean {
  const menu = cachedId('menu');
  if (!menu || idHas('menu', 'hidden') || idHas('menu', 'stowed')) return false;
  return barLayout();
}

/** Whether the lobby's panels are stowed: the hero walks the village. */
export const menuStowed = (): boolean => idHas('menu', 'stowed');

/** Whether the lobby is practice, as a run is: its panels all out of the way (in the yard, its dummies to practise on:
 *  game/village.ts). */
export function lobbyPractice(): boolean {
  const menu = cachedId('menu');
  if (!menu || idHas('menu', 'hidden')) return false;
  return idHas('menu', 'stowed');
}

/** The panels put away (`stowed`), or shown (the inventory); with no argument, the one or the other. */
export function toggleMenuStowed(stowed?: boolean): void {
  openPanels((stowed ?? !menuStowed()) ? null : 'inventory');
}
// Short screens and upright tablets show one lobby panel at a time over the scene; the view moves
// so the character stands in the free space beside it (or below it, upright).
const onePanel = matchMedia('(max-height: 520px), (orientation: portrait) and (max-width: 1000px)');

export function lobbyViewShift(): { x: number; y: number } {
  if (!onePanel.matches) return { x: 0, y: 0 };
  const menu = cachedId('menu');
  if (!menu || idHas('menu', 'hidden') || idHas('menu', 'stowed')) return { x: 0, y: 0 };
  const panel = [...menu.querySelectorAll<HTMLElement>('.menu-center, .menu-right')].find((p) => p.offsetParent);
  if (!panel) return { x: 0, y: 0 };
  // (as drawn: the kit draws the panels in the page's place, `lobbyPanels.ts`)
  const r = shownBox(panel);
  return window.innerWidth > window.innerHeight ? { x: r.right / 2, y: 0 } : { x: 0, y: r.bottom / 2 };
}

/** Where the lobby's panels leave the window's top left corner free (css px; 0, 0 with the lobby out of the way or
 *  its panels at the right and the foot): right of the one panel shown on a short screen, or under it on an upright
 *  one. As drawn, so it follows a panel as it slides. */
function lobbyClearance(): { x: number; y: number } {
  const menu = cachedId('menu')!;
  if (idHas('menu', 'hidden') || idHas('menu', 'stowed') || !onePanel.matches) return { x: 0, y: 0 };
  const panel = [...menu.querySelectorAll<HTMLElement>('#lobby-rail, .menu-center, .menu-right')].filter((p) => p.offsetParent).pop();
  if (!panel) return { x: 0, y: 0 };
  const r = shownBox(panel);
  return window.innerWidth > window.innerHeight ? { x: r.right, y: 0 } : { x: 0, y: r.bottom };
}

/** where the overlays down the left were last put clear of the lobby (`#diag`'s `--clear-x`, `--clear-y`) */
let overlaysClear = '';
/** The lobby's clearance as it rests, by the way it's laid out (`restKey`), and the last one read as it was drawn:
 *  its way, and the frames it has read the same (`STILL_FRAMES` of them, it's resting: a slide's first frames may
 *  read where it starts). Forgotten whenever a panel's size changes (its content, the UI's scale, the fonts loaded:
 *  a tall screen's panel puts the overlays under its bottom). */
const restingClearance = new Map<string, { x: number; y: number }>();
let lastRead: { key: string; x: number; y: number; still: number } | null = null;
const STILL_FRAMES = 12;
const panelsResized = new ResizeObserver(() => restingClearance.clear());
let panelsWatched = false;

/** What places the lobby's panels where they rest: the window, and a short screen's panel shown. */
function restKey(): string {
  const shown = onePanel.matches ? cachedId('menu')!.dataset.tab : 'side by side';
  return `${innerWidth}x${innerHeight} ${shown}`;
}

/** the room the run's party frames leave the overlays, read for the way they're laid out (`key`): read again only as
 *  that changes or the frames' box does, not every frame (the HUD's text changes every frame, and a box read then
 *  lays the page out) */
let partyRoom: { key: string; y: number } | null = null;
const partyResized = new ResizeObserver(() => { partyRoom = null; });
let partyWatched = false;
/** the gap left between the party frames and the overlays under them (css px) */
const PARTY_GAP = 6;

/**
 * How far down the overlays go to stand under the run's party frames (css px; 0 with none shown): they stand in the
 * same top left corner, and the performance overlay lay over a partner's frame (#492).
 */
function partyClearance(): number {
  const party = cachedId('party');
  if (!party) return 0;
  if (!partyWatched) {
    partyWatched = true;
    partyResized.observe(party);
  }
  // (the frames are drawn by the engine, `partyPanel.ts`: their box is the drawn one's, which grows with a state's
  // line, so it's keyed by it too; reading it lays out the kit's panels alone, not the page)
  const box = shownBox(party);
  const key = `${innerWidth}x${innerHeight} ${classNameKept(cachedId('hud')!, true)} ${classNameKept(document.body, true)}`
    + ` ${party.childElementCount}`
    + ` ${box.top.toFixed(1)} ${box.height.toFixed(1)}`;
  if (partyRoom?.key === key) return partyRoom.y;
  let y = 0;
  if (party.offsetParent && box.height > 0) {
    const top = parseFloat(getComputedStyle($('#diag')).top) || 0;
    y = Math.max(0, box.bottom + PARTY_GAP - top);
  }
  partyRoom = { key, y };
  return y;
}

/** The lobby's clearance (`lobbyClearance`) read from the page as drawn until it rests in a way it's laid out, and
 *  from then on remembered: read every frame, it forced a layout every frame the panels slid. With the lobby out of the way, the run's party frames' (`partyClearance`). */
function clearance(): { x: number; y: number } {
  const menu = cachedId('menu')!;
  if (idHas('menu', 'hidden') || idHas('menu', 'stowed')) return { x: 0, y: partyClearance() };
  if (!panelsWatched) {
    panelsWatched = true;
    menu.querySelectorAll('#lobby-rail, .menu-center, .menu-right').forEach((el) => panelsResized.observe(el));
  }
  const key = restKey();
  const rested = restingClearance.get(key);
  if (rested) return rested;
  const drawn = lobbyClearance();
  const same = lastRead?.key === key && lastRead.x === drawn.x && lastRead.y === drawn.y;
  lastRead = { key, ...drawn, still: same ? lastRead!.still + 1 : 0 };
  if (lastRead.still >= STILL_FRAMES) restingClearance.set(key, drawn);
  return drawn;
}

/** The overlays down the left (performance, network, the battle log) kept clear of the lobby's panels and the run's
 *  party frames, once a frame while any is shown: they lay over a panel, and over a partner's frame. */
/** whether any of the overlays down the left shows, read again only after a class or a child of theirs is written */
const diagShown = readWhenWritten(() => cachedId('diag'),
  (diag) => [...diag.children].some((child) => !child.classList.contains('hidden')), false,
  { attributes: ['class'], words: false });
/** whether the co-op chat shows, read again only after its class is written */
const chatShown = readWhenWritten(() => cachedId('chat'), (chat) => !chat.classList.contains('hidden'), false,
  { attributes: ['class'], words: false });

export function clearOverlays(): void {
  const diag = cachedId('diag')!, chat = cachedId('chat');
  if (!chatShown() && !diagShown()) return;
  const lobby = clearance();
  // (the co-op chat in the bottom left corner, right of a short screen's panel: ui/chat.ts)
  const chatX = `${Math.round(lobby.x)}px`;
  if (chat && chat.style.getPropertyValue('--clear-x') !== chatX) chat.style.setProperty('--clear-x', chatX);
  // (on touch, where the player put them with a finger, with the lobby's panels out of the way: `overlayPlace.ts`)
  const free = idHas('menu', 'hidden') || idHas('menu', 'stowed');
  // (its touch button under an upright tablet's panel, never moved by the party's frames)
  const chatY = `${free ? 0 : Math.round(lobby.y)}px`;
  if (chat && chat.style.getPropertyValue('--clear-y') !== chatY) chat.style.setProperty('--clear-y', chatY);
  const { x, y } = (free && isTouch() && overlaysPlaced()) || lobby;
  const clear = `${Math.round(x)},${Math.round(y)}`;
  if (clear === overlaysClear) return;
  overlaysClear = clear;
  diag.style.setProperty('--clear-x', `${Math.round(x)}px`);
  diag.style.setProperty('--clear-y', `${Math.round(y)}px`);
}

export function markNew(items: Item[]): void { for (const it of items) newIds.add(it.id); }

/** The portal's card: its battleground's starting wave and access to the party picker. */
export function renderLobbyOptions(): void { renderStart(); renderWaveOptions(); renderTrainingOpts(); for (const f of lobbyRenders) f(); }
/** what else draws the lobby's choice as it's drawn (the war table's card, ui/warTable.ts) */
const lobbyRenders: (() => void)[] = [];
/** `f` drawn with the lobby's choice from now on. */
export const onLobbyRender = (f: () => void): void => { lobbyRenders.push(f); };

/** Write `el.textContent` only when it differs (writing the same string still fires a MutationRecord). */
const setText = (el: Element, text: string): void => { if (el.textContent !== text) el.textContent = text; };

/** Cached parsed `<svg>` templates keyed by raw markup so equipping/unequipping clones a node instead of re-parsing HTML. */
const svgTemplates = new Map<string, Element>();

/** Parse a single SVG markup string into an element (cloned from a cached template, tagged for `svgArt.ts`). */
function parseSVG(markup: string): Element {
  let tpl = svgTemplates.get(markup);
  if (!tpl) {
    const box = document.createElement('div');
    box.innerHTML = markup;
    tpl = box.firstElementChild!;
    tpl.setAttribute('data-kit-svg', markup);
    svgTemplates.set(markup, tpl);
  }
  return tpl.cloneNode(true) as Element;
}

/** a foe player's portal button with no AI heroes in the room: held off till heroes go */
const WAIT_FOR_HEROES = 'Waiting for the heroes';
/** What a portal's button says for a Versus foe player (null: not one, its usual words). */
function portalFoeStart(): string | null {
  if (!versusOn() || sideOf() !== 'mob' || !FOES_SHOWN.on) return null;
  return versusRoom.ai > 0 ? 'Lead the foes in' : WAIT_FOR_HEROES;
}

function renderStart(): void {
  const grounds = trainingSelected(), table = grounds && warTableChosen();
  const start = $<HTMLButtonElement>('#btn-start');
  const pending = table && choosingChallenge();
  const party = table && isHost();
  const busy = party && partnerInRun(), full = party && extendedParty();
  // (a Versus foe player at a portal: he leads the foes out against the room's AI heroes, or waits for a heroes' party
  // to take him along; no party of his to choose: from play, "to play before portal I need to "choose party" this is
  // also false")
  const foes = !grounds && portalFoeStart();
  const disabled = pending || busy || full || foes === WAIT_FOR_HEROES;
  if (start.disabled !== disabled) start.disabled = disabled;
  $('#war-solo').classList.toggle('hidden', !party || pending);
  setText(start, pending ? 'Select a challenge' : busy ? 'Party busy' : full ? 'Max 4 heroes'
    : party ? 'Start party' : table && isGuest() ? 'Start solo'
    : table ? (warMode() === 'custom' ? 'Begin the Battle' : warMode() === 'challenge' ? 'Begin the Challenge'
      : TRIALS[warMode() as keyof typeof TRIALS].begin)
      : grounds ? 'Enter the Training Grounds' : foes || (isCoop() ? 'Choose party' : `Enter ${BIOMES[G.arena.biome].title}`));
  const title = foes === WAIT_FOR_HEROES ? 'A party of heroes takes you along as it goes.' : pending ? 'Choose a challenge first.' : busy ? 'Wait for everyone to return or start solo.'
    : full ? 'Party battles support up to four heroes.' : !grounds ? '' : table && warMode() !== 'custom' ? 'On the clock, your time kept. No loot or score.'
    : `${table ? 'Your battle, as the table has it' : 'Replay any wave'}. No loot, score or progress.`;
  if (start.title !== title) start.title = title;
  // (the War Table picks a battleground, a portal has its own)
  const biome = G.arena.biome;
  document.querySelectorAll<HTMLButtonElement>('#opt-biome button').forEach((b) => {
    b.classList.toggle('active', b.dataset.b === biome);
  });
  // (a first visit's training unfinished: a portal's card warns, offers to skip it, and lets no one in until then; the
  // War Table stakes nothing and stays available)
  const training = !grounds && trainingPending();
  start.classList.toggle('hidden', training);
  $('#vcard .vc-training').classList.toggle('hidden', !training);
}

// The War Table uses the training controller. Each player plans locally until a party start.
let grounds = false;
export const trainingSelected = (): boolean => grounds;
/** Whether the player chose the War Table or a portal. */
export function selectTraining(on: boolean): void {
  if (on === grounds) return;
  grounds = on;
  renderLobbyOptions();
  hooks.lobbyChanged();
}

// Custom Battle options: whether the shades fight back (on), no skill cooldowns, infinite energy, and
// whether they show as shades (on) or fight in their own skins.
let groundsHarm = true, groundsNoCd = false, groundsInf = false, groundsGhosts = true;
/** The local plan. A shared start supplies the host's options directly to the run. */
export const selectedTrainingOpts = (): TrainingOpts =>
  choosingChallenge() ? readTrainingOpts({})
    : warTableChosen() && warMode() === 'challenge' ? readTrainingOpts({ trial: 'gauntlet', challenge: warChallenge() })
    : warTableChosen() && warMode() !== 'custom' ? readTrainingOpts({ trial: warMode() })
    : { harm: groundsHarm, noCd: groundsNoCd, inf: groundsInf, ghosts: groundsGhosts, ...(warTableChosen() ? { knobs: warKnobs() } : {}) };
/** The lobby's choice changed off this module (the war table's knobs): the lobby and the guests shown. */
export function lobbyChoiceChanged(): void {
  renderLobbyOptions();
  hooks.lobbyChanged();
}
/** The War Table picked an option: the lobby and the guests shown. */
export function pickTrainingOpts(harm: boolean, noCd: boolean, inf: boolean, ghosts: boolean): void {
  if (harm === groundsHarm && noCd === groundsNoCd && inf === groundsInf && ghosts === groundsGhosts) return;
  groundsHarm = harm; groundsNoCd = noCd; groundsInf = inf; groundsGhosts = ghosts;
  renderLobbyOptions();
  hooks.lobbyChanged();
}

function renderTrainingOpts(): void {
  const o = selectedTrainingOpts();
  for (const [id, on] of [['opt-harm', o.harm], ['opt-nocd', o.noCd], ['opt-inf', o.inf], ['opt-ghost', o.ghosts]] as const) {
    document.querySelectorAll<HTMLButtonElement>(`#${id} button`).forEach((b) => {
      const isOn = (b.dataset.v === '1') === on;
      if (b.classList.contains('active') !== isOn) b.classList.toggle('active', isOn);
    });
  }
}

// Starting wave: any wave up to the best one cleared and banked in the portal's biome (in the training grounds, any
// wave up to `WAVES.trainingMost`), defaulting to that best and jumping back to it when the biome or best changes.
// « and » go to the first and the best (a step of ±1000, clamped).
let startWave = 1, maxWave = 1, seen = '';
export const selectedWave = (): number => startWave;
/** The hero's best wave in each battleground, as the mode chosen counts them: banked, or in the training grounds reached. */
const startBests = (): Bests => trainingSelected() ? G.profile.records.bestReached : G.profile.records.bestBanked;
/** the last start the developer mode offers whatever was banked (`offerStartsUpTo`; 0 in play: src/dev alone sets it) */
let devStarts = 0;
/** The developer mode's (PR previews and dev builds): any start up to `wave` offered, the hero's best still the default. */
export function offerStartsUpTo(wave: number): void {
  devStarts = wave;
  renderWaveOptions();
}

function stepWave(d: number): void {
  const w = Math.min(Math.max(startWave + d, 1), maxWave);
  if (w !== startWave) { startWave = w; renderWaveOptions(); for (const f of lobbyRenders) f(); hooks.lobbyChanged(); }
}

let lastWaveHTML = '';
let lastRecordsKey = '';

/** Each equipment slot's kept DOM element and its last rendered state: updated in place on a gear swap so unchanged
 *  slots mutate nothing and `#equip` never triggers a sheet hold or full-tab re-follow. */
interface EquipSlot {
  el: HTMLElement;
  icon: Element;
  placeholder: Element | null;
  lock: Element | null;
  iconKey: string;
  placeholderKey: string;
  stateKey: string;
  item: Item | undefined;
  locked: boolean;
  main: Item | undefined;
  swaps: boolean;
}
const equipSlots = new Map<Slot, EquipSlot>();

/** Make one equipment slot's element and bind its listeners once; handlers read the live `state`. */
function makeEquipSlot(slot: Slot): EquipSlot {
  const d = document.createElement('div');
  d.className = 'eslot empty';
  d.dataset.slot = slot;
  d.dataset.kitKeyed = '';
  d.innerHTML = '<svg class="item-icon hidden"></svg>' + GLOW;
  const state: EquipSlot = {
    el: d,
    icon: d.firstElementChild!,
    placeholder: null,
    lock: null,
    iconKey: '',
    placeholderKey: '',
    stateKey: '',
    item: undefined,
    locked: false,
    main: undefined,
    swaps: false,
  };
  const label = SLOT_INFO[slot].label;
  // a slot takes the items that fit it (a one-handed weapon also fits a dual-wielder's off-hand)
  const fits = (): boolean => takesSlot(slot);
  d.addEventListener('dragover', (e) => { if (fits()) { e.preventDefault(); d.classList.add('over'); } });
  d.addEventListener('dragleave', () => d.classList.remove('over'));
  d.addEventListener('drop', (e) => {
    e.preventDefault();
    dropOnSlot(slot);
  });
  bindSlotFocus(d, slot);
  // (taken off into the inventory, which shows with it anywhere: before the stash was split, it came off at the chest
  // alone, as a click by I sent it to a stash out of sight; from play, "clicking an item on character in I mode
  // teleports it to stash")
  const how = () => (isFull(G.profile, 'inventory') ? 'Your inventory is full · ' : 'Right-click or drag to your inventory to unequip · ')
    + (atChest() ? 'drag it onto the stash to put it there · ' : '') + 'drag it onto the floor to throw it there';
  bindTooltip(d, () => {
    if (state.locked && state.main) return lockedTooltip(state.main, state.swaps);
    const it = state.item;
    if (!it) return { html: `<div class="tt-card empty"><div class="tt-name">${label}</div><div class="tt-type">Empty</div></div>`, color: '#666' };
    // a weapon in the off-hand: its damage (the implicit) counts for less
    return { ...itemTooltip(it, false)(), foot: slot === 'offhand' && it.slot === 'weapon'
      ? `In the off-hand its damage bonus (the implicit) counts at ${OFFHAND_WEAPON * 100}%<br>${how()}` : how() };
  });
  const doUnequip = () => {
    if (!state.item) return;
    if (isFull(G.profile, 'inventory')) { sayFull('Inventory full'); return; }
    unequip(G.profile, slot);
    hideTooltip();
    sfx.click();
    changed();
  };
  d.onclick = () => {
    const it = state.item;
    if (!it) return;
    // (a left click wears and takes off nothing, a right click does: from the owner, "left click should not equip,
    // right click should equip", a click being the end of a grab)
    if (!isTouch()) return;
    if (longPressClick()) return;
    openItemSheet(it, false, 'Unequip', isFull(G.profile, 'inventory') ? null : doUnequip,
      throwsAllowed() ? () => { toss(discardEquipped(G.profile, slot)); newIds.delete(it.id); sfx.salvage(); changed(); }
        : null);
  };
  // (a long press is a context menu on Android: on touch it lights the slot's items, and unequips nothing)
  d.oncontextmenu = (e) => {
    if (!state.item) return;
    e.preventDefault();
    if (!isTouch()) doUnequip();
  };
  makeDraggable(d, () => (state.item ? { from: 'equip', item: state.item, slot } : null), false);
  equipSlots.set(slot, state);
  return state;
}

function renderWaveOptions(): void {
  // (a portal is its biome's)
  const s = G.arena.biome, grounds = trainingSelected();
  const bests = startBests();
  const best = bestStart(bests, s);
  const key = `${G.profile.classId}:${grounds}:${s}:${best}:${devStarts}`;
  if (key !== seen) {
    seen = key; startWave = best;
    maxWave = grounds ? Math.max(best, devStarts, WAVES.trainingMost) : Math.max(best, devStarts);
  }
  const wave = startWave;
  const box = $('#opt-wave');
  const html = `Wave ${wave}${wave % WAVES.bossEvery === 0 ? ' <small>Boss</small>' : ''}`;
  if (html !== lastWaveHTML) {
    lastWaveHTML = html;
    $('.wv-val', box).innerHTML = html;
  }
  box.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    const dis = Number(b.dataset.d) < 0 ? startWave <= 1 : startWave >= maxWave;
    if (b.disabled !== dis) b.disabled = dis;
  });
}

let lastDollsClass = '';

// Let a stable focus warm the equipment icons, including their first engine layout. A quick
// flick through classes doesn't need them. The live menu still reads the actual saved items.
let candidate: typeof G.player | undefined, nextCell = -1, nextSkill = 0;
// The actual save is read again on Enter. Keep just the focused grid until that first render.
const preparedCells = new Map<string, StoreCell>();
function fitClosedBag(): void {
  if (!G.player) return;
  // A return to the current class has no spare. Its hidden panel also needs to
  // keep its layout, including when the player has browsed another class first.
  const focus = hallSlots()[hallFocus()];
  const next = focus?.id === G.player.cls.id ? G.player : focusedSpare();
  if (candidate !== next) {
    candidate = next;
    nextCell = -1;
    nextSkill = 0;
    if (next) preparedCells.clear();
    return;
  }
  if (!next || !idHas('menu', 'hidden') || !idOpen('heroes')) return;
  if (nextCell === Infinity) {
    // One bound skill per hidden frame, after the bag has had its turn.
    if (next !== G.player && nextSkill < SKILL_KEYS.length && !isTouch()) warmHallSkill(next, SKILL_KEYS[nextSkill++]);
    return;
  }
  if (nextCell < 0) {
    renderOutfit(next.cls, next.equipped);
    prepareBag();
    nextCell = 0;
    return;
  }
  const profile = next === G.player ? G.profile : focus?.profile;
  if (!profile || profile.classId !== next.cls.id) return;
  // One icon per frame, even for a full bag. Leave the chest alone until the real render.
  if (nextCell < profile.inventory.length) {
    const item = profile.inventory[nextCell++];
    preparedCells.set(item.id, stashCells.get(item) ?? stashCell(item));
    return;
  }
  renderStore('inventory', equippedPower(profile), profile);
  nextCell = Infinity;
}

/** Split the page's writes from the kit's follow of them (lab behind). */
export const menuWork = { calls: 0, options: 0, gear: 0, stats: 0, stores: 0, skills: 0 };

export function renderMenu(recompute = true): void {
  waitingBag?.();
  const began = perfClock.now();
  const p = G.profile;
  renderStart();
  renderWaveOptions();
  setText($('#btn-saves'), `Save slot ${saveSlot()}`);
  const r = p.records;
  const recordsKey = `${r.bestWave}:${r.bestScore}:${r.runs}:${r.banked}`;
  if (recordsKey !== lastRecordsKey) {
    lastRecordsKey = recordsKey;
    const rec = (icon: string, value: string | number, label: string) =>
      `<div class="rec"><span class="rec-icon">${icon}</span><span class="rec-val">${value}</span><span class="rec-label">${label}</span></div>`;
    $('.records').innerHTML = rec('⚔', r.bestWave, 'Best wave') + rec('✦', r.bestScore.toLocaleString(), 'Best score')
      + rec('⟳', r.runs, 'Runs') + rec(CONTROL_ICONS.bank, r.banked, 'Items banked');
  }

  // equipment (each slot's element kept in place; only the slot(s) whose item or lock changed are updated)
  const gear = perfClock.now();
  focusSlot(null);
  renderOutfit(CLASSES[p.classId], p.equipped);

  // stats
  const stats = perfClock.now();
  if (recompute) G.player.recomputeStats(p.equipped);
  const rows = $('#stats');
  if (!rows.closest('.tab-page.off')) renderAttributes(rows);

  // the inventory, and the stash (shown at the chest alone; each item in its cell, where the player left it: never
  // sorted, but the stat filter, while one is set, draws its matches first)
  const stores = perfClock.now();
  renderStashFilter();
  const eqPower = equippedPower(p);
  for (const store of STORES) renderStore(store, eqPower);
  preparedCells.clear();

  const skills = perfClock.now();
  renderLoadoutEditor();
  menuWork.calls++;
  menuWork.options += gear - began;
  menuWork.gear += stats - gear;
  menuWork.stats += stores - stats;
  menuWork.stores += skills - stores;
  menuWork.skills += perfClock.now() - skills;
}

function renderOutfit(cls: typeof G.player.cls, equipped: typeof G.profile.equipped): void {
  setText($('.lo-title'), cls.book);
  if (lastDollsClass !== cls.id) {
    lastDollsClass = cls.id;
    document.querySelectorAll<HTMLElement>('#equip .doll').forEach((d) => d.classList.toggle('hidden', d.dataset.class !== cls.id));
  }
  const eq = $('#equip');
  if (eq.dataset.kitKeyed === undefined) eq.dataset.kitKeyed = '';
  const main = equipped.weapon;
  const swaps = !cls.excludeSlots?.includes('offhand');
  for (const slot of SLOTS) {
    let entry = equipSlots.get(slot);
    if (!entry) entry = makeEquipSlot(slot);
    if (entry.el.parentElement !== eq) eq.appendChild(entry.el);
    const it = equipped[slot];
    // the off-hand of a two-hander: locked, and the tooltip says why
    const locked = slot === 'offhand' && !it && !!main && isTwoHanded(main, cls);
    const placeholderKey = it ? '' : basesFor(slot, cls)[0];
    const stateKey = `${placeholderKey}|${it?.id ?? ''}|${locked ? main!.id : ''}`;
    entry.item = it;
    entry.locked = locked;
    entry.main = main;
    entry.swaps = swaps;
    if (stateKey === entry.stateKey) continue;
    entry.stateKey = stateKey;
    const d = entry.el;
    d.classList.toggle('empty', !it);
    d.classList.toggle('locked', locked);
    const color = it ? rarityOf(it.rarity).color : '#666';
    const shadow = `inset 0 0 0 1px ${it ? color : 'rgba(160,124,70,.5)'}`;
    if (d.style.boxShadow !== shadow) d.style.boxShadow = shadow;
    if (d.style.getPropertyValue('--c') !== color) d.style.setProperty('--c', color);
    // an icon only: the slot's name and the item's are in the tooltips
    const label = SLOT_INFO[slot].label;
    const aria = locked ? `${label}: locked, both hands are on the ${main!.name}` : `${label}: ${it ? it.name : 'empty'}`;
    if (d.getAttribute('aria-label') !== aria) d.setAttribute('aria-label', aria);
    if (it) { if (!d.draggable) d.draggable = true; }
    else if (d.hasAttribute('draggable')) d.removeAttribute('draggable');
    if (it) {
      if (it.id !== entry.iconKey) {
        entry.iconKey = it.id;
        const next = parseSVG(itemIconSVG(it));
        entry.icon.replaceWith(next);
        entry.icon = next;
      }
      entry.icon.classList.remove('hidden');
      entry.placeholder?.classList.add('hidden');
    } else {
      if (placeholderKey !== entry.placeholderKey || !entry.placeholder) {
        entry.placeholderKey = placeholderKey;
        const next = parseSVG(slotPlaceholderSVG(slot, cls));
        if (entry.placeholder) entry.placeholder.replaceWith(next);
        else d.insertBefore(next, entry.icon);
        entry.placeholder = next;
      }
      entry.placeholder.classList.remove('hidden');
      entry.icon.classList.add('hidden');
    }
    if (locked && !entry.lock) {
      entry.lock = parseSVG(LOCK);
      d.appendChild(entry.lock);
    }
    entry.lock?.classList.toggle('hidden', !locked);
  }
}

function equippedPower(p: typeof G.profile): Map<Slot, number> {
  const power = new Map<Slot, number>();
  if (!p.inventory.length && !p.stash.length) return power;
  for (const slot of SLOTS) {
    const item = p.equipped[slot];
    if (item) power.set(slot, itemPower(item));
  }
  return power;
}

/** A store's grid: its count, and its cells, each its item or empty (`Profile.cells`: a move or a bank leaves every
 *  other item where it stands); with a stat filter set, its matches first and the empty cells after them. */
function renderStore(store: StoreId, eqPower: Map<Slot, number>, preview?: typeof G.profile): void {
  const profile = preview ?? G.profile;
  const items = profile[store], size = RUN.stores[store];
  const asked = exchanging && storeOf(G.profile, exchanging.id) === otherStore(store) ? ' · tap to exchange' : '';
  if (store === 'inventory') $('.stash-head').classList.toggle('exchanging', !!asked);
  setText($(`#${store}-count`), `(${items.length}/${size})${asked}`);
  const grid = $(`#${store}`);
  // (its cells keyed for the kit: kept and moved as the list changes, `followKeyed` in ui/kit/sheet.ts)
  if (grid.dataset.kitKeyed === undefined) grid.dataset.kitKeyed = '';
  const empty = (emptyCells[store] ??= []);
  if (!items.length && grid.firstElementChild === empty[0] && grid.childElementCount === size
    && !grid.querySelector('[data-item]')) return;
  // Only the live hero owns the active filter. Reconcile his sort order and marks on opening.
  const inCells = !!preview || (STORE_CELLS.kept && !filterSet());
  const shown: (Item | null)[] = inCells ? itemsByCell(items, cellsOf(profile, store)) : sortStash(items);
  for (let i = shown.length; i < size; i++) shown.push(null);
  const cells: HTMLElement[] = [];
  shown.forEach((it, at) => {
    if (!it) {
      cells.push(empty[at] ??= emptyCell(at));
      return;
    }
    const d = stashCells.get(it)?.el ?? preparedCells.get(it.id)?.reuse(it) ?? stashCell(it).el;
    const eqp = eqPower.get(it.slot);
    const names = 'sitem' + (newIds.has(it.id) ? ' new' : '') + (eqp === undefined || itemPower(it) > eqp ? ' up' : '')
      + (preview || matchesFilter(it) ? '' : ' filtered') + (it === exchanging ? ' exchanging' : '');
    if (d.className !== names) d.className = names;
    cells.push(d);
  });
  // (remove departed cells first: otherwise removing cell #0 shifts all the remaining cells via `insertBefore`)
  const keep = new Set<Element>(cells);
  for (let i = grid.children.length - 1; i >= 0; i--) {
    const child = grid.children[i];
    if (!keep.has(child)) child.remove();
  }
  // (each left where it stands if it stands there already: a change of gear moves a cell or two)
  cells.forEach((cell, i) => {
    if (grid.children[i] !== cell) grid.insertBefore(cell, grid.children[i] ?? null);
  });
}

/** the two stores, in the order they're drawn */
const STORES: StoreId[] = ['inventory', 'stash'];

/** Whether the stash's chest is open and its grid shows under the inventory. */
const atChest = (): boolean => panelsOpen() === 'chest';

/** Whether the item dragged now may be let go on `store`'s grid: worn gear taken off, an item of the other store
 *  (the stash's grid takes drops at the chest alone, where it shows), or an item of its own put in another cell
 *  (`rearranges`). A full store takes one from the other only onto an item of its own (`onto`, its id; none:
 *  anywhere on the grid, as its outline while a drag is held asks: the grids that take it are lit, not each cell,
 *  as every cell of the item's own store does), the two exchanged. */
function takesDrop(store: StoreId, onto?: string | null): boolean {
  if (!drag || (store === 'stash' && !atChest())) return false;
  if (drag.from === store) return rearranges(onto);
  if (drag.from === 'equip' && onto && swapSlot(onto)) return true;
  if (!isFull(G.profile, store)) return true;
  return drag.from !== 'equip' && onto !== null && onto !== undefined;
}

/** whether worn gear dragged onto a stored piece (or to the other hand) swaps with it (`lab wearswaps --canary`:
 *  off, as before, which its first step must catch) */
export const WORN_SWAPS = { on: true };

/** The slot the stored item `onto` is put on in when worn gear dragged now is let go onto it, so the two change
 *  places, the worn one into its cell and a full store taking it (from the owner: "we need swap without free slot,
 *  users complained"; taken off into the first free cell, a full inventory refused it): its own slot, or the hand
 *  whose wearing takes the dragged one off (a worn shield onto a two-hander, a worn two-hander onto a shield). Null:
 *  none, or the store hasn't the room for all it takes off (`wears`). */
function swapSlot(onto: string): Slot | null {
  if (!drag || drag.from !== 'equip' || !WORN_SWAPS.on || tradeLocked.has(onto)) return null;
  const item = [...G.profile.inventory, ...G.profile.stash].find((it) => it.id === onto);
  const slot = item ? slotToSwap(G.profile.equipped, drag.slot, item, handsOf(G.profile)) : null;
  return item && slot && wears(item, slot) ? slot : null;
}

/** Whether the stored `item` put on in `slot` goes on: it fits the slot, and there's room for what it takes off
 *  (a two-hander over a one-hander and a shield takes two off: the item's cell and a free one, of its own store or
 *  the open other: `spareOf`). */
function wears(item: Item, slot: Slot): boolean {
  const store = storeOf(G.profile, item.id);
  const hands = handsOf(G.profile);
  if (!store || tradeLocked.has(item.id) || !hands.slotsFor(item).includes(slot)) return false;
  const spare = spareOf(item.id);
  const own = roomOf(G.profile, store);
  return placesOff(G.profile.equipped, item, slot, hands, own, spare && roomOf(G.profile, spare)) !== null;
}

/** The other store a second piece taken off for the stored item `id` may go to, where it's open (from the owner:
 *  "should only move to stash if stash is open"): an item of the stash's puts it in the inventory, always open;
 *  an item of the inventory's in the stash only at the chest, where it shows. */
function spareOf(id: string): StoreId | undefined {
  const store = storeOf(G.profile, id);
  if (store === 'stash') return 'inventory';
  return store === 'inventory' && atChest() ? 'stash' : undefined;
}

/** What's full where a stored item can't go on for want of a cell: its store, and the open other one. */
function fullFor(it: Item): string {
  const store = storeOf(G.profile, it.id) ?? 'inventory';
  return spareOf(it.id) ? 'Inventory and stash full' : `${titled(store)} full`;
}

/** A store's name as a message begins with it. */
const titled = (store: StoreId): string => store[0].toUpperCase() + store.slice(1);

/** whether a click refused for want of a cell says so over the hero (`lab wearswaps --canary silent`: off, as
 *  before, which its click steps must catch) */
export const SAY_FULL = { on: true };

/** `text` said over the hero, as the floor says a pickup with no room (`Inventory full`, `game/groundItems.ts`;
 *  from the owner, of a worn piece clicked with the inventory full: "need a message"). */
function sayFull(text: string): void {
  if (!SAY_FULL.on) return;
  floatText(G.player.pos.x, 2.6, G.player.pos.z, text, 'info', '#ffcf70');
  // (the knock a skill not ready gives: a soft no)
  sfx.denied('cooldown');
}

/** Whether the item dragged now, let go on its own store's grid onto `onto` (an item's id; null or none: an empty
 *  cell or a gap), moves there: onto another item (the two swap cells) or an empty cell, while the grid draws the
 *  cells (not under a stat filter, whose order isn't theirs). */
function rearranges(onto?: string | null): boolean {
  if (!drag || !STORE_CELLS.kept || filterSet() || onto === drag.item.id) return false;
  return true;
}

/** whether an item let go onto an item of the other store exchanges them (`lab ui --states storesExchange --canary`
 *  turns it off) */
export const STORE_EXCHANGE = { on: true };

/** On touch, the item the sheet's Exchange picked: the next tap on an item of the other store exchanges the two, a tap
 *  anywhere else lets it go (a drag's drop onto an item does it with the mouse). */
let exchanging: Item | null = null;

/** The sheet's Exchange: `it` picked, its cell marked and the other store's title asking for a tap. */
function pickToExchange(it: Item): void {
  exchanging = it;
  sfx.click();
  renderMenu(false);
}

/** A tap on `it` while an item is picked: the two exchanged if `it` is in the other store (true: nothing else to
 *  do), else the pick let go. */
function exchangeFrom(it: Item): boolean {
  const picked = exchanging;
  if (!picked) return false;
  exchanging = null;
  const done = STORE_EXCHANGE.on && storeOf(G.profile, picked.id) !== storeOf(G.profile, it.id)
    && exchangeItems(G.profile, picked.id, it.id);
  if (done) {
    newIds.delete(picked.id);
    sfx.click();
    changed();
  } else {
    renderMenu(false);
  }
  return done;
}

/** The empty cell `target` is, by its place in its grid (none: an item's cell or the grid's gaps). */
function cellUnder(target: EventTarget | null): number | undefined {
  // (a filter draws its matches first, so a cell's place in the grid is no cell of the store's then)
  if (!(target instanceof HTMLElement) || target.dataset.cell === undefined || target.dataset.item) return undefined;
  if (!STORE_CELLS.kept || filterSet()) return undefined;
  return Number(target.dataset.cell);
}

/** whether each store item is drawn in its own cell (`lab storecells --canary` turns it off: the grid sorted by
 *  rarity, then power, as it was drawn before cells were kept) */
export const STORE_CELLS = { kept: true };

/** The id of the store item whose cell `target` is in, or null (an empty cell, the grid's gaps). */
function itemUnder(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  return target.closest<HTMLElement>('.sitem[data-item]')?.dataset.item ?? null;
}

/** each store item's cell and each store's empty cells after them, kept from one render to the next: made again on
 *  every change of gear, all 60 were new elements, and the kit drew their panels and pictures again after them. With 54
 *  items held, an item taken off was a drop of 21 ms and a frame of 26 after it (from play: "FPS drops to 115 from
 *  144, when removing the item from character into inventory"; `lab village --only itemsDragged`). An item is its
 *  own key: taken off and put on, it is the one object in the stash's list or a slot. */
const stashCells = new WeakMap<Item, StoreCell>();
interface StoreCell {
  el: HTMLElement;
  reuse(live: Item): HTMLElement | undefined;
}
const emptyCells: Partial<Record<StoreId, HTMLElement[]>> = {};

/** An empty cell of a store, the `at`th of its grid (an item dropped on it goes there). */
function emptyCell(at: number): HTMLElement {
  const d = document.createElement('div');
  d.dataset.cell = String(at);
  d.className = 'sitem';
  d.style.cursor = 'var(--cursor)';
  return d;
}

/** A store item's cell: its icon, its tooltip, and what a click, a right-click and a drag of it do (the store it's in
 *  read as it's used: a cell goes with its item from one store's grid to the other's). Its class names are the
 *  render's, which change with what he wears. */
function stashCell(it: Item): StoreCell {
  const d = document.createElement('div');
  const color = rarityOf(it.rarity).color;
  d.style.setProperty('--c', color);
  d.style.color = color;
  d.dataset.slot = it.slot;
  d.dataset.item = it.id;
  const iconMarkup = itemIconSVG(it);
  d.innerHTML = iconMarkup + GLOW;
  d.firstElementChild?.setAttribute('data-kit-svg', iconMarkup);
  bindSlotFocus(d, it.slot);
  bindTooltip(d, () => ({ ...itemTooltip(it)(), foot: cellFoot(it) }));
  const equip = () => {
    if (!wears(it, slotToWear(G.profile, it))) { sayFull(fullFor(it)); return; }
    newIds.delete(it.id);
    equipItem(G.profile, it.id, undefined, { spare: spareOf(it.id) });
    hideTooltip();
    sfx.click();
    changed();
  };
  const throwOut = () => { newIds.delete(it.id); toss(discard(G.profile, it.id)); };
  // (at the chest: to the other store, or nothing where it's full; the touch sheet's Move says which)
  const move = () => {
    const into = otherStore(storeOf(G.profile, it.id) ?? 'inventory');
    if (isFull(G.profile, into)) { sayFull(`${titled(into)} full`); return; }
    if (!moveItem(G.profile, it.id)) return;
    newIds.delete(it.id);
    hideTooltip();
    sfx.click();
    changed();
  };
  d.onclick = (e) => {
    if (longPressClick()) return;
    if (isTouch() && exchangeFrom(it)) return;
    if (isTouch()) {
      const dropIt = throwsAllowed() ? () => { throwOut(); sfx.salvage(); changed(); } : null;
      openItemSheet(it, true, 'Equip', wears(it, slotToWear(G.profile, it)) ? equip : null, dropIt,
        atChest() ? move : undefined);
      return;
    }
    // (a left click wears nothing, a right click does: from the owner, "left click should not equip, right click
    // should equip")
    if (!e.shiftKey) return;
    if (!throwsAllowed()) return;
    throwOut();
    hideTooltip();
    sfx.salvage();
    changed();
  };
  d.oncontextmenu = (e) => {
    e.preventDefault();
    if (isTouch()) return;
    if (atChest() && e.shiftKey) move();
    else equip();
  };
  makeDraggable(d, () => ({ from: storeOf(G.profile, it.id) ?? 'inventory', item: it, slot: it.slot }));
  const cell: StoreCell = {
    el: d,
    // A fresh load makes new Item objects. Reuse only identical artwork and slot bindings.
    // All handlers above close over this variable, including the tooltip and drag payload.
    reuse(live) {
      if (it.slot !== live.slot || it.base !== live.base || it.rarity !== live.rarity || it.school !== live.school) {
        return undefined;
      }
      stashCells.delete(it);
      it = live;
      stashCells.set(it, cell);
      return d;
    },
  };
  stashCells.set(it, cell);
  return cell;
}

/** What a store item's card says at its foot: what a click, a right-click and a drag do with it where it's shown. */
function cellFoot(it: Item): string {
  const equip = wears(it, slotToWear(G.profile, it)) ? 'Right-click or drag to equip'
    : `Equipping it takes off two items: ${fullFor(it)}, free a slot first`;
  return `${equip}${moveFoot(it)}`;
}

/** The rest of a store item's tooltip foot, after how it's equipped: how it moves and is thrown. */
function moveFoot(it: Item): string {
  if (!throwsAllowed()) return '';
  if (!atChest()) return ' · Shift-click, or drag it onto the floor, to throw it there';
  const into = otherStore(storeOf(G.profile, it.id) ?? 'inventory');
  const move = isFull(G.profile, into) ? `your ${into} is full: drag it onto an item there to exchange them`
    : `Shift-right-click or drag to move it to your ${into}`;
  return ` · ${move} · Shift-click, or drag it onto the floor, to throw it there`;
}

// --- touch: a tapped item opens a sheet with its card and what can be done with it ----
/** `move`: a store item's at the chest, to the other store (its button says which, and is off where that's full). */
/** `dropIt`: thrown on the floor, or none where there's no floor to throw it on. */
function openItemSheet(it: Item, compare: boolean, label: string, act: (() => void) | null,
  dropIt: (() => void) | null, move?: () => void): void {
  hideTooltip();
  const box = $('#item-sheet');
  const close = () => box.classList.add('hidden');
  $('.is-card', box).innerHTML = itemTooltip(it, compare)().html;
  const into = otherStore(storeOf(G.profile, it.id) ?? 'inventory');
  const shift = $<HTMLButtonElement>('.is-move', box);
  shift.classList.toggle('hidden', !move);
  // (where that's full, the button picks this item to exchange: the next tap on an item there swaps the two)
  const full = isFull(G.profile, into);
  shift.disabled = false;
  shift.textContent = full ? `Exchange with ${into}` : `To ${into}`;
  shift.onclick = () => {
    close();
    if (full) pickToExchange(it);
    else move?.();
  };
  const a = $<HTMLButtonElement>('.is-a', box);
  a.textContent = act ? label : `${label} (inventory full)`;
  a.className = 'btn primary is-a';
  a.disabled = !act;
  a.onclick = () => { close(); act?.(); };
  const salvage = $('.is-salvage', box);
  salvage.classList.toggle('hidden', !dropIt);
  salvage.onclick = () => { close(); dropIt?.(); };
  $('.is-close', box).onclick = () => { sfx.click(); close(); };
  box.onclick = (e) => { if (e.target === box) close(); };
  box.classList.remove('hidden');
}

// --- slot focus -------------------------------------------------------------------
// Hovering an equipment slot lights up every stash item that fits it (and dims the
// rest); hovering a stash item lights up the slot it goes into.
// (its pulse, arc and sheen each a layer the compositor moves: styles/_items.scss)
const GLOW = '<span class="slot-glow"><span class="glow-steady"></span><span class="glow-bright"></span>'
  + '<span class="glow-arc"><span></span></span><span class="glow-sheen"><span></span></span></span>';
/** a padlock over the off-hand while a two-handed weapon takes both hands */
export const LOCK = '<svg class="slot-lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5" '
  + 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
  + '<rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor"/>'
  + '<circle cx="12" cy="15.2" r="1.6" fill="#141214"/><rect x="11.2" y="15.5" width="1.6" height="3" fill="#141214"/></svg>';

/** The off-hand's tooltip while the two-handed `weapon` takes both hands (`swaps`: the class has off-hands to equip). */
export function lockedTooltip(weapon: Item, swaps: boolean): { html: string; color: string; foot?: string } {
  const html = '<div class="tt-card empty"><div class="tt-name">Off-hand</div><div class="tt-type">Locked</div>'
    + `<div class="tt-desc">Both hands are on the two-handed ${weapon.name}.</div></div>`;
  return { html, color: '#666', foot: swaps ? 'Equipping an off-hand puts the two-hander back in the stash' : undefined };
}

/** how long the pointer rests on an item before the others that fit its slot light up (ms; the item itself is lit at
 *  once, and they all go out the moment it leaves): run across the stash, only the item under it lights. Each change
 *  of focus restyles the items whose look changes, and with every change at once moving between items fast halved
 *  the frames (tools/stalls `--scenario sweep --item-ms 100`). */
export const FOCUS_DELAY_MS = 200;
let focused: Slot | null = null;
let focal: HTMLElement | null = null;
let pending: ReturnType<typeof setTimeout> | undefined;

/** Lights `el`, the item under the pointer, and runs the glow's loops on it (`.focal`); null puts it out. */
function markFocal(el: HTMLElement | null): void {
  if (focal === el) return;
  focal?.classList.remove('focal');
  el?.classList.add('focal');
  focal = el;
}

/** Lights the items that fit `slot` and dims the rest, changing only the items that differ; null puts them all back as
 *  they were, the item under the pointer too. Now, whatever was waiting. */
function focusSlot(slot: Slot | null): void {
  clearTimeout(pending);
  if (slot === null) markFocal(null);
  if (slot === focused) return;
  focused = slot;
  const menu = $('#menu');
  menu.classList.toggle('slot-focus', slot !== null);
  menu.querySelectorAll<HTMLElement>('.sitem, .eslot').forEach((n) => n.classList.toggle('match', n.dataset.slot === slot));
}

/** The pointer on `el`: it lit at once, the others that fit `slot` once it has rested `FOCUS_DELAY_MS`. */
function pointAt(el: HTMLElement, slot: Slot): void {
  markFocal(el);
  clearTimeout(pending);
  pending = setTimeout(() => focusSlot(slot), FOCUS_DELAY_MS);
}

/** whether the finger's last press on an item rested `FOCUS_DELAY_MS` (a long press: it lights, and opens no sheet) */
let pressedLong = false;
/** the finger's last press on an item: when it came (its event's own time, ms), and whether its slot was lit already */
let press = { at: 0, lit: false };

/** A finger down on `el` at `at`: the light of another slot put out, `el` lit at once and the others that fit `slot`
 *  once it has rested `FOCUS_DELAY_MS` (a long press). */
function pressAt(el: HTMLElement, slot: Slot, at: number): void {
  if (focused !== slot) focusSlot(null);
  press = { at, lit: focused === slot };
  markFocal(el);
  clearTimeout(pending);
  pressedLong = false;
  pending = setTimeout(() => {
    pressedLong = true;
    focusSlot(slot);
  }, FOCUS_DELAY_MS);
}

/** The finger lifted from an item at `at`: a long press's light stays till the next tap; a tap's goes, if it came. A
 *  press is long only if the finger rested that long by the events' own times too: on a slow page the timer fires
 *  before the lift is heard, and a quick tap was taken for a long press and opened no sheet. (Not by those times alone:
 *  the lab lifts its finger once the page has heard it land, a long press by them on a slow PC.) */
function liftAt(at: number): void {
  if (at - press.at < FOCUS_DELAY_MS) pressedLong = false;
  if (pressedLong) return;
  clearTimeout(pending);
  if (!press.lit) focusSlot(null);
}

/** Whether a click on an item ends a long press, which lights its slot's items alone: the browser clicks after one
 *  too (on a stash item, its sheet opened with the light). Its card, which the tap's tooltip pinned, is put away. */
function longPressClick(): boolean {
  if (!isTouch() || !pressedLong) return false;
  hideTooltip();
  return true;
}

// On touch the light stays once the finger lifts (it went out with it, a moment after it came): a tap on a lit item
// keeps it, its sheet's buttons too; a tap anywhere else puts it out, and so does equipping (the menu drawn again).
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || !(e.target instanceof Element)) return;
  if (!e.target.closest('.sitem[data-slot], .eslot, #item-sheet')) focusSlot(null);
  // (the engine's canvas takes the press first, then the kit tells it to the element drawn there: `kit/forward.ts`)
  if (exchanging && e.target !== G.renderer.domElement && !e.target.closest('.sitem[data-item]')) {
    exchanging = null;
    renderMenu(false);
  }
}, true);

function bindSlotFocus(el: HTMLElement, slot: Slot): void {
  el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch' && !drag) pointAt(el, slot); });
  el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') focusSlot(null); });
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') pressAt(el, slot, e.timeStamp); });
  const lift = (e: PointerEvent) => { if (e.pointerType === 'touch') liftAt(e.timeStamp); };
  el.addEventListener('pointerup', lift);
  el.addEventListener('pointercancel', lift);
}

// --- item drag & drop -------------------------------------------------------------
/** `from`: the store an item came from, or what he wears; `slot`: where an equipped item came from (a weapon can
 *  sit in the off-hand) */
interface ItemDrag { from: StoreId | 'equip'; item: Item; slot: Slot }
let drag: ItemDrag | null = null;

function makeDraggable(el: HTMLElement, payload: ItemDrag | (() => ItemDrag | null), mark = true): void {
  if (mark) el.draggable = true;
  el.addEventListener('dragstart', (e) => {
    // (a long press on Android starts a drag: on touch it lights the slot's items instead)
    if (isTouch()) { e.preventDefault(); return; }
    const got = typeof payload === 'function' ? payload() : payload;
    if (!got) { e.preventDefault(); return; }
    drag = got;
    liftStart(el);
    hideTooltip();
    focusSlot(null);
    e.dataTransfer!.effectAllowed = 'move';
    e.dataTransfer!.setData('text/plain', got.item.id);
    for (const slot of document.querySelectorAll<HTMLElement>('.eslot[data-slot]')) {
      if (takesSlot(slot.dataset.slot as Slot)) slot.classList.add('droppable');
    }
    for (const store of STORES) lightDrops(store);
  });
  el.addEventListener('dragend', () => endDrag());
}

/** Whether the item dragged now goes on in the equipment slot `slot`: a stored item that fits it with the room for
 *  what it takes off (`wears`), or a worn one-hander moved to the other hand (a dual-wielder's, `swapWorn`). */
function takesSlot(slot: Slot): boolean {
  if (!drag) return false;
  if (drag.from !== 'equip') return wears(drag.item, slot);
  const other = G.profile.equipped[slot];
  return WORN_SWAPS.on && drag.slot !== slot && slotsFor(G.profile, drag.item).includes(slot)
    && (!other || slotsFor(G.profile, other).includes(drag.slot));
}

/** `store`'s grid lit while an item is dragged, where its drop is taken: the grid where any cell takes it (from the
 *  owner: "if every cell lights up, lets light up the container instead"), else each item that does; worn gear lights
 *  the items it swaps with either way, the rest dimmed. */
function lightDrops(store: StoreId): void {
  const whole = takesDrop(store);
  if (whole) $(`#${store}`).classList.add('droppable');
  // (worn gear lights the items it swaps with too, where the grid takes it whole: from play, of a staff dragged from
  // its slot over a grid with a free cell, "where is staff highlight?", "you highlight only when I hover")
  const swaps = drag?.from === 'equip';
  if (whole && !swaps) return;
  for (const cell of document.querySelectorAll<HTMLElement>(`#${store} .sitem[data-item]`)) {
    const id = cell.dataset.item!;
    if (whole ? !swapSlot(id) : !takesDrop(store, id)) continue;
    cell.classList.add('droppable');
    // (the rest of its grid dimmed, each lit one keeping its rarity's ring: `stashSheet.ts`; the class on the grid,
    // not the menu: put on `#menu` and taken off with a drop, every sheet restyled and a cell of the grid laid out
    // again was drawn where it stood, `lab village --only itemsDragged`)
    $(`#${store}`).classList.add('picks');
  }
}

/** The stored item a drop at `e` on `store`'s grid goes onto: the one under the pointer, or the one moved
 *  out from under it into the dragged item's cell (`dragLift.ts`). */
function ontoIn(e: DragEvent, store: StoreId): string | null {
  const hovered = hoveredAt(e);
  const id = hovered?.dataset.item;
  if (id && hovered.closest<HTMLElement>('.store')?.dataset.store === store) return id;
  return itemUnder(e.target);
}

/** The item or slot a drag at `e` is over where its own handlers aren't told (`dragLift.ts`: drawn under the
 *  pointer is another's, the lifted cell or a moved one), or null: a slot's are told over it, a grid's over the
 *  grid. */
function awayFrom(e: DragEvent): HTMLElement | null {
  const hovered = hoveredAt(e);
  if (!hovered || !(e.target instanceof Node)) return hovered;
  const home = hovered.dataset.slot ? hovered : hovered.closest('.store');
  return home?.contains(e.target) ? null : hovered;
}

/** Whether `hovered` (a stored item, an equipment slot) takes the item dragged now. */
function takesAt(hovered: HTMLElement): boolean {
  if (hovered.dataset.slot) return takesSlot(hovered.dataset.slot as Slot);
  const store = hovered.closest<HTMLElement>('.store')?.dataset.store as StoreId | undefined;
  return !!store && takesDrop(store, hovered.dataset.item);
}

/** The item dragged now let go on `into`'s grid: onto the item `onto` the two swap, in one store or across the
 *  two; onto the empty cell `at`, there; anywhere else on the grid, the first free cell. */
function dropOnStore(into: StoreId, onto: string | null, at: number | undefined): void {
  if (!drag || !takesDrop(into, onto)) return;
  if (drag.from === into) placeWithin(G.profile, drag.item.id, onto, at);
  else if (drag.from === 'equip') {
    const wearing = onto ? swapSlot(onto) : null;
    if (onto && wearing) equipItem(G.profile, onto, wearing, { dropped: drag.slot, spare: spareOf(onto) });
    else unequip(G.profile, drag.slot, into, at);
  }
  else if (onto && STORE_EXCHANGE.on) exchangeItems(G.profile, drag.item.id, onto);
  else moveItem(G.profile, drag.item.id, into, at);
  sfx.click();
  endDrag(true);
  changed();
}

/** The item dragged now let go on the equipment slot `slot`: put on there, or the hands swapped. */
function dropOnSlot(slot: Slot): void {
  if (!drag || !takesSlot(slot)) return;
  if (drag.from === 'equip') swapWorn(G.profile, drag.slot, slot);
  else {
    newIds.delete(drag.item.id);
    equipItem(G.profile, drag.item.id, slot, { spare: spareOf(drag.item.id) });
  }
  sfx.click();
  endDrag(true);
  changed();
}

/** What moves into the dragged item's cell while the pointer is over `hovered` (`dragLift.ts`): the item a drop
 *  there swaps with, the dragged one going to its place (a stored item; a worn one, the slot's piece or the
 *  hand's whose wearing takes the first piece off), or none where a drop there swaps nothing. */
function moverFor(hovered: HTMLElement): HTMLElement | null {
  if (!drag) return null;
  const id = hovered.dataset.item;
  if (id) {
    const store = hovered.closest<HTMLElement>('.store')?.dataset.store as StoreId | undefined;
    if (!store || !takesDrop(store, id)) return null;
    const swaps = drag.from === 'equip' ? !!swapSlot(id) : drag.from === store || STORE_EXCHANGE.on;
    return swaps ? hovered : null;
  }
  const slot = hovered.dataset.slot as Slot;
  if (!takesSlot(slot)) return null;
  if (drag.from === 'equip') return G.profile.equipped[slot] ? hovered : null;
  const first = takenOff(G.profile.equipped, drag.item, slot, handsOf(G.profile))[0];
  return first ? document.querySelector<HTMLElement>(`#menu .eslot[data-slot="${first}"]`) : null;
}

/** The stored piece the worn one dragged now is over and would swap with (`swapSlot`), or null. */
function swapsWith(e: DragEvent): Item | null {
  const hovered = hoveredAt(e);
  const id = hovered?.closest('.store') ? hovered.dataset.item : undefined;
  if (!id || !swapSlot(id)) return null;
  return [...G.profile.inventory, ...G.profile.stash].find((it) => it.id === id) ?? null;
}

// Also called from drop handlers: a re-render may remove the dragged node before 'dragend' fires.
function endDrag(dropped = false): void {
  drag = null;
  dragCompareEnd();
  liftEnd(dropped);
  document.querySelectorAll('.store.picks').forEach((grid) => grid.classList.remove('picks'));
  previewDrop(null);
  syncDiscard();
  document.querySelectorAll('.droppable, .over').forEach((n) => n.classList.remove('droppable', 'over'));
}

// --- Shift: a click throws a store's item on the floor ---------------------------------
let shiftHeld = false;

/** Whether an item given up can be thrown on the floor: wherever the floor is on show, the lobby's and a
 *  battleground's between waves (game/groundItems.ts `floorOpen`), never in a wave's fight. */
const throwsAllowed = (): boolean => floorOpen();

function syncDiscard(): void {
  const menu = $('#menu');
  menu.classList.toggle('discard', shiftHeld && !drag && throwsAllowed() && !idHas('menu', 'hidden') && !idHas('menu', 'stowed'));
}

function changed(): void {
  hooks.profileChanged();
  renderMenu(false);
}

export function showSummary(summary: RunSummary): void {
  if (summary.trial) { showTrialEnd(summary.trial, summary.kills); return; }
  const { training, fall, outcome, wave, score, kills, bag, bank, note, watch } = summary;
  const box = $('#summary');
  setText($('#btn-fall-restart'), 'Restart the wave');
  const dead = outcome === 'dead';
  const s = (n: number): string => (n === 1 ? '' : 's');
  const carried = bank?.inventory ?? bag.length;
  const stashed = bank?.stash ?? 0;
  const discarded = bank?.discarded ?? 0;
  const t = $('.sm-title', box);
  const banked = !training && !dead;
  box.classList.toggle('banked', banked);
  if (banked) t.innerHTML = BANK_TITLE;
  else t.textContent = training && !fall ? 'Training Complete' : 'You Have Fallen';
  t.classList.toggle('dead', dead);
  const receipt = $('.sm-sub', box);
  receipt.innerHTML = training
    ? (fall ? (G.run?.topts.ghosts === false
      ? 'Rise whole where you fell, go on to the next wave, or begin this one again.'
      : 'The shades stand down. Rise whole where you fell, go on to the next wave, or begin this one again.')
      : 'No loot, score or records earned.')
    : dead
      ? (bag.length ? `The arena claims your <b class="red">${bag.length}</b> unbanked item${bag.length === 1 ? '' : 's'}, never seen.` : 'You carried nothing out — and lost nothing.')
      : `Kept ${carried} in inventory, ${stashed} in stash.`
        + (discarded ? ` <b class="red">Discarded ${discarded} lower-ranked item${s(discarded)} that didn’t fit.</b>` : '');
  $('.sm-stats', box).innerHTML = `<div><b>${wave}</b>Wave</div><div><b>${score.toLocaleString()}</b>Score</div><div><b>${kills}</b>Slain</div>`
    + (banked ? `<div><b>${bag.length}</b>Items found</div>` : '');
  const items = $('.sm-items', box);
  (banked ? items : t).after(receipt);
  items.className = 'sm-items';
  items.innerHTML = '';
  clearReveal();
  // a fall loses them unseen (only their rarities show); banking reveals them one by one, the best first, each in its
  // place in the list (revealed from its end, the weakest came first and the best last)
  if (dead) items.innerHTML = rarityChips(bag, 'chip lost');
  else {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // (a long bag's caches open faster, the whole reveal in `REVEAL_MOST` s at most whatever it holds, and a click or a
    // tap anywhere on the summary opens the rest at once: #734, from play, "after several waves (e.g. 10), the waiting
    // time to see all earned rewards can become quite long"; from the owner, "I would just speed up showing if too
    // many items")
    // (a bank past `GROUP_FROM` items (`grouped`) shows a chip a rarity, its card listing what it holds: bankGroups.ts)
    const chips = grouped(bag.length)
      ? bankGroups(bag).map((group) => ({ rarity: group.rarity, words: groupWords(group), tip: groupTooltip(group), item: null }))
      : bag.slice().sort(byValue).map((it) => ({ rarity: it.rarity, words: it.name, tip: itemTooltip(it), item: it }));
    const step = Math.min(REVEAL_STEP, REVEAL_MOST / Math.max(1, chips.length));
    let heard = -Infinity;
    chips.forEach(({ rarity, words, tip, item }, i) => {
      const c = document.createElement('span');
      c.className = 'chip reveal';
      const tier = rarityOf(rarity);
      c.style.color = tier.color;
      c.style.setProperty('--c', tier.color);
      c.dataset.r = rarity;
      const at = 0.3 + i * step;
      c.style.animationDelay = `${at}s`;
      if (item) {
        c.innerHTML = itemIconSVG(item) + '<span class="bank-gear"><span class="bank-name"></span><span class="bank-power"></span></span>';
        $('.bank-name', c).textContent = words;
        $('.bank-power', c).textContent = `${tier.name} · Power ${itemPower(item)}`;
      } else {
        c.classList.add('cache');
        c.innerHTML = '<span class="bank-chest" aria-hidden="true"></span>';
        c.append(words);
      }
      bindTooltip(c, tip);
      items.append(c);
      // (a cache's sound no sooner than `SOUND_APART` after the last: forty in a second were one noise)
      if (!still && at - heard >= SOUND_APART) {
        heard = at;
        revealTimers.push(setTimeout(() => sfx.loot(rarityIndex(rarity)), at * 1000));
      }
    });
    revealing = !still && bag.length > 0;
  }
  if (!dead) markNew(bank ? bag.filter((it) => storeOf(G.profile, it.id)) : bag);
  $('.sm-note', box).textContent = note ?? '';
  // in co-op the others may fight on: the button then watches them, and the lobby follows the run's end
  const leave = $('#btn-summary');
  leave.textContent = watch ? 'Watch the rest of the run' : fall ? 'Leave training' : 'Return to the Sanctuary';
  leave.className = fall ? 'btn' : 'btn primary big';
  // a training fall with the wave still on: rise, or the wave again or the next, or leave; the wave's own
  // choices only where nobody fights on (solo, or the whole party down)
  const waves = !!fall && !G.players.some((q) => q !== G.player && q.active);
  $('#btn-fall-revive').classList.toggle('hidden', !fall);
  $('#fall-duo').classList.toggle('hidden', !waves);
  $('#btn-fall-restart').classList.toggle('hidden', !waves);
  const next = $('#btn-fall-next');
  next.classList.toggle('hidden', !waves);
  next.textContent = `Continue to Wave ${wave + 1}`;
  showId('summary', true);
}

/** A timed mode's end (game/run.ts `trialOver`): its time, how far the party came and what it slew, set against the save
 *  slot's best on its board; the host's (or one alone's) Try again and way back to the war table, a guest's word that the
 *  host chooses. */
function showTrialEnd(trial: NonNullable<RunSummary['trial']>, kills: number): void {
  const box = $('#summary');
  box.classList.remove('banked');
  $('.sm-title', box).after($('.sm-sub', box));
  clearReveal();
  const clock = recordClock(trial.t), where = BIOMES[trial.biome].title;
  const counts = trial.mode === 'survival' || trial.won;
  const challenge = isChallenge(trial.mode) ? CHALLENGES[trial.mode] : null;
  const t = $('.sm-title', box);
  t.textContent = trial.record ? 'New Record!' : trial.mode === 'survival' ? 'Survival Over'
    : challenge ? (trial.won ? 'Challenge Cleared' : 'The Challenge Holds')
      : trial.won ? 'Gauntlet Cleared' : 'The Gauntlet Holds';
  t.classList.toggle('dead', !counts);
  const said = trial.mode === 'survival' ? `You held out for <b>${clock}</b> in ${where}.`
    : challenge ? (trial.won ? `${challenge.name}: all ${TRIAL.gauntlet.waves} waves cleared in <b>${clock}</b> in ${where}.`
      : `${challenge.name} ends on wave ${trial.reached} of ${TRIAL.gauntlet.waves}. Only a cleared challenge sets a time.`)
    : trial.won ? `All ${TRIAL.gauntlet.waves} waves cleared in <b>${clock}</b> in ${where}.`
      : `Fallen on wave ${trial.reached} of ${TRIAL.gauntlet.waves}. Only a cleared gauntlet sets a time.`;
  const best = trial.before === null ? (counts ? ' The first time on this board.' : '')
    : trial.record ? ` The best before was ${recordClock(trial.before)}.` : ` The best stands at ${recordClock(trial.before)}.`;
  $('.sm-sub', box).innerHTML = said + best;
  const reached = trial.mode === 'survival' ? 'Level' : 'Wave';
  $('.sm-stats', box).innerHTML = `<div><b>${clock}</b>Time</div><div><b>${trial.reached}</b>${reached}</div><div><b>${kills}</b>Slain</div>`;
  const items = $('.sm-items', box);
  items.className = 'sm-items';
  items.innerHTML = '';
  $('.sm-note', box).textContent = trial.host ? '' : 'The host can begin it again, or lead the party back.';
  $('#btn-fall-revive').classList.add('hidden');
  $('#fall-duo').classList.toggle('hidden', !trial.host);
  const again = $('#btn-fall-restart');
  again.classList.toggle('hidden', !trial.host);
  setText(again, 'Try again');
  $('#btn-fall-next').classList.add('hidden');
  const leave = $('#btn-summary');
  leave.textContent = 'Back to the War Table';
  leave.className = trial.free ? 'btn' : 'btn hidden';
  showId('summary', true);
}

export function hideSummary(): void { showId('summary', false); hideTooltip(); clearReveal(); }

/** seconds between one cache opening and the next on the summary, the most the whole reveal takes (a long bag's
 *  step is shorter), and the least between two of their sounds */
const REVEAL_STEP = 0.22;
const REVEAL_MOST = 3.5;
const SOUND_APART = 0.12;
let revealTimers: ReturnType<typeof setTimeout>[] = [];
/** whether the summary's caches are still opening one by one */
let revealing = false;
function clearReveal(): void { revealTimers.forEach(clearTimeout); revealTimers = []; revealing = false; }

/** Every cache still to open on the summary opened at once (a click or a tap on it as they open, #734). */
export function revealAllNow(): void {
  if (!revealing) return;
  clearReveal();
  for (const chip of document.querySelectorAll<HTMLElement>('#summary .sm-items .chip.reveal')) {
    chip.classList.remove('reveal');
    chip.style.animationDelay = '';
  }
}

/** Whether the summary's caches are still opening one by one (the lab's `ui --states summarySkip`). */
export const summaryRevealing = (): boolean => revealing;
function renderTraceOptions(): void {
  const t = traceConsent();
  document.querySelectorAll<HTMLElement>('#opt-traces button').forEach((b) => b.classList.toggle('active', b.dataset.t === t));
  const stats = $<HTMLInputElement>('#opt-stats');
  const on = playStats() === 'on';
  if (stats.checked !== on) stats.checked = on;
}
/** The Spell circle setting's buttons, the one in effect lit. */
function renderEyesPortalOptions(): void {
  const on = eyesPortal() ? 'on' : 'off';
  document.querySelectorAll<HTMLElement>('#opt-eyes-portal button').forEach((b) => b.classList.toggle('active', b.dataset.g === on));
}

/** The Ground item tags setting's buttons, the one in effect lit. */
function renderFloorTagsOptions(): void {
  const on = floorTags() ? 'on' : 'off';
  document.querySelectorAll<HTMLElement>('#opt-floor-tags button').forEach((b) => b.classList.toggle('active', b.dataset.g === on));
}

/** The Outline hidden partners setting's buttons, the one in effect lit. */
function renderPartyOutlineOptions(): void {
  const on = partyOutlineChosen() ? 'on' : 'off';
  document.querySelectorAll<HTMLElement>('#opt-party-outline button').forEach((b) => b.classList.toggle('active', b.dataset.g === on));
}

/** The Screen shake setting's buttons, the one in effect lit. */
function renderShakeOptions(): void {
  const on = screenShakeOn() ? 'on' : 'off';
  document.querySelectorAll<HTMLElement>('#opt-shake button').forEach((b) => b.classList.toggle('active', b.dataset.g === on));
}

/** The Gear glow setting's buttons, the one in effect lit: the player's choice, else the quality level's (off at
 *  Very low). */
/** An advanced setting's button's value as the setting takes it: '' the level's, a flag, else a number. */
function advancedValue(text: string): number | boolean | undefined {
  if (text === '') return undefined;
  if (text === 'true' || text === 'false') return text === 'true';
  return Number(text);
}

/** The advanced graphics' buttons, each setting's choice lit (Auto where it's the level's). */
function renderAdvancedOptions(): void {
  for (const key of ['bloomShare', 'grassSpread', 'floorPlants', 'simpleTrees', 'particles', 'lampShadows', 'airCells'] as const) {
    const chosen = advancedSetting(key);
    const lit = chosen === undefined ? '' : String(chosen);
    document.querySelectorAll<HTMLElement>(`#opt-adv-${key} button`).forEach((b) => b.classList.toggle('active', b.dataset.v === lit));
  }
}

function renderGearGlowOptions(): void {
  const on = gearGlow() ? 'on' : 'off';
  document.querySelectorAll<HTMLElement>('#opt-gear-glow button').forEach((b) => b.classList.toggle('active', b.dataset.g === on));
}

/** The performance overlay's sizes, the one shown lit. */
function renderPerfOptions(): void {
  const s = perfHudSize();
  document.querySelectorAll<HTMLElement>('#opt-perf button').forEach((b) => b.classList.toggle('active', b.dataset.perf === s));
}

function renderQualityOptions(): void {
  const s = qualitySetting();
  document.querySelectorAll<HTMLElement>('#opt-quality button').forEach((b) => b.classList.toggle('active', b.dataset.q === s));
  // Auto shows the level it is currently running at
  sayIfNew($('#opt-quality [data-q="auto"] small'), s === 'auto' ? ` (${QUALITY[qualityLevel()].label})` : '');
  renderResolutionOptions();
}

/** The Resolution row: the player's choice lit, and Auto saying the share it draws at now (the level's, which a
 *  change of level, Auto's steps among them, moves). */
function renderResolutionOptions(): void {
  const choice = resolutionSetting();
  document.querySelectorAll<HTMLElement>('#opt-resolution button')
    .forEach((button) => button.classList.toggle('active', button.dataset.r === String(choice)));
  const autoNote = choice === 'auto' ? ` (${Math.round(sceneShareNow() * 100)}%)` : '';
  sayIfNew($('#opt-resolution [data-r="auto"] small'), autoNote);
}

/** what Auto says HDR is doing */
const HDR_NOTES: Record<HdrStatus, string> = {
  on: '(on)', off: '', 'sdr-display': '(no HDR display)', unsupported: '(not in this browser)', starting: '(starting)',
  reload: '(reload to switch)', quality: '(off below High)',
};
/** The gold fill of a themed slider's track (`styles/_modals.scss`): the share of its range up to its value. */
function paintRange(input: HTMLInputElement): void {
  const min = Number(input.min || '0'), max = Number(input.max || '100');
  const share = max > min ? (Number(input.value) - min) / (max - min) : 0;
  const fill = `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;
  if (input.style.getPropertyValue('--fill') !== fill) input.style.setProperty('--fill', fill);
}

function renderHdrOptions(): void {
  const s = hdrSettings(), status = hdrStatus();
  document.querySelectorAll<HTMLElement>('#opt-hdr button').forEach((b) => b.classList.toggle('active', b.dataset.hdr === s.mode));
  sayIfNew($('#opt-hdr [data-hdr="auto"] small'), s.mode === 'auto' && HDR_NOTES[status] ? ` ${HDR_NOTES[status]}` : '');
  // the levels only matter while the frame is shown in HDR
  $('.hdr-levels').classList.toggle('hidden', status !== 'on');
  const paper = $<HTMLInputElement>('#opt-hdr-paper'), peak = $<HTMLInputElement>('#opt-hdr-peak');
  const paperVal = String(s.paper), peakVal = String(s.peak);
  if (paper.value !== paperVal) paper.value = paperVal;
  if (peak.value !== peakVal) peak.value = peakVal;
  paintRange(paper);
  paintRange(peak);
  sayIfNew($('#opt-hdr-paper-value'), `${Math.round(s.paper * 100)}%`);
  sayIfNew($('#opt-hdr-peak-value'), `${Math.max(s.peak, s.paper).toFixed(1)}×`);
}

/** The volume sliders: each sets its volume as it moves, goes to the cloud save as it's let go, and the effects' plays
 *  a click then, to hear its level by. */
function initVolumeOptions(): void {
  document.querySelectorAll<HTMLInputElement>('#opt-volume input').forEach((input) => {
    const which = input.dataset.volume as keyof Volumes;
    input.oninput = () => {
      setVolumes({ [which]: Number(input.value) });
      renderVolumeOptions();
    };
    input.onchange = () => {
      cloudTouched();
      if (which === 'effects') sfx.click();
    };
  });
  renderVolumeOptions();
}

/** The volume sliders at their settings, each one's share after it. */
export function renderVolumeOptions(): void {
  const volumes = volumeSettings();
  document.querySelectorAll<HTMLInputElement>('#opt-volume input').forEach((input) => {
    const share = volumes[input.dataset.volume as keyof Volumes];
    input.value = String(share);
    input.nextElementSibling!.textContent = `${Math.round(share * 100)}%`;
    paintRange(input);
  });
}

/** the pause menu's pages: the controls, the settings, performance (the quality, the reports, the profiler), the
 *  guide's doors (ui/guide/) and what's new (ui/whatsNew.ts) */
export type PauseTab = 'controls' | 'settings' | 'performance' | 'guide' | 'news';
/** every pause tab, in the menu's order */
const PAUSE_TABS: PauseTab[] = ['controls', 'settings', 'performance', 'guide', 'news'];
/** the tab the pause menu opens on: the one chosen last (from play: "default to tab in pause screen that was open
 *  before... not always controls... persists between reloads"), Controls until one is */
export const PAUSE_TAB_COOKIE = 'last-stand-pause-tab';

/** The tab the pause menu opens on (the cookie's, Controls if none or another). */
function keptPauseTab(): PauseTab {
  const kept = readCookie(PAUSE_TAB_COOKIE) as PauseTab;
  return PAUSE_TABS.includes(kept) ? kept : 'controls';
}

/** A tab chosen by the player: shown from its top (the pages share a cell, which scrolls when needed: a page
 *  shown scrolled as far as the last one was stood past its own top rows), and kept for the next time the menu opens,
 *  this visit or the next. */
function choosePauseTab(tab: PauseTab): void {
  pauseTab(tab);
  const pages = document.querySelector<HTMLElement>('#pause .pb-pages');
  if (pages) {
    // (the drawn list's scroll alone where the kit draws it: the page's copy, out of sight, laid out whole to be set,
    // 20 ms of the What's new tab's click, #1557)
    if (!pages.closest('.kit-mirror')) pages.scrollTop = 0;
    scrollToTop(pages);
  }
  writeCookie(PAUSE_TAB_COOKIE, tab);
}

/** Sync only the pause page about to be shown, avoiding hidden-tab DOM mutations and closed-dialog updates on Escape. */
function syncPauseTab(tab: PauseTab, player = G.player): void {
  if (tab === 'controls') {
    renderControlsHelp(cachedId('pause') ?? document, player);
  } else if (tab === 'settings') {
    refreshColourPickers();
    const blog = $<HTMLInputElement>('#opt-blog'), blogOn = battleLogEnabled();
    if (blog.checked !== blogOn) blog.checked = blogOn;
    renderGearGlowOptions();
    renderFloorTagsOptions();
    renderBetaOptions();
    renderPartyOutlineOptions();
    renderShakeOptions();
    renderHdrOptions();
  } else if (tab === 'performance') {
    // (each option filled with the tab whose page holds it, `html/pause.html`: filled with Settings', the hour stood
    // empty and the network's box unticked till Settings was opened)
    const net = $<HTMLInputElement>('#opt-net'), netOn = netHudEnabled();
    if (net.checked !== netOn) net.checked = netOn;
    renderHourOption();
    renderWeatherOption();
    renderPerfOptions();
    renderQualityOptions();
    renderTraceOptions();
  }
}

/** The pause menu's page `tab` shown, the other hidden in the same cell (the box keeps its size). */
export function pauseTab(tab: PauseTab): void {
  if (tab !== 'settings') closeColourWheel();
  syncPauseTab(tab);
  selectPausePage(tab);
  if (tab === 'news') seeWhatsNew();
}

function selectPausePage(tab: PauseTab): void {
  document.querySelectorAll<HTMLElement>('[data-pause-tab]').forEach((b) => {
    const on = b.dataset.pauseTab === tab;
    b.classList.toggle('active', on);
    const aria = String(on);
    if (b.getAttribute('aria-selected') !== aria) b.setAttribute('aria-selected', aria);
  });
  document.querySelectorAll<HTMLElement>('[data-pause-page]').forEach((page) => {
    page.classList.toggle('off', page.dataset.pausePage !== tab);
  });
  // (a switch of the menu's sheet: What's new's list scrolls only while it's the tab, `whatsNewSheet.ts`)
  document.getElementById('pause')?.classList.toggle('news', tab === 'news');
}

/** What the button out of a run says: alone it leads to the village (from the owner, of Abandon run: "to village and
 *  hold to leave on hold"); in co-op out of the fight, the rest of it watched while a partner fights on. */
export const LEAVE_LABEL = { alone: 'To Village', coop: 'Leave the run' };
/** how long it's held before it acts (ms) */
export const ABANDON_HOLD_MS = 1500;

function renderWeatherOption(): void {
  const input = $<HTMLInputElement>('#opt-weather');
  const held = heldWeather(), label = WEATHER[held].label;
  if (input.valueAsNumber !== held) input.valueAsNumber = held;
  if (input.getAttribute('aria-valuetext') !== label) input.setAttribute('aria-valuetext', label);
  paintRange(input);
  sayIfNew($('#opt-weather-value'), label);
}

/** The time of day's slider and its value: the hour held, or Auto with the clock's hour. */
function renderHourOption(): void {
  const held = heldHour();
  const h = held ?? hourNow();
  const clock = `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
  const input = $<HTMLInputElement>('#opt-hour');
  const val = String(held ?? -0.5);
  if (input.value !== val) input.value = val;
  paintRange(input);
  sayIfNew($('#opt-hour-value'), held === null ? `Auto ${clock}` : clock);
}

export function showPause(v: boolean): void {
  coverTables(v);
  if (!v) closeColourWheel();
  resetHold($('#btn-abandon'));
  if (v) {
    // (photo mode is the village's and the time between waves': its button says so during a fight)
    const photo = $<HTMLButtonElement>('#btn-photo'), allowed = photoAllowed() && !dialogOpen();
    if (photo.disabled !== !allowed) photo.disabled = !allowed;
    const title = dialogOpen() ? 'Close the current activity to take a photo' :
      allowed ? 'Hide the UI, set up a shot and save it (P)' : 'Not during a fight: in the village or between waves';
    if (photo.title !== title) photo.title = title;
    // (the tour is the village's alone, out of doors)
    const tour = $<HTMLButtonElement>('#btn-village-tour'), outdoors = tourAllowed();
    tour.disabled = !outdoors;
    tour.title = outdoors ? 'A guided flight round the village, with a narrator' : 'In the village, out of doors';
    showBuildStatus($('#pause .build-status'));
    pauseTab(keptPauseTab());
    fitPauseToPlay();
  }
  showId('pause', v);
  // (laid out unseen while it's closed, so it opens as it will be drawn: `prepareHidden`)
  if (!v) preparePause();
}

/** `element`'s words set to `text`, only where they differ (set alike, they're written afresh all the same). */
function sayIfNew(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

let cachedHourRow: Element | null = null;
let cachedPauseLinks: Element | null = null;
let cachedPauseNote: Element | null = null;
let lastPausePlayKey = -1;

/**
 * The pause menu's rows that follow what's being played (the hour, Abandon run, the lobby's links, co-op's note): set
 * as it opens, and each frame while it's closed, so the layout made unseen ahead of its opening is the one it opens
 * with (#1557: kept from the village into a run, the lobby's links row left What's new 20 px shorter unseen than it
 * opened, and its lines moved into other columns on the screen). Nothing is written where nothing changed.
 */
function fitPauseToPlay(force = false): void {
  const isVillage = G.arena.place === 'village';
  const isRun = G.mode === 'run';
  const coop = isCoop();
  const others = runsOthersFight();
  const key = (isVillage ? 1 : 0) | (isRun ? 2 : 0) | (coop ? 4 : 0) | (others ? 8 : 0);
  if (!force && key === lastPausePlayKey) return;
  lastPausePlayKey = key;
  const pause = cachedId('pause');
  if (!cachedHourRow || !cachedHourRow.isConnected) cachedHourRow = pause?.querySelector('.hour-row') ?? document.querySelector('.hour-row');
  if (!cachedPauseLinks || !cachedPauseLinks.isConnected) cachedPauseLinks = pause?.querySelector('.pb-links') ?? null;
  if (!cachedPauseNote || !cachedPauseNote.isConnected) cachedPauseNote = pause?.querySelector('.pause-note') ?? document.querySelector('.pause-note');
  const abandon = cachedId('btn-abandon');
  // the hour is the village's alone (a biome keeps its own light)
  cachedHourRow?.classList.toggle('hidden', !isVillage || isRun);
  // in the lobby there is no run to abandon; in co-op it leaves the others to it
  // (nor for a host out of it already whose partners play on: his game runs their fight until it ends)
  if (abandon) {
    abandon.classList.toggle('hidden', !isRun || others);
    // (short beside the title: what it costs is its tooltip)
    sayIfNew(abandon, coop ? LEAVE_LABEL.coop : LEAVE_LABEL.alone);
  }
  // (Install is the lobby's: on a phone held sideways its row took 38 px of the pages' cell in a run)
  cachedPauseLinks?.classList.toggle('hidden', isRun);
  if (cachedPauseNote) {
    cachedPauseNote.classList.toggle('hidden', !coop || !isRun);
    sayIfNew(cachedPauseNote, others
      ? 'Your partners fight on: you go back to the sanctuary with them when the run ends.'
      : 'Playing together, the game goes on: your hero stands still until you resume.');
  }
}

/** what the controls page was last written for ahead of the menu's opening: each key's skill, the mode and touch */
const writtenFor: unknown[] = [];

/**
 * The page the menu will open on, written while it's closed, so it's laid out unseen with the rest (`prepareHidden`):
 * written as the menu opened, the controls' keyboard was made on the screen, the most of its first opening. Written
 * again only as what its keys show changes.
 */
function writePauseAhead(): void {
  if (!G.player) return;
  const player = focusedSpare() ?? G.player;
  let changed = false;
  const hold = (at: number, value: unknown): void => {
    if (writtenFor[at] === value) return;
    writtenFor[at] = value;
    changed = true;
  };
  SKILL_KEYS.forEach((key, at) => hold(at, player.skillAt(key)?.def));
  hold(SKILL_KEYS.length, G.mode === 'menu');
  hold(SKILL_KEYS.length + 1, isTouch());
  if (!changed) return;
  const tab = keptPauseTab();
  syncPauseTab(tab, player);
  selectPausePage(tab);
}

/** The closed pause menu kept as it will open: its rows (`fitPauseToPlay`) and its page (`writePauseAhead`). */
function fitClosedPause(): void {
  if (idOpen('pause')) return;
  fitPauseToPlay();
  writePauseAhead();
}
