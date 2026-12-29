// `lab behind`: the heroes built behind the lobby a piece a frame (game/behind.ts; from play: "keep loading the game
// in the background, as long as it does not slow down the player, so avoid all the loading bars later"). The hall's
// heroes and the spares let go, then built again behind the live lobby, each frame's building timed by the browser's
// own clock; then the hall opened and another hero chosen, which must build no hero. `canary` builds them all in one
// frame and lets the spares go before the choice.
import { checkRest, reportHeroWork } from './heroWork';
import { boxOf, detailOnPage, realWait, type Lab, type Report } from './lab';
import { G } from '../../../src/state';
import { Player, heroLights } from '../../../src/entities/player';
import { HERO_AS_ONE, HeroAsOne, heroCastersOf } from '../../../src/entities/models/heroAsOne';
import { lastFrameMs, lastFrameParts } from '../../../src/perf/frameParts';
import { RUST } from '../../../src/engine';
import { timeCalls } from './timing';
import { CLASS_IDS } from '../../../src/data/classes/index';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import { YARD_DUMMIES } from '../../../src/data/village';
import * as behind from '../../../src/game/behind';
import * as hall from '../../../src/game/hall';
import { lastPerfFrame, observePerfHud, perfClock } from '../../../src/ui/perfHud';
import { frameProbe, kitSent, nodesFollowed, nodesMatched, panelsRemoved } from '../../../src/ui/kit/kitCounts';
import { SheetTree, treesHolding } from '../../../src/ui/kit/sheet';
import { Label } from '../../../src/ui/overlay/layer';
import { lobbyPanel } from '../../../src/ui/lobbyPanels';
import * as menus from '../../../src/ui/menus';
import { openHall, toLobby } from './hallMoves';
import { headsMadeHere, headsMadeHereSince } from '../../../src/entities/models/head';
import { setQuality } from '../../../src/core/quality';
import { CROWD_LAYER } from '../../../src/core/layers';
import { LampShadows } from '../../../src/engine/lampShadows';
import { portraitPieces, startPortraits } from '../../../src/ui/guide/portraits';
import { BuildingWait, queueAllAtOnce } from './behindQueue';
import { HANDED, PIPELINES } from '../../../src/engine/pipelinesAside';
import { Geometries } from '../../../src/engine/geometry';
import { Vec3, type Geometry } from './sceneApi';
import { villageObject } from '../../../src/game/village';
import { groundHeight } from '../../../src/world/ground';
import { isReadying } from '../../../src/game/warm';

/** Options of `lab behind`. */
export interface BehindOptions {
  isolate?: boolean;
  threads?: boolean;
  strict?: boolean;
  pick?: boolean;
  selection?: boolean;
  /** Plant faults the measure must catch, including a frozen bar while the hall opens in --pick. */
  canary?: boolean;
}

/** the most a frame's building may take (ms): its pieces take 1 to 10 ms on the owner's PC, the coat's cut the longest
 *  (`tunicCut`, one call), and now and then a collection's pause lands in one; a hero built whole took 100 to 170 */
const MOST_MS = 30;
const MIB = 1024 * 1024;
/** Per playable copy, for the geometry the bridge registers on the choice. The original CPU pieces
 *  already exist in a spare. Only the merged buffers are additional on the page. */
const SPARE = { page: 32 * MIB, gpu: 64 * MIB };
/** the frames the building may take at most (20 s at 60 frames a second: a long piece is paid back over the frames
 *  after it, `owed` in game/behind.ts) */
const MOST_FRAMES = 1200;
/** the frames the lobby and the hall are left to settle */
const SETTLE = 60;
/** the slowest pieces listed */
const SLOWEST_LISTED = 8;

/** The browser's own clock (the page's `performance.now` is the lab's, which stands still within a frame). */
function realNow(): number {
  const clock = (window as unknown as { __labClock: { realNow: () => number } }).__labClock;
  return clock.realNow();
}

/** What the frames building behind the lobby took. */
interface Building {
  frames: number;
  pieces: number;
  /** the heroes built */
  heroes: number;
  /** the longest frame's building (ms) */
  longest: number;
  /** the slowest pieces, each as `behindFrame` names it, with its time (ms) */
  slowest: { name: string; ms: number }[];
}

