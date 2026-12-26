// The developer mode's panel (F8, or the DEV tab at the screen's edge on touch): the time (freeze, a step, its speed),
// the free camera, a wave in any biome, foes spawned, the hero (god mode, a refill, his class), any gear, and what the
// frame costs (the scene's draws and programs, its parts taken out live with the performance overlay showing the
// difference, each part's milliseconds timed by Profile this spot from where the camera is). Its own page pieces,
// made here, so a production build's page has none of them.
import { Vec3 } from '../engine/api/index.ts';
import { loadFoe } from '../entities/bosses';
import { G } from '../state';
import { input } from '../core/input';
import { BIOMES, BIOME_IDS, type BiomeId } from '../data/biomes';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { RARITIES } from '../data/items';
import { CLASSES } from '../data/classes/index';
import { ARENA } from '../data/balance';
import { spawnEnemy } from '../entities/spawner';
import { basesFor } from '../loot/items';
import { keepChatBeside } from '../ui/chatPanels';
import { loadingLeft } from '../ui/loading';
import { drawnAt } from '../ui/kit/press';
import { observePerfHud, perfHudStats, setPerfHudSize, perfHudSize, type PerfHudSize } from '../ui/perfHud';
import type { ScenePart } from '../perf/sceneParts';
import { profile, ProfileCancelled, type ProfileOptions } from '../perf/profiler';
import { freeCamOn, freeCamSpeed, freeCamLabels, freeCamToHero, holdFreeCam, setFreeCamLabels, speedFreeCam, turnFreeCam } from './freeCam';
import { classOf, emptyStash, slotsOf, stashEveryBase, stashNew, wearKit, wearNew, weaponStyles } from './gear';
import { cheats, flyFree, setFrozen, stepFrozen, time, type DevHooks } from './index';
import { initDevHelp } from './help';
import { changeDevBiome } from './biome';
import { initTune } from './tune';
import { frameCounts } from './frameCounts';
import { counted, markOf, measured, panelParts, partKey, partLabel, shownCost, togetherPart } from './panelParts';
import { partsNote, partsSum, TOGETHER } from './partsTogether';
import type { RarityId, Slot } from '../types';
import './dev.scss';
import { hasKept } from '../ui/domCache';

let hooks: DevHooks;
let panel: HTMLElement, fly: HTMLElement, tab: HTMLButtonElement;
/** what the panel last said, so it's written again only when it changes */
let shown = '';

const SPEEDS = [0.1, 0.25, 0.5, 1, 2];
const COUNTS = [1, 5, 20, 100];
const SPAWN_MAX = 5000;
/** batches above this count trickle in over a few seconds rather than all in one frame */
const SPAWN_INSTANT_MOST = 20;
/** max wall-clock ms spent spawning enemies in any single frame so large batches never freeze */
const SPAWN_BUDGET_MS = 5;
const PERF_SIZES: PerfHudSize[] = ['off', 'mini', 'full'];

interface SpawnBatch {
  type: EnemyId;
  hero: boolean;
  training: boolean;
  wave: number;
  at: Vec3;
  total: number;
  done: number;
  /** target foes per second (spreads large batches across ~2–5 s) */
  rate: number;
  carry: number;
  spread: number;
}
const spawnQueue: SpawnBatch[] = [];
/** incremented when spawns are cancelled so in-flight async `loadFoe` callbacks drop cleanly */
let spawnGen = 0;

const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => panel.querySelector<T>(sel)!;
const options = (list: [string, string][]): string => list.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');

export const panelOpen = (): boolean => !hasKept(panel, 'hidden', true);
/** How far the panel reaches from the window's left edge as the engine draws it (css px), 0 drawn nowhere yet. */
function panelReach(): number {
  const box = drawnAt(panel);
  return box ? box.x + box.w : 0;
}
export function togglePanel(open = !panelOpen()): void {
  panel.classList.toggle('hidden', !open);
  observePerfHud(open);
  document.body.classList.toggle('dev-open', open);
  if (open) { renderGear(); refreshPanel(); }
}
export function toggleFly(): void { flyFree(!freeCamOn(), hooks); }

