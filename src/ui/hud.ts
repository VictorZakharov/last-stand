// In-run HUD: bars, hotbar, score, minimap, spoils, the choice after a wave. The bottom bar (bars, hotbar, Frenzy),
// the wave's badge and the choice are the page's out of sight: the engine draws them from what this writes there
// (bottomBar.ts, waveBadge.ts, decisionPanel.ts).
import { duelObjective } from './duelHud';
import { G } from '../state';
import { uiScales } from './scale';
import { roomMapped } from './roomMinimap';
import { HOUSES } from '../data/houses';
import { visitedHome } from '../game/home';
import { queryFoeBox } from '../world/foeGrid';
import { input } from '../core/input';
import { rarityCounts } from '../loot/items';
import { bossOfWave, type BiomeId } from '../data/biomes';
import { WAVES } from '../data/waves';
import { partnerOf } from '../entities/bossKit';
import { bindTooltip, skillTooltip, updateSkillCost } from './tooltip';
import { on } from '../events';
import { buildTouchSkills } from './touch';
import { partyDecision, waitingForParty } from './coop';
import { choiceTaught } from './choiceLesson';
import { isCoop, readying } from '../net/role';
import { skillArt } from './skillArt';
import { readyBiomeFloor, readyBiomeArena, sharpPixels } from './minimapArena';
import { readCtx2d } from '../core/textures';
import { MINIMAP_METRES } from './minimapHooks';
import { drawVillageOnMinimap, villageMinimapScale } from './villageMinimap';
import { zoomFor } from './minimapZoom';
import { initMinimapColumn, minimapSide } from './minimapColumn';
import { initTrainingPanel } from './trainingPanel';

import { SKILL_KEYS } from '../loot/loadout';
import { FRENZY } from '../data/balance';
import { buildsFrenzy, frenzyCap } from '../combat/frenzy';
import type { Player } from '../entities/player';
import type { Enemy } from '../entities/enemy';
import type { Item, SkillDef, SkillKey } from '../types';
import { statusRowAhead, updateStatusRow } from './statusRow';
import { showTarget } from './targetFrame';
import { TRIAL as guardianTrial } from '../game/trialState';
import { drawWaveBadge } from './waveBadge';
import { drawBanner } from './bannerPanel';
import { drawAimMarks } from './aimMarks';
import { drawStatusRow } from './statusRowPanels';
import { putAway } from './kit/shownOnPage';
import { idHas, setIdClass, wordsKept } from './domCache';
import { markWhileShown } from './shownMark';
import { drawDuelPanels } from './duelPanels';
import { drawParty } from './partyPanel';
import { drawDownedPanels } from './downedPanels';
import { drawDiag } from './diagPanels';
import { drawChat } from './chatPanels';
import { drawTouch } from './touchPanels';
import { drawVillageCard } from './villageCardPanel';
import { drawLobbyPanels } from './lobbyPanels';
import { drawTooltip } from './tooltipPanel';
import { drawItemSheet } from './itemSheetPanel';
import { drawSummary } from './summaryPanel';
import { drawToasts } from './toastSheet';
import { drawCursors } from './cursorSheet';
import { drawRotate } from './rotateSheet';
import { drawPause } from './pauseSheet';
import { drawDialogs } from './dialogsSheet';
import { drawCoop } from './coopSheet';
import { drawCoopBar } from './coopBarSheet';
import { drawCrest } from './crestPanel';
import { drawSaves } from './savesSheet';
import { drawHeroes } from './heroesSheet';
import { drawDrink } from './screens/drink/drinkSheet';
import { drawTrade } from './screens/trade/tradeSheet';
import { drawInspect } from './screens/inspect/inspectSheet';
import { drawAltSelect } from './altSelectSheet';
import { drawReadying } from './readyingSheet';
import { drawMerchant } from './screens/merchant/merchantSheet';
import { drawVillageMap } from './villageMapSheet';
import { drawGuide } from './guide/guideSheet';
import { drawDecision } from './decisionPanel';
import { drawBottomBar } from './bottomBar';
import { barReading } from './barReading';
import { markAutoPickup } from './autoPickupMark';
import { challengeRules, trainingLabel, trialOf } from '../game/warTable';
import { waveLimitOf } from '../data/challenges';
import { TRIAL, trialClock } from '../data/trials';
export { MINIMAP_METRES } from './minimapHooks';

/** querySelector that asserts the element exists (HUD markup is static). */
const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;
export const KEY_LABEL: Record<SkillKey, string> = { mouse0: 'LMB', mouse2: 'RMB', '1': '1', '2': '2', '3': '3', '4': '4', q: 'Q' };

interface HotbarSlot { key: SkillKey; el: HTMLElement; cd: HTMLElement; cdt: HTMLElement; def: SkillDef | null }
let slots: HotbarSlot[] = [];
/** the hero the hotbar was built for */
let builtFor: Player | null = null;
let giantBar = false;
/** whether the bottom bar is lent to a foe a Versus mob player plays (ui/screens/versus): the hero's bars and slots
 *  left alone meanwhile */