/** Frames run until nothing is building behind the lobby, each frame's building read as `perfClock` timed it. */
async function frameByFrame(lab: Lab, expectNewHeroes = false): Promise<Building> {
  const building: Building = { frames: 0, pieces: 0, heroes: 0, longest: 0, slowest: [] };
  const before = Player.built;
  const wait = new BuildingWait(MOST_FRAMES, realNow);
  // The first empty frame may still be inside the lobby's startup delay.
  // Wait for real work before treating an empty queue as completion.
  let started = !expectNewHeroes;
  while (started ? wait.more(building.frames) : building.frames < MOST_FRAMES) {
    await lab.step(1);
    if (behind.buildingBehind() || Player.built > before) started = true;
    // Workers use the browser's real clock; advancing 1200 parked frames must not starve their replies. A frame of
    // pieces lets the browser go too: the guide's pictures wait a piece a frame for a boss's file to load and for the
    // card's fence, which come on the browser's own time, and never let go they spun the 1200 frames away
    await realWait(behind.behindFrame.pieces ? 0 : 5);
    building.frames++;
    building.pieces += behind.behindFrame.pieces;
    building.longest = Math.max(building.longest, behind.behindFrame.ms);
    building.slowest.push({ name: behind.behindFrame.slowest, ms: behind.behindFrame.longest });
  }
  if (!started) throw new Error(`lab: behind: no builds started in ${building.frames} frames`);
  if (behind.buildingBehind()) throw new Error(`lab: behind: ${wait.left()}`);
  building.heroes = Player.built - before;
  building.slowest = building.slowest.sort((a, b) => b.ms - a.ms).slice(0, SLOWEST_LISTED);
  return building;
}

/** A building's slowest pieces, each named with its time. */
function slowestOf(building: Building): string {
  return building.slowest.map((piece) => `${piece.name} ${piece.ms.toFixed(1)} ms`).join(', ');
}

/** The guide's pictures' pieces made with the guide never opened, named as it names them: none is (they're made once
 *  it's opened, `startPortraits` in ui/guide/portraits.ts; made behind the lobby before, a phone's lobby was held up
 *  130 to 950 ms by them, trace S307-J274). */
function guideMadeUnopened(): string[] {
  return portraitPieces.map((piece) => piece.what);
}

/** The heroes let go and built again behind the lobby, timed by the browser's clock (`canary`: all in one frame). */
async function builtAgain(lab: Lab, canary: boolean): Promise<Building> {
  const now = perfClock.now;
  perfClock.now = realNow;
  hall.queueHallBehind();
  for (const id of CLASS_IDS) behind.finishNow(`spare ${id}`);
  hall.dropHeroesBuilt();
  const lights = heroLights();
  if (lights.staff.parent !== G.scene || lights.hand.parent !== G.scene) {
    throw new Error('lab: behind: disposing cached spares detached the active hero lights');
  }
  if (canary) queueAllAtOnce();
  try {
    return await frameByFrame(lab, true);
  } finally {
    perfClock.now = now;
  }
}

/** Player.built alone misses rebuilding the geometry of an existing hero. Force a real draw, including
 *  the shadow casters which were muted on the village dais. The canary forces a fresh merge. */
async function openingMeshes(lab: Lab, canary: boolean): Promise<{ made: number; kept: number }> {
  const drawing = lab.drawing, keep = HERO_AS_ONE.keep;
  try {
    lab.drawing = true;
    if (canary) HERO_AS_ONE.keep = 0;
    await openHall(lab);
    await lab.step(1);
    let made = 0, kept = 0;
    const heroes = hall.hallHeroes();
    if (heroes.length !== CLASS_IDS.length) throw new Error('lab: behind: incomplete hall');
    for (const { id, player } of heroes) {
      const merge = player.heroAsOne;
      if (!merge.merged || !heroCastersOf(player.obj).length) {
        throw new Error(`lab: behind: ${id} was not drawn merged with shadows in the hall`);
      }
      made += merge.lastRebuild.made;
      kept += merge.lastRebuild.kept;
    }
    return { made, kept };
  } finally {
    HERO_AS_ONE.keep = keep;
    lab.drawing = drawing;
  }
}

type Choice = 'immediate' | 'selection' | 'stress';

/** Give Chrome a refresh between drawn frames as in cryptWalk. Keep the consecutive-frame stress test too. */
async function refresh(): Promise<void> {
  window.__labClock.flow(true);
  try {
    await window.__labClock.realFrame();
  } finally {
    window.__labClock.flow(false);
  }
}

