// tools/lab `talk`: the talks with the library's Brother Hollis and with
// Odo, as a player has them (src/ui/screens/talk,
// what they say in src/data/talk.ts). Walked into the library and up to his table, E opens Hollis's talk for a hero who
// has never fought: what he says is up as the card opens, with nothing to click or wait through, a nod to it, and his
// face turned up to the hero; there's nothing to pick, and Enter ends it. Past wave 10 it opens on his hunt's briefing
// and its marked reply, taken by a finger's tap. Odo's replies are then picked by the arrows and Enter, by the mouse
// and by a number's key. Every card and reply must lie within the window, each reply its own at its middle. And the
// frame's cost with the card up, against without it (the browser's own clock). `--canary` takes the words from the card
// as it opens, pushes the card off the window's foot and puts back the kit's old hit order, under which the card's ×,
// clicked and tapped (`talkClose.ts`), closed nothing: each must be found.
import { Vec3 } from './sceneApi.ts';
import { toGroup } from '../../../src/entities/models/head';
import { plantLayout } from './kitPlant';
import { boxOf, elementUnder, realWait, type Lab, type PagePoint, type Pictured, type Report } from './lab';
import { SCHOLAR_DESK } from '../../../src/data/houses/library';
import { G } from '../../../src/state';
import { cameraStaged } from '../../../src/core/renderer';
import { HOLD_TO_USE, holdShare, objectNear, villageObject } from '../../../src/game/village';
import type { VillageObject } from '../../../src/data/village';
import { scholarTalk } from '../../../src/world/houses/library';
import { clips, recording as hollisRecording, speak, speechPose, type HollisLine } from '../../../src/audio/hollis';
import { portraitIndex, portraitPoses, rest, type SpeechPose } from '../../../src/audio/hollis/poses';
import { audioContext } from '../../../src/core/audio';
import { loadPeople } from '../../../src/engine/people';
import { scholarPhoto, speakingPhoto } from '../../../src/ui/guide/portraits';
import { bertramLines, recording as bertramRecording } from '../../../src/audio/bertram/poses';
import { odoLines, recording } from '../../../src/audio/odo/poses';
import { shopStep } from '../../../src/audio/odo';
import { addressing, hush, speaking, type Recording } from '../../../src/audio/speech';
import { showMerchant } from '../../../src/ui/screens/merchant/merchant';
import { closeTalk, openTalk, talkNode, talkOpen, welcomePrompt } from '../../../src/ui/screens/talk/talk';
import { peekProfile } from '../../../src/loot/profile';
import { saveSlot } from '../../../src/loot/saveSlots';
import type { Scholar } from '../../../src/entities/models/scholar';
import type { Expression } from '../../../src/entities/models/person/worn';
import { toVillage } from './village';
import { DOOR_FRAMES, stand, useByE, viewAs } from './houses';
import { holdThroughDoor } from './housesDoor';
import { LOOKED, offHero, SEEN_FROM } from './scholar';
import { portraitWaited } from './uiTalk';
import { forgetPortrait, portraitPlant, portraitState } from '../../../src/ui/guide/portraits';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { faceCanary, faceChecked } from './folkFaces';
import { portraitsSeen } from './folkPortraitsSeen';
import { SourceLog } from './musicTap';
import { PartsSaid } from './progressSaid';
import { skipByHold } from './sceneHold';
import { pressClose } from './talkClose';
import { builtRoom } from './roomFrame';
import { checkCastleVoices, checkVoiceRooms } from './voiceRoom';

/** Speaker and view settings for inspecting conversations. */
export interface TalkOptions {
  canary: boolean;
  /** how voices ring in the rooms alone */
  rooms?: boolean;
}

/** the frames he's given to look up at the hero */
const LOOKING_UP = 60;
/** the frames timed for the frame's cost, with the card up and without it */
const COST_FRAMES = 120;
/** the longest his portrait may take to come after a failed try (ms, the browser's: a retry 1.5 s of the game's on,
 *  then his build and the browser's compile of it, which the lab's clock doesn't hurry) */
const PORTRAIT_MS = 30000;
/** the browser's time a line's recording may take to be fetched, decoded and heard, ms (a busy PC's took over 1 s) */
const SOUND_MS = 10_000;
/** the browser's time let by a frame while a line is spoken, ms */
const VOICE_FRAME_MS = 16;
/** the frames the talk's camera is given to fly to him, and back */
const FLOWN = 90;
/** how near where it's staged the camera must be then (m), and how near the hero it leaves him out of the picture */
const STAGED = 0.02;

/** The talk's camera there and the hero still, or what's wrong. */
async function framedProblems(lab: Lab, state: string): Promise<string[]> {
  await lab.step(FLOWN);
  const problems: string[] = [];
  const eye = G.talkEye;
  if (!eye || !cameraStaged()) problems.push(`talk (${state}): no camera staged on him`);
  else {
    const off = eye.distanceTo(G.camera.position);
    if (off > STAGED) problems.push(`talk (${state}): the camera is ${off.toFixed(2)} m off its place`);
  }
  if (!G.player.idle) problems.push(`talk (${state}): the hero can still be walked`);
  return problems;
}

