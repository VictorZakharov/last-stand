// A first visit's hero picked on the hero selection screen (tools/lab `heropick`, src/ui/heroSelect.ts): the page
// booted with no saved hero opens on the screen over the hall of heroes, and the hero in focus is chosen as a player
// chooses him, by a finger's tap on him and then (the screen opened again as a first visit's) by the mouse. Each pick
// must land in the lobby with no run started and none waiting to, and the browser's click after the press must reach
// nothing outside the screen. From play on the owner's phone: "I picked mage, it entered the area, enemies spawned
// and started attacking me, happens every time": the screen closed as the finger lifted, and the tap's click, which
// comes after it, pressed the lobby's Enter the Arena under the mage (on a 640x360 screen); a first visit's fight
// still cold, the Start waited under the fight's loading bar and began the run once it was warm.
import { G } from '../../../src/state';
import { input } from '../../../src/core/input';
import { Node, Vec3 } from './sceneApi.ts';
import { HALL, TERRACE } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import {
  hallFocus, hallHeroes, hallProgress, hallReady, hallSlots, dropSpareHeroes, heroesStanding,
} from '../../../src/game/hall';
import { heroShare, isReadying, readyingLabel, chill, heroWarming, isWarm, markWarm } from '../../../src/game/warm';
import { hasSavedClass } from '../../../src/loot/profile';
import { heroSelectEatsClicks, heroSelectOpen, openHeroSelect } from '../../../src/ui/heroSelect';
import { behindFrame, buildingBehind } from '../../../src/game/behind';
import {
  boxOf,
  detailOnPage,
  elementUnder,
  realWait,
  type Lab,
  type PagePoint,
  type Pictured,
  type Report,
} from './lab';
import { Player } from '../../../src/entities/player';
import { ownColour, savedColour, saveColour } from '../../../src/net/heroColour';
import { landscapeAsked, uprightPhone } from '../../../src/ui/landscape';
import { perfClock } from '../../../src/core/perfClock';
import { lastPerfFrame, observePerfHud } from '../../../src/ui/perfHud';
import { PIPELINES, PIPELINES_ASKED } from '../../../src/engine/pipelinesAside';
import { RUST } from '../../../src/engine';
import { lastFrameParts } from '../../../src/perf/frameParts';
import { columnsNow } from '../../../src/ui/whatsNewColumns';
import { threadMark } from './callbacks';
import { bufferWritesSoFar, textureWritesSoFar, uploadsBetween } from './uploads';

/** First-visit setup for choosing a hero. */
export interface HeroPickOptions {
  returning?: boolean;
  startup?: boolean;
  silhouettes?: boolean;
  /** plant the fault the measure must catch: the click after a choosing tap let through to the lobby */
  canary?: boolean;
  /** the hero in focus picked at once, the others still warming, and the scene read for strays after it */
  quick?: boolean;
}

/** where on the hero the pick lands, a share of his height from his feet: his middle, as a player taps him */
const ON_HERO = 0.5;
/** the frames run after a pick: a run started by it has begun its countdown by then */
const AFTER_FRAMES = 60;

/** How a pick is made: a finger's tap, or the mouse's click. */
type Pointer = 'tap' | 'mouse';

/** What one pick did. */
interface Pick {
  colour: string | null;
  /** Bodies completed in the picking event, before background frames run. */
  built: number;
  pointer: Pointer;
  hero: string;
  at: PagePoint;
  /** what lies under the pick's point once the screen is gone (the lobby's, where its click would land) */
  under: string;
  /** what the click after the press reached, if it reached anything outside the hero selection screen */
  clicked: string | null;
  mode: string;
  runStarted: boolean;
  /** what a press waiting for the fight's warm-up readies ('' with none: a Start waiting begins the run later) */
  waiting: string;
  screenOpen: boolean;
  lobbyShown: boolean;
  /** made on a phone held upright: what the pick did before the phone was turned sideways */
  upright: Upright | null;
}

/** A pick on a phone held upright, before the turn: the village must wait for it, the turn notice over the hall. */
interface Upright {
  /** the screen still open, the choice held for the turn (`ui/landscape.ts`) */
  held: boolean;
  /** the turn notice (`#rotate`) shown over the whole window */
  noticeShown: boolean;
  /** the hall before the pick and the turn notice after it, pictured */
  pictured: Pictured[];
}

/** An element named as a selector reads: its tag, id and first class, after the nearest of its ancestors with an id
 *  (`#menu div.ml-body`). */
function nameOf(element: Element | null): string {
  if (!element) return 'nothing';
  if (element.id) return `#${element.id}`;
  const first = element.classList[0];
  const own = first ? `${element.tagName.toLowerCase()}.${first}` : element.tagName.toLowerCase();
  const named = element.parentElement?.closest('[id]');
  return named ? `#${named.id} ${own}` : own;
}