let barLent = false;
let bannerTimer: ReturnType<typeof setTimeout> | undefined;
/** how many times the banner was shown: the engine's begins again at each (`bannerPanel.ts`) */
let bannersShown = 0;
let mmCtx: CanvasRenderingContext2D;

export function initHud(): void {
  // (the choice first: the badge is drawn over it, as its z-index had it)
  drawDecision();
  drawWaveBadge();
  drawBanner();
  drawAimMarks();
  markAutoPickup();
  drawStatusRow();
  markWhileShown($('#frenzy'), 'frenzied', $('#hud'));
  drawDuelPanels();
  drawParty();
  drawDownedPanels();
  drawDiag();
  drawChat();
  drawTouch();
  drawLobbyPanels();
  drawVillageCard();
  // (the tooltip last: over the modals, as its z-index stood it)
  drawSummary();
  drawToasts();
  drawCursors();
  drawRotate();
  drawHeroes();
  drawSaves();
  drawPause();
  drawDialogs();
  drawCoop();
  drawCoopBar();
  drawCrest();
  drawDrink();
  drawTrade();
  drawInspect();
  drawAltSelect();
  drawReadying();
  drawMerchant();
  drawVillageMap();
  drawGuide();
  drawItemSheet();
  drawTooltip();
  drawBottomBar();
  // (the minimap's column, the training's tracker in it)
  initMinimapColumn();
  initTrainingPanel();
  mmCtx = readCtx2d($<HTMLCanvasElement>('#minimap'));
  fitBagBar();
  on('lootGained', renderSpoils);
  on('waveStarted', () => renderSpoils());
}

/** The room the bag's panel leaves at the window's left (`--bag-room`, css px), where the bottom bar stands with the
 *  bag open (`#hud.bag`): read as the panel's size or the window's changes, never a frame (its width, not where it
 *  stands: it slides in from aside). Read by an observer of the panel and the page, after the browser's layout: read
 *  in the window's `resize`, before it, it laid the whole page out once more each frame of a drag, a tenth of a
 *  village's live resize on the 3060 (#1236). */
function fitBagBar(): void {
  const panel = $('.menu-right');
  const fit = () => $('#hud').style.setProperty('--bag-room', `${window.innerWidth - panel.getBoundingClientRect().width}px`);
  const observer = new ResizeObserver(fit);
  observer.observe(panel);
  observer.observe(document.documentElement);
}

/** The HUD shown or not: a run's whole, or the lobby's, its minimap alone and with `practice` the run's bottom bar. */
export function showHud(v: boolean, lobby = false, practice = false, bag = false): void {
  // (kept in JavaScript too, as every frame's followers ask them: ui/domCache.ts)
  setIdClass('hud', 'hidden', !v);
  setIdClass('hud', 'lobby', lobby);
  setIdClass('hud', 'practice', practice);
  // (the bag open where the bottom bar is its skill bar: ui/menus.ts `barInBag`)
  setIdClass('hud', 'bag', bag);
  // (the village off its yard with the bag shut has no bottom bar: its mirror put away for the kit alone, not
  // hidden by a rule of the page's, which styled its 63 elements again as it went and came: `kit/shownOnPage.ts`)
  putAway($('#bottombar'), lobby && !practice && !bag);
  // (the target frame is the engine's, not the page's: hidden with the HUD and in the lobby)
  if (!v || lobby) showTarget(null, false);
  // (written only as it changes: the same words written again are a new text node, a change of the page's tree)
  const title = lobby ? 'Wardenhollow' : 'The Last Stand';
  if (titleShown !== title) $('.mm-title').textContent = titleShown = title;
  if (!lobby) minimapOut(true);
}

/** whether the minimap is out, as the village last asked */
/** the minimap's title as last written */
let titleShown = '';
let minimapShown = true;
function minimapOut(shown: boolean): void {
  if (shown === minimapShown) return;
  minimapShown = shown;
  putAway($('#minimap-wrap'), !shown);
}

/** The village's frame of the minimap: out while the village takes the hero's input (no panel, map or screen over
 *  it), as in a run, so a player knows it before their first fight. Inside a house (`indoors`) its column stands with
 *  the minimap and the rest of it put away, so a quest's card under it still shows there (ui/questTracker.ts), but in
 *  the Homestead, whose rooms the minimap shows (ui/roomMinimap.ts), titled with the house's name. */
export function updateVillageMinimap(_dt: number, visible: boolean, indoors = false): void {
  if (G.mode === 'run') return;
  const mapped = indoors && roomMapped(G.arena.room);
  minimapOut(visible || indoors);
  setIndoors(!visible && indoors && !mapped);
  const owner = mapped && visitedHome();
  const title = owner ? `${owner.name}’s home` : mapped ? HOUSES[G.arena.room!].name : 'Wardenhollow';
  if (titleShown !== title) $('.mm-title').textContent = titleShown = title;
}