export function initPanel(h: DevHooks): void {
  hooks = h;
  initDevHelp();
  panel = document.createElement('div');
  panel.id = 'dev-panel';
  panel.className = 'hidden';
  // (the chat and its touch button, drawn by the engine, stand right of the panel while it's open)
  // (where the engine draws it: the page's panel is out of sight, `.kit-mirror`)
  keepChatBeside(() => (panelOpen() ? panelReach() : 0));
  panel.innerHTML = `
    <div class="dv-head"><b>Dev mode</b><label class="dv-opacity">Opacity <input data-in="opacity" type="range" min="50" max="100" value="95"><output data-out="opacity">95%</output></label></div>
    <div class="dv-row"><button data-act="reset">Reset to loaded scene</button></div>
    <details open><summary>Time &amp; camera</summary>
      <div class="dv-row dv-speed-row" aria-label="Simulation speed">${SPEEDS.map((s) => `<button data-speed="${s}" class="dv-tog">${s}×</button>`).join('')}<button data-act="freeze" class="dv-tog dv-freeze">Freeze</button><button data-act="step" title="One frame forward while frozen (.)">Step</button></div>
      <div class="dv-row dv-camera-row"><button data-act="fly" class="dv-tog">Free camera</button><button data-act="hero">Back to hero</button><button data-act="labels" class="dv-tog">World labels</button><button data-act="clean" class="dv-tog">Hide UI</button></div>
      <div class="dv-note dv-fly-speed"></div>
    </details>
    <details open><summary>Run</summary>
      <div class="dv-row"><select data-in="biome">${options(BIOME_IDS.map((id) => [id, BIOMES[id].title]))}</select>
        <label>Wave <input data-in="wave" type="number" min="1" max="999" value="1"></label></div>
      <div class="dv-row"><label><input data-in="training" type="checkbox"> Training</label><button data-act="start">Start wave</button><button data-act="lobby">Lobby</button></div>
      <div class="dv-row"><button data-act="kill">Kill all foes</button><button data-act="clear">Clear wave</button></div>
      <div class="dv-row"><select data-in="foe">${options((Object.keys(ENEMIES) as EnemyId[]).filter((id) => !ENEMIES[id].dummy).map((id) => [id, ENEMIES[id].name]))}</select>
        ${COUNTS.map((n) => `<button data-spawn="${n}">+${n}</button>`).join('')}<label><input data-in="champion" type="checkbox"> Elite</label></div>
      <div class="dv-row"><label>Custom <input data-in="spawnCount" type="number" min="1" max="${SPAWN_MAX}" value="500" inputmode="numeric"></label><button data-act="spawnCustom">Add</button><button data-act="spawnStop" class="hidden">Stop</button></div>
      <div class="dv-note dv-spawn-note"></div>
    </details>
    <details open><summary>Hero</summary>
      <div class="dv-row"><button data-act="god" class="dv-tog">God mode</button><button data-act="free" class="dv-tog">No costs</button><button data-act="refill">Refill</button></div>
      <div class="dv-row dv-label">Class ${Object.values(CLASSES).map((c) => `<button data-class="${c.id}" class="dv-tog">${c.name}</button>`).join('')}</div>
    </details>
    <details><summary>Gear</summary>
      <div class="dv-row"><label>Rarity <select data-in="rarity">${options(RARITIES.map((r) => [r.id, r.name]))}</select></label><span class="dv-styles"></span></div>
      <div class="dv-row"><button data-act="kit">Wear full kit</button><button data-act="every">Every base to inventory</button><button data-act="empty">Empty inventory and stash</button></div>
      <div class="dv-row dv-gear-pick"><select data-in="slot"></select><select data-in="base"></select><button data-act="wear">Wear</button><button data-act="stash">To inventory</button></div>
      <div class="dv-note dv-gear-note"></div>
    </details>
    <details open><summary class="dv-perf-head"><span>Performance</span><span class="dv-stats"><strong data-v="fps">—</strong> FPS · <strong data-v="frame">—</strong> ms</span></summary>
      <div class="dv-row dv-label">Overlay ${PERF_SIZES.map((s) => `<button data-perf="${s}" class="dv-tog">${s}</button>`).join('')}<button class="dv-profile" data-act="profile" title="Times each part below from where the camera is now: the frame with it less the frame without">Profile this spot</button></div>
      <div class="dv-perf-info">
        <span>CPU <strong data-v="cpu">—</strong> ms</span><span>GPU <strong data-v="gpu">—</strong> ms</span><span>p95 <strong data-v="p95">—</strong> ms</span>
        <span>1% low <strong data-v="low">—</strong></span><span>Draws <strong data-v="draws">—</strong></span><span>Tris <strong data-v="tris">—</strong></span>
        <span>Shaders <strong data-v="shaders">—</strong></span><span>Geo/Tex <strong data-v="memory">—</strong></span>
      </div>
      <div class="dv-parts"></div>
      <div class="dv-row"><button data-act="parts">Check all</button></div>
      <div class="dv-note dv-prof-note"></div>
    </details><div class="dv-scroll-cue" aria-hidden="true">Scroll for more ↓</div>`;
  initTune(panel, panel.querySelector('[data-in=rarity]')!.closest('details')!);
  document.body.append(panel);

  tab = document.createElement('button');
  tab.id = 'dev-tab';
  tab.textContent = 'DEV';
  tab.title = 'Developer panel (F8)';
  tab.onclick = () => togglePanel();
  document.body.append(tab);

  buildFly();
  panel.addEventListener('click', onClick);
  panel.addEventListener('change', onChange);
  panel.addEventListener('scroll', refreshScrollCue);
  panel.addEventListener('toggle', refreshScrollCue, true);
  new ResizeObserver(refreshScrollCue).observe(panel);
  // (the stats while the panel is open, twice a second: the frame's own numbers, as the overlay's)
  setInterval(() => { if (panelOpen() || freeCamOn()) refreshPanel(); }, 500);
  panel.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement) || e.target.dataset.in !== 'opacity') return;
    const value = Math.max(50, Math.min(100, Number(e.target.value)));
    document.body.style.setProperty('--dev-opacity', String(value / 100));
    $('[data-out=opacity]').textContent = `${value}%`;
  });
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement) || e.target.dataset.in !== 'spawnCount') return;
    e.preventDefault();
    e.target.blur();
    spawnCustom();
  });
  $<HTMLSelectElement>('[data-in=biome]').value = G.arena.biome;
  setFreeCamLabels(true);
  void loadingLeft.then(renderParts);
}

