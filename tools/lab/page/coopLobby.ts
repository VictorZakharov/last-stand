// `lab coop`'s way back to the lobby after the scenarios, as players take it: each leaves the run from the pause menu
// (Leave the run held, as a player holds it), returns to the lobby from the summary once the run is over, and
// practises there (its panels stowed, in the village's training yard). The lobby's skill
// bar must then show on every game: after a co-op run, the
// HUD kept the run's "watching" look (its bars and skills hidden) through the lobby, and through the hero selection
// screen after it. Then the host opens the hall of heroes (Change hero) as the others cast in their lobbies: no partner
// may show in it, nor cast there (four in a room stood among the hall's heroes, a warrior's ward glowing over a
// plinth).
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import * as village_ from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { hallOpen } from '../../../src/game/hall';
import { isCoop } from '../../../src/net/role';
import { project } from '../../../src/ui/floaters';
import * as coopUi from '../../../src/ui/coop';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import type { SkillKey } from '../../../src/types';
import { ABANDON_HOLD_MS, showPause, toggleMenuStowed } from '../../../src/ui/menus';
import { heroSelectOpen } from '../../../src/ui/heroSelect';
import { shownOnPage } from '../../../src/ui/kit/shownOnPage';
import { askForHeroes } from './uiHeroes';
import { boxOf, realWait, type Frame, type Lab } from './lab';

/** how much longer than its hold Leave the run is held (ms): its timer runs on the browser's clock */
const HOLD_SLACK_MS = 300;

/** The middle of `element` on the page (css px). */
function middleOf(element: Element): { x: number; y: number } {
  const box = boxOf(element);
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** This game's player leaves the run from the pause menu, Leave the run held through as a player holds it. */
export async function coopLeaveRun(lab: Lab): Promise<void> {
  showPause(true);
  // (the kit draws the menu a frame or more after the page shows it, the button where it's drawn: read at once, its
  // box was none and the press went to the screen's corner, #1140)
  await lab.madeWhole();
  const button = document.getElementById('btn-abandon')!;
  const at = middleOf(button);
  const heard: string[] = [];
  const hear = (event: Event) => heard.push(event.type);
  for (const type of ['pointerdown', 'pointerup', 'click']) button.addEventListener(type, hear);
  await lab.mouseDown(at);
  await realWait(ABANDON_HOLD_MS + HOLD_SLACK_MS);
  await lab.mouseUp(at);
  for (const type of ['pointerdown', 'pointerup', 'click']) button.removeEventListener(type, hear);
  // (out of the run, or gone from it to the village: a mob player out of it from the start goes straight back)
  if (G.player.out || G.mode === 'menu') return;
  const under = document.elementFromPoint(at.x, at.y);
  throw new Error(`lab: coop: Leave the run held through, the player is still in the run (pressed at `
    + `${Math.round(at.x)},${Math.round(at.y)} on ${under?.id || under?.tagName}, the button heard `
    + `${heard.join(', ') || 'nothing'}, the game's mode ${G.mode}, its pause ${G.paused})`);
}

/** The summary's button clicked as a player clicks it (back to the lobby once the run is over). */
export async function coopSummaryDone(lab: Lab): Promise<void> {
  const button = document.getElementById('btn-summary')!;
  if (document.getElementById('summary')!.classList.contains('hidden')) {
    throw new Error('lab: coop: no summary shown to go back to the lobby from');
  }
  await lab.clickOn(button);
}

/**
 * The lobby stowed into practice, as Space and a phone's Practice stow it, and in the village the hero in its
 * training yard, where the dummies stand (anywhere else a hero isn't armed, and its lobby is never practice).
 */
export function practiseInTheYard(): void {
  toggleMenuStowed(true);
  const village = village_ as { yardToWorld?: (x: number, z: number) => [number, number] };
  if (G.arena.place !== 'village' || !village.yardToWorld) return;
  const [x, z] = village.yardToWorld(0, 0);
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), 0);
}

/** The lobby practised in again after the run (`practiseInTheYard`). */
export function coopPractiseAgain(): void {
  practiseInTheYard();
}

/** how often a partner casts in its lobby as the host's hall is open (frames) */
const CAST_EVERY = 30;

/** What the host's hall showed of its partners, frame by frame, while it was open. */
export interface HallSeen {
  open: boolean;
  /** whether its screen (the hero selection, its Back) shows: it comes on the page's own time, after the hall */
  screen: boolean;
  /** the frames the hall was open, and those of them it showed a partner in, or had one casting */
  frames: number;
  shown: number;
  casting: number;
}