/** Time the bag separately from the rest of the UI, including its first opening after the switch. */
async function watchMenu(lab: Lab, mode: Choice) {
  const trees = SheetTree.prototype as unknown as { tick(this: SheetTree): void };
  const tick = trees.tick;
  const clock = perfClock.now;
  const drawing = lab.drawing;
  let ms = 0, sent = 0, visits = 0;
  let followed = 0, matched = 0, removed = 0, unfinished = false;
  let longest = 0, panel = '';
  let sheets = 0;
  const check = Element.prototype.checkVisibility, paint = Label.prototype.paint;
  let visibility = 0, painting = 0, pictures = 0;
  const costs = new Map<string, number>();
  const checks: string[] = [];
  Element.prototype.checkVisibility = function (options) {
    const start = realNow();
    const shown = check.call(this, options);
    const took = realNow() - start;
    visibility += took;
    if (took >= 0.5) checks.push(`${this.id || this.classList[0] || this.tagName} ${took.toFixed(1)}`);
    return shown;
  };
  Label.prototype.paint = function (ratio) {
    const start = realNow();
    const result = paint.call(this, ratio);
    const took = realNow() - start;
    painting += took;
    pictures++;
    const key = (this.about || this.sizedBy).slice(0, 40).replace(/[\x00-\x1f]/g, ' ');
    costs.set(key, (costs.get(key) ?? 0) + took);
    return result;
  };
  const remove = timeCalls(G.scene, 'remove');
  const player = timeCalls(Player.prototype, 'update');
  const bridge = RUST.bridge!;
  const place = timeCalls(bridge.stage, 'place'), draws = timeCalls(bridge.draws, 'frame');
  const bodies = timeCalls(bridge.bodies, 'sync');
  observePerfHud(true);
  const lines: string[] = [];
  trees.tick = function () {
    const bag = this.panel === lobbyPanel();
    const before = bag ? nodesFollowed() : 0, rules = bag ? nodesMatched() : 0;
    const dropped = bag ? panelsRemoved() : 0;
    const began = realNow(), start = kitSent();
    tick.call(this);
    const took = realNow() - began;
    if (this.root.element.id === 'pause' && this.root.element.classList.contains('hidden')
      && treesHolding(this)) {
      throw new Error('lab: behind: the closed pause menu held a rewrite across frames');
    }
    sheets += took;
    if (took > longest) {
      longest = took;
      const el = this.root.element;
      panel = el.id || el.className || el.tagName;
    }
    if (!bag) return;
    followed += nodesFollowed() - before;
    matched += nodesMatched() - rules;
    removed += panelsRemoved() - dropped;
    unfinished = this.unfinishedLayout;
    ms += took;
    sent += kitSent() - start;
    visits++;
  };
  perfClock.now = realNow;
  lab.drawing = true;
  let last = { ...menus.menuWork };
  const choiceFrames: number[] = [];
  const prior = frameProbe.measure;
  const followers = new Map<() => void, number>();
  frameProbe.measure = (tick, ms) => {
    if (ms >= 0.5) followers.set(tick, ms);
  };
  let body = '';
  function record(frame: string) {
    const work = menus.menuWork;
    const writes = work ? (['options', 'gear', 'stats', 'stores', 'skills'] as const).map(k => {
      return `${k} ${(work[k] - last[k]).toFixed(2)}`;
    }).join(', ') : '';
    const peak = lastFrameParts().reduce((a, b) => a.ms >= b.ms ? a : b);
    const stages = Object.entries(lastPerfFrame()?.stages ?? {}).filter(([, ms]) => ms >= 1)
      .map(([name, ms]) => `${name} ${ms.toFixed(1)}`).join(', ');
    const stats = RUST.bridge!.stats;
    if (body !== document.body.className) {
      body = document.body.className;
      lines.push(`    body at ${frame}: ${body}`);
    }
    lines.push(`  ${frame} (${lastFrameMs().toFixed(1)} ms, longest part ${peak.name} ${peak.ms.toFixed(1)}): `
      + `${work ? work.calls - last.calls : '?'} menu renders (${writes}), `
      + `bag sheet ${ms.toFixed(2)} ms, ${sent} changes, slowest sheet ${panel} ${longest.toFixed(1)} ms, `
      + `all sheets ${sheets.toFixed(1)}, visibility ${visibility.toFixed(1)} ms\n`
      + `    bag nodes ${followed} followed, ${matched} matched, ${removed} removed, `
      + `${unfinished ? 'unfinished' : 'complete'}\n`
      + `    stages (ms) ${stages}, scene removal ${remove.lap().toFixed(1)}, player updates ${player.lap().toFixed(1)}, `
      + 'place/write/engine ' + [stats.placeMs, stats.walkMs, stats.engineMs].map(ms => ms.toFixed(1)).join('/'));
    lines.push(`    inside bridge (ms) place ${place.lap().toFixed(1)} (${bridge.stage.count.written} locals), `
      + `records ${draws.lap().toFixed(1)}, bodies ${bodies.lap().toFixed(1)}`);
    const artwork = [...costs].sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([key, cost]) => `${key} ${cost.toFixed(1)}`);
    if (pictures || checks.length) {
      lines.push(`    visibility checks (ms) ${checks.join(', ') || '-'}, ${pictures} pictures in `
        + `${painting.toFixed(1)} ms (${artwork.join(', ') || '-'})`);
    }
    const parts = lastFrameParts().filter(p => p.ms >= 0.5).map(p => p.name + ' ' + p.ms.toFixed(1));
    lines.push('    frame parts (ms) ' + parts.join(', '));
    for (const [tick, ms] of followers) {
      lines.push('    follower ' + ms.toFixed(1) + ' ms ' + String(tick).replace(/\s+/g, ' ').slice(0, 100));
    }
    followers.clear();
    costs.clear();
    checks.length = 0;
    visibility = painting = pictures = 0;
    sheets = 0;
    longest = 0;
    panel = '';
    last = { ...work };
    followed = matched = removed = 0;
    ms = sent = 0;
  }
  try {
    if (mode === 'selection') {
      for (let i = -3; i < 0; i++) {
        await lab.step(1);
        record(String(i));
        await refresh();
      }
    }
    const picked = await firstDraw(lab);
    const rendered = menus.menuWork && menus.menuWork.calls - last.calls;
    record('pick');
    choiceFrames.push(picked.ms);
    const after = mode === 'selection' ? 12 : mode === 'immediate' ? 0 : 4;
    for (let i = 1; i <= after; i++) {
      if (mode === 'selection') await refresh();
      await lab.step(1);
      choiceFrames.push(lastFrameMs());
      record('+' + i);
    }
    lines.push(`  Enter through +${after}: ${choiceFrames.filter(ms => ms >= 20).length}/${choiceFrames.length} `
      + `at least 20 ms, peak ${Math.max(...choiceFrames).toFixed(1)} ms`);
    if (mode === 'selection') await refresh();
    await lab.step(1, () => ({ keys: ['i'] }));
    record('open bag');
    if (!visits || !menus.panelsOpen() || !lobbyPanel()?.rect() || document.querySelector('#menu.from-hall')
      || document.querySelector<HTMLElement>('#equip .doll:not(.hidden)')?.dataset.class !== G.player.cls.id) {
      throw new Error('lab: behind: the chosen hero did not open his bag');
    }
    for (const [slot, item] of Object.entries(G.profile.equipped)) {
      const label = document.querySelector(`#equip [data-slot="${slot}"]`)?.getAttribute('aria-label');
      if (item && !label?.endsWith(item.name)) throw new Error(`lab: behind: stale gear in ${slot}`);
    }
    const bar = document.querySelectorAll<HTMLElement>('#hotbar > .slot');
    if (bar.length !== SKILL_KEYS.length || SKILL_KEYS.some((key, at) =>
      bar[at].dataset.impl !== G.player.skillAt(key)?.def.impl)) {
      throw new Error('lab: behind: the first bag shows the wrong skill bar');
    }
    const items = new Map(G.profile.inventory.map(item => [item.id, item.slot]));
    for (const cell of document.querySelectorAll<HTMLElement>('#inventory [data-item]')) {
      const id = cell.dataset.item!;
      if (!items.has(id) || items.get(id) !== cell.dataset.slot) {
        throw new Error('lab: behind: another hero’s item stayed in the bag');
      }
      items.delete(id);
    }
    if (items.size) throw new Error('lab: behind: the chosen hero’s bag is missing items');
    await lab.step(1);
    await lab.step(1, () => ({ keys: ['i'] }));
    if (menus.panelsOpen()) throw new Error('lab: behind: the bag stayed open');
    return { picked, menu: lines, rendered };
  } finally {
    frameProbe.measure = prior;
    trees.tick = tick;
    observePerfHud(false);
    remove.stop();
    player.stop();
    place.stop();
    draws.stop();
    bodies.stop();
    Element.prototype.checkVisibility = check;
    Label.prototype.paint = paint;
    perfClock.now = clock;
    lab.drawing = drawing;
  }
}

