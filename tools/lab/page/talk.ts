// tools/lab `talk`: the talks with the library's Brother Hollis and with Odo, as a player has them (src/ui/screens/talk,
// what they say in src/data/talk.ts). Walked into the library and up to his table, E opens Hollis's talk for a hero who
// has never fought: what he says is up as the card opens, with nothing to click or wait through, a nod to it, and his
// face turned up to the hero; there's nothing to pick, and Enter ends it. Past wave 10 it opens on his hunt's briefing
// and its marked reply, taken by a finger's tap. Odo's replies are then picked by the arrows and Enter, by the mouse
// and by a number's key. Every card and reply must lie within the window, each reply its own at its middle. And the
// frame's cost with the card up, against without it (the browser's own clock). `--canary` takes the words from the card
// as it opens, pushes the card off the window's foot and puts back the kit's old hit order, under which the card's ×,
// clicked and tapped (`talkClose.ts`), closed nothing: each must be found.
import { Mesh, Vec3, type Node } from './sceneApi.ts';
import { HEAD_MM, toGroup } from '../../../src/entities/models/head';
import { plantLayout } from './kitPlant';
import { boxOf, elementUnder, realWait, type Lab, type PagePoint, type Pictured, type Report } from './lab';
import { SCHOLAR_DESK } from '../../../src/data/houses/library';
import { G } from '../../../src/state';
import { cameraYaw, faceCamera } from '../../../src/core/renderer';
import { villageObject } from '../../../src/game/village';
import { scholarTalk } from '../../../src/world/houses/library';
import { articulation, clips, speechPose, type HollisLine } from '../../../src/audio/hollis';
import { portraitIndex, portraitPoses, rest } from '../../../src/audio/hollis/poses';
import { audioContext } from '../../../src/core/audio';
import { scholarPhoto, speakingPhoto } from '../../../src/ui/guide/portraits';
import { odoLines, recording } from '../../../src/audio/odo/poses';
import { shopStep } from '../../../src/audio/odo';
import { hush, speaking } from '../../../src/audio/speech';
import { talkNode, talkOpen } from '../../../src/ui/screens/talk/talk';
import { peekProfile } from '../../../src/loot/profile';
import { saveSlot } from '../../../src/loot/saveSlots';
import type { Scholar } from '../../../src/entities/models/scholar';
import { toVillage } from './village';
import { DOOR_FRAMES, stand, useByE, viewAs } from './houses';
import { holdThroughDoor } from './housesDoor';
import { LOOKED, offHero, SEEN_FROM } from './scholar';
import { portraitWaited } from './uiTalk';
import { forgetPortrait, portraitPlant, portraitState } from '../../../src/ui/guide/portraits';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { faceCanary, faceChecked } from './folkFaces';
import { portraitsSeen } from './folkPortraitsSeen';
import { pressClose } from './talkClose';

export interface TalkOptions { canary: boolean }

/** the frames he's given to look up at the hero */
const LOOKING_UP = 60;
/** the frames timed for the frame's cost, with the card up and without it */
const COST_FRAMES = 120;
/** the longest his portrait may take to come after a failed try (ms, the browser's: a retry 1.5 s of the game's on,
 *  then his build and the browser's compile of it, which the lab's clock doesn't hurry) */
const PORTRAIT_MS = 30000;
/** his face's place while a talk is up (game/talkCam.ts sets it where the game has it, `G.talkFace`):
 *  null on main's side of an A/B, whose measure stays green reporting "not in this tree". */
const talkFace = (): { x: number; y: number; z: number } | null =>
  (G as unknown as { talkFace?: { x: number; y: number; z: number } | null }).talkFace ?? null;

/** how far the camera's yaw is off his face (rad), or null with no talk up */
function faceYawErr(): number | null {
  const f = talkFace();
  if (!f) return null;
  const e = G.camera.position;
  return wrapPi(Math.atan2(-(f.x - e.x), -(f.z - e.z)) - cameraYaw());
}
const wrapPi = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** a point of the talk's backdrop to press and drag on: the card takes a press, never the world (its backdrop
 *  takes every other one: the page's `#talk` over the engine's canvas, and the engine's own modal backdrop) */
async function worldPoint(lab: Lab): Promise<PagePoint> {
  for (const [fx, fy] of [[0.32, 0.3], [0.62, 0.3], [0.5, 0.42], [0.3, 0.52], [0.5, 0.2], [0.2, 0.4]]) {
    const at = { x: Math.round(innerWidth * fx), y: Math.round(innerHeight * fy) };
    await lab.mouseTo(at);
    const el = elementUnder(at.x, at.y);
    if (el && (el.id === 'talk' || el.tagName === 'CANVAS') && !el.closest('#talk .tk-box')) return at;
  }
  throw new Error('talk: no open world found to drag over');
}

/** a drag right by `px` over the world, and how the camera's yaw moved each step of it (rad) */
async function dragYaw(lab: Lab, px: number): Promise<number[]> {
  const at = await worldPoint(lab);
  await lab.mouseDown(at);
  await lab.step(2);
  const yaw = [cameraYaw()];
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    await lab.mouseTo({ x: at.x + Math.round((px * i) / steps), y: at.y });
    await lab.step(2);
    yaw.push(cameraYaw());
  }
  await lab.mouseUp({ x: at.x + px, y: at.y });
  await lab.step(5);
  yaw.push(cameraYaw());
  return yaw;
}