const hallSeen: HallSeen = { open: false, screen: false, frames: 0, shown: 0, casting: 0 };
/** whether this game's hero casts in its lobby (a partner, as the host's hall is open) */
let castingInLobby = false;

/** This game's hero casts its first skill now and then in its lobby (on), or stops (off). */
export function coopCastInLobby(_lab: Lab, { on }: { on: boolean }): void {
  castingInLobby = on;
}

/** The input of lobby frame `frame` (`coopCastInLobby`), or null when this game's hero isn't casting there. */
export function lobbyCastInput(frame: number): Frame | null {
  if (heldKey && G.mode === 'menu') return keyHeldInput(heldKey);
  if (castingEvery && G.mode === 'menu') return everySkillInput(frame);
  if (!castingInLobby || G.mode !== 'menu') return null;
  return { keys: frame % CAST_EVERY === 0 ? [SKILL_KEYS[0]] : [] };
}

/** how long each of the hero's skills is held in turn as he casts them all (frames: a channel runs, the rest cast),
 *  and the frames between */
const EACH_HELD = 40;
const EACH_APART = 10;
/** whether this game's hero casts every skill of his in turn in the training yard (`coopCastEveryInLobby`) */
let castingEvery = false;

/** This game's hero casts every skill of his in turn, each held a while (on), or stops (off). */
export function coopCastEveryInLobby(_lab: Lab, { on }: { on: boolean }): void {
  castingEvery = on;
}

/** the skill key this game's hero holds down in the training yard (`coopHoldInLobby`), or none */
let heldKey: SkillKey | null = null;
/** where the held skill is aimed (null: the yard's middle ahead of him) */
let heldAt: [number, number] | null = null;

/** This game's hero holds skill key `key` down in the yard, aimed ahead of him (null: lets it go). */
export function coopHoldInLobby(_lab: Lab, { key, at }: { key: SkillKey | null; at?: [number, number] }): void {
  heldKey = key;
  heldAt = at ?? null;
}

/** The input of a frame with `key` held down, aimed at the yard's middle ahead of him. */
function keyHeldInput(key: SkillKey): Frame {
  const village = village_ as { yardToWorld?: (x: number, z: number) => [number, number] };
  const ahead = village.yardToWorld ? village.yardToWorld(0, 2) : [G.player.pos.x, G.player.pos.z + 2];
  const [x, z] = heldAt ?? ahead;
  const aim = new Vec3(x, 0, z);
  if (key === 'mouse0') return { m0: true, aim };
  if (key === 'mouse2') return { m2: true, aim };
  return { keys: [key], aim };
}

/** The input of frame `frame` as he casts every skill in turn, aimed ahead of him at the yard's middle. */
function everySkillInput(frame: number): Frame {
  const turn = Math.floor(frame / (EACH_HELD + EACH_APART));
  const key = SKILL_KEYS[turn % SKILL_KEYS.length];
  const holding = frame % (EACH_HELD + EACH_APART) < EACH_HELD;
  const village = village_ as { yardToWorld?: (x: number, z: number) => [number, number] };
  const [x, z] = village.yardToWorld ? village.yardToWorld(0, 2) : [G.player.pos.x, G.player.pos.z + 2];
  const aim = new Vec3(x, 0, z);
  if (!holding) return { aim };
  if (key === 'mouse0') return { m0: true, aim };
  if (key === 'mouse2') return { m2: true, aim };
  return { keys: [key], aim };
}

/** What this game's name tags showed, frame by frame: the heroes shown in the camera's view, and those without their
 *  tag drawn over them (in the lobby and in a run; "name tags sometimes appear, then disappear"). */
export interface TagsSeen {
  /** the frames in the lobby and in a run, and the heroes shown in them (a hero a frame) */
  lobbyFrames: number;
  runFrames: number;
  heroes: number;
  /** the heroes shown without their tag drawn, our own among them, and the first such: who, where and why */
  untagged: number;
  ownUntagged: number;
  first: string;
}

const tagsSeen: TagsSeen = { lobbyFrames: 0, runFrames: 0, heroes: 0, untagged: 0, ownUntagged: 0, first: '' };

/** Whether `player`'s hero is shown in the camera's view this frame (in its room, drawn, standing, ahead). */
function inView(player: (typeof G.players)[number]): boolean {
  if (player.away || !player.obj.visible || !player.alive) return false;
  const at = project(player.pos.x, player.obj.position.y + player.model.height, player.pos.z);
  return !at.behind && at.x >= 0 && at.y >= 0 && at.x <= window.innerWidth && at.y <= window.innerHeight;
}