/** whether the minimap's column stands inside a house, its card alone (as last set) */
let indoorsShown = false;
function setIndoors(on: boolean): void {
  if (on === indoorsShown) return;
  indoorsShown = on;
  $('#minimap-wrap').classList.toggle('indoors', on);
}

/** The first close-up is centred on the chosen start, even while the hero stands in the hall.
 *  Warming the village centre at the ring's uncapped size evicted the live map's day and night
 *  pictures. The first turn after the pick then spent 216 ms remaking them (JXZZ-89Y0). */
export function readyMinimap(): void {
  const c = mmCtx, W = 200;
  c.save();
  const zoom = zoomFor(W / villageMinimapScale(W));
  const pixels = G.renderer.getPixelRatio() * uiScales.hud * (minimapSide(c.canvas) / W) * zoom;
  c.scale(pixels, pixels);
  c.translate(W / 2, W / 2);
  drawVillageOnMinimap(c, W, zoom, G.player.pos);
  c.restore();
}

/** Pre-paints biome `id`'s minimap floor under its loading bar (`game/biomeReady.ts`) so entering Thornwood or Crypt
 *  doesn't rasterize the 1536 px floor canvas on frame 0 of the run. */
export function readyBiomeMinimapFloor(id: BiomeId): void {
  const c = mmCtx, W = 200;
  c.save();
  const zoom = zoomFor(MINIMAP_METRES);
  const pixels = G.renderer.getPixelRatio() * uiScales.hud * (188 / W) * zoom;
  c.scale(pixels, pixels);
  readyBiomeFloor(id, sharpPixels(c, W), W, W / MINIMAP_METRES);
  c.restore();
}

/** Pre-paints biome `id`'s combined minimap arena canvas under its loading bar (`game/biomeReady.ts`) in its own task. */
export function readyBiomeMinimapArena(id: BiomeId): void {
  const c = mmCtx, W = 200;
  c.save();
  const zoom = zoomFor(MINIMAP_METRES);
  const pixels = G.renderer.getPixelRatio() * uiScales.hud * (188 / W) * zoom;
  c.scale(pixels, pixels);
  readyBiomeArena(id, sharpPixels(c, W), W, W / MINIMAP_METRES, G.arena.obstaclesOf(id));
  c.restore();
}

/**
 * The run's HUD laid out under the loading screen, its banner with it (hidden again as the lobby is entered, the
 * banner by its own fade): their first raster builds Skia's programs on the GPU process's main thread, and on a
 * first visit the run's first frames after the fight's loading bar held up 285 ms for its 26 (`npm run stalls --
 * --scenario boot`, the frames held up from Start). The status row's icons with it (`statusRowAhead`).
 */
export function layOutHudAhead(): void {
  showHud(true);
  banner('The Last Stand', 'Wave 1');
  slotsAhead(true);
  statusRowAhead();
}

/**
 * Each slot of the bar laid out ahead as a cooldown, a lack of energy and a cast show it (`busy`), or at rest (not):
 * the boot rasters both in turn under the loading screen (the cooldown's sweep first drawn as the hero walked into the
 * yard held a first visit's GPU process 1.1 s, and the bar at rest, rastered ahead in its busy look alone, 0.8 s:
 * `npm run stalls -- --scenario walks`). The next update puts each right.
 */
export function slotsAhead(busy: boolean): void {
  for (const slot of slots) {
    setStyle(slot.cd, '--p', pct(busy ? 0.5 : 0));
    setText(slot.cdt, busy ? '3' : '');
    for (const look of ['nomana', 'active', 'busy']) setClass(slot.el, look, busy);
  }
}

/** Whether two skill definitions show the same hotbar icon (a weapon-style switch makes fresh `SkillDef` objects via
 *  `forStyle` even for unchanged skills: only the tooltip's numbers differ). */
function sameSkillFace(a: SkillDef | null, b: SkillDef | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.impl === b.impl && a.icon.color === b.icon.color && a.icon.glyph === b.icon.glyph
    && skillArt(a) === skillArt(b);
}

/** Update a kept hotbar slot's icon and classes in place so `hotbarPanel.ts` keeps all 42 hotbar panels instead of
 *  destroying and repainting every slot on a weapon-style swap. */
function setSlotFace(el: HTMLElement, def: SkillDef | null): void {
  el.classList.toggle('empty', !def);
  const oldIcon = el.querySelector<HTMLElement>('.icon');
  if (!def) {
    delete el.dataset.impl;
    el.classList.remove('art');
    el.style.background = '';
    oldIcon?.remove();
    return;
  }
  el.dataset.impl = def.impl;
  const c = def.icon.color, art = skillArt(def);
  el.classList.toggle('art', !!art);
  el.style.background = art ? '' : `radial-gradient(circle at 50% 40%, ${c}40, #0b0a0c 75%)`;
  const icon = oldIcon ?? document.createElement('span');
  icon.className = art ? 'icon art' : 'icon';
  if (art) {
    icon.style.color = '';
    icon.style.backgroundImage = `url('${art}')`;
    icon.textContent = '';
  } else {
    icon.style.backgroundImage = '';
    icon.style.color = c;
    icon.textContent = def.icon.glyph;
  }
  if (!oldIcon) el.prepend(icon);
}