/** The middle of the hero in focus as the camera shows him (css px). */
function heroInFocusAt(): PagePoint {
  const hero = hallHeroes()[hallFocus()].player;
  const base = hero.obj.position;
  const at = base.clone().setY(base.y + hero.model.height * ON_HERO).project(G.camera);
  return { x: (at.x + 1) / 2 * innerWidth, y: (1 - at.y) / 2 * innerHeight };
}

/** The clicks that reach anything outside the hero selection screen, from now on (`stop` ends it). */
function clicksOutside(): { reached: () => string | null; stop: () => void } {
  let reached: string | null = null;
  const heard = (event: MouseEvent): void => {
    // (on the engine's canvas, the element the kit draws there: the hall's screen and the notice are drawn by it)
    const onCanvas = (event.target as Element).id === 'rust-canvas';
    const target = (onCanvas ? elementUnder(event.clientX, event.clientY) : null) ?? event.target as Element;
    // (an upright pick's turn notice comes up over the screen as the finger lifts, its click landing on it: it has
    // nothing to press, and the lobby under it is reached by none)
    if (!target.closest('#heroes, #rotate')) reached = nameOf(target);
  };
  // (on the document as it captures, before the lobby's own handlers; a click the game kept from the page, on the
  // window as it captures, never gets here)
  document.addEventListener('click', heard, true);
  return { reached: () => reached, stop: () => document.removeEventListener('click', heard, true) };
}

/** Whether the turn notice covers the whole window, as the engine draws it (within a px: its box is the lobby's px). */
function noticeCovers(): boolean {
  const box = boxOf(document.querySelector('#rotate')!);
  return box.width >= innerWidth - 1 && box.height >= innerHeight - 1;
}

/**
 * A pick on a phone held upright, just made: the choice must be held behind the turn notice (pictured, the hall before
 * it), and the phone is then turned sideways, the same screen on its side, for the pick to go on by itself. `canary`
 * takes the notice off, as if the village showed upright, which must be found.
 */
async function turnedAfter(lab: Lab, hallPictured: Pictured, canary: boolean): Promise<Upright> {
  // (no game frame stepped before the turn: the choice's own work is read as a pick's, in its event)
  if (canary) document.body.classList.remove('turn-asked');
  const held = heroSelectOpen() && landscapeAsked();
  // (read once the engine has drawn it, which the picture's frame does)
  const notice = await lab.screen('heropick-upright-notice', [`the choice held ${held}`]);
  const noticeShown = noticeCovers();
  notice.notes.push(`the turn notice over the window ${noticeShown}`);
  await lab.showOn({ width: innerHeight, height: innerWidth, ratio: devicePixelRatio });
  return { held, noticeShown, pictured: [hallPictured, notice] };
}

/** The hall on a phone held upright, pictured before a pick (null on any other screen). */
async function uprightHall(lab: Lab): Promise<Pictured | null> {
  if (!uprightPhone()) return null;
  return await lab.screen('heropick-upright-hall', ['the hall of heroes on a phone held upright']);
}

/** The hero in focus picked by `pointer`, and what came of it; `canary`: the upright pick's notice taken off. */
async function pick(lab: Lab, pointer: Pointer, loseColour = false, canary = false): Promise<Pick> {
  if (!heroSelectOpen()) throw new Error('lab: heropick: the hero selection screen isn\'t open');
  const hero = hallHeroes()[hallFocus()].id;
  const hallPictured = await uprightHall(lab);
  const at = heroInFocusAt();
  const clicks = clicksOutside();
  const before = Player.built;
  if (pointer === 'tap') await lab.tap(at);
  else await lab.click(at);
  // (upright, the choice goes on as the phone turns: what it builds and the plants after it are read after the turn)
  const upright = hallPictured ? await turnedAfter(lab, hallPictured, canary) : null;
  const built = Player.built - before;
  if (loseColour) G.player.setColour(null);
  const under = nameOf(document.elementFromPoint(at.x, at.y));
  await lab.step(AFTER_FRAMES);
  clicks.stop();
  return {
    colour: G.player.colour,
    built,
    pointer,
    hero,
    at,
    under,
    clicked: clicks.reached(),
    mode: G.mode,
    runStarted: G.run !== null,
    waiting: isReadying() ? readyingLabel() : '',
    screenOpen: heroSelectOpen(),
    lobbyShown: !document.querySelector('#menu')!.classList.contains('hidden'),
    upright,
  };
}