/** the most of the triangle lists the chosen hero's first draw may send (bytes): the ladder of detail picks each
 *  slot's list by his size on the screen. A changed view can still need other lists (0.31 MiB). */
const LISTS_MOST = 0.5 * MIB;

/** Draw the choice itself. A prepared Player can still merge and upload his whole body on this frame. */
async function firstDraw(lab: Lab) {
  const outgoing = G.player.obj;
  const drawing = lab.drawing;
  const geometryId = Geometries.prototype.geometryId;
  const seen = new Set<Geometry>();
  let page = 0;
  let gpu = 0;
  let pieces = 0;
  let merged = 0;
  let shadows = 0;
  let lists = 0;
  Geometries.prototype.geometryId = function (geometry, positions, owner) {
    const before = HANDED.bytes;
    const id = geometryId.call(this, geometry, positions, owner);
    const uploaded = HANDED.bytes - before;
    if (!owner || !id) return id;
    const slot = owner.userData.bodyOf === G.player.obj;
    // (a slot's triangle list alone, its vertices on the GPU already)
    const listAlone = slot && uploaded === (geometry.index?.count ?? 0) * 4;
    if (listAlone) {
      lists += uploaded;
    } else if (!slot) {
      let node = owner.parent;
      while (node && node !== G.player.obj) node = node.parent;
      if (!node) return id;
      pieces += uploaded;
    } else if (owner.name.includes('shadow')) shadows += uploaded;
    else merged += uploaded;
    countBuffer(geometry, slot, owner.name);
    return id;
  };
  function countBuffer(geometry: Geometry, slot: boolean, name: string): void {
    if (seen.has(geometry)) return;
    seen.add(geometry);
    // Bulwark's packed_vertices and skin buffers, plus 32-bit indices (sequential if absent).
    const { attributes, index } = geometry;
    const count = attributes.position.count;
    gpu += count * (attributes.skinIndex ? 72 : 48) + (index?.count ?? count) * 4;
    if (slot) {
      for (const attribute of Object.values(attributes)) page += attribute.array.byteLength;
      page += index?.array.byteLength ?? 0;
      // The far twin shares the vertex arrays and has at most this many indices.
      if (!name.includes('shadow')) page += (index?.count ?? count) * 4;
    }
  }
  lab.drawing = true;
  const spans = {
    dispose: timeCalls(Player.prototype, 'dispose'),
    activate: timeCalls(Player.prototype, 'unstowed'),
    place: timeCalls(Player.prototype, 'place'),
    pose: timeCalls(Player.prototype, 'pose'),
    merge: timeCalls(HeroAsOne.prototype, 'sync'),
    lamps: timeCalls(LampShadows.prototype, 'keepOwn'),
    movers: timeCalls(LampShadows.prototype, 'moved'),
  };
  try {
    const before = HANDED.bytes;
    // Read inside the frame, before the lab's periodic WebGL2 wait for a browser refresh.
    const [ms] = await lab.step(1, () => ({ keys: ['enter'] }), lastFrameMs);
    const parts = lastFrameParts().map(p => `${p.name} ${p.ms.toFixed(1)}`).join(', ');
    const calls = Object.entries(spans).map(([name, t]) => `${name} ${t.lap().toFixed(1)}`).join(', ');
    const stats = RUST.bridge!.stats;
    const draw = lastFrameParts().find(p => p.name === 'render: drawn (Rust)');
    if (!draw) throw new Error('lab: behind: the full village render was not timed');
    const outside = draw.ms - stats.placeMs - stats.walkMs - stats.engineMs;
    const render = `place ${stats.placeMs.toFixed(1)}, writes ${stats.walkMs.toFixed(1)}, `
      + `engine ${stats.engineMs.toFixed(1)}, other (includes doorways) ${outside.toFixed(1)}`;
    const bytes = HANDED.bytes - before;
    const hero = G.player.heroAsOne;
    if (outgoing.parent && outgoing.visible) throw new Error('lab: behind: both heroes visible on Enter');
    if (hall.hallOpen() || !hero.merged || !heroCastersOf(G.player.obj).length) {
      throw new Error('lab: behind: the chosen hero was not drawn merged with shadows on his first frame');
    }
    // Parked slots can be drawn without a single geometryId call on Enter.
    // Check the actual kept records, including a visible slot, after timing.
    const visible = hero.drawnMeshes();
    let found = false;
    const bridge = RUST.bridge!;
    bridge.draws.eachDrawn(mesh => {
      if (mesh.userData.drawnOn !== G.player.obj) return;
      if (visible.some(slot => slot === mesh)) found = true;
      countBuffer(mesh.geometry, true, mesh.name);
    });
    if (!page || !gpu || !found || !bridge.stage.seen(G.player.obj)) {
      throw new Error('lab: behind: the bridge never saw the chosen hero');
    }
    return { ...hero.lastRebuild, ms, bytes, pieces, merged, shadows, lists, page, gpu, parts, calls, render };
  } finally {
    for (const span of Object.values(spans)) span.stop();
    Geometries.prototype.geometryId = geometryId;
    lab.drawing = drawing;
  }
}