/** Build the in-run hotbar from the player's current loadout, updating kept slot elements in place so weapon-style
 *  swaps never destroy and repaint all 7 hotbar slots. */
export function buildHotbar(player: Player): void {
  // (lent to a foe a Versus mob player plays: built for the hero as it's given back, lendBottomBar)
  if (barLent) return;
  giantBar = !!player.colossus && !player.colossus.ending;
  const bar = $('#hotbar');
  const kept = slots.length === SKILL_KEYS.length && slots.every((s) => s.el.parentElement === bar);
  if (kept) {
    let anyDef = false;
    for (const slot of slots) {
      const def = player.skillAt(slot.key)?.def ?? null;
      if (slot.def === def) continue;
      anyDef = true;
      const prev = slot.def;
      slot.def = def;
      if (!sameSkillFace(prev, def)) setSlotFace(slot.el, def);
    }
    if (builtFor === player && !anyDef) return;
    builtFor = player;
    buildTouchSkills();
    return;
  }
  builtFor = player;
  bar.innerHTML = '';
  slots = SKILL_KEYS.map((key) => {
    const def = player.skillAt(key)?.def ?? null;
    const el = makeSkillSlot(def, key, 'none');
    if (key === 'q') el.classList.add('sep');
    const entry: HotbarSlot = { key, el, cd: $('.cd', el), cdt: $('.cdt', el), def };
    bindTooltip(el, () => (entry.def ? skillTooltip(entry.def, true)() : null));
    bar.appendChild(el);
    return entry;
  });
  // Circular (touch -> hud -> touch) but only used at runtime, which is safe.
  buildTouchSkills();
}

/** A skill icon slot. `def` null renders an empty slot; `key` adds a key label; `tooltip`: as the hero has the skill,
 *  its base figures alone (another save's), or none. */
/** What a skill's icon says over its sweep: the seconds of cooldown `left`, else the times its cost is raised (`raise`,
 *  Bloodrush cast again within its cooldown at a full Frenzy: "×2"), else nothing. */
export function cooldownText(left: number, raise: number): string {
  if (left > 0.05) return left < 1 ? left.toFixed(1) : String(Math.ceil(left));
  return raise > 1 ? `×${raise}` : '';
}

export function makeSkillSlot(def: SkillDef | null, key?: SkillKey, tooltip: 'hero' | 'base' | 'none' = 'hero'): HTMLElement {
  const el = document.createElement('div');
  el.className = 'slot' + (def ? '' : ' empty');
  const label = key ? `<span class="key">${KEY_LABEL[key]}</span>` : '';
  if (!def) {
    el.innerHTML = `<div class="cd"></div><div class="cdt"></div>${label}`;
    return el;
  }
  el.dataset.impl = def.impl;
  const c = def.icon.color, art = skillArt(def);
  // (a painted icon fills the slot, its frame drawn over it; a glyph glows in its colour)
  if (art) el.classList.add('art');
  else el.style.background = `radial-gradient(circle at 50% 40%, ${c}40, #0b0a0c 75%)`;
  const icon = art ? `<span class="icon art" style="background-image:url('${art}')"></span>` : `<span class="icon" style="color:${c}">${def.icon.glyph}</span>`;
  el.innerHTML = `${icon}<div class="cd"></div><div class="cdt"></div>${label}`;
  if (tooltip !== 'none') bindTooltip(el, skillTooltip(def, tooltip === 'hero'));
  return el;
}
export function banner(title: string, sub = ''): void {
  const b = $('#banner');
  // (shown, its fade begun again by its animations; hidden, shown it begins: a size read to begin it again laid the
  // page out in the middle of a run's start, 11.5 ms of its frame, `npm run stalls -- --scenario boot`)
  if (b.classList.contains('hidden')) b.classList.remove('hidden');
  else for (const animation of b.getAnimations()) { animation.cancel(); animation.play(); }
  $('.b-title', b).textContent = title;
  $('.b-sub', b).textContent = sub;
  b.dataset.shown = String(++bannersShown);
  // gone as its fade ends (its end follows the animation wherever it's taken: the lab ends it before a picture, and
  // left to a timer of its own it hid by the browser's clock, so a picture had it on the page or not, the HUD's
  // layers laid out another way); the timer only where no fade runs
  const hide = (): void => { clearTimeout(bannerTimer); b.classList.add('hidden'); };
  b.onanimationend = (event) => { if (event.target === b) hide(); };
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(hide, 2800);
}

