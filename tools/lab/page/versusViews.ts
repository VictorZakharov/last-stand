// `lab versusviews`: every foe a Versus mob player can possess, possessed and pictured in each view he can play it in
// (from the owner: "attach possessed screenshots for every mob in every view, top down, 3rd and 1st person"): from
// above, over its shoulder and through its eyes, the mob player's bar of its moves under it. The page plays its own
// mob team (a Versus link of its own, `setVersusNet`: it is the run's simulator and its one mob player), so each foe
// is asked for and granted by net/versus.ts's own path and played by the game's own camera (game/versus.ts), the
// colour back; its hero stands far off, unseen. Each foe is checked possessed, coloured and its bar its moves before
// it's pictured. The colour is read off the frame drawn (its pixels' mean chroma, held to the free camera's grey
// frame's), never off the game's own number. Its canary draws each possessed frame grey, which every view must catch.
// Let go, the foe stands in the grey world in its own colour (`KEEPS_COLOUR`): the frame then has more colour than
// the same frame with every body drained too, which the canary draws.
import { Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { ENEMIES, type EnemyId } from '../../../src/data/enemies';
import { BIOMES, BIOME_IDS, type BiomeId } from '../../../src/data/biomes';
import { setVersusNet, askPossess, letGo, possessedHere, refusedWhy, cannotPossess } from '../../../src/net/versus';
import { versusGrey } from '../../../src/game/versus';
import { movesOf } from '../../../src/entities/foeMoves';
import { clearEnemies, type Enemy } from '../../../src/entities/enemy';
import { forgetBeats } from '../../../src/entities/bossKit';
import { faceCamera, type ViewMode } from '../../../src/core/renderer';
import { greyView } from '../../../src/engine/greyGrade';
import { putAway } from '../../../src/perf/consent';
import { drawFrame, type Canvas } from './light';
import { frameAsHero, MIDDLE_MOST, middleCovered } from './versusMiddle';
import type { Lab, Pictured, Report } from './lab';

/** the views a foe is played in, as the player names them */
const VIEWS: { view: ViewMode; name: string }[] = [
  { view: 'top', name: 'top-down' },
  { view: 'third', name: 'over the shoulder' },
  { view: 'first', name: 'through its eyes' },
];
/** where the foe stands (m: off the dais, clear of the props), and where the hero waits, unseen, out of its way */
const FOE_AT = [0, 9] as const;
const HERO_AT = [14, -22] as const;
/** the frames a foe has to rise and be granted, and a view to settle (the camera's glide, the colour's return) */
const RISE_FRAMES = 1200;
const VIEW_FRAMES = 75;
/** the least mean chroma a possessed frame shows (of white), and the least it shows over the free camera's grey one */
const COLOURED = { least: 0.004, over: 1.5 };
/** the colour a pixel of a body gains kept in its colour over drained with the world (of white), and the least
 *  count of such pixels a foe stood in the grey world shows (a Husk from above: some thousands) */
const KEPT = { gain: 0.04, least: 150 };

/** The battleground a foe is met in: its roster's, its ladder's or its special waves'; the Crypt for the Trials'. */
function biomeOf(id: EnemyId): BiomeId {
  for (const biome of BIOME_IDS) {
    const b = BIOMES[biome];
    const pooled = b.pool(100).some(([foe]) => foe === id);
    const rung = b.bosses.some((boss) => boss.id === id || boss.guards?.id === id);
    const special = (b.bossWaves ?? []).some((wave) => wave.id === id || wave.twin === id);
    if (pooled || rung || special) return biome;
  }
  return 'crypt';
}

/** Every foe a player may possess, by id: no dummy and none another brings (a Rootmother's pods). */
const possessable = (): EnemyId[] =>
  (Object.keys(ENEMIES) as EnemyId[]).filter((id) => !ENEMIES[id].dummy && !ENEMIES[id].broughtBy);

/** This page as its own Versus run's simulator and its one mob player. */
export function ownMobTeam(): void {
  setVersusNet({
    key: () => 'lab',
    self: () => 'lab',
    simulator: () => 'lab',
    group: () => [],
    mobs: () => ['lab'],
    tagOf: () => 'Lab',
    send: () => {},
    simulates: () => true,
  });
}

/** Foe `id` risen alone where it stands, possessed: the foe, or why not. */
async function possess(lab: Lab, id: EnemyId): Promise<Enemy | string> {
  clearEnemies();
  forgetBeats();
  // (the set-up's hold of the wave keeps the foes a measure spawned alone)
  const foe = lab.spawnFoe(id, new Vec3(FOE_AT[0], 0, FOE_AT[1]), { wave: G.run?.wave ?? 1 });
  // (a guardian kneels asleep till its trial wakes it: woken, it can be played)
  if (foe.brain.dormant === 1) foe.brain.dormant = 0;
  for (let frames = 0; frames < RISE_FRAMES && cannotPossess(foe); frames += 10) await lab.step(10);
  askPossess(foe);
  await lab.step(2);
  if (possessedHere() === foe) return foe;
  const why = refusedWhy() || cannotPossess(foe) || 'never granted';
  return `${why}: rising ${foe.spawning.toFixed(2)} s more, the game ${G.paused ? 'paused' : 'running'}, ${G.mode}`;
}

/** The bottom bar's slots as shown, by their moves' names (a foe played has the hero's bar: ui/screens/versus). */
const slotNames = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('#hotbar .slot')].map((slot) => slot.dataset.move ?? '(the hero\'s)');