/** What's wrong with a pick: not in the lobby, a run started or waiting to, or its click reaching past the screen. */
function problemsOf(picked: Pick): string[] {
  const problems: string[] = [];
  const said = `heropick: the ${picked.hero} picked by ${picked.pointer === 'tap' ? 'a tap' : 'the mouse'}`;
  if (picked.screenOpen) problems.push(`${said}: the hero selection screen still open`);
  if (picked.mode !== 'menu' || picked.runStarted) problems.push(`${said}: a run started (mode ${picked.mode})`);
  if (picked.waiting) problems.push(`${said}: a press waiting for the warm-up ("${picked.waiting}")`);
  if (!picked.lobbyShown) problems.push(`${said}: the lobby not shown`);
  if (picked.clicked) problems.push(`${said}: its click reached ${picked.clicked}`);
  if (picked.built) problems.push(`${said}: built ${picked.built} complete hero bodies inside the picking event`);
  if (picked.colour !== 'gold')
    problems.push(`${said}: lost the chosen colour on the cached hero (${picked.colour})`);
  if (picked.upright && !picked.upright.held)
    problems.push(`${said} upright: the village shown before the phone turned`);
  if (picked.upright && !picked.upright.noticeShown)
    problems.push(`${said} upright: no turn notice over the window`);
  return problems;
}

/** A pick as a line of the report. */
function lineOf(picked: Pick): string {
  const at = `${Math.round(picked.at.x)},${Math.round(picked.at.y)}`;
  const where = picked.screenOpen ? 'the hero selection screen' : picked.mode === 'menu' ? 'the lobby' : picked.mode;
  const run = picked.runStarted ? 'a run started' : picked.waiting ? `"${picked.waiting}" waiting` : 'no run';
  const line =
    `${picked.pointer} on the ${picked.hero} at ${at} (the lobby's ${picked.under} under it): in ${where}, ` +
    `${run}, its click reached ${picked.clicked ?? 'nothing outside the screen'}, ${
      picked.built
    } bodies built in the pick`;
  return picked.upright ? `${line}; ${uprightLine(picked.upright)}` : line;
}

/** An upright pick's part of its line. */
function uprightLine(upright: Upright): string {
  const held = upright.held ? 'held for the turn' : 'not held';
  const notice = upright.noticeShown ? 'the turn notice over the window' : 'no turn notice';
  return `upright: ${held}, ${notice}, then turned sideways`;
}

/** Try both tab activation and Enter before an alternate hero's loading bar finishes. */
async function coldNavigation(lab: Lab): Promise<string> {
  const initial = G.player.cls.id;
  const unfinished = hallHeroes().find((hero) => heroShare(hero.player.cls.model) < 1);
  const cold = unfinished ?? hallHeroes().find(hero => hero.id !== initial)!;
  const wasWarm = isWarm('heroes');
  const progress = hallHeroes().map(hero => [hero.player.cls.model, heroShare(hero.player.cls.model)] as const);
  const visible = cold.player.obj.visible;
  // Cached programs may finish before a prebooted page is used. Hold a real readiness state for the UI guard,
  // rather than letting machine speed decide whether this part of the check runs.
  const hold = (): void => {
    chill('heroes');
    for (const [model, share] of progress) heroWarming(model, model === cold.player.cls.model ? 0.5 : share);
  };
  if (!unfinished) {
    hold();
    lab.beforeFrame.push(hold);
  }
  try {
    const tab = document.querySelector<HTMLButtonElement>(`#heroes .hs-tabs [data-c="${cold.id}"]`)!;
    tab.click();
    tab.click();
    await lab.step(1, () => ({ keys: ['enter'] }));
    if (!heroSelectOpen() || G.player.cls.id !== initial || hasSavedClass()) {
      throw new Error('lab: heropick: an unfinished hero was chosen');
    }
    if (heroShare(cold.player.cls.model) < 1 && cold.player.obj.visible) {
      throw new Error('lab: heropick: an unfinished hero entered the scene draw');
    }
  } finally {
    if (!unfinished) {
      lab.beforeFrame.splice(lab.beforeFrame.indexOf(hold), 1);
      for (const [model, share] of progress) heroWarming(model, share);
      if (wasWarm) markWarm('heroes');
      cold.player.obj.visible = visible;
    }
  }
  document.querySelector<HTMLButtonElement>(`#heroes .hs-tabs [data-c="${initial}"]`)!.click();
  await lab.step(AFTER_FRAMES);
  const state = unfinished ? 'warming' : 'readiness held at 50%';
  return `unfinished ${cold.id} (${state}): repeated tab and Enter blocked; no hero saved`;
}

/** How far (m) a hero may be drawn from where he stands: his object's world matrix against his position. */
const DRAWN_OFF_MOST = 0.01;

/**
 * Every shown hero in the scene that's drawn somewhere else than where he stands, or that no one plays or shows (a
 * player's, the hall of heroes' while it's open, or standing on the village's hall's dais): each a line, with where
 * he's drawn. From play on a slow first visit: the mage picked while the others still warmed, the warrior and the
 * ranger stood on the fountain, the hall of heroes' plinths, their dais's matrices held where its room had them.
 */