/** Notes, a frame, each hero shown and whether its name tag is drawn over it. */
export function watchTags(): void {
  // (out of a room no game shows a tag, online only: a third asked to rename, and a fourth joining last, are out of
  // one for a while in their lobbies)
  if (hallOpen() || !isCoop()) return;
  if (G.mode === 'run') tagsSeen.runFrames++;
  else tagsSeen.lobbyFrames++;
  // (a tree with no tags over every hero has none of the game's to read: every hero counts as untagged)
  const labels = 'nameTagLabels' in coopUi ? coopUi.nameTagLabels() : [];
  for (const player of G.players.filter(inView)) {
    tagsSeen.heroes++;
    const tag = labels.find((entry) => entry.player === player)?.label;
    // (a tag composed of shared glyph slots has no slot of its own since #1109: drawn unless one was refused)
    const drawn = tag?.composed ? !tag.refused : Boolean(tag?.slot);
    if (tag?.shown && drawn) continue;
    tagsSeen.untagged++;
    if (player.local) tagsSeen.ownUntagged++;
    const why = !tag ? 'no tag' : !tag.shown ? 'its tag hidden' : 'its tag with no slot in the atlas';
    if (!tagsSeen.first) {
      const who = player.local ? 'our own' : `slot ${player.slot}'s`;
      const parts = tag?.composed?.quads.map(q => `${q.w}x${q.h} ${q.source.refused ? 'refused' : 'ready'}`);
      const where = `${tagsSeen.runFrames} run frames, ${tagsSeen.lobbyFrames} lobby frames`;
      tagsSeen.first = `${who} in the ${G.mode} after ${where}: ${why} ${parts?.join(', ') ?? ''}`;
    }
  }
}

/** What this game's name tags showed over the heroes. */
export function coopTagsSeen(): TagsSeen {
  return { ...tagsSeen };
}

/** Notes, a frame, what the hall shows of the partners while it's open. */
export function watchHall(): void {
  if (!hallOpen()) return;
  const partners = G.players.filter((p) => !p.local);
  hallSeen.frames++;
  if (partners.some((p) => p.obj.visible)) hallSeen.shown++;
  if (partners.some((p) => p.casting || p.channel)) hallSeen.casting++;
}

/** The hall of heroes opened from the lobby (`askForHeroes` in uiHeroes.ts). */
export async function coopOpenHall(lab: Lab): Promise<void> {
  if (!(await askForHeroes(lab))) throw new Error('lab: coop: no way to the hall of heroes from the lobby');
}

/** The hall left by its Back button, once a press there would reach it: on the lent laptops the screen came after
 *  the hall, or something lay over Back (the engine's "the frame is black", `#rust-fault`, where their WebGPU
 *  canvases read empty), and the click fell on nothing. Returns true once pressed, else what lies over its middle
 *  (the caller steps on and asks again). */
export async function coopCloseHall(lab: Lab): Promise<string | true> {
  const back = document.querySelector<HTMLElement>('.hs-back');
  if (!back) throw new Error('lab: coop: no Back button to leave the hall by');
  // (the kit draws the hero selection: its Back is pressed where it's drawn, the page's own kept out of sight,
  // where nothing of the page lies over it)
  const box = boxOf(back);
  if (box.width >= 1 && box.height >= 1) {
    await lab.clickOn(back);
    return true;
  }
  return 'nothing drawn';
}

/** What the hall showed of the partners while it was open. */
export function coopHallSeen(): HallSeen {
  return { ...hallSeen, open: hallOpen(), screen: heroSelectOpen() };
}

/** Whether `selector`'s element shows on the page (not hidden by itself or what holds it, nor empty). */
function shows(selector: string): boolean {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
  const box = boxOf(element);
  return box.width >= 1 && box.height >= 1;
}

/** What the lobby's practice shows of the run's bottom bar: the bar, and the skills in its hotbar. */
export interface LobbyBar {
  mode: string;
  practising: boolean;
  bar: boolean;
  skills: number;
  /** the HUD's classes, to say why it hid */
  hud: string;
}

/** The lobby's practice as this game shows it. */
export function coopLobbyBar(): LobbyBar {
  const skills = [...document.querySelectorAll('#hotbar > *')].filter((slot) => shownOnPage(slot)).length;
  return {
    mode: G.mode,
    practising: !G.player.sandbox,
    bar: shows('#bottombar'),
    skills,
    hud: document.getElementById('hud')!.className,
  };
}