/** A frame's colour: its pixels' mean chroma (the most of a pixel's channels less the least), of white. */
function chromaOf(frame: Canvas): number {
  const { pixels } = frame;
  let sum = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    sum += Math.max(r, g, b) - Math.min(r, g, b);
  }
  return sum / Math.max(1, pixels.length / 4);
}

/** The frame drawn now, its colour read; with `grey`, drawn grey whatever the game says (the canary). */
function colourNow(lab: Lab, grey: boolean): number {
  const share = greyView.share;
  if (grey) greyView.share = 1;
  try {
    return chromaOf(drawFrame(lab));
  } finally {
    greyView.share = share;
  }
}

/** A pixel's chroma in `frame` (the most of its channels less the least). */
function chromaAt(frame: Canvas, at: number): number {
  const { pixels } = frame;
  return Math.max(pixels[at], pixels[at + 1], pixels[at + 2]) - Math.min(pixels[at], pixels[at + 1], pixels[at + 2]);
}

/** The pixels of the grey world drawn with its bodies kept in their colour (unless `canary`) that gained it over the
 *  same frame with them drained too: the bodies' own, as nothing else is flagged. */
function keptPixels(lab: Lab, canary: boolean): number {
  const kept = greyView.bodiesKept;
  try {
    greyView.bodiesKept = !canary;
    const shown = drawFrame(lab);
    greyView.bodiesKept = false;
    const drained = drawFrame(lab);
    let count = 0;
    for (let at = 0; at < shown.pixels.length; at += 4) {
      if (chromaAt(shown, at) - chromaAt(drained, at) > KEPT.gain) count++;
    }
    return count;
  } finally {
    greyView.bodiesKept = kept;
  }
}

/** Foe `foe` let go, read and pictured in the grey world: it keeps its colour there. */
async function keptInColour(lab: Lab, foe: Enemy, canary: boolean, read: ViewsRead): Promise<void> {
  await lab.step(VIEW_FRAMES);
  const count = keptPixels(lab, canary);
  const name = foe.def.name;
  read.lines.push(`${name}, let go: ${count} pixels kept in colour in the grey world`);
  if (count < KEPT.least) read.problems.push(`${name}, let go: not kept in colour in the grey world`);
  read.moments.push(await lab.screen(`${name} · let go, grey world`));
}

/** Foe `foe` played in each view, pictured; its problems and a line a view (`free` the grey frame's colour). */
async function pictureViews(lab: Lab, foe: Enemy, free: number, canary: boolean, read: ViewsRead): Promise<void> {
  const name = foe.def.name;
  for (const { view, name: viewName } of VIEWS) {
    // (by V, as a player changes it: set on the camera alone, main.ts's own view put it back the next frame)
    await lab.useView(view);
    // (turned to the arena's middle: from its stand by the north gate it faced a tomb)
    foe.facing = Math.atan2(-foe.pos.x, -foe.pos.z);
    faceCamera(foe.facing);
    await lab.step(VIEW_FRAMES);
    const colour = colourNow(lab, canary);
    const shown = slotNames();
    const moves = movesOf(foe).map((move) => move.name);
    read.lines.push(`${name}, ${viewName}: colour ${colour.toFixed(4)} (grey ${free.toFixed(4)}), `
      + `the bar ${shown.join(', ') || 'empty'}`);
    if (possessedHere() !== foe) read.problems.push(`${name}, ${viewName}: no longer possessed`);
    // (through its eyes its body is hidden, as a hero's is: its head and arms filled the view)
    if (foe.obj.visible === (view === 'first'))
      read.problems.push(`${name}, ${viewName}: its body ${view === 'first' ? 'shown' : 'hidden'}`);
    if (colour < COLOURED.least || colour < free * COLOURED.over) {
      read.problems.push(`${name}, ${viewName}: drawn grey possessed (colour ${colour.toFixed(4)})`);
    }
    if (shown.join('|') !== moves.join('|')) read.problems.push(`${name}, ${viewName}: the bar wasn't its moves`);
    if (view === 'third') {
      const covered = middleCovered(lab, foe);
      read.lines.push(`${name}, ${viewName}: covers ${(covered * 100).toFixed(1)}% of the screen's middle`);
      if (covered > MIDDLE_MOST)
        read.problems.push(`${name}, ${viewName}: covers the middle (${(covered * 100).toFixed(1)}%)`);
    }
    // (a slow boot's ask to send a performance report lay over the boss's bar: put away, as Not now does)
    putAway();
    read.moments.push(await lab.screen(`${name} · ${viewName}`));
  }
}