function heroesAmiss(): string[] {
  const owned = new Set<Node>([
    ...G.players.map((p) => p.obj), ...hallHeroes().map((h) => h.player.obj), ...heroesStanding().map((p) => p.obj),
  ]);
  const drawn = new Vec3();
  const amiss: string[] = [];
  for (const o of G.scene.children) {
    if (!o.name.startsWith('hero ') || !o.visible) continue;
    drawn.setFromMatrixPosition(o.matrixWorld);
    const where = `drawn at ${drawn.x.toFixed(1)}, ${drawn.z.toFixed(1)}, ${
      Math.hypot(drawn.x, drawn.z).toFixed(1)
    } m from the fountain`;
    if (!owned.has(o)) amiss.push(`${o.name} in the scene, no one's (${where})`);
    else if (drawn.distanceTo(o.position) > DRAWN_OFF_MOST) {
      amiss.push(`${o.name} ${where}, standing at ${o.position.x.toFixed(1)}, ${o.position.z.toFixed(1)}`);
    }
  }
  return amiss;
}

/** where the fountain is pictured from and what at (m): beside it and a little above, as the player's screenshot */
const FOUNTAIN_SHOT = { from: new Vec3(3.5, 3.2, 6.5), at: new Vec3(0.3, 0.9, 0.4) };

/** The screen with the game's camera put beside the fountain for the frame (`FOUNTAIN_SHOT`), then given back. */
async function fountainPictured(lab: Lab, frame: number): Promise<Pictured> {
  const cam = G.camera, was = { at: cam.position.clone(), turn: cam.quaternion.clone() };
  cam.position.copy(FOUNTAIN_SHOT.from);
  cam.lookAt(FOUNTAIN_SHOT.at);
  cam.updateMatrixWorld();
  try {
    const who = heroesStanding()
      .map(p => p.cls.id)
      .join(' and the ');
    return await lab.screen('heropick-quick-fountain', [
      `frame ${frame}: the fountain as the ${who} first stand on the dais of the village's hall, 31 m off`,
    ]);
  } finally {
    cam.position.copy(was.at);
    cam.quaternion.copy(was.turn);
    cam.updateMatrixWorld();
  }
}

/** the most frames followed after a quick pick for the other heroes' warm-up and builds to end, how slow the CPU is
 *  meanwhile (a slow first visit's: at 4 times, the others were warm before the hall closed), and how often the view
 *  is changed meanwhile (V, the training's first step: from above, the hall's dais is seen from the square) */
const QUICK = { frames: 3000, throttle: 12, viewEvery: 40 };

/**
 * The hero in focus picked at once, the other heroes still warming behind the screen (hidden on their plinths), as a
 * player on a slow first visit picks the mage he's shown, the view changed now and then as the training has him do,
 * then followed frame by frame until their warm-up and builds are done: every hero must be drawn where he stands, and
 * none stand in the scene that no one plays or shows (`heroesAmiss`). The others must have come to stand on the
 * village's hall's dais meanwhile, or nothing was measured. `canary` holds a hero on the dais drawn where the hall of
 * heroes' room had him, as the fault did, which must be found.
 */