/** The heroes built by the hall's opening and by another hero chosen there (`canary`: the spares let go first). */
async function builtByChoosing(lab: Lab, canary: boolean, mode: Choice = 'stress') {
  const outgoing = G.player.obj;
  const was = G.player.cls.id;
  const before = Player.built;
  const meshes = await openingMeshes(lab, canary);
  await lab.step(SETTLE);
  const opening = Player.built - before;
  // Pick the mage from the warrior as in J7ZE-JYG5, even if the dais opened on a different tab.
  const target = CLASS_IDS.findIndex(id => id !== was);
  if (hall.hallFocus() !== target) {
    await lab.step(1, () => ({ keys: [String(target + 1)] }));
    await lab.step(SETTLE);
  }
  const chose = Player.built;
  const row = hall.hallHeroes().map(hero => hero.player);
  const spare = hall.focusedSpare?.();
  const registered = spare?.obj.parent === G.scene;
  if (registered && (spare.obj.visible || G.players.includes(spare))) {
    throw new Error('lab: behind: spare active before choosing it');
  }
  if (registered && !canary && spare.heroAsOne.drawnAsOne
    && spare.heroAsOne.rungNow !== G.player.heroAsOne.rungNow) {
    throw new Error('lab: behind: the hidden spare missed the village detail level');
  }
  if (canary) hall.dropSpareHeroes();
  const lights = heroLights();
  const compiled = PIPELINES.made;
  if (G.enemies.some(e => e.def.dummy)) throw new Error('lab: behind: a dummy was active inside the hall');
  const { picked, menu, rendered } = await watchMenu(lab, mode);
  if (registered && !canary && (spare !== G.player || !spare.obj.visible || spare.obj.parent !== G.scene)) {
    throw new Error('lab: behind: the registered spare did not become the visible hero');
  }
  menu.push(`  playable rig registered before Enter: ${registered ? 'yes' : 'no'}`);
  const yard = G.enemies.filter(e => e.def.dummy);
  if (yard.length !== YARD_DUMMIES.length || yard.some(e => !e.obj.visible || e.obj.parent !== G.scene || !e.meter)) {
    throw new Error('lab: behind: missing training dummy or meter after the swap');
  }
  const choosing = Player.built - chose;
  if (lights.staff.parent !== G.scene || lights.hand.parent !== G.scene) {
    throw new Error('lab: behind: choosing a cached hero detached the shared lights and changed shader variants');
  }
  await lab.step(SETTLE);
  if (outgoing.parent) throw new Error('lab: behind: the previous hero stayed attached after the swap');
  for (const display of row) {
    if (heroCastersOf(display.obj).length) throw new Error('lab: behind: the hidden row still casts shadows');
    display.model.root.traverse(piece => {
      if (piece.layers.mask === 1 << CROWD_LAYER) throw new Error('lab: behind: a retired piece stayed merged');
    });
  }
  if (hall.hallOpen()) throw new Error('lab: behind: Enter never chose a hero');
  if (G.player.cls.id !== CLASS_IDS[target]) throw new Error('lab: behind: the wrong hero was chosen');
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    await lab.step(1);
  } finally {
    lab.drawing = drawing;
  }
  return { opening, choosing, programs: PIPELINES.made - compiled, picked, menu, rendered, ...meshes };
}