/** The unbanked spoils as counts per rarity ("2 Epic"): what the items are shows only once banked. */
export function rarityChips(bag: Item[], cls = 'chip'): string {
  return rarityCounts(bag).map(({ rarity, n }) => `<span class="${cls}" data-r="${rarity.id}" style="color:${rarity.color}">${n} ${rarity.name}</span>`).join('');
}

let refreshDecision: (() => void) | null = null;
let decisionTimer: ReturnType<typeof setTimeout> | undefined;
/** The choice folds down to its two buttons after this long (once the player has been taught it: `choiceTaught`). */
const DECISION_DETAILS_MS = 10000;
/** A boss this many waves ahead or nearer is named on the choice. */
const BOSS_NEAR = 2;
/** How long the choice takes to fold back into the wave badge (`dc-close` in _hud.scss). */
const DECISION_CLOSE_MS = 650;

/**
 * The choice after a wave unfolds from the wave badge at the top (the badge fades as its frame grows
 * out of it), shows the details for a while, then folds down to its buttons. Called again while it
 * shows (a partner's vote, new loot), it only refreshes.
 */
export function showDecision(): void {
  const r = G.run;
  if (!r) return;
  const box = $('#decision');
  if (box.classList.contains('hidden') || box.classList.contains('closing')) {
    clearTimeout(decisionTimer);
    box.classList.remove('hidden', 'closing', 'compact', 'opening');
    void box.offsetWidth;   // restart the unfolding
    box.classList.add('opening');
    $('#wavebadge').classList.remove('back');
    $('#wavebadge').classList.add('morphed');
    // a new player's choice stays unfolded (it doesn't fold to its buttons by itself) until they have banked a few times
    const taught = choiceTaught();
    box.classList.toggle('taught', taught);
    if (!taught) decisionTimer = setTimeout(() => box.classList.add('compact'), DECISION_DETAILS_MS);
  }
  const refresh = () => {
    if (box.classList.contains('hidden') || box.classList.contains('closing')) return;
    $('.dc-title', box).textContent = `Wave ${r.wave} is broken`;
    const bag = $('.dc-bag', box);
    bag.innerHTML = '';
    if (!r.bag.length) bag.innerHTML = '<span class="chip" style="color:#9a8f7c">No spoils yet</span>';
    // what they are stays hidden until banked: the gamble is on the counts alone
    else bag.innerHTML = rarityChips(r.bag) + '<span class="chip sealed">revealed when you bank</span>';
    // with nothing in the bag there's nothing to lose
    $('.dc-risk', box).innerHTML = `If you fall, <b>${r.bag.length} unbanked item${r.bag.length === 1 ? '' : 's'}</b> will be lost forever.`;
    $('.dc-risk', box).classList.toggle('hidden', !r.bag.length);
    $('.bank-label', box).textContent = r.training ? 'Leave training' : 'Bank spoils & leave';
    if (r.training) bag.textContent = `${trainingLabel()} · No loot or score`;
    const next = r.training ? r.wave : r.wave + 1;
    // co-op: the next wave waits for everyone staying
    const waiting = waitingForParty();
    // (a guest's Continue on its way to the host, or the next boss readying: its key cap a spinner till it's counted,
    // the labels as they were, and the button back if it never is; from the owner: "replace key with spinner while
    // sending", as its key does nothing meanwhile)
    $('.cont', box).classList.toggle('sending', !!r.sending);
    // (a boss's own wave named by its stake, not its label: "Face wave 55 (Ossuary Twins)" widened the button past
    // the choice's frame, #1095)
    const bossNext = bossOfWave(G.arena.biome, next)?.short;
    $('.cont-label', box).textContent = waiting ? 'Waiting for the others…'
      : r.training ? `Repeat wave ${r.wave}` : bossNext ? `Face wave ${next}` : `Continue to wave ${next}`;
    $<HTMLButtonElement>('.cont', box).disabled = waiting || !!r.sending;
    const party = partyDecision();
    $('.dc-party', box).textContent = party;
    $('.dc-party', box).classList.toggle('hidden', !party);
    // what each choice stakes, a small line inside its button (training stakes nothing, and its buttons are main's);
    // co-op: each keeps their own spoils, and a bank takes only yours out of the run. The next boss named once near,
    // and on its own wave
    box.classList.toggle('staked', !r.training);
    $('.bank-stake', box).textContent = r.training ? '' : isCoop() ? 'Keep best gear · others fight on' : 'Keep best gear · run ends';
    // (the next boss wave's boss, its rung on the battleground's ladder)
    const boss = Math.ceil(next / WAVES.bossEvery) * WAVES.bossEvery;
    const bossShort = bossOfWave(G.arena.biome, boss)?.short;
    $('.cont-stake', box).textContent = r.training || waiting ? ''
      : bossNext ? `Boss: ${bossNext} · better loot`
      : bossShort && boss - r.wave <= BOSS_NEAR ? `${bossShort} at wave ${boss} · better loot` : 'A harder wave · better loot';
  };
  refresh();
  refreshDecision = refresh;
}