function refreshScrollCue(): void {
  if (!panelOpen()) return;
  panel.classList.toggle('more-below', panel.scrollHeight - panel.scrollTop - panel.clientHeight > 2);
}

// --- the free camera's overlay: drags look, the wheel steps the speed; on touch, buttons fly it -------------------
function buildFly(): void {
  fly = document.createElement('div');
  fly.id = 'dev-fly';
  const hold = (way: string, label: string): string => `<button data-way="${way}">${label}</button>`;
  fly.innerHTML = `
    <div class="df-hint">Free camera · <b>WASD</b> fly · <b>Q/E</b> down/up · <b>drag</b> look · <b>wheel</b> speed <span class="df-speed"></span> · <b>Shift</b> fast · <b>Ctrl</b> slow · <b>F</b> freeze · <b>.</b> step · <b>R</b> hero · <b>F9</b> leave</div>
    <div class="df-pad">
      <div class="df-move">${hold('up', '▲ Up')}${hold('forward', '▲')}${hold('down', '▼ Down')}${hold('left', '◀')}${hold('back', '▼')}${hold('right', '▶')}</div>
      <div class="df-acts"><button data-fly="freeze">Freeze</button><button data-fly="exit">Leave</button></div>
    </div>`;
  document.body.append(fly);
  let dragging: number | null = null;
  fly.addEventListener('pointerdown', (e) => {
    const way = (e.target as HTMLElement).closest<HTMLElement>('[data-way]')?.dataset.way;
    if (way) { holdFreeCam(way, true); (e.target as HTMLElement).setPointerCapture(e.pointerId); return; }
    if ((e.target as HTMLElement).closest('button')) return;
    dragging = e.pointerId;
    fly.setPointerCapture(e.pointerId);
  });
  fly.addEventListener('pointermove', (e) => { if (e.pointerId === dragging) turnFreeCam(e.movementX, e.movementY); });
  const end = (e: PointerEvent): void => {
    const way = (e.target as HTMLElement).closest<HTMLElement>('[data-way]')?.dataset.way;
    if (way) holdFreeCam(way, false);
    if (e.pointerId === dragging) dragging = null;
  };
  fly.addEventListener('pointerup', end);
  fly.addEventListener('pointercancel', end);
  fly.addEventListener('lostpointercapture', end);
  fly.addEventListener('wheel', (e) => { e.preventDefault(); speedFreeCam(-Math.sign(e.deltaY)); refreshPanel(); }, { passive: false });
  fly.addEventListener('contextmenu', (e) => e.preventDefault());
  fly.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-fly]')?.dataset.fly;
    if (act === 'freeze') setFrozen(!time.frozen);
    if (act === 'exit') toggleFly();
  });
}