/** Auto can change detail with the hall open. Back alone must not sculpt the new detail on the input thread. */
async function afterDetailChange(lab: Lab, canary: boolean): Promise<{ misses: number; building: Building; what: string[] }> {
  await openHall(lab);
  setQuality('medium');
  hall.dropSpareHeroes();
  const before = headsMadeHere();
  const now = perfClock.now;
  perfClock.now = realNow;
  try {
    await lab.clickOn(document.querySelector<HTMLElement>('.hs-back')!);
    await lab.step(1);
    if (hall.hallOpen()) throw new Error('lab: behind: Back never left hero selection');
    if (canary) for (const id of CLASS_IDS) behind.finishNow(`spare ${id}`);
    const building = await frameByFrame(lab);
    // Repeat the opening after its cached hall heroes became stale too.
    await openHall(lab);
    await lab.clickOn(document.querySelector<HTMLElement>('.hs-back')!);
    await lab.step(1);
    return { misses: headsMadeHere() - before, building, what: headsMadeHereSince(before) };
  } finally { perfClock.now = now; }
}

/** JVRG-NCC6: one use of the village dais, first with both copies missing at unchanged quality,
 * then with the same copies cached. Measure the bar the engine actually draws, including the first response. */
async function hallWait(lab: Lab, canary: boolean): Promise<{ lines: string[]; problems: string[] }> {
  const [x, z] = villageObject('hall')!.stand;
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), Math.PI);
  await lab.step(SETTLE);
  const lines: string[] = [], problems: string[] = [];
  const clock = perfClock.now;
  perfClock.now = realNow;
  try {
    // Cached displays can already stand while their playable copies are still being built.
    hall.dropHeroesBuilt();
    for (const cached of [false, true]) {
      const before = Player.built, began = realNow();
      await lab.step(1, () => ({ keys: ['e'] }));
      const opened = realNow() - began;
      if (!hall.hallOpen() || isReadying()) throw new Error('lab: behind: first E did not open the interactive hall');
      const missing = hall.hallSlots().filter(slot => !slot.hero);
      let frames = 0, rises = 0;
      const heights = new Map<string, number>();
      if (!cached && missing.length) {
        // Focus a still empty plinth on the first press. The display can precede the playable copy.
        const alternate = missing.find(slot => slot !== hall.hallSlots()[hall.hallFocus()]);
        if (!alternate) throw new Error('lab: behind: no other empty plinth to focus');
        const target = alternate.id;
        document.querySelector<HTMLButtonElement>(`.hs-tabs [data-c="${target}"]`)!.click();
        if (hall.hallSlots()[hall.hallFocus()].id !== target) throw new Error('lab: behind: cold tab lost first click');
      }
      while (!hall.hallReady()) {
        if (++frames > MOST_FRAMES) throw new Error('lab: behind: the heroes never arrived');
        // The cached case requires a rested row. A showcase during this cold build would
        // invalidate the pose and legitimately require another rest on reopening.
        for (const hero of hall.hallHeroes()) hero.due = Infinity;
        if (canary) document.querySelectorAll('.hs-level').forEach(level => level.classList.add('hidden'));
        await lab.step(1);
        for (const slot of missing) {
          if (slot.hero) continue;
          const form = document.querySelector(`.hs-form[data-c="${slot.id}"]`)!;
          const share = boxOf(form.querySelector('.hs-level')!).height / boxOf(form).height;
          const last = heights.get(slot.id) ?? 0;
          if (share > last + 0.003) rises++;
          if (share + 0.005 < last) problems.push('the silhouette drained before the model arrived');
          heights.set(slot.id, share);
        }
        await realWait(5);
      }
      if (!hall.hallOpen()) throw new Error('lab: behind: focusing an empty plinth chose the hero');
      const built = Player.built - before;
      const line = `one E at the dais (${cached ? 'cached' : 'cold row'}): screen open in first frame `
        + `(${Math.round(opened)} ms), ${built} built, ${missing.length} silhouettes, `
        + `${rises} rises over ${frames} frames, ${Math.round(realNow() - began)} ms to complete row`;
      lines.push(line);
      const passed = cached ? !built && !frames && !missing.length
        : built > 0 && missing.length > 0 && (rises < 2) === canary;
      if (!passed) problems.push(line);
      if (cached) {
        const stage = RUST.bridge!.stage;
        for (const { player } of hall.hallHeroes()) player.obj.traverse(node => {
          if (node.link !== stage || stage.nodeOf(node.engineId) !== node) {
            throw new Error(`lab: behind: reopened ${player.cls.id} has a detached node ${node.name}`);
          }
        });
      }
      await lab.step(3);
      await lab.step(1, () => ({ keys: ['e'] }));
      // Reopen while the hidden rig is being released. Every node must be registered again.
      await lab.step(cached ? 12 : 2);
      if (hall.hallOpen()) throw new Error('lab: behind: E did not leave the hall');
    }
    // A double activation while the first alternate is still a silhouette queues exactly one play.
    // Close and re-enter once first: the earlier builder must never populate the new row directly.
    hall.dropHeroesBuilt();
    await lab.step(1, () => ({ keys: ['e'] }));
    const abandoned = hall.hallSlots();
    await lab.step(1);
    await lab.step(1, () => ({ keys: ['e'] }));
    await lab.step(1);
    await lab.step(1, () => ({ keys: ['e'] }));
    if (!hall.hallOpen() || hall.hallSlots() === abandoned) throw new Error('lab: behind: Back did not replace the opening');
    const target = hall.hallSlots().find(slot => !slot.hero && slot.id !== G.player.cls.id);
    if (!target) throw new Error('lab: behind: no empty alternate plinth on reopen');
    const tab = document.querySelector<HTMLButtonElement>(`.hs-tabs [data-c="${target.id}"]`)!;
    if (hall.hallSlots()[hall.hallFocus()] !== target) tab.click();
    tab.click();
    if (!hall.hallOpen()) throw new Error('lab: behind: play bypassed an unfinished model');
    for (let i = 0; i < MOST_FRAMES && hall.hallOpen(); i++) { await lab.step(1); await realWait(5); }
    if (G.player.cls.id !== target.id || hall.hallOpen()) throw new Error('lab: behind: the queued choice did not complete');
    lines.push(`Back and reopen during preparation: queued play entered the village as ${target.id}`);
  } finally { perfClock.now = clock; }
  return { lines, problems };
}