/** Folds the choice back into the wave badge, which pops up again (with the next wave's number). */
export function hideDecision(): void {
  const box = $('#decision'), badge = $('#wavebadge');
  if (box.classList.contains('hidden') || box.classList.contains('closing')) return;
  clearTimeout(decisionTimer);
  box.classList.remove('opening');
  box.classList.add('closing');
  // the badge fades in under the shrinking circle, and flares once the box is gone
  decisionTimer = setTimeout(() => {
    badge.classList.remove('morphed');
    decisionTimer = setTimeout(() => {
      box.classList.add('hidden');
      box.classList.remove('closing', 'compact');
      badge.classList.add('back');
    }, DECISION_CLOSE_MS * 0.6);
  }, DECISION_CLOSE_MS * 0.4);
}

/** The choice gone at once, mid-animation or not: a run left without choosing (abandoned, or a new one starting) must not
 * show the last one's. */
export function resetDecision(): void {
  clearTimeout(decisionTimer);
  $('#decision').classList.remove('opening', 'closing', 'compact');
  $('#decision').classList.add('hidden');
  $('#wavebadge').classList.remove('morphed', 'back');
}

/** `gained`: the item just added, whose rarity's count pulses. */
export function renderSpoils(gained?: Item): void {
  const r = G.run;
  if (!r) return;
  $('#spoils').classList.toggle('hidden', r.training);
  $('.sp-count').textContent = String(r.bag.length);
  const list = $('.sp-list');
  list.innerHTML = rarityChips(r.bag, 'sp-r');
  if (gained) list.querySelector(`[data-r="${gained.rarity}"]`)?.classList.add('bump');
  refreshDecision?.();
}

/** The Frenzy pips' colours, a pip a stack: from a hot orange through red to a deep blood red at the last. */
function pipColour(i: number): string {
  const k = i / (FRENZY.unchained - 1);
  const r = Math.round(255 - 115 * k), g = Math.round(176 * (1 - k) ** 1.4 + 14 * k), b = Math.round(64 * (1 - k) + 14 * k);
  return `rgb(${r},${g},${b})`;
}

/** what the Frenzy pips last showed (stacks, cap, shown), written to the page only as it changes */
let frenzyShown = '';

/**
 * The warrior's Frenzy (combat/frenzy.ts) as a row of pips over the skill bar, while a skill on it builds or spends
 * it: lit a pip a stack, the five past the usual cap shown only under Unchained. Written only as it changes: nothing of
 * it moves every frame.
 */
function updateFrenzy(p: Player): void {
  const el = h('#frenzy');
  const uses = buildsFrenzy(p);
  const cap = frenzyCap(p), state = uses ? `${p.frenzy}/${cap}` : '';
  if (state === frenzyShown) return;
  frenzyShown = state;
  el.classList.toggle('hidden', !uses);
  if (!uses) return;
  const pips = h('#frenzy .fz-pips');
  if (!pips.children.length) {
    for (let i = 0; i < FRENZY.unchained; i++) {
      const pip = document.createElement('i');
      pip.style.setProperty('--c', pipColour(i));
      pips.append(pip);
    }
  }
  [...pips.children].forEach((pip, i) => {
    pip.classList.toggle('on', i < p.frenzy);
    pip.classList.toggle('extra', i >= FRENZY.cap);
    pip.classList.toggle('shown', i < cap);
  });
  el.classList.toggle('unchained', cap > FRENZY.cap);
  el.classList.toggle('full', p.frenzy >= FRENZY.cap);
  el.setAttribute('aria-valuemax', String(cap));
  el.setAttribute('aria-valuenow', String(p.frenzy));
}

// The HUD updates every frame. Look static elements up once, and only write values that
// changed: every DOM write invalidates style, which the browser then recalculates.
const hudEls = new Map<string, HTMLElement>();
const h = (s: string): HTMLElement => { let e = hudEls.get(s); if (!e) hudEls.set(s, e = $(s)); return e; };
const written = new WeakMap<Element, string>();
function setText(el: Element, v: string): void { if (written.get(el) !== v) { el.textContent = v; written.set(el, v); } }
/** `v` shown in `el`, whatever wrote it last (its text read: a single node's, no layout) */
function showText(el: Element, v: string): void { if (wordsKept(el, true) !== v) el.textContent = v; }
/** the classes `setClass` wrote last, an element's own: a toggle to what's there already is still a write the page's
 *  styles are checked for, 23 a frame of the fight's HUD (#1568) */
const classesWritten = new WeakMap<Element, Map<string, boolean>>();
/** `name` on `el` or off, written only as it changes (`setClass` its one writer) */
function setClass(el: Element, name: string, on: boolean): void {
  let kept = classesWritten.get(el);
  if (!kept) classesWritten.set(el, kept = new Map());
  if (kept.get(name) === on) return;
  el.classList.toggle(name, on);
  kept.set(name, on);
}
function setStyle(el: HTMLElement, prop: string, v: string): void {
  const key = `${prop}:${v}`;
  if (written.get(el) !== key) { el.style.setProperty(prop, v); written.set(el, key); }
}
const pct = (k: number): string => `${(k * 100).toFixed(1)}%`;
let partyT = 0;