async function quickPick(
  lab: Lab,
  canary: boolean
): Promise<{ lines: string[]; problems: string[]; moments: Pictured[] }> {
  const others = hallHeroes().filter(h => h.id !== G.player.cls.id);
  // Fast or prebooted pages can already have both playable copies. Exercise
  // the hidden-at-pick case there too, releasing readiness after the click.
  const held = isWarm('heroes');
  if (held) {
    chill('heroes');
    for (const h of others) heroWarming(h.player.cls.model, 0.75);
    await lab.step(1);
  }
  const coldAtPick = others.filter((h) => !h.player.obj.visible).map((h) => h.id);
  const amiss = new Map<string, number>();
  const onDais = new Set<string>();
  let frames = 0, planted = '';
  const moments: Pictured[] = [];
  await lab.throttle(QUICK.throttle);
  try {
    const picked = await pick(lab, 'mouse');
    if (held) markWarm('heroes');
    if (picked.screenOpen) throw new Error('lab: heropick --quick: the pick left the screen open');
    for (let after = 0; frames < QUICK.frames && after < 120; frames++) {
      if (isWarm('heroes') && !buildingBehind()) after++;
      // Spawn points vary. If the first view missed the doorway, stand in
      // the hall itself so the test actually sees the heroes take the dais.
      if (after === 60 && onDais.size < others.length) {
        const x = TERRACE.x, z = HALL.door - 6;
        G.player.place(new Vec3(x, groundHeight(x, z), z), Math.PI);
      }
      if (frames % QUICK.viewEvery === QUICK.viewEvery - 1) await lab.press('KeyV');
      for (const p of heroesStanding()) onDais.add(p.cls.id);
      if (canary && !planted && heroesStanding().length) {
        const p = heroesStanding()[0];
        p.obj.matrixWorld.setPosition(0, p.obj.position.y, 0.4);
        planted = p.cls.id;
      }
      for (const line of heroesAmiss()) if (!amiss.has(line)) amiss.set(line, frames);
      // (the fountain pictured as the others first stand on the dais, from beside it and a little above, as the
      // player's screenshot had it: where they're drawn)
      if (!moments.length && heroesStanding().length === others.length)
        moments.push(await fountainPictured(lab, frames));
      await lab.step(1);
      await realWait(2);
    }
  } finally {
    if (held && !isWarm('heroes')) markWarm('heroes');
    await lab.throttle(1);
  }
  const lines = [
    `quick pick of the ${G.player.cls.id}, ${
      held ? 'readiness held until pick' : 'still warming'
    } (hidden on their plinths): ` +
      `${coldAtPick.join(', ') || 'none'}; ${frames} frames followed at ${QUICK.throttle}x slower CPU, the view ` +
      `changed every ${QUICK.viewEvery}; on the village's hall's dais meanwhile: ${[...onDais].join(', ') || 'none'}`,
    `heroes drawn amiss: ${[...amiss].map(([line, at]) => `${line} (frame ${at})`).join('; ') || 'none'}`,
  ];
  const problems = [...amiss.keys()].map(line => `heropick --quick: ${line}`);
  if (!coldAtPick.length)
    problems.push('heropick --quick: the other heroes were warm at the pick (nothing raced it)');
  if (!onDais.size)
    problems.push("heropick --quick: no hero came to stand on the dais of the village's hall (nothing measured)");
  if (canary) {
    lines.push(`canary: the ${planted || 'nobody'} on the dais drawn on the fountain`);
    if (!planted || !problems.some(line => line.includes(`hero ${planted} drawn`))) {
      return {
        lines,
        problems: ['heropick --quick: the canary (a dais hero drawn on the fountain) was missed'],
        moments,
      };
    }
    return { lines, problems: [], moments };
  }
  return { lines, problems, moments };
}

/** Escape must reach pause/settings on a first visit, before any hero has been chosen. */
async function pauseBeforeChoice(lab: Lab): Promise<string> {
  const focus = hallFocus();
  await lab.press('Escape');
  await lab.step(1);
  if (!G.menuOpen || !heroSelectOpen() || hasSavedClass()) {
    throw new Error('lab: heropick: Escape did not pause over the initial selection screen');
  }
  await lab.press('KeyD');
  await lab.step(1);
  await lab.press('Enter');
  await lab.step(1);
  if (hallFocus() !== focus || !heroSelectOpen() || hasSavedClass()) {
    throw new Error('lab: heropick: pause keys navigated or chose a hero behind the menu');
  }
  await lab.press('Escape');
  await lab.step(1);
  if (G.menuOpen || !heroSelectOpen() || !G.player.idle) {
    throw new Error('lab: heropick: closing pause did not restore the unchanged selection screen');
  }
  return 'before choosing: Escape opened pause; navigation stayed behind it; Escape returned to the same hero';
}

/**
 * `lab heropick`: a first visit's hero in focus picked by a finger's tap, then the screen opened again as a first
 * visit's and him picked by the mouse; each must land in the lobby with no run started or waiting, its click
 * reaching nothing outside the screen. `canary` lets the tap's click through, which must be found.
 */