/** walking's pace holding W: the fastest the hero goes (m/s), no walking needed */
async function walkPace(lab: Lab): Promise<number> {
  lab.keysHeld.add('w');
  try {
    let top = 0;
    for (let i = 0; i < 40; i++) {
      await lab.step(1);
      top = Math.max(top, Math.hypot(G.player.vel.x, G.player.vel.z));
    }
    return top;
  } finally {
    lab.keysHeld.delete('w');
  }
}

/** The talk's card and its replies, as laid out now. */
const card = (): HTMLElement => document.querySelector<HTMLElement>('#talk .tk-box')!;
const replyButtons = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')];
const lineCount = (): number => document.querySelectorAll('#talk .tk-says p').length;
/** the nods he'd given when his last answer was read */
let nodded = 0;
const saysText = (): string => document.querySelector('#talk .tk-says')?.textContent ?? '';
/** `e`'s middle where it's drawn, the kit given its frames first where it draws it (a reply just offered). */
async function drawnMiddle(lab: Lab, e: Element): Promise<PagePoint> {
  if (e.closest('.kit-mirror')) await lab.step(3);
  return middle(e);
}
const middle = (e: Element): PagePoint => { const r = boxOf(e); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

/** What a node showed: its lines and replies as read the frame it opened, its nods, and how far off the hero his face
 *  once he's had time to look up. */
interface Shown { node: string; lines: number; replies: number; nods: number; facing: number }

/** A node read as it stands the moment it's reached, then his look given its time. */
async function shownAtOnce(lab: Lab, s: Scholar): Promise<Shown> {
  const node = talkNode(), lines = lineCount(), replies = replyButtons().length;
  await lab.step(LOOKING_UP);
  const nods = scholarTalk.lines - nodded;
  nodded = scholarTalk.lines;
  return { node, lines, replies, nods, facing: offHero(s) };
}

/** What's wrong with a node's showing: no words as it opened, no nod, his face away. */
function shownProblems(r: Shown): string[] {
  const problems: string[] = [];
  if (!r.lines) problems.push(`talk: "${r.node}" opened with nothing said`);
  if (r.nods !== 1) problems.push(`talk: "${r.node}": ${r.nods} nods (1)`);
  if (r.facing > LOOKED.at) problems.push(`talk: at "${r.node}" his face is ${r.facing.toFixed(0)}° off the hero (at most ${LOOKED.at})`);
  return problems;
}

/** A node's showing as a line of the report. */
const shownLine = (r: Shown): string =>
  `"${r.node}": ${r.lines} lines and ${r.replies} replies as it opened, ${r.nods} nod, his face ${r.facing.toFixed(0)}° off the hero`;

/** The card and each reply within the window, and each reply the element at its middle. */
function layoutProblems(state: string): string[] {
  const problems: string[] = [];
  const within = (r: DOMRect) => r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
  const at = (r: DOMRect) => `${r.left.toFixed(0)},${r.top.toFixed(0)} to ${r.right.toFixed(0)},${r.bottom.toFixed(0)}`;
  const box = boxOf(card());
  if (!within(box)) problems.push(`talk (${state}): the card leaves the window: ${at(box)}`);
  for (const b of replyButtons()) {
    const r = boxOf(b);
    const name = b.querySelector('.tx')?.textContent ?? '';
    if (!within(r)) problems.push(`talk (${state}): the reply "${name}" leaves the window: ${at(r)}`);
    const { x, y } = middle(b);
    if (within(r) && elementUnder(x, y)?.closest('.tk-reply') !== b) problems.push(`talk (${state}): the reply "${name}" isn't the element at its middle`);
  }
  return problems;
}

/** The replies offered, as the report names them (asked ones marked). */
const offered = (): string => replyButtons().map((b) => `${b.querySelector('.k')?.textContent}. ${b.querySelector('.tx')?.textContent}${b.classList.contains('asked') ? ' (asked)' : ''}`).join(' | ');

/** The reply whose text is `text`, or a problem. */
function replyNamed(text: string, problems: string[]): HTMLButtonElement | null {
  const b = replyButtons().find((r) => (r.querySelector('.nm') ?? r.querySelector('.tx'))?.textContent === text) ?? null;
  if (!b) problems.push(`talk: no reply "${text}" offered at "${talkNode()}" (${offered()})`);
  return b;
}

/** Where his face is pictured from close (world): over his table's chair, at a seated man's eye. */
function faceOf(): Vec3 {
  const { x, z, turn } = SCHOLAR_DESK;
  return new Vec3(x + Math.sin(turn) * 0.08, 1.2, z + Math.cos(turn) * 0.08);
}

/** The beard's backing used to run over the nose. Even buried vertices can put a triangle through
 *  the crease by a nostril. Check in the face's frame, including the jaw's motion. */
function beardAtNose(s: Scholar, face: Node, canary: boolean): number {
  const beard = s.root.getObjectByName('scholar beard');
  if (!(beard instanceof Mesh)) throw new Error('talk: missing beard surface');
  const points = beard.geometry.attributes.position, p = new Vec3();
  const used = new Set<number>(beard.geometry.index?.array);
  if (!used.size) throw new Error('talk: no indexed beard faces');
  let count = 0;
  for (const open of [0, 0.5, 1]) {
    s.say({ ...rest, open });
    beard.updateWorldMatrix(true, false);
    const toFace = face.matrixWorld.clone().invert().multiply(beard.matrixWorld);
    for (const i of used) {
      p.fromBufferAttribute(points, i).applyMatrix4(toFace).multiplyScalar(1 / HEAD_MM);
      if (canary) p.y += 48; // Raise the backing from under the lower lip to the nose.
      if (Math.abs(p.x) < 20 && p.z > 65 && p.y > 62 && p.y < 107) count++;
    }
  }
  return count;
}

/** Decode the shipped takes. Check lip contact, rounding and expression against the actual sample clock. */
async function checkSpeech(s: Scholar, lines: string[], problems: string[], canary: boolean): Promise<void> {
  const ctx = audioContext();
  if (!ctx) throw new Error('talk: no audio context');
  const mouth = s.root.getObjectByName('scholar mouth')!, brows = s.root.getObjectByName('scholar brows')!;
  const poses = new Set<number>();
  let checked = 0;
  for (const line of Object.keys(clips) as HollisLine[]) {
    const buffer = await ctx.decodeAudioData(await (await fetch(clips[line])).arrayBuffer());
    const pose = articulation(buffer, line);
    let peak = 0, expression = 0;
    for (let i = 0; i < buffer.duration * 100; i++) {
      const p = pose(i / 100);
      if (!Object.values(p).every(Number.isFinite)) throw new Error('talk: invalid pose on ' + line);
      peak = Math.max(peak, p.open);
      expression = Math.max(expression, Math.abs(p.brow));
      poses.add(portraitIndex(p));
    }
    if (peak < 0.45 || expression < 0.25 || pose(buffer.duration).open) problems.push('talk: missing articulation on ' + line);
    if (line === 'mate' && (pose(0.2).open < 0.5 || pose(0.34).open || pose(0.45).open < 0.4)) {
      problems.push('talk: lips do not meet between the two vowels of checkmate');
    }
    if (line === 'none' && (pose(1.4).open || pose(8.48).open)) problems.push('talk: speaking during a pause');
    if (line === 'self' && (pose(0.77).open < 0.25 || pose(11.39).open < 0.25 || pose(12.19).smile < 0.5)) {
      problems.push('talk: missing chuckles or smile in the library cart story');
    }
    if (line === 'brilliant') {
      const move = pose(2.7);
      s.say(canary ? { ...move, round: 0 } : move);
      if (!mouth.visible || mouth.scale.x > 0.75 || brows.position.y < 2 * HEAD_MM) problems.push('talk: missing rounded lips or raised brows on move');
      s.say(rest);
    }
    checked++;
  }
  if (poses.size !== portraitPoses.length) problems.push('talk: some of his expressions are never shown');
  lines.push(`Hollis: ${checked} recordings checked at 10 ms intervals, ${poses.size} portrait poses used`);
}

/** The frame's mean and slowest time (ms, the browser's clock), a game frame and a browser frame each. */
async function frameCost(lab: Lab): Promise<{ mean: number; worst: number }> {
  const times: number[] = [];
  for (let i = 0; i < COST_FRAMES; i++) {
    const from = window.__labClock.realNow();
    await lab.step(1);
    await window.__labClock.realFrame();
    times.push(window.__labClock.realNow() - from);
  }
  times.sort((a, b) => a - b);
  return { mean: times.reduce((a, b) => a + b, 0) / times.length, worst: times[times.length - 1] };
}

/** The first greeting is automatic. Check the actual shop rig and a reply after his hands are free,
 *  plus every recording (including the chess reactions) against its own decoded audio clock. */
async function odoVoice(lab: Lab, problems: string[], lines: string[], moments: Pictured[], canary: boolean): Promise<void> {
  const o = G.arena.rooms.merchant.odo?.()!;
  const mouth = o.root.getObjectByName('odo mouth'), jaw = o.root.getObjectByName('odo jaw');
  const moving = () => mouth?.visible && jaw && jaw.rotation.x > 0 && speechPose('scholar') === rest;
  for (let i = 0; i < 50 && !moving(); i++) { await realWait(16); await lab.step(1); }
  if (!moving() || talkOpen()) problems.push('Odo did not greet the hero before being addressed');
  hush('shop');
  await lab.step(1);
  if (mouth?.visible) problems.push('Odo did not settle after his greeting');
  // Advance only the idle timer. The real audio clock still drives the mouth.
  shopStep(35, false, false);
  // The audio clock can advance past a vowel onset just after the last rendered frame.
  const chatting = () => moving() && speechPose('odo').open >= 0.1;
  let seen = false;
  for (let i = 0; i < 60 && !seen; i++) {
    await realWait(16);
    await lab.step(1);
    seen = !!chatting();
  }
  if (!seen) problems.push('Odo never spoke while working in the shop');
  hush('shop');
  const ctx = audioContext()!;
  const poses = new Set<number>();
  for (const id of odoLines) {
    const clip = recording(id);
    const buffer = await ctx.decodeAudioData(await (await fetch(clip.url)).arrayBuffer());
    const read = clip.pose(buffer);
    let peak = 0, expression = 0;
    for (let i = 0; i < buffer.duration * 100; i++) {
      const pose = read(i / 100);
      if (!Object.values(pose).every(Number.isFinite)) throw new Error('invalid Odo pose on ' + id);
      peak = Math.max(peak, pose.open);
      expression = Math.max(expression, Math.abs(pose.brow));
      poses.add(portraitIndex(pose));
    }
    if (peak < 0.35 || expression < 0.25 || read(buffer.duration).open) problems.push('Odo: missing articulation on ' + id);
  }
  if (odoLines.length <= 40 || poses.size !== portraitPoses.length) problems.push('Odo: missing lines or expressions');
  await portraitWaited(lab, 'odo');
  const tiles = portraitPoses.flatMap((_, i) => {
    const pic = speakingPhoto('odo', i);
    return pic ? [{ view: String(i), png: pic.toDataURL(), width: pic.width, height: pic.height }] : [];
  });
  if (new Set(tiles.map(t => t.png)).size !== portraitPoses.length) problems.push('Odo: duplicate or missing lip shapes');
  moments.push({ label: 'talk-odo-syllables', tiles, notes: ['Odo at rest and speaking'] });
  const counter = villageObject('shopCounter')!;
  await stand(lab, counter.stand, Math.PI);
  o.life.holdWaiting = 'rest';
  await lab.until(() => o.life.serving && o.life.doing.onCounter, 1250, 'Odo never reached the counter');
  await lab.step(135);
  await useByE(lab, counter, problems);
  await lab.step(3);
  replyNamed('Yourself', problems)?.click();
  const oval = document.querySelector<HTMLElement>('#talk .tk-portrait')!;
  const shown = new Set<string>();
  let lifted = false;
  for (let i = 0; i < 115 && (shown.size < 3 || !lifted); i++) {
    await lab.step(1);
    if (moving() && !canary) shown.add(oval.dataset.shown ?? '');
    const d = o.life.doing;
    if (d.R.w > 0.15 && d.R.at.y > 1.19 && !o.life.things.some(t => t.held)) lifted = true;
    await realWait(16);
  }
  o.life.holdWaiting = null;
  if (shown.size < 2 || !lifted) problems.push('Odo: silent face or missing gesture at the counter');
  lines.push(`Odo: ${odoLines.length} clips, ${poses.size} poses, ${shown.size} live portrait poses, gestured ${lifted}`);
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(5);
  if (mouth?.visible || speechPose('odo') !== rest) problems.push('Odo kept talking after Escape');
}

/** Odo's talk at his counter, his replies picked by the arrows and Enter, the mouse and a number's key: each must open
 *  what it says (his curios, his trade), which is put away again. */
async function odoPicked(lab: Lab): Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [], problems: string[] = [];
  const odo = villageObject('shopCounter')!;
  await stand(lab, odo.stand, Math.PI);
  await lab.step(60);
  const open = (id: string): boolean => !document.getElementById(id)!.classList.contains('hidden');
  for (const way of ['arrows', 'mouse', 'number'] as const) {
    await useByE(lab, odo, problems);
    await lab.step(10);
    problems.push(...layoutProblems(`Odo, by the ${way}`));
    const want = way === 'mouse' ? { reply: 'Swap gear', screen: 'merchant' } : { reply: 'Today’s curios', screen: 'decor-buy' };
    const button = replyNamed(want.reply, problems);
    if (!button) break;
    if (way === 'mouse') await lab.clickOn(button);
    else if (way === 'number') await lab.step(1, () => ({ keys: [button.querySelector('.k')!.textContent!] }));
    else {
      await lab.step(1, () => ({ keys: ['arrowdown'] }));
      await lab.step(2);
      await lab.step(1, () => ({ keys: ['enter'] }));
    }
    await lab.step(10);
    const came = !talkOpen() && open(want.screen);
    lines.push(`Odo's "${want.reply}" by the ${way}: ${came ? 'opened' : 'did not open'}`);
    if (!came) problems.push(`talk: Odo's "${want.reply}" by the ${way} opened nothing`);
    if (came) {
      if (speaking()) problems.push('Odo spoke before the player settled on ' + want.reply);
      await lab.step(38);
      for (let i = 0; i < 60 && speechPose('odo').open < 0.1; i++) { await realWait(16); await lab.step(1); }
      if (speechPose('odo').open < 0.1) problems.push('Odo was silent while browsing ' + want.reply);
    }
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(10);
  }
  return { lines, problems };
}