// --- the panel's controls ------------------------------------------------------------------------------------------
function onClick(e: MouseEvent): void {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (!b) return;
  const d = b.dataset;
  if (d.speed) { time.scale = Number(d.speed); if (time.frozen) setFrozen(false); }
  if (d.perf) setPerfHudSize(d.perf as PerfHudSize);
  if (d.spawn) hooks.whenFightWarm(() => spawn(Number(d.spawn)));
  if (d.class) hooks.switchClass(d.class);
  switch (d.act) {
    case 'freeze': setFrozen(!time.frozen); break;
    case 'step': stepFrozen(); break;
    case 'fly': toggleFly(); break;
    case 'hero': freeCamToHero(); break;
    case 'labels': setFreeCamLabels(!freeCamLabels()); break;
    case 'clean': document.body.classList.toggle('dev-clean'); break;
    case 'start': {
      const wave = Math.max(1, Math.min(999, Math.round(Number($<HTMLInputElement>('[data-in=wave]').value) || 1)));
      startWave(wave, $<HTMLSelectElement>('[data-in=biome]').value as BiomeId, $<HTMLInputElement>('[data-in=training]').checked);
      break;
    }
    case 'lobby': cancelSpawns(); hooks.toLobby(); break;
    case 'kill': killAll(); break;
    case 'clear': clearWave(); break;
    case 'spawnCustom': spawnCustom(); break;
    case 'spawnStop': cancelSpawns(); break;
    case 'god': cheats.god = !cheats.god; break;
    case 'free': cheats.free = !cheats.free; break;
    case 'reset':
      cancelSpawns();
      if (freeCamOn()) flyFree(false, hooks);
      setFrozen(false); time.scale = 1; time.step = 0;
      putPartsBack(); hooks.reset(); break;
    case 'refill': refill(); break;
    case 'kit': wearKit(rarity()); gearChanged(); break;
    case 'every': say(`${stashEveryBase(rarity())} pieces put in the inventory`); gearChanged(); break;
    case 'empty': emptyStash(); gearChanged(); break;
    case 'wear': wearNew(slot(), base(), rarity()); gearChanged(); break;
    case 'stash': say(stashNew(slot(), base(), rarity()) ? 'Put in the inventory' : 'The inventory is full'); gearChanged(); break;
    case 'profile': void profileSpot(); break;
    case 'parts':
      if (taken.size) putPartsBack(true);
      else panel.querySelectorAll<HTMLInputElement>('[data-part]').forEach((part) => togglePart(part.dataset.part!));
      break;
  }
  const style = d.style ? weaponStyles(classOf())[Number(d.style)] : undefined;
  if (style) { style.wear(rarity()); gearChanged(); }
  refreshPanel();
}