export async function heroPick(lab: Lab, options: HeroPickOptions): Promise<Report> {
  if (options.returning) {
    if (!hasSavedClass() || heroSelectOpen() || isWarm('fight')) {
      throw new Error('heropick: expected a saved hero with the hall closed and combat cold');
    }
    return firstVillage(lab, Boolean(options.canary), true);
  }
  if (hasSavedClass() || !heroSelectOpen()) {
    throw new Error('lab: heropick: the page isn\'t a first visit on the hero selection screen (--first)');
  }
  const canary = Boolean(options.canary);
  if (options.startup) return firstVillage(lab, canary);
  if (options.silhouettes) {
    const { traceHeroes } = await import('./heroContours');
    return traceHeroes(lab, canary);
  }
  // A cold boot may hand the lab the first frame before any model has arrived. The model tests
  // need the whole row, but each missing hero must already have a focusable plinth.
  for (let frame = 0; !hallReady(); frame++) {
    if (frame > 900) throw new Error('lab: heropick: incomplete first row');
    await lab.step(1);
    for (const slot of hallSlots()) {
      if (!slot.hero && !document.querySelector(`.hs-form[data-c="${slot.id}"]:not(.hidden)`)) {
        throw new Error('lab: heropick: no silhouette for ' + slot.id);
      }
    }
    await realWait(4);
  }
  if (options.quick) {
    const quick = await quickPick(lab, canary);
    return { text: quick.lines.join('\n'), problems: quick.problems, moments: quick.moments };
  }
  const began = window.__labClock.realNow();
  const alternate = hallHeroes().find(hero => hero.id !== G.player.cls.id)!;
  const waiting = heroShare(alternate.player.cls.model) < 1;
  const navigation = await coldNavigation(lab);
  const paused = await pauseBeforeChoice(lab);
  // A first visit has no lobby frames in which to build a spare. Pick as soon as its own readiness permits it.
  for (let frames = 0; heroShare(alternate.player.cls.model) < 1; frames++) {
    if (frames > 1800) throw new Error('lab: heropick: alternate hero never became ready');
    await lab.step(1);
    await realWait(2);
  }
  const elapsed = Math.round(window.__labClock.realNow() - began);
  const reveal = performance.getEntriesByName('hall revealed')[0] as PerformanceMark | undefined;
  if (!reveal) throw new Error('lab: heropick: missing first hall reveal');
  const appeared = hallHeroes().map(({ player }) => {
    const model = player.cls.model;
    const mark = performance.getEntriesByName('hero ready ' + model)[0];
    if (!mark && player.cls.id !== G.player.cls.id) throw new Error('lab: heropick: no ready mark for ' + model);
    const delay = mark ? Math.max(0, mark.startTime - reveal.startTime) : 0;
    if (!reveal.detail.includes(player.cls.id) && !mark) throw new Error('lab: heropick: no arrival for ' + model);
    return model + ' ' + Math.round(delay) + ' ms';
  });
  const readiness =
    'playable after reveal: ' +
    appeared.join(', ') +
    '\n' +
    `${alternate.id}: ${waiting ? 'ready by ' + elapsed + ' ms from first input' : 'already ready at first input'}` +
    (isWarm('heroes') ? ', all classes ready' : ', other preparation still running');
  await lab.step(1);
  if (!alternate.player.obj.visible) throw new Error('lab: heropick: ready hero still hidden');
  document.querySelector<HTMLButtonElement>(`#heroes .hs-tabs [data-c="${alternate.id}"]`)!.click();
  await lab.step(AFTER_FRAMES);
  heroSelectEatsClicks(!canary);
  const previousColour = savedColour();
  saveColour('gold');
  G.player.setColour(ownColour());
  const picks: Pick[] = [];
  try {
    if (canary) dropSpareHeroes();
    picks.push(await pick(lab, 'tap', canary, canary));
    // (the mouse's pick on the screen as a first visit opens it again: the tap saved the hero, as a pick does)
    if (!canary) {
      openHeroSelect(G.player.cls.id, true);
      await lab.step(AFTER_FRAMES);
      picks.push(await pick(lab, 'mouse'));
    }
  } finally {
    heroSelectEatsClicks(true);
    saveColour(previousColour);
    G.player.setColour(ownColour());
  }
  const found = picks.flatMap(problemsOf);
  const colours = picks.map(picked => picked.colour ?? 'original').join(', ');
  const lines = [
    paused,
    navigation,
    readiness,
    ...picks.map(lineOf),
    `colour picked after spare preparation: Gold; worn: ${colours}`,
  ];
  if (!canary) {
    await lab.keyDown('KeyW');
    if (!input.down.has('w')) found.push('heropick: lobby keyboard did not receive W after choosing a hero');
    await lab.keyUp('KeyW');
    await lab.keyDown('Escape');
    await lab.step(1);
    await lab.keyUp('Escape');
    if (!G.menuOpen) found.push('heropick: Escape did not pause the lobby after choosing a hero');
    await lab.press('Escape');
    await lab.step(1);
    lines.push('lobby keyboard: W received and Escape opened the pause menu immediately after selection');
  }
  const moments = picks.flatMap(picked => picked.upright?.pictured ?? []);
  if (!canary) return { text: lines.join('\n'), problems: found, moments };
  const missed: string[] = [];
  if (!found.some(problem => problem.includes('lost the chosen colour')))
    missed.push('heropick: the lost-colour canary was missed');
  if (!found.some(problem => problem.includes('complete hero bodies')))
    missed.push('heropick: the missing-spare canary was missed');
  // (upright, the turn notice is under the finger as its click comes, never the lobby: the click-through canary has
  // nothing to reach there, and the notice taken off is the upright pick's own)
  const upright = picks[0].upright !== null;
  if (!upright && !found.some(problem => problem.includes('its click reached'))) {
    missed.push('heropick: the click-through canary was missed');
  }
  if (upright && !found.some(problem => problem.includes('no turn notice'))) {
    missed.push('heropick: the upright canary (the turn notice taken off) was missed');
  }
  if (upright) lines.push('canary: the click-through canary not judged upright (the turn notice is under the finger)');
  lines.push(`canary: ${found.join('; ')}`);
  return { text: lines.join('\n'), problems: missed, moments };
}