/** The held countdown's line: on the host, who it waits for by name tag (two at the most, else how many: the
 *  party frames say how far each is); on a guest, which isn't told, the players. */
function waitingFor(guests: string[]): string {
  if (!guests.length) return 'Waiting for players…';
  if (guests.length > 2) return `Waiting for ${guests.length} players…`;
  return `Waiting for ${guests.join(' and ')}…`;
}

/**
 * The bottom bar lent to a foe a Versus mob player plays (`on`, ui/screens/versus writes its bars and slots), or
 * given back to the hero: his slots made again and his bars written afresh (what was written for them is forgotten:
 * the foe's words stood there meanwhile).
 */
export function lendBottomBar(on: boolean): void {
  if (barLent === on) return;
  barLent = on;
  if (on) return;
  for (const part of ['.bar.life .fill', '.bar.life .lag', '.bar.life .txt', '.bar.energy .fill', '.bar.energy .txt']) {
    written.delete(h(part));
  }
  classesWritten.delete(h('.bar.life'));
  slots = [];
  if (G.player) buildHotbar(G.player);
}

export function updateHud(): void {
  // (in the lobby's practice, the bottom bar alone: there is no run)
  const p = G.player, r = G.mode === 'run' ? G.run : null;
  if (!p) return;
  // (a skill's card showing keeps its raised cost up to the moment: Bloodrush's)
  if (!barLent && giantBar !== (!!p.colossus && !p.colossus.ending)) buildHotbar(p);
  updateSkillCost();
  if (!barLent) writeHeroBars(p);
  // (against what it shows, not what it last wrote: a duel writes its rounds there (ui/duelHud.ts), and a run after
  // one at the wave last written here kept the duel's last round, from play: "players sometimes see the wrong wave
  // number (often wave 1)", #855)
  if (r && !r.duel) {
    showText(h('.gem-num'), String(r.wave));
    // (a training wave is marked as one, whatever the screenshot is taken for: no flexing a wave 100; by its own name on
    // a ribbon under the badge, the War Table's mode or challenge or the training grounds, the gem itself the wave's:
    // "Training" squeezed into the gem, and named a War Table run training, from play: "Its not training, its diffrent
    // right, also text barely fits, need a better way to show")
    showText(h('.gem-label'), 'Wave');
    showText(h('.gem-mode'), r.training ? trainingLabel() : '');
  }

  if (!barLent) writeHeroSlots(p);

  // the status row over the health bar: his effects in a fight alone (ui/statusRow.ts)
  updateStatusRow(p, !!r);

  // (the Trial is fought outside a run, from the village: its boss's bar shown at the top as a run's is, from play:
  // "only the small bar over the head"; hidden again as it ends)
  if (!r) {
    if (guardianTrial.on) updateTarget();
    else if (trialFramed) showTarget(null, false);
    trialFramed = guardianTrial.on;
    return;
  }
  // objectives
  const ol = h('.obj-line');
  const trial = trialOf();
  const stage = trial === 'survival' ? `Level ${r.wave}` : `Wave ${r.wave}/${TRIAL.gauntlet.waves}`;
  const txt = r.duel ? duelObjective(r.duel)
    // (a timed mode: where the party is and its clock, which is the point of it)
    : trial && r.trialEnd ? `Final time · ${trialClock(r.trialEnd.t)}`
    : r.phase === 'countdown' && r.held ? waitingFor(readying.guests)
    : trial && r.phase === 'countdown' ? `${stage} in ${Math.ceil(r.timer)}…`
    : trial && r.phase === 'fighting' ? `${trialClock(r.clock)} · ${limitLeft(r.wave, r.waveTime) || stage}`
    : trial && r.phase === 'cleared' ? `Next wave ${r.wave + 1} · ${trialClock(r.clock)}`
    : r.phase === 'countdown' ? `Wave ${r.wave} begins in ${Math.ceil(r.timer)}…`
    : r.phase === 'fighting' ? `Eliminate all enemies (${r.remaining})`
    : r.phase === 'cleared' ? (G.player.active ? (r.training ? 'Leave training or repeat this wave' : 'Bank your spoils or continue') : 'The others decide')
    : G.player.out === 'watching' ? 'Watching your party' : G.player.out === 'banked' ? (r.training ? 'Training complete' : 'Spoils banked') : G.player.out === 'dead' ? 'Fallen' : 'The run is over';

  setText(h('.obj-line .obj-text'), txt);
  setClass(ol, 'done', r.phase === 'cleared');

  // co-op: the partners' choices after a wave come in as the host reports them
  if (r.phase === 'cleared' && isCoop()) { partyT -= G.dt; if (partyT <= 0) { partyT = 0.25; refreshDecision?.(); } }

  updateTarget();
}