function onChange(e: Event): void {
  if ((e.target as HTMLElement).matches('[data-in=slot]')) renderBases();
  const target = e.target as HTMLInputElement;
  if (target.matches('[data-in=biome]')) {
    const biome = target.value as BiomeId;
    cancelSpawns();
    putPartsBack();
    hooks.whenFightWarm(() => { changeDevBiome(biome); refreshPanel(); });
  }
  if (target.dataset.part) { togglePart(target.dataset.part); refreshPanel(); }
  if (target.matches('[data-in=training]') && G.mode === 'run' && G.run) {
    startWave(G.run.wave, G.arena.biome, target.checked);
  }
}

function startWave(wave: number, biome: BiomeId, training: boolean): void {
  // A new wave must run even if free-camera inspection froze the previous scene.
  cancelSpawns();
  if (freeCamOn()) flyFree(false, hooks);
  setFrozen(false); time.step = 0;
  putPartsBack();
  hooks.startWave(wave, biome, training);
}

const rarity = (): RarityId => $<HTMLSelectElement>('[data-in=rarity]').value as RarityId;
const slot = (): Slot => $<HTMLSelectElement>('[data-in=slot]').value as Slot;
const base = (): string => $<HTMLSelectElement>('[data-in=base]').value;
const say = (text: string): void => { $('.dv-gear-note').textContent = text; };

function gearChanged(): void {
  hooks.gearChanged();
  renderGear();
}

/** The gear section for the class in play: its weapon styles, its slots and their bases. */
function renderGear(): void {
  const cls = classOf();
  $('.dv-styles').innerHTML = weaponStyles(cls).map((s, i) => `<button data-style="${i}">${s.name}</button>`).join('');
  const sel = $<HTMLSelectElement>('[data-in=slot]'), was = sel.value;
  sel.innerHTML = options(slotsOf(cls).map((s) => [s, s]));
  if (slotsOf(cls).includes(was as Slot)) sel.value = was;
  renderBases();
}

function renderBases(): void {
  $<HTMLSelectElement>('[data-in=base]').innerHTML = options(basesFor(slot(), classOf()).map((b) => [b, b]));
}

/** Spawn a single foe of `type` at a random ring position around `at`, kept inside the arena. */
function spawnOne(type: EnemyId, at: Vec3, spread: number, opts: { wave: number; hero: boolean; training: boolean }): void {
  const a = Math.random() * Math.PI * 2, r = (spread > 5 ? 8 : 9) + Math.random() * spread;
  const pos = new Vec3(at.x + Math.sin(a) * r, 0, at.z + Math.cos(a) * r);
  const out = Math.hypot(pos.x, pos.z), most = ARENA.radius * 0.92;
  if (out > most) pos.multiplyScalar(most / out);
  spawnEnemy(type, pos, opts);
}

/** Update the live progress note and Stop button for paced spawn batches. */
function refreshSpawnNote(): void {
  if (!panel) return;
  const active = spawnQueue.length > 0;
  $('[data-act=spawnStop]').classList.toggle('hidden', !active);
  if (!active) {
    $('.dv-spawn-note').textContent = '';
    return;
  }
  let done = 0, total = 0;
  for (const batch of spawnQueue) { done += batch.done; total += batch.total; }
  $('.dv-spawn-note').textContent = `Spawning ${done} / ${total}…`;
}