function largestWrites(before: ReturnType<typeof textureWritesSoFar>, after: typeof before): string {
  const writes = [...uploadsBetween(before, after)].sort((a, b) => b[1].bytes - a[1].bytes);
  return writes.slice(0, 8).map(([name, v]) => name + ' ' + v.calls + 'x/' + v.bytes + ' B').join(', ') || 'none';
}

/** A named stack for the first village frame alone in lab profileread --within drawFirstVillage.
 *  Keep the same update, render and real clock as the rest of the walk. */
function drawFirstVillage(lab: Lab) {
  return lab.step(1);
}

/** WWDY-XY97: pick at the first opportunity the lab has, without waiting for the rest of the row. */
async function firstVillage(lab: Lab, canary: boolean, returning = false): Promise<Report> {
  if (RUST.backend !== 'webgpu') throw new Error('heropick --startup needs WebGPU for the pool check');
  const reveal = performance.getEntriesByName('hall revealed')[0] as PerformanceMark | undefined;
  if (Boolean(reveal) === returning) throw new Error('heropick: unexpected hall reveal state');
  const drawing = lab.drawing, clock = perfClock.now;
  const { realNow } = window.__labClock;
  const lines: string[] = [], problems: string[] = [];
  const hero = returning ? G.player.cls.id : hallSlots()[hallFocus()].id;
  const start = realNow();
  const samples: Record<string, number[]> = {
    CPU: [],
    update: [],
    render: [],
    place: [],
    walk: [],
    engine: [],
    panels: [],
    other: [],
  };
  const slow: { frame: number; ms: number; detail: string }[] = [];
  let unready = 0;
  lab.drawing = true;
  // Match the game and lobbystart. The lab normally simplifies all the meshes on the page.
  detailOnPage(false);
  perfClock.now = realNow;
  observePerfHud(true);
  try {
    if (reveal) {
      lines.push('visible at reveal: ' + (reveal.detail.join(', ') || 'none'));
      lines.push('ready at input: ' + (hallHeroes().map(h => h.id).join(', ') || 'none'));
      await lab.press('Enter');
      for (let i = 0; heroSelectOpen() && i < 1800; i++) {
        await lab.step(1);
        await realWait(4);
      }
    }
    const entered = !heroSelectOpen() && G.mode === 'menu' && G.arena.place === 'village' && G.player.cls.id === hero;
    if (!entered) {
      const focus = hallSlots()[hallFocus()];
      const state = focus ? `${focus.id} at ${hallProgress(focus)}` : 'closed';
      const got = `${G.player.cls.id} in ${G.arena.place}`;
      throw new Error(`heropick: expected ${hero} in village, got ${got}, hall ${state}`);
    }
    lines.push(returning ? `saved ${hero} in village` : `${hero} in village after ${Math.round(realNow() - start)} ms`);
    const columnsAtPick = columnsNow().revision;
    // The HUD needs two frame starts for its first interval. After a pick, Enter
    // already stepped the game. On return watch the initial draw for omissions too.
    const frames = returning ? 601 : 600;
    const atEntry = textureWritesSoFar();
    let sent = atEntry, buffers = bufferWritesSoFar();
    let sheltered = false;
    for (let i = 0; i < frames; i++) {
      const missed = PIPELINES.unready;
      if (i < 3) threadMark('village-' + (i + 1), 'start');
      if (i === 0) await drawFirstVillage(lab);
      else await lab.step(1);
      if (i < 3) threadMark('village-' + (i + 1), 'end');
      const timed = lastPerfFrame();
      const stats = RUST.bridge?.stats;
      if ((!returning || i > 0) && timed && stats && !stats.still) {
        samples.CPU.push(timed.upd + timed.rnd);
        samples.update.push(timed.upd);
        samples.render.push(timed.rnd);
        samples.place.push(stats.placeMs);
        samples.walk.push(stats.walkMs);
        samples.engine.push(stats.engineMs);
        let panels = 0;
        for (const part of lastFrameParts()) if (part.name.startsWith('render: the panels')) panels += part.ms;
        samples.panels.push(panels);
        samples.other.push(timed.rnd - stats.placeMs - stats.walkMs - stats.engineMs - panels);
        const ms = timed.upd + timed.rnd;
        if (ms > 1000 / 144) {
          const [stage, spent] = Object.entries({ ...timed.stages, render: timed.rnd }).sort((a, b) => b[1] - a[1])[0];
          const piece = stage === 'hall' && behindFrame.longest > spent / 2 && behindFrame.longest <= spent
            ? ' (' + behindFrame.slowest + ')' : '';
          slow.push({ frame: samples.CPU.length, ms, detail: stage + ' ' + spent.toFixed(1) + piece });
        }
      }
      if (stats && i < 3) {
        const now = textureWritesSoFar(), writes = bufferWritesSoFar();
        const box = RUST.bridge?.shelterNow();
        if (box && box[2] > box[0]) sheltered = true;
        const stages = Object.entries(timed?.stages ?? {}).filter(([, ms]) => ms >= 0.5)
          .map(([name, ms]) => name + ' ' + ms.toFixed(1));
        const parts = lastFrameParts().filter(p => p.ms >= 0.5).map(p => p.name + ' ' + p.ms.toFixed(1));
        const bridge = [stats.placeMs, stats.walkMs, stats.engineMs].map(ms => ms.toFixed(1));
        lines.push(`  village ${i + 1} (ms) ${parts.join(', ')}`,
          `    update ${stages.join(', ')}. Place/write/engine ${bridge.join('/')}`,
          `    ${stats.draws} draws, ${stats.shadowDraws} shadows. New meshes/materials/textures `
          + `${stats.newMeshes}/${stats.newMaterials}/${stats.newTextures}, ${stats.movedMeshes} moved meshes`,
          '    textures ' + largestWrites(sent, now), '    buffers ' + largestWrites(buffers, writes));
        sent = now;
        buffers = writes;
      }
      if (PIPELINES.unready > missed) unready++;
      await realWait(1);
    }
    // A CPU sky bake writes the whole 3D texture. This count stays meaningful on a busy PC.
    const after = textureWritesSoFar();
    if (canary) {
      const before = after.get('openings');
      after.set('openings', { calls: (before?.calls ?? 0) + 1, bytes: (before?.bytes ?? 0) + 149184 });
    }
    const textures = uploadsBetween(atEntry, after);
    if (!sheltered || !textures.size) problems.push('missing lit shelter or texture observations at village entry');
    const sky = textures.get('openings');
    lines.push(`CPU sky uploads: ${sky?.calls ?? 0}, ${sky?.bytes ?? 0} bytes`);
    if (sky && !canary) problems.push('shelter sky rebuilt on the game thread');
    if (canary && !sky) problems.push('missed the CPU sky bake');
    if (samples.CPU.length !== 600 || !samples.engine.some(ms => ms > 0)) problems.push('missing village timings');
    const within = samples.CPU.filter(ms => ms <= 1000 / 144).length;
    lines.push(`update + render within 144 Hz budget: ${within}/${samples.CPU.length} frames`);
    for (const s of slow.sort((a, b) => b.ms - a.ms).slice(0, 6)) {
      lines.push(`over budget at frame ${s.frame}: ${s.ms.toFixed(1)} ms, mostly ${s.detail}`);
    }
    lines.push(`news column revisions during play: ${columnsNow().revision - columnsAtPick}`);
    for (const [name, values] of Object.entries(samples)) {
      const sorted = (a: number[]) => a.sort((a, b) => a - b);
      const first = sorted(values.slice(0, 120))[59]?.toFixed(2);
      const last = sorted(values.slice(-120))[59]?.toFixed(2);
      sorted(values);
      const at = (p: number) => values[Math.ceil(values.length * p) - 1]?.toFixed(2);
      lines.push(
        `${name} ms: median ${at(0.5)}, p95 ${at(0.95)}, max ${at(1)}, first/last 120 medians ${first}/${last}`
      );
    }
    // Warm-up work is exempt from PIPELINES.late even when it starts after the reveal.
    // The report string now starts with "pooled" and may end with shader constants.
    // Check the base lit module warmed by warmup.ts, separately from joined material shaders.
    const pools = PIPELINES_ASKED.filter(p => {
      const d = p.descriptor as {
        vertex?: { entryPoint?: string; module?: { label?: string } };
        primitive?: { cullMode?: string };
      };
      return p.kind === 'pool' && d.vertex?.entryPoint === 'vs_pooled' && d.vertex.module?.label === 'lit'
        && (d.primitive?.cullMode ?? 'none') === 'none';
    });
    if (!pools.length) problems.push('no plain double-sided pool pipelines observed');
    const late = pools.filter((p, i) => !p.booting || (canary && i === 0));
    lines.push(
      `${unready} frames missing draws, plain double-sided pool: ${pools.length - late.length} at boot, ` +
      `${late.length} later`
    );
    if (unready) problems.push('incomplete village draws');
    if (canary && !late.length) problems.push('missed the delayed pool pipeline');
    if (!canary) for (const p of late) problems.push('pool requested after boot: ' + p.what);
    return { text: lines.join('\n'), problems };
  } finally {
    observePerfHud(false);
    detailOnPage(true);
    perfClock.now = clock;
    lab.drawing = drawing;
  }
}