/** `lab behind`'s report. */
export async function heroesBehind(lab: Lab, options: BehindOptions): Promise<Report> {
  // This times real frames, including the wait for the simplifier. Running that worker's
  // work on the input thread used up the queue's time before the last spare was ready.
  detailOnPage(false);
  try {
    const report = await measureHeroes(lab, options);
    reportHeroWork(report, !!options.isolate);
    if (options.isolate) await checkRest(report, !!options.canary);
    return report;
  } finally {
    detailOnPage(true);
  }
}

async function measureHeroes(lab: Lab, options: BehindOptions): Promise<Report> {
  const canary = Boolean(options.canary);
  await toLobby(lab);
  // (a run left by the pause menu may leave the lobby paused: nothing of the game's frame runs till it's closed)
  if (G.paused) await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(SETTLE);
  if (G.paused) throw new Error('lab: behind: the lobby stayed paused');
  await lab.useView('third');
  if (options.isolate) {
    const { handoff } = await import('./handoff');
    return handoff(lab, !!options.strict, canary, !!options.threads);
  }
  if (options.pick || options.selection) {
    const { picked, menu, rendered } = await builtByChoosing(lab, canary, options.selection ? 'selection' : 'immediate');
    const choice = `${G.player.cls.id}: ${picked.kept} kept, ${picked.made} made, `
      + `${picked.pieces + picked.merged + picked.shadows} bytes of geometry excluding shared index lists`;
    const fresh = !!(picked.made || picked.pieces || picked.merged || picked.shadows);
    const problems = fresh === canary ? [] : [choice];
    if (rendered) problems.push(menu.find(line => line.startsWith('  pick '))!);
    if (options.selection) {
      if (!canary && !picked.kept) problems.push('no prepared slots kept');
      return { text: [choice, ...costOfChoice(picked), ...menu].join('\n'), problems };
    }
    const wait = await hallWait(lab, canary);
    const text = [choice, ...costOfChoice(picked), ...menu, ...wait.lines].join('\n');
    return { text, problems: [...problems, ...wait.problems] };
  }
  // (the canary's: the guide's pictures started with the guide never opened, as the lobby started them before)
  if (canary) startPortraits();
  const building = await builtAgain(lab, canary);
  const heroes = CLASS_IDS.length * 2 - 1;
  if (building.heroes !== heroes) {
    throw new Error(`lab: behind: ${building.heroes} heroes were built behind the lobby, not ${heroes}`);
  }
  const { opening, choosing, programs, made, kept, picked, menu, rendered } = await builtByChoosing(lab, canary);
  const changed = await afterDetailChange(lab, canary);
  const lines = [
    `${heroes} heroes built behind the lobby in ${building.frames} frames, ${building.pieces} pieces: the longest `
      + `frame's building ${building.longest.toFixed(1)} ms (at most ${MOST_MS})`,
    `the slowest pieces: ${slowestOf(building)}`,
    `then the hall's opening built ${opening} heroes, the ${G.player.cls.id} chosen in it ${choosing}`,
    `shared hero lights stayed in the scene; the first lobby draw compiled ${programs} programs`,
    `Back after a detail change: ${changed.misses} head pieces sculpted on the input thread${changed.what.length ? ` (${changed.what.join(', ')})` : ''}; `
      + `longest background build ${changed.building.longest.toFixed(1)} ms (at most ${MOST_MS}); repeated opening completed`,
    `the slowest pieces after it: ${slowestOf(changed.building)}`,
  ];
  const unopened = guideMadeUnopened();
  const named = unopened.length ? unopened.slice(0, SLOWEST_LISTED).join(', ') : 'none';
  lines.push(`the guide's pictures made with the guide never opened: ${named}`);
  const meshes = `merged hero slots at the hall's opening: ${kept} kept, ${made} made`;
  lines.push(meshes);
  const choice = `chosen hero's first draw: ${picked.kept} slots kept, ${picked.made} made, `
    + `${(picked.bytes / MIB).toFixed(2)} MiB handed over by the frame, ${picked.ms.toFixed(1)} ms`;
  lines.push(choice);
  const uploads = `chosen hero's new geometry in bytes: ${picked.pieces} pieces, ${picked.merged} merged, `
    + `${picked.shadows} shadows`;
  const rungs = `chosen hero's triangle lists sent on his first draw: ${(picked.lists / MIB).toFixed(2)} MiB `
    + `(at most ${LISTS_MOST / MIB})`;
  const buffers = `chosen hero's prepared buffers: up to ${(picked.page / MIB).toFixed(1)} MiB merged on page, `
    + `${(picked.gpu / MIB).toFixed(1)} MiB on GPU including pieces`;
  lines.push(uploads, rungs, buffers, ...costOfChoice(picked), ...menu);
  const slow = building.longest > MOST_MS;
  const builtThen = opening + choosing > 0;
  if (canary) {
    const missed = [slow ? '' : 'the building in one frame was missed', builtThen ? '' : 'the lost spare was missed',
      made ? '' : 'the fresh merge was missed',
      picked.made ? '' : 'the fresh merge on the choice was missed',
      picked.merged && picked.shadows && picked.pieces ? '' : 'the new uploads on the choice were missed',
      changed.misses ? '' : 'the missing worker detail was missed',
      unopened.length ? '' : 'the guide\'s pictures made unopened were missed'];
    const said = 'canary: one frame, fresh merges, the spares let go and the guide\'s pictures made unopened';
    return { text: [...lines, said].join('\n'), problems: missed.filter(Boolean) };
  }
  const problems = [slow ? lines[0] : '', builtThen ? lines[2] : '', programs ? lines[3] : '',
    made || !kept ? meshes : '', rendered ? menu.find(line => line.startsWith('  pick '))! : '',
    picked.made || !picked.kept ? choice : '',
    picked.pieces || picked.merged || picked.shadows ? uploads : '',
    picked.lists > LISTS_MOST ? rungs : '',
    picked.page > SPARE.page || picked.gpu > SPARE.gpu ? buffers : '',
    changed.misses || changed.building.longest > MOST_MS ? lines[4] : '', unopened.length ? lines[7] : '']
    .filter(Boolean);
  return { text: lines.join('\n'), problems };
}

function costOfChoice(picked: Awaited<ReturnType<typeof firstDraw>>): string[] {
  return [
    `  Enter frame ${picked.ms.toFixed(1)} ms, by part (ms): ${picked.parts}`,
    `  calls inside it (ms, may overlap): ${picked.calls}`,
    `  inside render (ms): ${picked.render}`,
    `  additional merged index uploads on Enter: ${picked.lists} bytes`,
  ];
}