/** Cancel any queued or in-flight paced foe spawns. */
export function cancelSpawns(): void {
  spawnGen++;
  if (!spawnQueue.length) return;
  spawnQueue.length = 0;
  refreshSpawnNote();
}

/** Read the custom count box (clamped to `1..SPAWN_MAX`) and spawn that many foes. */
function spawnCustom(): void {
  const inputEl = $<HTMLInputElement>('[data-in=spawnCount]');
  const count = Math.max(1, Math.min(SPAWN_MAX, Math.round(Number(inputEl.value) || 0)));
  if (!count) return;
  inputEl.value = String(count);
  hooks.whenFightWarm(() => spawn(count));
}

/** `n` foes of the kind chosen, round the camera's spot (the free camera's, or the hero's), well off him. Small counts
 *  appear at once; batches past `SPAWN_INSTANT_MOST` trickle in over ~2–5 s with a per-frame time cap so adding 100 or
 *  500 foes never freezes the game. */
function spawn(n: number): void {
  const count = Math.max(1, Math.min(SPAWN_MAX, Math.round(n)));
  const type = $<HTMLSelectElement>('[data-in=foe]').value as EnemyId;
  const hero = $<HTMLInputElement>('[data-in=champion]').checked;
  const training = $<HTMLInputElement>('[data-in=training]').checked;
  const wave = G.run?.wave ?? 1;
  const at = (freeCamOn() ? lookedAt() : G.player.pos).clone();
  const spread = count > SPAWN_INSTANT_MOST ? 10 : 5;
  const gen = spawnGen;
  void loadFoe(type).then(() => {
    if (gen !== spawnGen) return;
    if (count <= SPAWN_INSTANT_MOST) {
      for (let i = 0; i < count; i++) spawnOne(type, at, spread, { wave, hero, training });
      return;
    }
    const spanS = Math.min(5, Math.max(2, count / 100));
    spawnQueue.push({ type, hero, training, wave, at, total: count, done: 0, rate: count / spanS, carry: 1, spread });
    refreshSpawnNote();
  });
}

/** Trickle queued large foe batches in across frames without stalling any single frame (`DevApi.frame`). */
export function stepSpawns(dt: number): void {
  if (!spawnQueue.length) return;
  const started = performance.now();
  const step = Math.min(Math.max(dt, 0), 0.05);
  let spawned = 0;
  while (spawnQueue.length) {
    const batch = spawnQueue[0];
    batch.carry += batch.rate * step;
    const due = Math.min(batch.total - batch.done, Math.floor(batch.carry));
    let made = 0;
    for (; made < due; made++) {
      if (spawned > 0 && performance.now() - started >= SPAWN_BUDGET_MS) break;
      spawnOne(batch.type, batch.at, batch.spread, { wave: batch.wave, hero: batch.hero, training: batch.training });
      batch.done++;
      spawned++;
    }
    batch.carry -= made;
    if (batch.done >= batch.total) {
      spawnQueue.shift();
    } else {
      break;
    }
  }
  refreshSpawnNote();
}

/** Where the free camera looks on the floor (or a little ahead of it, looking up). */
function lookedAt(): Vec3 {
  const cam = G.camera, dir = new Vec3(0, 0, -1).applyQuaternion(cam.quaternion);
  const t = dir.y < -0.05 ? -cam.position.y / dir.y : 12;
  return cam.position.clone().addScaledVector(dir, Math.min(t, 40)).setY(0);
}

function killAll(): void {
  cancelSpawns();
  for (const e of G.enemies) if (e.alive && !e.def.dummy) e.takeDamage(e.life + 1, { by: G.player });
}

/** The wave won at once: what's left of it never comes, and what stands dies. */
function clearWave(): void {
  const r = G.run;
  if (r && r.phase === 'fighting') { r.queue.length = 0; r.boss = null; }
  killAll();
}