/** the hero's own HUD, which a mob player's game hides (`#hud.watching`: he's out of the run); the bottom bar is
 *  the foe's while it's played (ui/screens/versus), so it stays */
const HERO_HUD = ['buffs', 'spoils'];

/**
 * The hero's HUD hidden as a mob player's game hides it, or shown again. The lab keeps its hero in the run (solo, a
 * run with nobody in it ends), and solo the game takes `watching` off every frame (`hideRunBits` in ui/coop.ts).
 */
export function heroHudShown(shown: boolean): void {
  for (const id of HERO_HUD) {
    const element = document.getElementById(id);
    if (element) element.style.display = shown ? '' : 'none';
  }
}

/** What the command read: a line a foe and view, its problems, its pictures. */
interface ViewsRead {
  lines: string[];
  problems: string[];
  moments: Pictured[];
}

/** Each foe of `wanted` stood alone in its battleground, possessed and pictured in every view, then let go. */
async function possessEach(lab: Lab, wanted: EnemyId[], canary: boolean, read: ViewsRead): Promise<void> {
  const greyShown = new Set<string>();
  for (const id of wanted) {
    const biome = biomeOf(id);
    if (G.arena.biome !== biome) G.arena.setBiome(biome);
    await lab.setup({ at: [...HERO_AT], view: 'top' });
    lab.drawing = true;
    G.player.obj.visible = false;
    await lab.step(VIEW_FRAMES);
    const free = colourNow(lab, false);
    if (versusGrey() < 1) read.problems.push(`${ENEMIES[id].name}: the free camera wasn't grey`);
    // (the free camera's grey world, once a battleground)
    if (!greyShown.has(biome)) {
      greyShown.add(biome);
      read.moments.push(await lab.screen(`${biome} · free camera`));
    }
    const foe = await possess(lab, id);
    if (typeof foe === 'string') {
      read.problems.push(`${ENEMIES[id].name}: not possessed (${foe})`);
      continue;
    }
    await pictureViews(lab, foe, free, canary, read);
    letGo();
    await keptInColour(lab, foe, canary, read);
  }
}

/** Every possessable foe whose name or id holds `only` (all when empty), possessed and pictured in each view. */
export async function versusViews(lab: Lab, only: string, canary: boolean): Promise<Report> {
  const read: ViewsRead = { lines: [], problems: [], moments: [] };
  const wanted = possessable().filter((id) => id.includes(only) || ENEMIES[id].name.includes(only));
  ownMobTeam();
  heroHudShown(false);
  frameAsHero(canary);
  try {
    await possessEach(lab, wanted, canary, read);
  } finally {
    heroHudShown(true);
    frameAsHero(false);
  }
  await lab.useView('top');
  clearEnemies();
  if (!canary) return { text: [`${wanted.length} foes possessed`, ...read.lines].join('\n'), ...read };
  const planted = (problem: string): boolean =>
    problem.includes('drawn grey') ||
    problem.includes('covers the middle') ||
    problem.includes('not kept in colour');
  const drained = read.problems.filter(problem => problem.includes('not kept in colour')).length;
  const caught =
    read.problems.filter(problem => problem.includes('drawn grey')).length === wanted.length * VIEWS.length;
  const over = read.problems.filter(problem => problem.includes('covers the middle')).length;
  const lines = [
    `canary: the world left grey ${caught ? 'caught in every view' : 'missed'}`,
    `canary: every foe framed as a hero ${over > 0 ? `caught (${over} over the middle)` : 'missed'}`,
    `canary: the foes drained with the world ${drained === wanted.length ? 'caught' : 'missed'}`,
  ];
  const problems = read.problems.filter((problem) => !planted(problem));
  if (!caught) problems.push('canary missed: a possessed frame drawn grey went unseen');
  if (!over) problems.push('canary missed: no foe framed as a hero covered the middle');
  if (drained !== wanted.length) problems.push('canary missed: a foe drained with the grey world went unseen');
  return { text: [...read.lines, ...lines].join('\n'), problems, moments: read.moments };
}