/** The hero's health and energy on the bottom bar, and his Frenzy over it. */
function writeHeroBars(p: Player): void {
  const s = p.stats;
  const lifeK = Math.max(0, p.healthNow / p.healthCap);
  setStyle(h('.bar.life .fill'), 'width', pct(lifeK));
  setStyle(h('.bar.life .lag'), 'width', pct(lifeK));
  setClass(h('.bar.life'), 'low', lifeK < 0.3);
  setText(h('.bar.life .txt'), barReading(p.healthNow, p.healthCap, 'up'));
  setStyle(h('.bar.energy .fill'), 'width', pct(p.energy / s.maxEnergy));
  setText(h('.bar.energy .txt'), barReading(p.energy, s.maxEnergy, 'down'));
  updateFrenzy(p);
}

/** The hero's slots: each one's cooldown, and whether he can pay for it, casts it or is held from it. */
function writeHeroSlots(p: Player): void {
  const basicOnly = !!challengeRules()?.basicOnly;
  for (const slot of slots) {
    const sk = p.skillAt(slot.key);
    if (!sk) continue;
    // cooldowns belong to the skill, so duplicates on several keys share one timer
    const left = p.cooldownLeft(sk.def.impl), total = p.cooldownOf(sk.def);
    const k = total > 0 ? left / total : 0;
    setStyle(slot.cd, '--p', pct(k));
    setText(slot.cdt, cooldownText(left, p.costOf(sk.def) / sk.def.cost));
    // (a challenge of basic attacks alone: every other skill greyed out as one he can't pay for)
    setClass(slot.el, 'nomana', (basicOnly && slot.key !== 'mouse0') || p.energy < (sk.def.channel ? sk.def.cost * 0.2 : p.costOf(sk.def)));
    setClass(slot.el, 'active', p.channel?.key === slot.key || p.casting?.skill === sk || p.aiming?.key === slot.key);
    setClass(slot.el, 'busy', p.heldUp(sk));
  }
}

/** A challenge's time limit left on the wave (data/challenges.ts), said after the clock, or nothing. */
function limitLeft(wave: number, waveTime: number): string {
  const limit = waveLimitOf(challengeRules(), wave, !!bossOfWave(G.arena.biome, wave));
  return limit === null ? '' : `${trialClock(Math.ceil(limit - waveTime))} left`;
}

const _targetNear: Enemy[] = [];
/** whether the target frame was last shown for the Trial (to hide it once as the fight ends) */
let trialFramed = false;

// Keep the plinth reveal clear until the guardian can engage.
function risingGuardian(e: Enemy): boolean {
  return e.brain.trial === 1 && (e.brain.dormant === 1 || e.action?.name === 'wake');
}

function updateTarget() {
  // (an encounter's main boss, never one of its guards: from play, the bar named a guard "The Bell-Warden" at the
  // Ossuary Cantor's wave; each guard's own bar is over it in the world)
  let e: Enemy | undefined;
  const list = G.enemies;
  for (let i = 0; i < list.length; i++) {
    const x = list[i];
    if (x.boss && !x.guard && x.alive && !risingGuardian(x) && (!x.inMist || x.revealedShooter)) { e = x; break; }
  }
  if (!e) {
    let best = 2.2;
    const gx = input.ground.x, gz = input.ground.z;
    queryFoeBox(gx - 3.5, gz - 3.5, gx + 3.5, gz + 3.5, _targetNear);
    for (let i = 0; i < _targetNear.length; i++) {
      const x = _targetNear[i];
      // (a partner's stand-in is no foe: framed, he showed as one with a foe's bar, from play: "in coop sometimes
      // another player appears as enemy with its enemy health bar")
      if (!x.alive || x.spawning || x.ally || x.concealed || risingGuardian(x)) continue;
      const d = Math.hypot(x.pos.x - gx, x.pos.z - gz) - x.radius;
      if (d < best) { best = d; e = x; }
    }
    _targetNear.length = 0;
  }
  const duel = idHas('hud', 'duel');
  if (!e) { showTarget(null, duel); return; }
  showTarget({
    // (a pair sharing one life named as the pair while both stand: data/enemies.ts `pair`)
    name: e.def.pair && partnerOf(e) ? e.def.pair : e.name,
    sub: e.guard ? 'Guard' : e.boss ? bossLine(e) : e.hero ? 'Hero' : '',
    life: e.life / e.maxLife,
    // (a guard aimed at is a target as any foe is, named a guard: no boss's bar of its own)
    boss: e.boss && !e.guard,
  }, duel);
}

/** A boss's line under its name: warded, and by how many guards still standing, while its guards stand (so the
 *  player knows why it takes so little and what to strike first). */
function bossLine(e: Enemy): string {
  if (!e.warded) return 'Boss';
  const guards = G.enemies.filter((x) => x.guard && x.alive).length;
  return guards ? `Boss · Warded while ${guards} ${guards === 1 ? 'guard stands' : 'guards stand'}` : 'Boss · Warded';
}