function refill(): void {
  for (const p of G.players) {
    if (!p.local) continue;
    p.life = p.stats.maxLife;
    p.energy = p.stats.maxEnergy;
    p.cooldowns.clear();
  }
}

// --- the frame's parts, taken out live -----------------------------------------------------------------------------
/** the parts taken out now, each as it was taken (its objects then), to be put back the same */
const taken = new Map<string, ScenePart>();

/** The checkboxes of the panel's parts (`panelParts.ts`: a short list of its own, not the profiler's every switch). */
function renderParts(): void {
  const keys = panelParts().map((p) => p.name);
  $('.dv-parts').innerHTML = keys.map((k) => `<label class="dv-part" title="${k}"><input type="checkbox" data-part="${k}" checked><span class="dv-part-name">${partLabel(k)}</span><span class="dv-ms" data-ms="${k}"></span></label>`).join('');
}

function togglePart(key: string): void {
  const was = taken.get(key);
  if (was) { was.change(true); taken.delete(key); return; }
  const part = panelParts().find((p) => partKey(p.name) === key);
  if (!part) return;
  part.change(false);
  taken.set(key, part);
}

/** The parts taken out put back; the trees, leaves and grass held (through a biome change, a run's start and Reset:
 *  their marks are the same everywhere) but when `all` are. */
function putPartsBack(all = false): void {
  for (const [key, part] of taken) {
    if (!all && markOf(key)) continue;
    part.change(true);
    taken.delete(key);
  }
}

// --- each part timed (Profile this spot) ---------------------------------------------------------------------------
/** what a part with nothing of it here shows in place of a time */
const NONE_HERE = { text: 'none', title: 'Nothing of it in the scene here: not timed', faint: true };
/** whether the panel's profile is running, and whether it was asked to stop (its button again) */
let profiling = false;
let stopProfiling = false;
/** what a harness sets of the panel's profile: its clock and frames (the lab's page clock stands still), its turns */
export const panelProfile: Pick<ProfileOptions, 'clock' | 'nextFrame' | 'turns'> = {};

/** Each part timed where the camera is, every part in, then each taken out and put back in turns (the profiler's,
 *  `perf/profiler.ts`, the game's frames held meanwhile): its milliseconds shown beside its checkbox, the frame with
 *  it less the frame without. Here, not in the pause menu: nothing is sent. */
async function profileSpot(): Promise<void> {
  if (profiling) {
    stopProfiling = true;
    return;
  }
  profiling = true;
  stopProfiling = false;
  putPartsBack(true);
  const button = $('[data-act=profile]');
  const note = $('.dv-prof-note');
  const shownMs = panel.querySelectorAll<HTMLElement>('[data-ms]');
  shownMs.forEach((ms) => { ms.textContent = ''; });
  note.textContent = '';
  delete note.dataset.frame;
  refreshPanel();
  try {
    // (a part with nothing of it here isn't timed: it'd read the GPU's wander as its cost)
    const parts = panelParts();
    const empty = new Set(parts.filter((part) => part.empty).map((part) => part.name));
    const here = parts.filter((part) => !part.empty);
    // (all at once first: a GPU's clock that stops partway leaves out the last parts)
    const found = await profile({
      ...panelProfile, parts: [togetherPart(here), ...here], cancelled: () => stopProfiling,
      onProgress: (at) => { button.textContent = `Stop (${Math.floor((100 * at.done) / at.total)}%)`; },
    });
    const costs = new Map(found.parts.map((cost) => [partKey(cost.name), cost]));
    shownMs.forEach((ms) => {
      const cost = costs.get(ms.dataset.ms!);
      const shown = cost ? shownCost(cost) : empty.has(ms.dataset.ms!) ? NONE_HERE : null;
      ms.textContent = shown?.text ?? '';
      ms.title = shown?.title ?? '';
      ms.classList.toggle('faint', Boolean(shown?.faint));
    });
    const takes = here.map((part) => counted(costs.get(partKey(part.name))));
    note.textContent = partsNote(found.frame, partsSum(found.frame, takes, measured(costs.get(TOGETHER))));
    note.dataset.frame = String(found.frame);
  } catch (error) {
    if (!(error instanceof ProfileCancelled)) throw error;
    note.textContent = 'Profiling stopped.';
  } finally {
    profiling = false;
    button.textContent = 'Profile this spot';
    refreshPanel();
  }
}