/** `lab talk`. */
export async function talk(lab: Lab, options: TalkOptions): Promise<Report> {
  await toVillage(lab);
  const room = G.arena.rooms?.library;
  if (!room) return { text: 'no library: the lobby is not the village', problems: ['no rooms built'] };
  lab.drawing = true;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  let unplant: (() => Promise<void>) | null = null;
  try {
    await viewAs(lab, 'third');
    const door = villageObject('libraryDoor')!;
    await stand(lab, door.stand, 0);
    // (a house's door takes E held, as a player holds it)
    problems.push(...await holdThroughDoor(lab, door, moments, null));
    await lab.until(() => G.arena.room === 'library', DOOR_FRAMES, "the library's door never took him in");
    await lab.step(15);
    const s = room.folk?.();
    // (held at his table: his rounds would take him off it mid-talk-check)
    const rounds = room.rounds?.();
    if (rounds) rounds.hold = true;
    if (!s) return { text: 'the library has no scholar seated', problems: ['no scholar seated'] };
    // (a hero who's never talked to him, and never fought)
    delete G.profile.talk;
    Object.assign(G.profile.records, { runs: 0, bestWave: 0, banked: 0 });
    const him = villageObject('scholar')!;
    await stand(lab, SEEN_FROM, Math.PI);
    await lab.step(240);
    // (his portrait made behind the lobby, as it is long before a player reaches him)
    const waited = await portraitWaited(lab);
    const programs = G.renderer.info.programs!.length;
    const closed = await frameCost(lab);

    // --- looking round needs a talk up, and walking with one up is half pace ---
    // (a drag over the world with no talk up turns nothing: the drag-look is the talk's own)
    const shutYaw = await dragYaw(lab, 120);
    const shutTurned = shutYaw[shutYaw.length - 1] - shutYaw[0];
    lines.push(`no talk up: a drag over the world turned the camera ${shutTurned.toFixed(3)} rad`);
    if (talkOpen()) problems.push('talk: a drag with no talk up opened a talk');
    if (Math.abs(shutTurned) > 0.05) problems.push(`talk: a drag with no talk up turned the camera ${shutTurned.toFixed(3)} rad`);
    await stand(lab, SEEN_FROM, Math.PI);
    // (held W, no talk: the pace a talk halves)
    const shutPace = await walkPace(lab);
    lines.push(`no talk up: walking holds ${shutPace.toFixed(2)} m/s`);
    await stand(lab, SEEN_FROM, Math.PI);

    // --- a first meeting ---
    nodded = scholarTalk.lines;
    await useByE(lab, him, problems);
    if (!talkOpen()) return { text: 'E at his table opened no talk', problems: [...problems, 'talk: E at his table opened no talk'] };
    if (talkNode() !== 'none') problems.push(`talk: a hero who never fought began at "${talkNode()}", not "none"`);
    // (the canary: his words taken from the card as it opens, which must be found, then put back)
    const said = document.querySelector('#talk .tk-says')!;
    const taken = options.canary ? [...said.children] : [];
    if (options.canary) said.replaceChildren();
    const meet = await shownAtOnce(lab, s);
    said.append(...taken);
    lines.push(`first meeting: ${shownLine(meet)}`, `  says: ${saysText()}`);
    problems.push(...shownProblems(meet), ...layoutProblems('first meeting'));
    const quests = document.querySelectorAll('#talk .tk-reply:not(.chat)').length;
    if (quests) problems.push(`talk: ${quests} replies besides the chat offered to a hero who has never fought`);
    const photo = document.querySelector<HTMLCanvasElement>('#talk .tk-photo')!;
    // Audio runs on the device clock, even when the page's fixed clock is stepped quickly.
    const mouth = s.root.getObjectByName('scholar mouth');
    const jaw = s.root.getObjectByName('scholar jaw');
    const poses = new Set<string>();
    let peak = 0;
    const say = s.say;
    try {
      if (options.canary) { say(rest); s.say = () => {}; }
      for (let i = 0; i < 75 && (peak < 0.65 || poses.size < 3); i++) {
        await lab.step(1);
        if (mouth?.visible && jaw && jaw.rotation.x > 0) {
          peak = Math.max(peak, mouth.scale.y);
          poses.add(photo.parentElement?.dataset.shown ?? '');
        }
        await realWait(16);
      }
    } finally { s.say = say; }
    lines.push(`Hollis speaking: jaw peak ${peak.toFixed(2)}, ${poses.size} moving portrait poses, audio ${audioContext()?.state}`);
    if (peak < 0.45 || poses.size < 2) problems.push('talk: first line did not move both the jaw and the portrait');
    const views = ['rest', 's', 'eh', 'ah', 'oo', 'ee', 'oh', 'serious'];
    const tiles = portraitPoses.flatMap((_, i) => {
      const pic = scholarPhoto(i);
      return pic ? [{ view: views[i], png: pic.toDataURL(), width: pic.width, height: pic.height }] : [];
    });
    if (tiles.length !== portraitPoses.length || new Set(tiles.map(t => t.png)).size !== tiles.length) problems.push('talk: missing or identical mouth poses');
    if (tiles.length) moments.push({ label: 'talk-syllables', tiles, notes: ['Hollis at rest and speaking'] });
    const pictured = document.querySelector('#talk .tk-portrait')!.classList.contains('pictured');
    lines.push(`his portrait: made ${waited} frames after he was stood by, ${pictured ? 'shown' : 'not shown'} in the oval, `
      + `${photo.width}x${photo.height} px`);
    if (!pictured || !photo.width) problems.push('talk: his portrait isn\'t shown in the oval at a first meeting');
    if (options.canary) unplant = await plantLayout(lab, card(), { down: innerHeight });
    const open = await frameCost(lab);
    moments.push(await lab.screen('talk-first-meeting', ['a first meeting: his line, up with the card']));
    moments.push(lab.picture('talk-hollis-looks-up', ['back', 'right'], ['talked to: looked up from his book at the hero'], { at: faceOf(), distance: 0.9 }));
    const face = s.root.getObjectByName('face')!.parent!;
    const nose = face.localToWorld(toGroup(0, 78, 96));
    const crossings = beardAtNose(s, face, options.canary);
    lines.push(`Hollis: ${crossings} beard vertices at the nose across three jaw positions`);
    if (crossings) problems.push('talk: beard reaches the nose');
    const facing = G.player.facing;
    try {
      const ahead = new Vec3(0, 0, 1).transformDirection(face.matrixWorld);
      G.player.facing = Math.atan2(ahead.x, ahead.z);
      for (const i of [0, 3, 4, 5, 7]) {
        s.say(portraitPoses[i]);
        moments.push(lab.picture('talk-nose-' + views[i], ['front', 'right', 'left'],
          ['Hollis under the spectacles'], { at: nose, distance: 0.44 }));
      }
    } finally { G.player.facing = facing; s.say(speechPose()); }
    if (options.canary) {
      problems.push(...layoutProblems('canary'));
      await unplant?.();
      unplant = null;
    }

    // --- looking round while talking: the third person turns on a drag, the first steers onto his face ---
    if (!talkFace()) lines.push('talk look: not in this tree (no talk face)');
    else {
      const yawWas = cameraYaw();
      // (third person: a drag over the world turns the camera round him, the card staying up)
      const turned = await dragYaw(lab, 120);
      const turnedBy = turned[turned.length - 1] - turned[0];
      const most = Math.max(...turned.map((y, i) => Math.abs(y - turned[0])));
      lines.push(`third person, talk up: a drag turned the camera ${turnedBy.toFixed(3)} rad (${most.toFixed(3)} most along it)`);
      if (!talkOpen()) problems.push('talk: a drag over the world closed the talk');
      if (turnedBy > -0.15) problems.push(`talk: a drag over the world turned the camera ${turnedBy.toFixed(3)} rad, not round him`);
      moments.push(await lab.screen('talk-third-drag', ['third person: dragged round while talking']));
      // (first person: faced away first, so the ease onto his face has somewhere to go from)
      await viewAs(lab, 'first');
      faceCamera(yawWas + 2.0);
      await lab.step(2);
      const err0 = faceYawErr()!;
      await lab.step(150);
      const err1 = faceYawErr()!;
      lines.push(`first person, talk up: his face ${err0.toFixed(2)} rad off the view, ${err1.toFixed(2)} after it eased`);
      moments.push(await lab.screen('talk-first-look', ['first person: the look eased onto his face while talking']));
      if (!(err0 > 0.35)) problems.push(`talk: first person, facing away left his face ${err0.toFixed(2)} rad off (must start over 0.35)`);
      if (!(err1 < 0.25)) problems.push(`talk: first person, his face ${err1.toFixed(2)} rad off after it eased (must settle under 0.25)`);
      // (a drag far off him is held within a look of him, and letting go settles back onto him)
      await lab.mouseDown(await worldPoint(lab));
      await lab.step(2);
      await lab.mouseTo({ x: innerWidth - 1, y: Math.round(innerHeight / 2) });
      let widest = 0;
      for (let i = 0; i < 30; i++) { await lab.step(1); widest = Math.max(widest, Math.abs(faceYawErr()!)); }
      await lab.mouseUp({ x: innerWidth - 1, y: Math.round(innerHeight / 2) });
      lines.push(`first person, talk up: dragged far, the look wandered ${widest.toFixed(2)} rad off him at most`);
      if (widest > 1.0) problems.push(`talk: first person, a drag wandered ${widest.toFixed(2)} rad off his face (at most 1.0)`);
      await lab.step(90);
      const err2 = faceYawErr()!;
      lines.push(`first person, talk up: let go, his face ${err2.toFixed(2)} rad off the view`);
      if (err2 > 0.25) problems.push(`talk: first person, let go it never settled back onto his face (${err2.toFixed(2)} rad)`);
      await viewAs(lab, 'third');
      await stand(lab, SEEN_FROM, Math.PI);
      faceCamera(yawWas - Math.PI);
      await lab.step(5);
      // (walking with the talk up holds half the pace it holds shut)
      const openPace = await walkPace(lab);
      lines.push(`talk up: walking holds ${openPace.toFixed(2)} m/s (shut: ${shutPace.toFixed(2)})`);
      if (!talkOpen()) problems.push('talk: walking with the talk up closed it');
      const ratio = openPace / Math.max(1e-6, shutPace);
      if (!(ratio > 0.42 && ratio < 0.58)) problems.push(`talk: walking with the talk up holds ${openPace.toFixed(2)} m/s, ${ratio.toFixed(2)}x the shut pace (about half)`);
      moments.push(await lab.screen('talk-slow-walk', ['walking with the talk up, at half pace']));
    }

    // --- Escape ends the talk; 4 s on he's back at his book ---
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(5);
    if (talkOpen()) problems.push('talk: Escape left the talk open');
    if (scholarTalk.talking) problems.push('talk: the talk ended left him talked to');
    if (speechPose() !== rest || mouth?.visible || jaw?.rotation.x || s.root.getObjectByName('scholar brows')?.position.y) problems.push('talk: Hollis kept speaking after Escape');
    await checkSpeech(s, lines, problems, options.canary);
    await lab.step(240);
    const away = offHero(s);
    moments.push(lab.picture('talk-hollis-reads-again', ['back', 'right'], ['4 s after: back at his book'], { at: faceOf(), distance: 0.9 }));
    lines.push(`left by Escape: closed, and 4 s on his face ${away.toFixed(0)}° off the hero (back to his book)`);
    if (away < LOOKED.away) problems.push(`talk: 4 s after he still looked at the hero (${away.toFixed(0)}°)`);

    // --- remembered: read back from storage ---
    const kept = peekProfile(G.profile.classId, saveSlot())?.talk?.scholar;
    lines.push(`kept in the profile: ${kept ? `${kept.visits} visit, heard ${kept.heard.join(', ')}` : 'nothing'}`);
    if (!kept || kept.visits !== 1) problems.push(`talk: the profile kept ${kept?.visits ?? 'no'} visits, not 1`);

    // --- past wave 10: straight onto the briefing, its reply tapped ---
    Object.assign(G.profile.records, { runs: 3, bestWave: 12, banked: 1 });
    nodded = scholarTalk.lines;
    await useByE(lab, him, problems);
    if (talkNode() !== 'quest') problems.push(`talk: past wave 10 began at "${talkNode()}", not "quest"`);
    const brief = await shownAtOnce(lab, s);
    lines.push(`past wave 10: ${shownLine(brief)}`, `  says: ${saysText()}`, `  offered: ${offered()}`);
    problems.push(...shownProblems(brief), ...layoutProblems('the briefing'));
    moments.push(await lab.screen('talk-briefing', ['past wave 10: the briefing and its reply, no click between']));
    // Changing the subject during a story must keep the next question reachable. The chess invitation
    // has a different main action. Asking about his past there must bring back the quest.
    const stories = [
      ['What are the trials?', 'challenges', 'pebble'],
      ['Who built the wall?', 'village', 'headstones'],
      ['Any ghost stories?', 'rumour', 'three quick taps'],
      ['Chess, Brother?', 'chess', 'horses'],
      ['How did you get here?', 'self', 'wheel'],
    ];
    for (const [question, topic, word] of stories) {
      const button = replyNamed(question, problems);
      if (!button) break;
      await lab.tap(await drawnMiddle(lab, button));
      await lab.step(5);
      if (talkNode() !== topic || !saysText().toLowerCase().includes(word)) problems.push('talk: wrong story for ' + question);
      if (topic === 'chess') replyNamed('Play Hollis', problems);
      problems.push(...layoutProblems(topic));
      moments.push(await lab.screen('talk-' + topic, [question]));
    }
    const take = replyNamed('I’ll find them all.', problems);
    if (take) await lab.tap(await drawnMiddle(lab, take));
    await lab.step(5);
    if (talkOpen()) problems.push('talk: the hunt tapped left the talk open');

    // --- talked to before his portrait is made, its first try failing: a spinner in the oval, then his face, and
    // never a drawing (from play: the card showed a cartoon of him where his picture came back empty) ---
    forgetPortrait('scholar');
    portraitPlant.failNext = 'scholar';
    await useByE(lab, him, problems);
    const oval = document.querySelector('#talk .tk-portrait')!;
    const spun = oval.classList.contains('waiting') && getComputedStyle(oval.querySelector('.tk-wait')!).display !== 'none';
    let came = 0, drawing = false;
    const giveUp = window.__labClock.realNow() + PORTRAIT_MS;
    for (; window.__labClock.realNow() < giveUp && !oval.classList.contains('pictured'); came++) {
      await lab.step(1);
      // (the browser's compile given its time, as `portraitWaited` gives it)
      await realWait(5);
      drawing ||= oval.classList.contains('drawn') || Boolean(oval.querySelector('svg'));
    }
    const failedOnce = portraitPlant.failNext === null;
    portraitPlant.failNext = null;
    const faced = oval.classList.contains('pictured');
    lines.push(`talked to before his portrait was made, its first try failing: ${spun ? 'a spinner' : 'no spinner'} in the oval, `
      + `${faced ? `his face after ${came} frames` : `no face in ${PORTRAIT_MS / 1000} s`}${drawing ? ', a drawing shown meanwhile' : ''}`);
    if (!failedOnce) problems.push('talk: the planted failure of his portrait was never tried');
    if (!spun) problems.push('talk: no spinner in the oval while his portrait was made');
    if (drawing) problems.push('talk: a drawing shown in the oval in place of his portrait');
    if (!faced) problems.push(`talk: his portrait never came after a failed try (${PORTRAIT_MS / 1000} s; ${portraitState()})`);
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(5);

    // --- the × in the card's corner: by the mouse, then by a finger (from play: a click on it closed nothing) ---
    for (const by of ['click', 'tap'] as const) {
      await useByE(lab, him, problems);
      const closed = await pressClose(lab, by, options.canary, moments);
      lines.push(closed.line);
      problems.push(...closed.problems);
      if (talkOpen()) await lab.step(1, () => ({ keys: ['escape'] }));
      await lab.step(5);
    }

    const compiled = G.renderer.info.programs!.length - programs;
    lines.push(`the game's renderer compiled ${compiled} programs over the talk`);
    if (compiled) problems.push(`talk: the game's renderer compiled ${compiled} programs over the talk (none may be)`);
    const cost = `the frame with the card up: ${open.mean.toFixed(1)} ms mean, ${open.worst.toFixed(1)} slowest; without it `
      + `${closed.mean.toFixed(1)} ms, ${closed.worst.toFixed(1)} (a game frame and a browser frame each, ${COST_FRAMES} of them)`;
    lines.push(cost);
    // (each of the folk's portraits looking into the camera: Brother Hollis's, then Odo's once his shop is built)
    const faces = [faceChecked('scholar', 'Brother Hollis')];
    enterRoom('merchant');
    await lab.until(() => G.arena.room === 'merchant', 600, "Odo's shop never opened");
    await odoVoice(lab, problems, lines, moments, options.canary);
    await lab.step(15);
    faces.push(faceChecked('odo', 'Odo'));
    const picked = await odoPicked(lab);
    lines.push(...picked.lines);
    problems.push(...picked.problems);
    hush('shop');
    leaveRoom();
    for (let i = 0; i < 60 && speechPose('odo').open < 0.1; i++) { await realWait(16); await lab.step(1); }
    if (speechPose('odo').open < 0.1) problems.push('Odo never said goodbye');
    enterRoom('tavern');
    await lab.until(() => G.arena.room === 'tavern', 600, 'the tavern never opened');
    await lab.step(15);
    faces.push(faceChecked('bertram', 'Bertram'));
    for (const f of faces) { lines.push(f.line); problems.push(...f.problems); }
    // (their pictures as the cards show them, side by side, each one's colour held to the others')
    const folkNames = [['scholar', 'Brother Hollis'], ['odo', 'Odo'], ['bertram', 'Bertram']] as const;
    const seen = await portraitsSeen(lab, folkNames, options.canary ? 'bertram' : null);
    lines.push(...seen.lines);
    moments.push(seen.moment);
    if (!options.canary) problems.push(...seen.problems);
    else {
      const caught = seen.problems.some((p) => p.startsWith('Bertram'));
      lines.push(`canary: Bertram's portrait burnt ${caught ? 'caught' : 'went unseen'}`);
      if (!caught) problems.push('canary: Bertram\'s burnt portrait went unseen');
    }
    if (options.canary) {
      for (const [id, name] of [['scholar', 'Brother Hollis'], ['odo', 'Odo'], ['bertram', 'Bertram']] as const) {
        const c = faceCanary(id, name);
        lines.push(c.line);
        problems.push(...c.problems);
      }
    }
    if (options.canary) {
      const caught = { late: problems.some((p) => p.includes('opened with nothing said')),
        silent: problems.some((p) => p.includes('did not move both')),
        leave: problems.some((p) => p.includes('(canary)') && p.includes('leaves the window')),
        close: problems.some((p) => p.includes('× clicked left the talk open')) };
      lines.push(`canary: nothing said as the card opens ${caught.late ? 'caught' : 'went unseen'}; the card off the window ${caught.leave ? 'caught' : 'went unseen'}; the ×'s old hit order ${caught.close ? 'caught' : 'went unseen'}`);
      const missed = [...(caught.late ? [] : ['talk: the canary\'s missing words went unseen']), ...(caught.leave ? [] : ['talk: the canary\'s card off the window went unseen']),
        ...(caught.close ? [] : ['talk: the canary\'s old hit order for the × went unseen']),
        ...(caught.silent ? [] : ['talk: the frozen jaw went unseen']),
        ...(problems.some(p => p.includes('Odo: silent face')) ? [] : ['talk: the silent merchant went unseen']),
        ...(problems.some(p => p.includes('missing rounded lips')) ? [] : ['talk: unrounded lips went unseen']),
        ...(!crossings ? ['talk: the beard raised over the nose went unseen'] : []),
        ...problems.filter((p) => p.startsWith('canary: '))];
      lines.push(`canary: frozen jaw ${caught.silent ? 'caught' : 'went unseen'}`);
      return { text: lines.join('\n'), problems: missed, moments };
    }
    return { text: lines.join('\n'), problems, moments };
  } finally {
    await unplant?.();
  }
}