/** The camera back on the hero and he himself again, or what's wrong. */
async function returnedProblems(lab: Lab, state: string): Promise<string[]> {
  await lab.step(FLOWN);
  const left = [cameraStaged() && 'the camera still staged', G.talkEye && 'he still looks for it',
    G.player.idle && 'the hero held still', !G.player.obj.visible && 'the hero unseen'].filter(Boolean);
  return left.length ? [`talk (${state}): ${left.join(', ')}`] : [];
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
const middle = (e: Element): PagePoint => {
  const r = boxOf(e);
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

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
  if (r.facing > LOOKED.at)
    problems.push(`talk: at "${r.node}" his face is ${r.facing.toFixed(0)}° off the hero (at most ${LOOKED.at})`);
  return problems;
}

/** A node's showing as a line of the report. */
const shownLine = (r: Shown): string =>
  `"${r.node}": ${r.lines} lines and ${r.replies} replies as it opened, ${r.nods} nod, his face ` +
  `${r.facing.toFixed(0)}° off the hero`;

/** The card and each reply within the window, and each reply the element at its middle. */
function layoutProblems(state: string): string[] {
  const problems: string[] = [];
  const within = (r: DOMRect) =>
    r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
  const at = (r: DOMRect) =>
    `${r.left.toFixed(0)},${r.top.toFixed(0)} to ${r.right.toFixed(0)},${r.bottom.toFixed(0)}`;
  const box = boxOf(card());
  if (!within(box)) problems.push(`talk (${state}): the card leaves the window: ${at(box)}`);
  for (const b of replyButtons()) {
    const r = boxOf(b);
    const name = b.querySelector('.tx')?.textContent ?? '';
    if (!within(r)) problems.push(`talk (${state}): the reply "${name}" leaves the window: ${at(r)}`);
    const { x, y } = middle(b);
    if (within(r) && elementUnder(x, y)?.closest('.tk-reply') !== b)
      problems.push(`talk (${state}): the reply "${name}" isn't the element at its middle`);
  }
  // (the numbers read 1, 2, 3... as the buttons are drawn, row by row: a card once read 1, 5, 6 over 2, 3, 4, and the
  // keys' focus, counted among the buttons as drawn, lit another than the one pressed)
  const drawn = numbersAsDrawn();
  if (drawn.some((key, i) => key !== String(i + 1)))
    problems.push(`talk (${state}): the replies are numbered ${drawn.join(', ')} as drawn, not in order`);
  return problems;
}

/** The replies offered, as the report names them (asked ones marked). */
const offered = (): string =>
  replyButtons()
    .map(
      b =>
        `${b.querySelector('.k')?.textContent}. ${b.querySelector('.tx')?.textContent}` +
        `${b.classList.contains('asked') ? ' (asked)' : ''}`
    )
    .join(' | ');

/** The reply whose text is `text`, or a problem. */
function replyNamed(text: string, problems: string[]): HTMLButtonElement | null {
  const b =
    replyButtons().find(r => (r.querySelector('.nm') ?? r.querySelector('.tx'))?.textContent === text) ?? null;
  if (!b) problems.push(`talk: no reply "${text}" offered at "${talkNode()}" (${offered()})`);
  return b;
}

/** Where his face is pictured from close (world): over his table's chair, at a seated man's eye. */
function faceOf(): Vec3 {
  const { x, z, turn } = SCHOLAR_DESK;
  return new Vec3(x + Math.sin(turn) * 0.08, 1.2, z + Math.cos(turn) * 0.08);
}

/** one of the villagers' faces (`Expression` in entities/models/person/worn.ts): how far his mouth is open at least as
 *  he speaks and at most once he has stopped, and the frames it's given to
 * fall shut; which of its moves his brows and his
 *  rounded lips are, how much higher his brows go on a word he leans on, and how round his lips are in an "oo"; and the
 *  frames his face is given to settle in what it's told */
const FACE = { speaks: 0.05, shut: 0.05, falls: 20, browsUp: 4, rounds: 8, raised: 0.15, round: 0.25, settles: 30 };
interface Faced { worn: { face: Expression; frame(dt: number): void }; say(pose: SpeechPose): void }
const speaks = ({ worn }: Faced): boolean => worn.face.open > FACE.speaks;

/** Whether his mouth falls shut within the frames it's given. */
async function falls(lab: Lab, { worn }: Faced): Promise<boolean> {
  for (let frame = 0; frame < FACE.falls && worn.face.open > FACE.shut; frame++) await lab.step(1);
  return worn.face.open <= FACE.shut;
}

/** His face once it has settled in `pose`, told to him alone. */
function settled(him: Faced, pose: SpeechPose): Expression {
  him.say(pose);
  for (let frame = 0; frame < FACE.settles; frame++) him.worn.frame(1 / 60);
  return { ...him.worn.face, moves: him.worn.face.moves.slice() };
}

/** A line's pose is made of numbers alone, its mouth's seven among them. */
const finite = ({ mouth = new Float32Array(), ...told }: SpeechPose): boolean =>
  Object.values(told).every(Number.isFinite) && mouth.every(Number.isFinite);

/** Decode the shipped takes. Check lip contact, rounding and expression against the actual sample clock. */
async function checkSpeech(s: Scholar, lines: string[], problems: string[], canary: boolean): Promise<void> {
  const ctx = audioContext();
  if (!ctx) throw new Error('talk: no audio context');
  await loadPeople();
  const poses = new Set<number>();
  let checked = 0;
  for (const line of Object.keys(clips) as HollisLine[]) {
    const buffer = await ctx.decodeAudioData(await (await fetch(clips[line])).arrayBuffer());
    const { pose } = hollisRecording(line).said;
    let peak = 0, expression = 0;
    for (let i = 0; i < buffer.duration * 100; i++) {
      const p = pose(i / 100);
      if (!finite(p)) throw new Error('talk: invalid pose on ' + line);
      peak = Math.max(peak, p.open);
      expression = Math.max(expression, Math.abs(p.brow));
      poses.add(portraitIndex(p));
    }
    if (peak < 0.35 || expression < 0.25 || pose(buffer.duration + 0.1).open > 0.02)
      problems.push('talk: missing articulation on ' + line);
    if (line === 'mate' && (pose(0.27).open < 0.45 || pose(0.43).open || pose(0.54).open < 0.3)) {
      problems.push('talk: lips do not meet between the two vowels of checkmate');
    }
    // (a breath drawn before his next words parts his lips a little)
    if (line === 'none' && pose(1.4).open > 0.1) problems.push('talk: speaking during a pause');
    if (line === 'self' && (pose(0.8).open < 0.2 || pose(11.42).open < 0.2 || pose(12.19).smile < 0.5)) {
      problems.push('talk: missing chuckles or smile in the library cart story');
    }
    if (line === 'brilliant') {
      // ("good move": his voice leans on "good", and his brows with it)
      const good = settled(s, canary ? { ...pose(2.45), brow: 0, accent: 0 } : pose(2.45)).moves[FACE.browsUp];
      const move = settled(s, canary ? { ...pose(2.8), mouth: new Float32Array(7) } : pose(2.8)).moves[FACE.rounds];
      const plain = settled(s, rest).moves[FACE.browsUp];
      lines.push(
        `Hollis's face: brows up ${good.toFixed(2)} on "good" (${plain.toFixed(2)} silent), lips ${
          move.toFixed(2)
        } round on "move"`
      );
      if (good < plain + FACE.raised) problems.push('talk: missing raised brows on good');
      if (move < FACE.round) problems.push('talk: missing rounded lips on move');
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

/** the best wave that offers Hollis's Trials (data/trials.ts' `TRIALS_WAVE`) */
const TRIALS_SEEN = 15;
/** the reply the mouse is moved over, as numbered on the card */
const HOVERED = '5';

/** The reply buttons as drawn, each by its number: the banners across the room, then the rest row by row. */
function numbersAsDrawn(): string[] {
  const drawn = (buttons: HTMLButtonElement[], across: boolean): string[] =>
    buttons
      .map(b => ({ key: b.querySelector('.k')?.textContent ?? '', at: boxOf(b) }))
      .sort((a, b) => (across ? 0 : Math.round(a.at.top) - Math.round(b.at.top)) || a.at.left - b.at.left)
      .map(each => each.key);
  const replies = replyButtons(),
    offers = replies.filter(b => !b.classList.contains('chat'));
  return [
    ...drawn(offers, innerWidth > innerHeight),
    ...drawn(
      replies.filter(b => b.classList.contains('chat')),
      false
    ),
  ];
}

/** The number of the reply the card shows lit (its keys' focus, as a hover shows it), or none. */
const litNumber = (): string =>
  document.querySelector('#talk .tk-reply.focus .k')?.textContent ?? 'none';

/** Hollis's card past wave 15: the Trials' replies offered, every number in order as drawn, and the mouse over the
 *  reply numbered `HOVERED` lighting that one; pictured, then put away. */
async function hollisTrials(
  lab: Lab,
  him: VillageObject,
  problems: string[]
): Promise<{ lines: string[]; moment: Pictured }> {
  const lines: string[] = [];
  nodded = scholarTalk.lines;
  await useByE(lab, him, problems);
  await lab.step(10);
  const drawn = numbersAsDrawn();
  lines.push(`past wave ${TRIALS_SEEN}: offered ${offered()}`, `  numbered as drawn: ${drawn.join(', ')}`);
  problems.push(...layoutProblems('the Trials offered'));
  if (!replyButtons().some((b) => b.querySelector('.tx')?.textContent === 'The ruins behind the hall?')) {
    problems.push('talk: past wave 15 Hollis offered no way into the Trials');
  }
  const hovered = replyButtons().find((b) => b.querySelector('.k')?.textContent === HOVERED);
  if (!hovered) problems.push(`talk: no reply numbered ${HOVERED} on Hollis's card (${offered()})`);
  else {
    await lab.mouseTo(await drawnMiddle(lab, hovered));
    await lab.step(3);
    const lit = litNumber();
    lines.push(`  the mouse over reply ${HOVERED}: reply ${lit} lit`);
    if (lit !== HOVERED) problems.push(`talk: the mouse over reply ${HOVERED} lit reply ${lit}`);
  }
  const moment = await lab.screen('talk-hollis-trials', [
    `past wave ${TRIALS_SEEN}: the Trials' replies, the mouse over ${HOVERED}`,
  ]);
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(5);
  return { lines, moment };
}

async function checkRecordings<T extends string>(lab: Lab, who: 'odo' | 'bertram', ids: readonly T[],
  get: (line: T) => Recording, problems: string[], moments: Pictured[]): Promise<number> {
  const ctx = audioContext()!;
  const poses = new Set<number>();
  const urls = new Set<string>();
  for (const id of ids) {
    const clip = get(id);
    urls.add(clip.url);
    const buffer = await ctx.decodeAudioData(await (await fetch(clip.url)).arrayBuffer());
    const read = clip.said.pose;
    let peak = 0, expression = 0;
    for (let i = 0; i < buffer.duration * 100; i++) {
      const pose = read(i / 100);
      if (!finite(pose)) throw new Error(who + ': invalid pose on ' + id);
      peak = Math.max(peak, pose.open);
      expression = Math.max(expression, Math.abs(pose.brow));
      poses.add(portraitIndex(pose));
    }
    if (peak < 0.35 || expression < 0.25 || read(buffer.duration + 0.1).open > 0.02)
      problems.push(who + ': missing articulation on ' + id);
  }
  if (urls.size !== ids.length || ids.length <= 40 || poses.size !== portraitPoses.length)
    problems.push(who + ': missing lines or expressions');
  await portraitWaited(lab, who);
  const tiles = portraitPoses.flatMap((_, i) => {
    const pic = speakingPhoto(who, i);
    return pic ? [{ view: String(i), png: pic.toDataURL(), width: pic.width, height: pic.height }] : [];
  });
  if (new Set(tiles.map(t => t.png)).size !== portraitPoses.length)
    problems.push(who + ': duplicate or missing lip shapes');
  moments.push({ label: 'talk-' + who + '-syllables', tiles, notes: [who + ' at rest and speaking'] });
  return poses.size;
}

/**
 * Frames stepped until `done`, `most` at most, for a line of `who`'s to be heard and seen on him. A line begun and not
 * heard yet is waited for first in the browser's own time, no frame
 * stepped: its recording is still fetched and decoded,
 * which on a busy PC took longer than all the frames given (Odo read as silent with nothing wrong).
 */
async function untilSpoken(lab: Lab, who: 'odo' | 'bertram', most: number, done: () => boolean): Promise<void> {
  const giveUp = window.__labClock.realNow() + SOUND_MS;
  for (let i = 0; !done() && i < most; i++) {
    while (speaking() && !addressing(who) && window.__labClock.realNow() < giveUp) await realWait(VOICE_FRAME_MS);
    await realWait(VOICE_FRAME_MS);
    await lab.step(1);
  }
}

/** Three chapters per topic. Return between chapters so reopening the card cannot reset the tale. */
async function bertramVoice(lab: Lab, problems: string[], lines: string[], moments: Pictured[]): Promise<void> {
  const poses = await checkRecordings(lab, 'bertram', bertramLines, bertramRecording, problems, moments);
  const keeper = builtRoom('tavern').keeper?.()!;
  const moving = () => speaks(keeper) && speechPose('bertram').open > 0;
  const greetings = new Set<string>(), replies = new Set<string>();
  const chapters = [
    ['Your first shift?', 'The Ember & Oak', 'Any advice?'],
    ['Your father?', 'And the fire?', 'Another tip?'],
    ['Heard it since?', 'What did it cost?', 'One last tip?'],
  ];
  for (const prompts of [...chapters, []]) {
    openTalk('keeper');
    // (his first visit's filmed welcome skipped as a player skips it: `keeperwelcome` checks the film)
    if (welcomePrompt()) await skipByHold(lab, welcomePrompt, false, problems);
    greetings.add(saysText());
    if (greetings.size === 1) {
      const shown = new Set<number>();
      await untilSpoken(lab, 'bertram', 100, () => {
        if (moving()) shown.add(portraitIndex(speechPose('bertram')));
        return shown.size >= 2;
      });
      if (shown.size < 2) problems.push('Bertram did not speak in the tavern');
    }
    for (const prompt of prompts) {
      replyNamed(prompt, problems)?.click();
      replies.add(saysText());
    }
    if (prompts.length) {
      replyNamed('Chess', problems)?.click();
      replies.add(saysText());
    }
    closeTalk();
    await lab.step(1);
    if (speechPose('bertram') !== rest || !(await falls(lab, keeper)))
      problems.push('Bertram kept talking after closing');
  }
  openTalk('keeper');
  replyButtons()[0].click();
  await untilSpoken(lab, 'bertram', 70, () => !!moving());
  if (talkOpen() || !moving()) problems.push('Bertram did not answer the drink order after the card closed');
  leaveRoom();
  if (speaking() || speechPose('bertram') !== rest) problems.push('Bertram kept answering the order outside');
  await lab.step(1);
  if (greetings.size !== 4 || replies.size !== 12)
    problems.push('Bertram repeated a greeting, story or invitation');
  lines.push(
    `Bertram: ${bertramLines.length} clips, ${poses} poses, ${greetings.size} greetings and ${
      replies.size
    } different replies`
  );
}

/** The first greeting is automatic. Check the actual shop rig and a reply after his hands are free,
 *  plus every recording (including the chess reactions) against its own decoded audio clock. */
async function odoVoice(
  lab: Lab,
  problems: string[],
  lines: string[],
  moments: Pictured[],
  canary: boolean
): Promise<void> {
  const o = builtRoom('merchant').odo?.()!;
  const moving = () => speaks(o) && speechPose('scholar') === rest;
  await untilSpoken(lab, 'odo', 50, () => !!moving());
  if (!moving() || talkOpen()) problems.push('Odo did not greet the hero before being addressed');
  hush('shop');
  if (!await falls(lab, o)) problems.push('Odo did not settle after his greeting');
  // Advance only the idle timer. The real audio clock still drives the mouth.
  shopStep(35, false, false, false);
  // The audio clock can advance past a vowel onset just after the last rendered frame.
  const chatting = () => moving() && speechPose('odo').open >= 0.1;
  let seen = false;
  await untilSpoken(lab, 'odo', 60, () => (seen = !!chatting()));
  if (!seen) problems.push('Odo never spoke while working in the shop');
  hush('shop');
  const poses = await checkRecordings(lab, 'odo', odoLines, recording, problems, moments);
  const counter = villageObject('shopCounter')!;
  await stand(lab, counter.stand, Math.PI);
  o.life.holdWaiting = 'rest';
  await lab.until(() => o.life.serving && o.life.doing.onCounter, 1250, 'Odo never reached the counter');
  await lab.step(135);
  await useByE(lab, counter, problems);
  await lab.step(3);
  replyNamed('Yourself', problems)?.click();
  const shown = new Set<number>();
  let lifted = false;
  await untilSpoken(lab, 'odo', 115, () => {
    if (moving() && !canary) shown.add(portraitIndex(speechPose('odo')));
    const d = o.life.doing;
    if (d.R.w > 0.15 && d.R.at.y > 1.19 && !o.life.things.some(t => t.held)) lifted = true;
    return shown.size >= 3 && lifted;
  });
  o.life.holdWaiting = null;
  if (shown.size < 2 || !lifted) problems.push('Odo: silent face or missing gesture at the counter');
  lines.push(`Odo: ${odoLines.length} clips, ${poses} poses, ${shown.size} live poses, gestured ${lifted}`);
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(5);
  if (speechPose('odo') !== rest || !await falls(lab, o)) problems.push('Odo kept talking after Escape');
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
    const want =
      way === 'mouse'
        ? { reply: 'Swap gear', screen: 'merchant' }
        : { reply: 'Today’s curios', screen: 'decor-buy' };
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
      await untilSpoken(lab, 'odo', 60, () => speechPose('odo').open >= 0.1);
      if (speechPose('odo').open < 0.1) problems.push('Odo was silent while browsing ' + want.reply);
    }
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(10);
  }
  return { lines, problems };
}

/** Odo's trade opened before his portrait is made, its first try failing:
 * a spinner in its oval, then his face, and never
 *  a drawing (from play: a card showed a cartoon of him where his picture came back empty). */
async function latePortrait(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  forgetPortrait('odo');
  portraitPlant.failNext = 'odo';
  showMerchant(true);
  const oval = document.querySelector('#merchant .mc-face')!;
  const spun = oval.classList.contains('waiting');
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
  lines.push(
    `Odo's trade opened before his portrait was made, its first try failing: ${spun ? 'a spinner' : 'no spinner'}, ` +
      `${faced ? `his face after ${came} frames` : `no face in ${PORTRAIT_MS / 1000} s`}`
  );
  if (!failedOnce) problems.push('talk: the planted failure of his portrait was never tried');
  if (!spun) problems.push('talk: no spinner in the oval while his portrait was made');
  if (drawing) problems.push('talk: a drawing shown in the oval in place of his portrait');
  if (!faced)
    problems.push(`talk: his portrait never came after a failed try (${PORTRAIT_MS / 1000} s; ${portraitState()})`);
  showMerchant(false);
  await lab.step(5);
}

/** A first visit with both short takes still loading halfway through the hold. */
async function lateDoorAudio(lab: Lab, problems: string[], lines: string[]): Promise<void> {
  const fetch = window.fetch;
  const pending = new Set<string>();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  window.fetch = async (url, init) => {
    if (String(url) === clips.hold1 || String(url) === clips.hold2) {
      pending.add(String(url));
      await gate;
    }
    return fetch(url, init);
  };
  try {
    enterRoom('library');
    await lab.until(() => G.arena.room === 'library', 600, 'the library never opened on the slow visit');
    const door = villageObject('libraryOut')!;
    await stand(lab, [door.at[0], door.at[1] - 1.2], 0);
    if (pending.size !== 2) problems.push('library: missing short line preload');
    await lab.step(28, () => ({ keys: ['e'] }));
    if (!speaking() || holdShare() < 0.5) problems.push('library: never reached a hold with pending audio');
    release();
    // (the takes fetched and decoded in the browser's own time, the hold standing still meanwhile)
    let sounded = false;
    const giveUp = window.__labClock.realNow() + SOUND_MS;
    while (speaking() && window.__labClock.realNow() < giveUp) {
      await realWait(10);
      sounded ||= speechPose().open > 0;
    }
    if (sounded || speaking()) problems.push('library: a late line started without time to finish');
    lines.push('library: delayed both short clips until halfway through the hold');
    await lab.until(() => !G.arena.room, 35, 'the slow visit blocked the door', () => ({ keys: ['e'] }));
    await lab.step(1);
  } finally {
    release();
    window.fetch = fetch;
  }
}

/** Count actual farewell requests so a greeting, order or browsing line cannot pass for one. */
async function checkExit(lab: Lab, room: 'merchant' | 'library' | 'tavern', problems: string[],
  lines: string[], canary: boolean): Promise<void> {
  const door = villageObject(room + 'Out')!;
  const who = room === 'merchant' ? 'odo' : room === 'library' ? 'scholar' : 'bertram';
  const goodbye = new Set(room === 'merchant'
    ? odoLines.filter(id => id.startsWith('leave')).map(id => recording(id).url)
    : room === 'library'
      ? [clips.leave1, clips.leave2, clips.leave3]
      : [bertramRecording('leave1').url, bertramRecording('leave2').url, bertramRecording('leave3').url]);
  if (goodbye.size !== 3) problems.push(room + ': expected three distinct farewell recordings');
  const short = await Promise.all((['hold1', 'hold2'] as const).map(async id => {
    const url = room === 'merchant' ? recording(id).url : room === 'library' ? clips[id] : bertramRecording(id).url;
    const buffer = await audioContext()!.decodeAudioData(await (await window.fetch(url)).arrayBuffer());
    if (buffer.duration > HOLD_TO_USE - 0.15) problems.push(room + ': short goodbye too long on ' + id);
    return buffer.getChannelData(0);
  }));
  const requests: string[] = [];
  const fetch = window.fetch;
  window.fetch = (url, init) => {
    if (goodbye.has(String(url))) requests.push(String(url));
    return fetch(url, init);
  };
  const hold = () => ({ keys: ['e'] });
  try {
    for (let i = 0; i < goodbye.size; i++) {
      await stand(lab, door.stand, 0);
      if (objectNear() !== door || holdShare() || requests.length !== i + 1) {
        problems.push(room + ': missed the approach without E');
      }
      await lab.step(6, hold);
      if (!holdShare() || requests.length !== i + 1) problems.push(room + ': holding E restarted the goodbye');
      await stand(lab, [door.at[0], door.at[1] - 2], 0);
      if (objectNear() === door || holdShare()) problems.push(room + ': never walked away from the door');
      hush('farewell');
    }
    const unique = new Set(requests).size;
    if (unique !== goodbye.size) problems.push(room + ': repeated a goodbye before hearing each one');

    // Short lines are already buffered. Match the actual WebAudio starts to the two decoded takes.
    const played = new Set<number>();
    for (let i = 0; i < 2; i++) {
      await stand(lab, [door.at[0], door.at[1] - 1.2], 0);
      if (objectNear() !== door || speaking() || holdShare()) problems.push(room + ': early goodbye');
      const log = new SourceLog();
      try {
        if (canary) log.fault = () => 0.1;
        // Playback advances on the device clock. Under load it can lag the wall clock, leaving
        // a full take unfinished at the next simulated hold. Keep the same 50 frames and deadline.
        const ctx = audioContext()!, start = ctx.currentTime;
        const timeout = window.__labClock.realNow() + 1800;
        let voiced = false;
        for (let frame = 1; frame <= 50; frame++) {
          await lab.step(1, hold);
          voiced ||= speechPose(who).open > 0.1;
          const until = start + frame / 60;
          // (the browser let go every frame, one already behind the sound too: run on with no break on a loaded PC,
          // the line's start waited for the frames after it and its end was never heard)
          do await realWait(Math.max(1, 1000 * (until - ctx.currentTime)));
          while (ctx.currentTime < until && window.__labClock.realNow() < timeout);
        }
        if (G.arena.room !== room || holdShare() < 0.9 || !voiced || speaking()) {
          problems.push(room + ': short goodbye did not play and finish before exit after ' +
            (ctx.currentTime - start).toFixed(3) + ' s of audio, voiced ' + voiced + ', speaking ' + speaking());
        }
        const ids = log.starts.flatMap(({ buffer, offset }) => {
          if (!buffer) return [];
          const data = buffer.getChannelData(0);
          return short.flatMap((pcm, index) =>
            data.length === pcm.length && data.every((value, j) => value === pcm[j]) ? [{ index, offset }] : []);
        });
        const full = ids.length === 1 && ids[0].offset === 0;
        if (canary && (ids.length !== 1 || full)) problems.push('canary: missed a clipped hold in ' + room);
        if (!canary && !full) problems.push(room + ': expected one full short goodbye per hold');
        if (full) played.add(ids[0].index);
      } finally {
        log.remove();
      }
      if (!i) await stand(lab, [door.at[0], door.at[1] - 2], 0);
      else await lab.until(() => !G.arena.room, 10, 'E never took the hero out of the ' + room, hold);
    }
    if (!canary && played.size !== 2) problems.push(room + ': missing a short goodbye');
    if (speaking() || speechPose(who) !== rest) problems.push(room + ': still speaking outside');
    await lab.step(1);
    if (canary) await window.fetch([...goodbye][0]);
    const late = requests.length > goodbye.size;
    if (canary && !late) problems.push('canary: extra goodbye outside ' + room + ' went unseen');
    if (!canary && late) problems.push(room + ': extra walk-up goodbye during a hold or outside');
    const voice = speaking() ? 'on' : 'off';
    lines.push(`${room}: ${unique} walk-up and ${played.size} complete hold lines, voice ${voice} outside`);
  } finally {
    window.fetch = fetch;
  }
}

/** `lab talk`. */
export async function talk(lab: Lab, options: TalkOptions): Promise<Report> {
  await toVillage(lab);
  const room = builtRoom('library');
  if (!room) return { text: 'no library: the lobby is not the village', problems: ['no rooms built'] };
  lab.drawing = true;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  let unplant: (() => Promise<void>) | null = null;
  const parts = new PartsSaid();
  try {
    parts.begin('how voices ring in the rooms');
    await checkVoiceRooms(lines, problems, options.canary);
    await checkCastleVoices(lines, problems, options.canary);
    if (options.rooms) return { text: lines.join('\n'), problems };
    parts.begin('into the library');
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
    parts.begin('his portrait');
    // (his portrait made behind the lobby, as it is long before a player reaches him)
    const waited = await portraitWaited(lab);
    const programs = G.renderer.info.programs!.length;
    const closed = await frameCost(lab);

    // --- a first meeting ---
    parts.begin('a first meeting');
    nodded = scholarTalk.lines;
    await useByE(lab, him, problems);
    if (!talkOpen())
      return {
        text: 'E at his table opened no talk',
        problems: [...problems, 'talk: E at his table opened no talk'],
      };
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
    // Audio runs on the device clock, even when the page's fixed clock is stepped quickly.
    const poses = new Set<number>();
    let peak = 0;
    const say = s.say;
    try {
      if (options.canary) {
        say(rest);
        s.say = () => {};
      }
      for (let i = 0; i < 75 && (peak < 0.65 || poses.size < 3); i++) {
        await lab.step(1);
        if (speaks(s)) {
          peak = Math.max(peak, s.worn.face.open);
          poses.add(portraitIndex(speechPose()));
        }
        await realWait(16);
      }
    } finally {
      s.say = say;
    }
    lines.push(
      `Hollis speaking: his mouth ${peak.toFixed(2)} open at most, ${poses.size} poses of it, audio ` +
      `${audioContext()?.state}`
    );
    if (peak < 0.45 || poses.size < 2) problems.push('talk: his first line did not move his mouth');
    const views = ['rest', 's', 'eh', 'ah', 'oo', 'ee', 'oh', 'serious'];
    const tiles = portraitPoses.flatMap((_, i) => {
      const pic = scholarPhoto(i);
      return pic ? [{ view: views[i], png: pic.toDataURL(), width: pic.width, height: pic.height }] : [];
    });
    if (tiles.length !== portraitPoses.length || new Set(tiles.map(t => t.png)).size !== tiles.length)
      problems.push('talk: missing or identical mouth poses');
    if (tiles.length) moments.push({ label: 'talk-syllables', tiles, notes: ['Hollis at rest and speaking'] });
    lines.push(`his portrait: made ${waited} frames after he was stood by`);
    if (options.canary) unplant = await plantLayout(lab, card(), { down: innerHeight });
    const open = await frameCost(lab);
    moments.push(await lab.screen('talk-first-meeting', ['a first meeting: his line, up with the card']));
    moments.push(
      lab.picture('talk-hollis-looks-up', ['back', 'right'], ['talked to: looked up from his book at the hero'], {
        at: faceOf(),
        distance: 0.9,
      })
    );
    const nose = s.head.localToWorld(toGroup(0, 78, 96));
    const facing = G.player.facing;
    try {
      const ahead = new Vec3(0, 0, 1).transformDirection(s.head.matrixWorld);
      G.player.facing = Math.atan2(ahead.x, ahead.z);
      for (const i of [0, 3, 4, 5, 7]) {
        settled(s, portraitPoses[i]);
        moments.push(lab.picture('talk-nose-' + views[i], ['front', 'right', 'left'],
          ['Hollis under the spectacles'], { at: nose, distance: 0.44 }));
      }
    } finally {
      G.player.facing = facing;
      s.say(speechPose());
    }
    if (options.canary) {
      problems.push(...layoutProblems('canary'));
      await unplant?.();
      unplant = null;
    }

    // --- the camera flown to him, W walking no one ---
    problems.push(...await framedProblems(lab, 'first meeting'));
    const stoodAt = G.player.pos.clone();
    await lab.step(30, () => ({ keys: ['w'] }));
    const walked = stoodAt.distanceTo(G.player.pos);
    lines.push(`the camera on him, W held walked the hero ${walked.toFixed(2)} m`);
    if (walked > STAGED) problems.push(`talk: W walked the hero ${walked.toFixed(2)} m with a talk up`);

    // --- Escape ends the talk; 4 s on he's back at his book ---
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(5);
    if (talkOpen()) problems.push('talk: Escape left the talk open');
    problems.push(...await returnedProblems(lab, 'left by Escape'));
    if (scholarTalk.talking) problems.push('talk: the talk ended left him talked to');
    if (speechPose() !== rest || !await falls(lab, s)) problems.push('talk: Hollis kept speaking after Escape');
    parts.begin('his recordings');
    await checkSpeech(s, lines, problems, options.canary);
    await lab.step(240);
    const away = offHero(s);
    moments.push(
      lab.picture('talk-hollis-reads-again', ['back', 'right'], ['4 s after: back at his book'], {
        at: faceOf(),
        distance: 0.9,
      })
    );
    lines.push(`left by Escape: closed, and 4 s on his face ${away.toFixed(0)}° off the hero (back to his book)`);
    if (away < LOOKED.away) problems.push(`talk: 4 s after he still looked at the hero (${away.toFixed(0)}°)`);

    // --- remembered: read back from storage ---
    const kept = peekProfile(G.profile.classId, saveSlot())?.talk?.scholar;
    lines.push(`kept in the profile: ${kept ? `${kept.visits} visit, heard ${kept.heard.join(', ')}` : 'nothing'}`);
    if (!kept || kept.visits !== 1) problems.push(`talk: the profile kept ${kept?.visits ?? 'no'} visits, not 1`);

    // --- past wave 10: straight onto the briefing, its reply tapped ---
    parts.begin('his briefing');
    Object.assign(G.profile.records, { runs: 3, bestWave: 12, banked: 1 });
    nodded = scholarTalk.lines;
    await useByE(lab, him, problems);
    if (talkNode() !== 'quest') problems.push(`talk: past wave 10 began at "${talkNode()}", not "quest"`);
    const brief = await shownAtOnce(lab, s);
    lines.push(`past wave 10: ${shownLine(brief)}`, `  says: ${saysText()}`, `  offered: ${offered()}`);
    problems.push(...shownProblems(brief), ...layoutProblems('the briefing'));
    moments.push(await lab.screen('talk-briefing', ['past wave 10: the briefing and its reply, no click between']));
    // Return to the hub between stories, including the chess invitation.
    const stories = [
      ['The challenges', 'challenges', 'pebble'],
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
      if (talkNode() !== topic || !saysText().toLowerCase().includes(word))
        problems.push('talk: wrong story for ' + question);
      if (topic === 'chess') replyNamed('Play Hollis', problems);
      problems.push(...layoutProblems(topic));
      moments.push(await lab.screen('talk-' + topic, [question]));
      const more = replyNamed('Something else…', problems);
      if (more) await lab.tap(await drawnMiddle(lab, more));
      await lab.step(5);
    }
    // (the hunt's thread asked into first: his talk is one conversation, round 25)
    const work = replyNamed('What kind of work?', problems);
    if (work) await lab.tap(await drawnMiddle(lab, work));
    await lab.step(5);
    const take = replyNamed('I’ll find them all.', problems);
    if (take) await lab.tap(await drawnMiddle(lab, take));
    await lab.step(5);
    if (talkOpen()) problems.push('talk: the hunt tapped left the talk open');

    // --- past wave 15: the Trials' replies with the hunt's and the chat's, numbered as drawn, and the mouse over the
    // fifth lighting the fifth (Kenneth, in a preview: his card drew 1, 5,
    // 6 over 2, 3, 4, and a hover on 5 lit another)
    Object.assign(G.profile.records, { bestWave: TRIALS_SEEN });
    const trials = await hollisTrials(lab, him, problems);
    lines.push(...trials.lines);
    moments.push(trials.moment);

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
    if (compiled)
      problems.push(`talk: the game's renderer compiled ${compiled} programs over the talk (none may be)`);
    const cost =
      `the frame with the card up: ${open.mean.toFixed(1)} ms mean, ${open.worst.toFixed(1)} slowest; without it ` +
      `${closed.mean.toFixed(1)} ms, ${closed.worst.toFixed(1)} (a game frame and a browser frame each, ` +
      `${COST_FRAMES} of them)`;
    lines.push(cost);
    parts.begin('leaving the library');
    // (each of the folk's portraits looking into the camera: Brother Hollis's, then Odo's once his shop is built)
    const faces = [await faceChecked('scholar', 'Brother Hollis')];
    speak('chess', 'mate', 'again');
    if (!speaking()) problems.push('Hollis never queued his chess lines');
    leaveRoom();
    if (speaking()) problems.push('Hollis kept a pending line outside the library');
    enterRoom('library');
    await lab.until(() => G.arena.room === 'library', 600, 'the library never reopened');
    await checkExit(lab, 'library', problems, lines, options.canary);
    parts.begin('a door reached before its sound');
    if (!options.canary) await lateDoorAudio(lab, problems, lines);
    enterRoom('merchant');
    await lab.until(() => G.arena.room === 'merchant', 600, "Odo's shop never opened");
    parts.begin('Odo speaking');
    await odoVoice(lab, problems, lines, moments, options.canary);
    await lab.step(15);
    faces.push(await faceChecked('odo', 'Odo'));
    parts.begin('Odo\'s replies picked');
    const picked = await odoPicked(lab);
    lines.push(...picked.lines);
    problems.push(...picked.problems);
    parts.begin('his portrait after a failed try');
    await latePortrait(lab, lines, problems);
    await checkExit(lab, 'merchant', problems, lines, options.canary);
    enterRoom('tavern');
    await lab.until(() => G.arena.room === 'tavern', 600, 'the tavern never opened');
    await lab.step(15);
    parts.begin('Bertram speaking');
    await bertramVoice(lab, problems, lines, moments);
    faces.push(await faceChecked('bertram', 'Bertram'));
    enterRoom('tavern');
    await lab.until(() => G.arena.room === 'tavern', 600, 'the tavern never reopened');
    await checkExit(lab, 'tavern', problems, lines, options.canary);
    for (const f of faces) {
      lines.push(f.line);
      problems.push(...f.problems);
    }
    parts.begin('their pictures side by side');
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
        const c = await faceCanary(id, name);
        lines.push(c.line);
        problems.push(...c.problems);
      }
    }
    if (options.canary) {
      const caught = {
        late: problems.some(p => p.includes('opened with nothing said')),
        silent: problems.some(p => p.includes('did not move his mouth')),
        leave: problems.some(p => p.includes('(canary)') && p.includes('leaves the window')),
        close: problems.some(p => p.includes('× clicked left the talk open')),
      };
      lines.push(
        `canary: nothing said as the card opens ${caught.late ? 'caught' : 'went unseen'}; the card off the window ` +
        `${caught.leave ? 'caught' : 'went unseen'}; the ×'s old hit order ${caught.close ? 'caught' : 'went unseen'}`
      );
      const missed = [
        ...(caught.late ? [] : ["talk: the canary's missing words went unseen"]),
        ...(caught.leave ? [] : ["talk: the canary's card off the window went unseen"]),
        ...(caught.close ? [] : ["talk: the canary's old hit order for the × went unseen"]),
        ...(caught.silent ? [] : ['talk: the frozen jaw went unseen']),
        ...(problems.some(p => p.includes('Odo: silent face')) ? [] : ['talk: the silent merchant went unseen']),
        ...(problems.some(p => p.includes('missing rounded lips')) ? [] : ['talk: unrounded lips went unseen']),
        ...(problems.some(p => p.includes('missing raised brows')) ? [] : ['talk: brows held still went unseen']),
        ...problems.filter((p) => p.startsWith('canary: '))];
      lines.push(`canary: frozen jaw ${caught.silent ? 'caught' : 'went unseen'}`);
      return { text: lines.join('\n'), problems: missed, moments };
    }
    return { text: lines.join('\n'), problems, moments };
  } finally {
    await unplant?.();
  }
}