// --- what it shows -------------------------------------------------------------------------------------------------
/** The panel's buttons lit as things stand, and its numbers. */
export function refreshPanel(): void {
  if (!panel) return;
  const info = G.renderer.info;
  // (the engine's counts: three's own are its overlays' canvas alone, frameCounts.ts)
  const counts = frameCounts();
  const state = [
    time.frozen, time.scale, freeCamOn(), freeCamLabels(), cheats.god, cheats.free, G.player.cls.id, perfHudSize(),
    document.body.classList.contains('dev-clean'), [...taken.keys()].join(), input.touchMode, G.mode, profiling,
  ].join('|');
  const stats = perfHudStats();
  const number = (n: number | undefined, digits = 1): string => n !== undefined && Number.isFinite(n) ? n.toFixed(digits) : '—';
  const values: Record<string, string> = {
    fps: number(stats?.fps, 0), frame: number(stats?.p50), cpu: number(stats?.cpu, 2), gpu: number(stats?.gpu, 2),
    p95: number(stats?.p95), low: number(stats?.lowFps, 0), draws: String(counts.draws),
    tris: `${(counts.triangles / 1000).toFixed(0)}k`, shaders: String(counts.pipelines), memory: `${info.memory.geometries}/${info.memory.textures}`,
  };
  for (const [key, value] of Object.entries(values)) {
    const el = $(`[data-v=${key}]`);
    if (el.textContent !== value) el.textContent = value;
  }
  $('.dv-fly-speed').textContent = freeCamOn() ? `Flying at ${freeCamSpeed().toFixed(1)} m/s` : '';
  fly.querySelector('.df-speed')!.textContent = `${freeCamSpeed().toFixed(1)} m/s`;
  fly.classList.toggle('touch', input.touchMode);
  refreshScrollCue();
  if (state === shown) return;
  shown = state;
  const lit = (sel: string, on: boolean): void => { panel.querySelector(sel)?.classList.toggle('on', on); };
  lit('[data-act=freeze]', time.frozen);
  lit('[data-act=fly]', freeCamOn());
  lit('[data-act=labels]', freeCamLabels());
  lit('[data-act=clean]', document.body.classList.contains('dev-clean'));
  lit('[data-act=god]', cheats.god);
  lit('[data-act=free]', cheats.free);
  panel.querySelectorAll<HTMLElement>('[data-speed]').forEach((b) => b.classList.toggle('on', !time.frozen && Number(b.dataset.speed) === time.scale));
  panel.querySelectorAll<HTMLElement>('[data-perf]').forEach((b) => b.classList.toggle('on', b.dataset.perf === perfHudSize()));
  panel.querySelectorAll<HTMLElement>('[data-class]').forEach((b) => {
    b.classList.toggle('on', b.dataset.class === G.player.cls.id);
    (b as HTMLButtonElement).disabled = G.mode !== 'menu';
  });
  panel.querySelectorAll<HTMLInputElement>('[data-part]').forEach((b) => {
    b.checked = !taken.has(b.dataset.part!);
    b.disabled = profiling;
  });
  $<HTMLButtonElement>('[data-act=parts]').disabled = profiling;
  $('[data-act=parts]').textContent = taken.size ? 'Check all' : 'Uncheck all';
  fly.querySelector('[data-fly=freeze]')!.classList.toggle('on', time.frozen);
  if (G.player.cls.id !== shownClass) { shownClass = G.player.cls.id; renderGear(); }
}
let shownClass = '';
