// The talk stage's page (tools/talk): the engine, the room of the one talked to with him in it, and the talk's screen
// over it, nothing else of the game, so a look of it is seen in seconds, not after the game's boot of minutes. The room
// is staged as the lab's headless host stages it (tools/lab/headless/stage.mjs), the camera flown by the talk's own
// code (`game/talkCam.ts`), what he says the game's (`data/talk.ts`), for a hero as `scenes.ts` has him.
// (first: it and the labels' layer import each other, and only this way round is either made in time)
import '../../src/ui/overlay/glyphs';
import { TALK_SHOTS } from '../../src/data/talkShots';
import { HemisphereLight, Mesh, Ray, Vec2, Vec3, World, type Node } from '../../src/engine/api/index.ts';
import { particles } from '../../src/fx/particles';
import { updateLights } from '../../src/fx/lights';
import { useQuality } from '../../src/core/quality';
import { frameRect, initRenderer, levelGrade, overFrame, sceneSize,
  setCloseShare, updateCamera, viewMode } from '../../src/core/renderer';
import type { QualityLevel } from '../../src/data/quality';
import type { Voice } from '../../src/audio/lips';
import { rest } from '../../src/audio/hollis/poses';
import { STAGED } from '../../src/audio/speech';
import { HOUSE_OBJECTS, type RoomId } from '../../src/data/houses';
import { feelingsOf, MOODS, wordsOf, type Mood } from '../../src/data/moods';
import { said, SPEAKERS } from '../../src/data/talk';
import { drawRust } from '../../src/engine';
import { leftOut, PIPELINES, releaseHeld } from '../../src/engine/pipelinesAside';
import { odoTrades } from '../../src/entities/models/merchant';
import { shadersReady } from '../../src/entities/models/person/realHead';
import { headOf } from '../../src/game/folkPlaces';
import { holdHour } from '../../src/game/clock';
import { frameTalk, talkCamera } from '../../src/game/talkCam';
import { placeLife } from '../../src/net/placeLife';
import { G } from '../../src/state';
import { sendPainted } from '../../src/ui/overlay/atlas';
import { showId } from '../../src/ui/domCache';
import { anySheetDeferred } from '../../src/ui/kit/kitCounts';
import { boxOf } from '../lab/page/lab';
import { drawModal } from '../../src/ui/modalSheet';
import { stillMaking } from '../../src/ui/kit/drawn';
import { CLEAR, headOnScreen } from '../lab/page/headRoom';
import { webGpuPixels } from '../lab/page/pixels';
import { liningLoaded } from '../../src/ui/overlay/paint';
import { initUIScale } from '../../src/ui/scale';
import { lightReply, repliesAt, writeLines, writeReplies, writeSpeaker } from '../../src/ui/screens/talk/talkCard';
import { TALK } from '../../src/ui/screens/talk/talkSheet';
import { scholarTalk } from '../../src/world/houses/library';
import { castleBodies, castleHeads, castleTalk } from '../../src/world/castle/talking';
import { firstBetween, gatherNear } from '../../src/world/drawnNear';
import { aloftAt, groundHeight, setAloft } from '../../src/world/ground';
import { talkMugs, type TalkMugs } from '../../src/world/talkMugs';
import { keeperTalk } from '../../src/world/tavernKeeper';
import type { Room } from '../../src/world/rooms';
import { holding, sayingOf } from './saying';
import { SCENES, type Scene } from './scenes';

declare global { interface Window { stageClock: { on(ms: number): void } } }

/** what the page is asked for: its `room`, and `held` for the canary's */
const ASKED = new URLSearchParams(location.search);
/** the quality level it's pictured at, and the share of the screen's pixels each way a talk is drawn at there
 *  (`game/talkSharp.ts`: all of them where the device holds its frames; `share=0`: the level's own) */
const LEVEL = (ASKED.get('level') ?? 'high') as QualityLevel;
const SHARE = Number(ASKED.get('share') ?? 1);
/** the canary's page (`talk.mjs`): its pipelines held back, so its pictures lack nearly everything */
const HELD = ASKED.has('held');
/** a frame's time (ms) */
const FRAME = 1000 / 60;
/** how long a frame may take to be drawn whole (ms by `Date`: the page's own clock is the tool's), and one that can't
 *  be, its pipelines held back */
const WHOLE_MOST = 60_000;
const HELD_MOST = 2_000;
/** the frames in a row drawn whole before a picture: what a frame shows first is drawn in the one after it */
const STILL = 4;
/** the frames he's given to settle at his work before he's talked to, and those of the talk run before its picture, the
 *  camera there and the screen come in: neither drawn */
const SETTLES = 90;
const COMES_IN = 110;
/** the frames he's given to get to work away from his place */
const WORKS = 2400;
/** the frames he's given to get back to it (Hollis, sent off to browse, sat at his table again after 2756 to 3903) */
const RETURNS = 6000;
/** and those Hollis is given to draw his chair in and lay his hands on his book (2.1 s: `world/scholarRounds.ts`) */
const SITS_IN = 150;
const LINGERS = 60;
/** how far down his shop its door is (m, the room's own z) */
const BY_DOOR = 3;
/** how far off him the hero stands, over Odo's counter and beside the others (m) */
const ACROSS = 1.75;
const BESIDE = 1.6;
/** met away from his place: how far he may go on as he stops (m), and how far off the camera he may face (rad) */
const AWAY_BY = 0.9;
const AT_HOME = 0.3;
const STAYS_WITHIN = 0.6;
const FACES_WITHIN = 0.6;
/** the wheel turned all the way in: its notches, the frames the lens then takes, and how much larger he is by then, or
 *  what share his head has of the height over the words or of the screen's width (Odo's hat, turned or not, spans an
 *  upright phone's as it is, and an upright tablet's words leave him half the height) */
const WHEEL = { notches: 16, settles: 60, larger: 1.2, tall: 0.6, wide: 0.58 };
/** a face's middle over its neck's top (m) */
const OVER_NECK = new Vec3(0, 0.1, 0);
const metAt = new Vec3();
/** how much fuller the room's sky lights it than the staged rig: without the game's bounced light
 *  its corners are black */
const FULLER = 3.5;

/** A module by its plain address: an import of a name in a variable is given a query by Vite, and the page had a second
 *  copy of each module, the game's state among them. */
const load = new Function('id', 'return import(id)') as (id: string) => Promise<any>;

let room: Room;
/** what each step is logged after (talk.mjs' `STEP`) */
const STEP = 'talk step: ';
/** what the page is at, for a run that gives up on it to say */
let step = 'starting the engine';
const doing = (what: string): void => {
  step = what;
  // (heard by the run, which can't ask a page that has crashed: `openStage` in talk.mjs)
  console.debug(`${STEP}${what}`);
};
let mugs: TalkMugs | null = null;
/** whether the talk leaves the hero in the picture */
let heroShown = true;

async function boot(): Promise<void> {
  G.scene = new World();
  await initRenderer(document.getElementById('game')!, false, G.scene);
  PIPELINES.hold = HELD;
  const id = ASKED.get('room') as RoomId;
  // (by day: Highwarden's ward and garden have the hour's sky)
  holdHour(11);
  doing('building the room');
  const { stageRoom } = await load('/tools/lab/headless/stage.mjs');
  room = (await stageRoom(load, id)).room;
  // (the staged room is set at High: `stageRoom`)
  useQuality(LEVEL);
  setCloseShare(SHARE);
  doing('seating its folk');
  for (const wait of room.seatFolk?.(true) ?? []) if (wait) await wait;
  doing('compiling its folk\'s looks');
  // (Highwarden's folk wear the game's own heads: the grown ones' looks are never asked for there, nor come)
  if (!HELD && !castleHeads.size) await shadersReady();
  doing('laying out the talk\'s card');
  const rounds = room.rounds?.();
  if (rounds) rounds.hold = true;
  room.odo?.()?.openShop();
  // (a place out of doors has its sky's light already)
  if (room.byHour !== 'sky') G.scene.traverse((light) => { if (
    light instanceof HemisphereLight) light.intensity *= FULLER; });
  // (what a talk asks of the hero, whose stand-in here is never drawn)
  Object.assign(G.player, { show: (on: boolean) => { heroShown = on; }, vel: new Vec3(), walkTo: null, idle: false });
  initUIScale();
  // (the faces the canvas paints in, which nothing of the page itself asks for: words laid out before they come are
  // spaced for another face)
  await Promise.all(['500', '700', '900'].map((weight) => document.fonts.load(`${weight} 16px Cinzel`)));
  await Promise.all(['400', '500', '700'].map((weight) => document.fonts.load(`${weight} 16px 'Alegreya Sans'`)));
  await liningLoaded();
  drawModal('talk', TALK);
  // (blank before the first talk, as the game has it from its boot: a rule read then once hid what he offered for good)
  showId('talk', true);
  frame();
  showId('talk', false);
  frame();
  const him = HOUSE_OBJECTS.find((o) => o.room === id && SPEAKERS[o.id])!;
  const [x, z] = him.stand;
  standBy(him, x, z, Math.atan2(him.at[0] - x, him.at[1] - z));
  // (a hero at his counter calls Odo to it before the picture: he walks there from wherever he works)
  for (let k = 0; k < SETTLES; k++) run();
  // (his head on him: he isn't seen till then)
  doing('waiting for his head');
  if (!HELD) await headComes();
}

/** The room run on till his head is on him, or for as long as that may take. */
async function headComes(): Promise<void> {
  for (const until = Date.now() + WHOLE_MOST; !wornBy()?.real && !castleHeads.size && Date.now() < until;) {
    run();
    await pause();
  }
}

/** The canary's page let go: its pipelines made, and his head with them (on a busy PC it came after the picture). */
async function release(): Promise<void> {
  releaseHeld();
  await shadersReady();
  await headComes();
}

/** A frame of the room and the camera, not drawn. */
let eyeUntold = false;
function run(ms = FRAME): void {
  const dt = ms / 1000;
  window.stageClock.on(ms);
  G.time += dt;
  // (what lives in his room, stepped by the arena in the game: left out, Odo and Hollis stood as they were seated)
  placeLife.enter(ASKED.get('room')!);
  placeLife.step(dt, true);
  room.always?.(dt);
  mugs?.step(dt);
  talkCamera(dt);
  updateCamera(dt, G.player.pos, G.player.framedHeight());
  G.camera.updateMatrixWorld();
  if (eyeUntold) G.talkEye = null;
  room.update(dt, G.time);
  room.cutAway?.(G.camera.getWorldPosition(new Vec3()), viewMode() !== 'top');
  particles.update(dt);
  updateLights(dt);
}

/** The moment drawn as it stands: how many of its draws were left out, their pipelines not made. */
function draw(): number {
  const unready = PIPELINES.unready;
  const { x: width, y: height } = sceneSize(new Vec2());
  overFrame.panels(true);
  sendPainted();
  drawRust(G.scene, G.camera, G.time, width, height, G.renderer, levelGrade());
  return PIPELINES.unready - unready;
}

function frame(): number {
  run();
  return draw();
}

const pause = (): Promise<void> => new Promise((done) => { setTimeout(done, 4); });

/** What the frame just drawn lacks, `left` of its draws left out: nothing if it's whole. */
function lacks(left: number): string[] {
  const missing: string[] = [];
  if (left) missing.push(`${left} draws left out: ${leftOut() || 'their pipelines refused by the GPU'}`);
  if (stillMaking()) missing.push('labels or icons not made yet');
  if (anySheetDeferred()) missing.push('the screen not laid out yet');
  return missing;
}

/** This moment drawn again till it's whole, or for as long as it may take: what its last drawing lacks. The day
 *  stands still meanwhile, so a picture is of the same moment however long its pipelines took. The canvas holds that
 *  drawing only in the task that made it: it's read right after this, before anything else is waited for. */
async function drawnWhole(): Promise<string[]> {
  const until = Date.now() + (PIPELINES.hold ? HELD_MOST : WHOLE_MOST);
  for (;;) {
    const missing = lacks(draw());
    if (!missing.length || Date.now() > until) return missing;
    await pause();
  }
}

/** `STILL` frames, each drawn whole: what the last one lacks, the first that stays short of something ending it. */
async function settled(): Promise<string[]> {
  let missing: string[] = [];
  for (let k = 0; k < STILL && !missing.length; k++) {
    run();
    missing = await drawnWhole();
  }
  return missing;
}

function pictured(type: 'image/png' | 'image/jpeg',
  part?: { left: number; top: number; width: number; height: number }): string {
  const { width, height } = frameRect();
  const image = webGpuPixels(part ?? { left: 0, top: 0, width, height });
  for (let k = 3; k < image.data.length; k += 4) image.data[k] = 255;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas.toDataURL(type, 0.92);
}

function write({ speaker: id, node, hero, focus = 0 }: Scene): void {
  const screen = document.getElementById('talk')!;
  const speaker = SPEAKERS[id];
  const n = speaker.nodes[node];
  const lines = n.says.map((line) => said(line, hero));
  if (n.takes) lines.unshift(n.takes[0][1]);
  writeSpeaker(screen, speaker.name, speaker.title, speaker.askLabel);
  // (his face as his first words have it)
  const him = wornBy();
  if (him) him.mood = feelingsOf(lines.join(' '))[0]?.mood ?? 'calm';
  writeLines(screen, lines.map(wordsOf), n.fact ? said(n.fact, hero) : null, n.tally?.(hero) ?? null);
  const shown = repliesAt(n, hero).map((reply) => ({ reply,
    heard: !!reply.chat && !!reply.to && hero.heard(reply.to) }));
  writeReplies(screen, shown, hero);
  lightReply(screen, focus);
}

/** The talk begun or ended, as `ui/screens/talk/talk.ts` does it. */
function talks(id: string | null): void {
  scholarTalk.talking = id === 'scholar';
  keeperTalk.talking = id === 'keeper';
  odoTrades(id === 'shopCounter');
  castleTalk.with = id;
  showId('talk', !!id);
  frameTalk(id ? HOUSE_OBJECTS.find((o) => o.id === id)! : null);
  if (!id) mugs?.away();
  else if (id === 'keeper' && (!mugs || mugs.done)) mugs = talkMugs(room.group, false);
}

/** His talk's shot. */
const shotNow = () => TALK_SHOTS[HOUSE_OBJECTS.find((o) => o.room === G.arena.room && SPEAKERS[o.id])!.id];

/** The one the room is for, his root in it. */
const bodyOf = (): Node => (room.odo?.()?.root ?? room.keeper?.()?.root ?? room.folk?.()?.root)!;

/** The heads he has, and what the one he wears hangs from. */
const wornBy = () => (room.odo?.() ?? room.keeper?.() ?? room.folk?.())?.worn;
const headJoint = (): Node => castleHeads.get(lastTo) ?? wornBy()?.real?.root ??
  headOf(HOUSE_OBJECTS.find((o) => o.room === G.arena.room && SPEAKERS[o.id])!)!;

/** What's wrong with how his head stands in the picture: cut by the screen's edge, or under the
 *  words or the questions. */
function headFaults(when: string): string[] {
  const head = headOnScreen(headJoint()), found: string[] = [];
  if (!castleHeads.has(lastTo) && !wornBy()?.real) found.push('he has no head on');
  if (head.behind) return [...found, `his head is behind the camera ${when}`];
  const over = Math.min(head.top, innerHeight - head.bottom) / innerHeight;
  const beside = Math.min(head.left, innerWidth - head.right) / innerWidth;
  if (over < CLEAR.over) found.push(`his head is ${(over * 100).toFixed(0)}% from the top or foot ${when}`);
  if (beside < CLEAR.beside) found.push(`his head is ${(beside * 100).toFixed(0)}% from a side ${when}`);
  for (const part of document.querySelectorAll('#talk .tk-says p, #talk .tk-reply, #talk .tk-order')) {
    const box = boxOf(part);
    const across = Math.min(box.right, head.right) - Math.max(box.left, head.left);
    const down = Math.min(box.bottom, head.bottom) - Math.max(box.top, head.top);
    if (box.width && across > 1 && down > 1)
      found.push(`"${part.textContent!.trim().slice(0, 24)}" lies over his head ${when}`);
  }
  return found;
}

/** The wheel turned `notches` (in: less than 0) over the talk's screen. */
function turnWheel(notches: number): void {
  for (let k = 0; k < Math.abs(notches); k++) {
    const turned = new WheelEvent('wheel', { deltaY: 100 * Math.sign(notches), bubbles: true, cancelable: true });
    document.getElementById('talk')!.dispatchEvent(turned);
  }
}

/** The wheel turned all the way in, wherever the pointer is; what's wrong with how he comes nearer. */
async function wheelIn(): Promise<string[]> {
  const size = (): { tall: number; wide: number } => {
    const { left, right, top, bottom } = headOnScreen(headJoint());
    const over = boxOf(document.querySelector('#talk .tk-says p')!).top;
    return { tall: (bottom - top) / over, wide: (right - left) / innerWidth };
  };
  const before = size();
  turnWheel(-WHEEL.notches);
  for (let k = 0; k < WHEEL.settles; k++) run();
  const missing = await settled();
  const after = size(), found = [...missing, ...headFaults('with the wheel in')], nearer = after.tall / before.tall;
  if (nearer < WHEEL.larger && after.tall < WHEEL.tall && after.wide < WHEEL.wide) {
    found.push(`the wheel brought him ${nearer.toFixed(2)} times nearer, `
      + `${(after.tall * 100).toFixed(0)}% of the height over the words`
      + ` and ${(after.wide * 100).toFixed(0)}% of the width`);
  }
  return found;
}

/** Where he stands on his room's floor. */
const placeOf = (): Vec3 => room.group.worldToLocal(bodyOf().getWorldPosition(new Vec3()));

/** How far he is from where his talk's shot has him (m). */
function offHisPlace(): number {
  const at = placeOf(), [x, , z] = shotNow().met;
  return Math.hypot(at.x - x, at.z - z);
}

/** Frames run till `there`, `most` at most. */
function runTill(there: () => boolean, most = WORKS): void {
  for (let k = 0; k < most && !there(); k++) run();
}

/** whether the one talked to got back to his place for it, asked to (`comeBack`) */
let cameBack = true;

/** The talk before this one on the page closed, as a hero closes it, and what it set out cleared away: still talked
 *  to, he stays wherever he is, off his place or at it. */
function endLast(): void {
  talks(null);
  runTill(() => !mugs || mugs.done);
  cameBack = true;
}

/** The one talked to sent off to work away from his place, and the hero stood by him there. */
function sendOff(): void {
  endLast();
  const stand = (x: number, z: number): void => G.player.place(room.group.localToWorld(new Vec3(x, 0, z)), Math.PI);
  stand(0, BY_DOOR);
  const rounds = room.rounds?.();
  if (rounds) rounds.hold = false;
  // (Odo's serving waited out: he stays at his counter a while after the last one leaves it)
  for (let k = 0; k < LINGERS; k++) run();
  room.odo?.()?.life.force('dust');
  room.tavern?.()?.setTask('sweep');
  rounds?.begin('browse');
  runTill(() => offHisPlace() > AWAY_BY);
  const at = placeOf();
  if (room.odo) stand(at.x, at.z + ACROSS);
  else {
    const off = Math.hypot(at.x, at.z);
    stand(at.x - (at.x / off) * BESIDE, at.z - (at.z / off) * BESIDE);
  }
  metAt.copy(at);
}

/** The hero stood at (x, z) of the room, his feet on the floor `him` is met on: one of the keep's is up its stairs, and
 *  a room told his feet are under her leaves her floor out, and her with it. */
function standBy(him: { floor?: number }, x: number, z: number, facing = Math.PI): void {
  setAloft(aloftAt(him.floor ?? 0));
  const at = room.group.localToWorld(new Vec3(x, 0, z));
  G.player.place(at, facing);
  if (him.floor) G.player.obj.position.y = groundHeight(at.x, at.z);
}

/** The one talked to back at his place, the hero before him: Hollis held at his table, Bertram called to his tap. */
function comeBack(id: string): void {
  endLast();
  const him = HOUSE_OBJECTS.find((o) => o.id === id)!;
  // (one who's met wherever their round has them stays there: the hero comes to them)
  const roams = castleBodies.has(id);
  if (roams) {
    standBy(him, him.at[0], him.at[1] + BESIDE);
    run();
  }
  standBy(him, ...him.stand);
  if (roams) return;
  keeperTalk.toBar = id === 'keeper';
  runTill(() => offHisPlace() < AT_HOME, RETURNS);
  cameBack = offHisPlace() < AT_HOME;
  const rounds = room.rounds?.();
  if (rounds && !rounds.hold) {
    // (held once his chair is in and his hands are on his book: held on his way, he was stopped as he sat, 0.45 m out)
    for (let k = 0; k < SITS_IN; k++) run();
    rounds.hold = true;
    // (where he's talked to is his table again: it goes with him while he's up)
    G.player.place(room.group.localToWorld(new Vec3(him.stand[0], 0, him.stand[1])), Math.PI);
  }
  keeperTalk.toBar = false;
}

/** What's wrong with how he's met away from his place: he stays there, turned to the camera, his
 *  face in the picture. */
function awayFaults(): string[] {
  const found: string[] = [];
  if (Math.hypot(metAt.x - shotNow().met[0], metAt.z - shotNow().met[2]) < AWAY_BY)
    found.push('he never left his place');
  const at = placeOf(), eye = room.group.worldToLocal(G.talkEye!.clone());
  const moved = Math.hypot(at.x - metAt.x, at.z - metAt.z);
  if (moved > STAYS_WITHIN) found.push(`he went ${moved.toFixed(2)} m off as he was talked to`);
  const ahead = new Vec3(0, 0, 1).transformDirection(bodyOf().matrixWorld);
  const off = Math.abs(ahead.angleTo(eye.sub(at).setY(0)));
  if (off > FACES_WITHIN) found.push(`he faces ${off.toFixed(2)} rad off the camera`);
  return found;
}

/** The body of the one talked to: whoever goes their round, or the one the room is for. */
const talkedTo = (id: string): Node => castleBodies.get(id) ?? bodyOf();

/** how far about a face what could come before it is gathered (m) */
const ABOUT_FACE = { aside: 3, under: 0.2, over: 0.2 };

/** a face's middle and its two cheeks, across the camera's way (m): with its middle alone asked, a horse's nose over
 *  half of it went by */
const FACE_ACROSS = [0, 0.085, -0.085];

/** Whether `node` is drawn: nothing it's under is hidden. */
function isShown(node: Node | null): boolean {
  for (let above = node; above; above = above.parent) if (!above.visible) return false;
  return true;
}

/** The one talked to left out of the picture, or what of the room stands between the camera and their face. */
function hiddenFaults(id: string): string[] {
  if (!isShown(talkedTo(id))) return ["the one talked to isn't drawn"];
  const eye = G.camera.getWorldPosition(new Vec3());
  const face = headJoint().getWorldPosition(new Vec3()).add(OVER_NECK);
  const [near] = gatherNear(room.group, [face], ABOUT_FACE, talkedTo(id));
  const across = new Vec3(face.z - eye.z, 0, eye.x - face.x).normalize();
  const before = FACE_ACROSS.map((beside) => firstBetween(near, eye, face.clone().addScaledVector(across,
    beside), 0.25))
    .find(Boolean);
  return before ? [`"${before.name || before.parent?.name || 'something'}" stands before his face`] : [];
}

/** `onRound`'s: how many moments of their round they're met at, how far apart (s), the ways round them the hero comes
 *  from, how far off he stands (m), how long the camera takes to come and the talk is then watched (s), and the steps
 *  it's all run in (ms) */
const MET = { moments: 10, apart: 11.3, ways: 4, off: 1.3, comes: 2, watched: 3.2, step: 50 };

/** the browser's own clock (the page's is held to the frames), ms */
const realNow = (): number => Performance.prototype.now.call(performance);

/** Whether a body could stand on `side` of the one at `at`: nothing of the room between them at his waist. */
function standsAt(id: string, at: Vec3, side: number): boolean {
  const waist = at.clone().setY(at.y + 1);
  const there = waist.clone().add(new Vec3(Math.sin(side), 0, Math.cos(side)).multiplyScalar(MET.off + 0.2));
  const [near] = gatherNear(room.group, [waist], ABOUT_FACE, talkedTo(id));
  return !firstBetween(near, waist, there, 0);
}

/** Highwarden's `id` met at one moment of their round after another, the hero come from every side he can: how many
 *  talks there were, how long the longest took to begin (its camera looks for a clear side), ms, and what came before
 *  their face in any of them (a horse turned its head to the hero as its groom
 *  talked). `untold`, the canary's: the room isn't told where the talk is seen from, so the horse looks round again. */
function onRound(id: string, untold = false): { talks: number; longest: number; faults: string[] } {
  const faults: string[] = [];
  let [held, longest] = [0, 0];
  eyeUntold = untold;
  endLast();
  lastTo = id;
  for (let moment = 0; moment < MET.moments; moment++) {
    for (let k = 0; k < (MET.apart * 1000) / MET.step; k++) run(MET.step);
    const at = talkedTo(id).getWorldPosition(new Vec3());
    for (let nth = 0; nth < MET.ways; nth++) {
      const side = (nth / MET.ways) * Math.PI * 2;
      if (!standsAt(id, at, side)) continue;
      held++;
      G.player.place(new Vec3(at.x + Math.sin(side) * MET.off, at.y, at.z + Math.cos(side) * MET.off), side + Math.PI);
      const began = realNow();
      talks(id);
      longest = Math.max(longest, realNow() - began);
      for (let k = 0; k < (MET.comes * 1000) / MET.step; k++) run(MET.step);
      const seen = new Set<string>();
      for (let k = 0; k < (MET.watched * 1000) / MET.step; k++) {
        run(MET.step);
        if (k % 4 === 0) for (const fault of hiddenFaults(id)) seen.add(fault);
      }
      const where = `at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}, the hero ${Math.round((side * 180)
        / Math.PI)} degrees round`;
      faults.push(...[...seen].map((fault) => `${fault}, ${where}`));
      talks(null);
    }
  }
  eyeUntold = false;
  return { talks: held, longest, faults };
}

/** What leaves the window or lies over something else, and a reply too small for a finger. */
function faults(touch: boolean): string[] {
  const found: string[] = [];
  if (heroShown) found.push('the hero stands in the picture');
  const seen = (at: string): [string, DOMRect][] => [...document.querySelectorAll(`#talk ${at}`)]
    .map((element): [string, DOMRect] => [`${at} "${element.textContent!.trim().slice(0, 24)}"`, boxOf(element)])
    .filter(([, box]) => box.width > 0);
  for (const offered of document.querySelectorAll('#talk .tk-replies .tk-reply, #talk .tk-take button')) {
    if (!boxOf(offered).width) found.push(`"${offered.textContent}" isn't shown`);
  }
  const pressed = [...seen('.tk-reply'), ...seen('.tk-order'), ...seen('.tk-close')];
  const parts = [...pressed, ...seen('.tk-plate'), ...seen('.tk-label'), ...seen('.tk-says p')];
  for (const [name, box] of [...seen('.tk-box'), ...parts]) {
    const out = box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1;
    if (out) found.push(`${name} leaves the window`);
  }
  parts.forEach(([name, a], i) => parts.slice(i + 1).forEach(([other, b]) => {
    const over = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
      && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    if (over) found.push(`${name} lies over ${other}`);
  }));
  // (words wider than their box run out of it)
  for (const reply of document.querySelectorAll('#talk .tk-reply, #talk .tk-order')) {
    const box = boxOf(reply);
    for (const words of reply.querySelectorAll('.tx, .nm, .note')) {
      if (boxOf(words).width > box.width + 1) found.push(`"${words.textContent}" is wider than its button`);
    }
  }
  if (touch) for (const [name, box] of pressed) if (box.height < 32)
    found.push(`${name} is ${box.height.toFixed(0)} css px tall`);
  return found;
}

/** A talk's picture, the one with the wheel turned all the way in, and what's wrong with either. */
export interface Shown { picture: string; near: string; faults: string[] }

/** who the last scene talked to, and the frames the camera takes back from it */
let lastTo = '';
/** the canary's: the camera stood this far lower, at his legs (m) */
const AT_HIS_LEGS = 1.1;

/** What's found wrong with the camera at his legs, as Highwarden's talks had it on its upper court. */
function misframed(): string[] {
  G.camera.position.y -= AT_HIS_LEGS;
  return headFaults("with the camera at his legs");
}

/** What's found wrong with the one last talked to left out of the picture, as the keep's housekeeper was with her
 * floor. */
function unseen(): string[] {
  const body = talkedTo(lastTo);
  body.visible = false;
  const found = hiddenFaults(lastTo);
  body.visible = true;
  return found;
}

const GOES_BACK = 70;

async function show(name: string, touch: boolean): Promise<Shown> {
  await booted;
  document.body.classList.toggle('touch', touch);
  // (the talk before it ended first: talked to still, he never went off to his work)
  if (G.talkEye) {
    talks(null);
    for (let k = 0; k < COMES_IN; k++) run();
  }
  // (one of several in the room was talked to before: that talk ended, and the camera back from it)
  if (lastTo && lastTo !== SCENES[name].speaker) {
    talks(null);
    for (let k = 0; k < GOES_BACK; k++) run();
  }
  lastTo = SCENES[name].speaker;
  if (SCENES[name].away) sendOff();
  else comeBack(SCENES[name].speaker);
  // (his talk opened and then written, in the game's order)
  doing(`picturing ${name}`);
  talks(SCENES[name].speaker);
  write(SCENES[name]);
  frame();
  for (let k = 0; k < COMES_IN; k++) run();
  const missing = await settled();
  const picture = pictured('image/png');
  const found = [...missing, ...faults(touch), ...(SCENES[name].away ? awayFaults() : []),
    ...headFaults('at rest'), ...hiddenFaults(SCENES[name].speaker)];
  if (!cameBack) found.push('he never came back to his place');
  found.push(...await wheelIn(), ...faults(touch).map((fault) => `${fault}, with the wheel in`));
  const near = pictured('image/png');
  return { picture, near, faults: found };
}

/** Captured frames and issues seen during playback. */
export interface Filmed { pictures: string[]; faults: string[] }

/** The talk opened, the wheel turned in and out, the choice moved along, answered with the second scene and ended, a
 *  picture a frame. */
async function film(from: string, to: string): Promise<Filmed> {
  await show(to, false);
  await show(from, false);
  talks(null);
  for (let k = 0; k < COMES_IN; k++) run();
  const missing = await settled();
  const pictures: string[] = [];
  const shoot = async (frames: number): Promise<void> => {
    // (once a frame has stayed short of something the film is at fault: the rest isn't waited for)
    for (let k = 0; k < frames && !missing.length; k++) {
      run();
      if (k % 2) continue;
      missing.push(...await drawnWhole());
      pictures.push(pictured('image/jpeg'));
      await pause();
    }
  };
  if (SCENES[from].away) sendOff();
  await shoot(16);
  talks(SCENES[from].speaker);
  write(SCENES[from]);
  await shoot(110);
  for (const way of [-1, 1]) {
    for (let k = 0; k < WHEEL.notches / 2; k++) {
      turnWheel(way);
      await shoot(4);
    }
    await shoot(50);
  }
  const screen = document.getElementById('talk')!;
  for (let i = 1; i < Math.min(5, screen.querySelectorAll('.tk-reply').length); i++) {
    lightReply(screen, i);
    await shoot(26);
  }
  write(SCENES[to]);
  await shoot(80);
  talks(null);
  await shoot(76);
  return { pictures, faults: missing };
}

/** the frames a look is given to come over his face, and how much of the picture round his head is
 *  kept (of its size) */
const TAKES_ON = 70;
const ROUND_HEAD = 0.22;

/** he's waited for this long (frames) to look our way with his eyes open, his head turned from us
 *  by no more (its cosine):
 *  half of Odo's looks were of his hat, as he read his ledger */
const FACES_US = { most: 900, turned: 0.94, shut: 0.35 };

function faceDirection(): number {
  const head = headJoint();
  const ahead = new Vec3(0, 0, 1).transformDirection(head.matrixWorld);
  const toUs = G.camera.position.clone().sub(head.getWorldPosition(new Vec3())).normalize();
  return ahead.dot(toUs);
}

function facesUs(): boolean {
  return faceDirection() > FACES_US.turned && wornBy()!.face.blink < FACES_US.shut;
}

/** who the game has speaking in a talk with each: told so, he looks at the hero, as he does while he speaks */
const SPEAKING: Record<string, NonNullable<typeof STAGED.speaker>> = {
  keeper: 'bertram', scholar: 'scholar', shopCounter: 'odo',
};

/** One look of his, cut round his head. */
export interface Face { mood: Mood; picture: string }

/** His face in each of `asked` (none: every mood there is), as near as the talk's wheel brings him, holding `sound`
 *  (`holding`'s names; none: silent), and what a picture lacks. */
async function faces(
  name: string, asked: readonly Mood[], sound: string | null,
): Promise<{ faces: Face[]; faults: string[] }> {
  await show(name, false);
  const found: string[] = [], taken: Face[] = [], him = wornBy()!;
  const pose = sound ? await holding(sound) : rest;
  STAGED.speaker = SPEAKING[SCENES[name].speaker];
  for (const mood of asked.length ? asked : Object.keys(MOODS) as Mood[]) {
    him.mood = mood;
    for (let k = 0; k < TAKES_ON || (k < FACES_US.most && !facesUs()); k++) {
      him.say(pose);
      run();
    }
    found.push(...(await settled()).map((fault) => `${mood}: ${fault}`));
    taken.push({ mood, picture: roundHead() });
  }
  him.say(rest);
  STAGED.speaker = null;
  return { faces: taken, faults: found };
}

/** the frames he says a recording in before it and after it, none of them silent for the film's
 *  voice, and how much of the
 *  picture round his head is kept, for a head that moves as he talks */
const SAYS = { before: 30, after: 60, round: 0.4 };

/** A recording as he said it: a picture every other frame, how long before its sound begins (s),
 *  where that is, the line
 *  of his talk it was taken for, and what a picture lacks. */
export interface Spoke { pictures: string[]; before: number; url: string; text: string | null; faults: string[] }

/** The room test leaves out the speaker. Trace back through his own sleeves
 * to the moving lips, leaving out only his head. Closed lips have no interior. */
function groomObstruction(): string | null {
  const body = talkedTo('stablehand');
  const lips = body.getObjectByName('stablehand mouth interior');
  const head = headJoint();
  const mouth = head.localToWorld(new Vec3(0, 0.045, 0.1));
  if (lips instanceof Mesh && lips.visible) {
    lips.geometry.computeBoundingBox();
    lips.localToWorld(lips.geometry.boundingBox!.getCenter(mouth));
  }
  const hand = body.getObjectByName('right wrist');
  if (!hand?.parent) throw new Error('Missing grooming arm');
  const elbow = hand.parent.getWorldPosition(new Vec3()), wrist = hand.getWorldPosition(new Vec3());
  const eye = G.camera.getWorldPosition(new Vec3());
  const up = new Vec3(0, 1, 0).transformDirection(head.matrixWorld);
  const sleeve = Array.from({ length: 11 }, (_, i) => elbow.clone().lerp(wrist, i / 10));
  for (const height of [0, 0.045]) {
    const ray = new Ray(mouth.clone().addScaledVector(up, height)).lookAt(eye);
    const gap = Math.min(...sleeve.map(point => ray.distanceToPoint(point)));
    if (gap > 0.075) continue;
    const offset = body.worldToLocal(eye);
    const angle = Math.atan2(offset.x, offset.z);
    return `arm across ${height ? 'nose' : 'mouth'} during ${body.userData.action}, angle ${angle.toFixed(2)}`
      + `, line ${(gap * 1000).toFixed(1)} mm from sleeve axis`;
  }
  return null;
}

/** `voice`'s recording `line`, whose words are `spoken`, said to the hero of the talk `name`, as near as the wheel
 *  brings him. */
async function say(name: string, voice: Voice, line: string, spoken: string): Promise<Spoke> {
  await show(name, false);
  const him = wornBy(), { speaker, hero } = SCENES[name];
  const saying = await sayingOf(voice, line, spoken, speaker, hero);
  if (voice === 'castle' && saying.text) {
    writeLines(document.getElementById('talk')!, [saying.text], null, null);
  }
  const { duration } = await new OfflineAudioContext(1, 1, 48_000)
    .decodeAudioData(await (await fetch(saying.url)).arrayBuffer());
  const last = SAYS.before + Math.ceil(duration * 60) + SAYS.after;
  const pictures: string[] = [], faults: string[] = [];
  if (him) him.mood = null;
  const savedVoice = castleTalk.voice;
  let sample = rest;
  if (voice === 'castle') castleTalk.voice = (who) => who === speaker ? sample : rest;
  STAGED.speaker = SPEAKING[speaker] ?? null;
  // Leave the nameplate outside the close-up on the larger castle heads.
  const part = squareRound(voice === 'castle' ? 0.18 : SAYS.round);
  for (let k = 0; k < last && !faults.length; k++) {
    const seconds = (k - SAYS.before) / 60;
    sample = saying.pose(seconds);
    him?.say(sample);
    if (him) him.mood = seconds > -MOOD_FIRST && seconds < duration + MOOD_KEPT ? saying.mood(seconds) : null;
    run();
    if (k % 2) continue;
    // A broad straw brim hides Alder's eyes well before the face points
    // entirely away. Include how far off he looked in the failure.
    const limit = speaker === 'stablehand' ? 0.945 : speaker === 'gardener' ? 0.9 : 0.66;
    if (voice === 'castle' && faceDirection() < limit) {
      const off = Math.acos(Math.max(-1, faceDirection())) * 180 / Math.PI;
      const toward = headJoint().worldToLocal(G.camera.position.clone());
      const yaw = Math.atan2(toward.x, toward.z) * 180 / Math.PI;
      const pitch = Math.atan2(-toward.y, Math.hypot(toward.x, toward.z)) * 180 / Math.PI;
      faults.push(`${speaker} spoke ${off.toFixed(1)} degrees off camera at ${seconds.toFixed(2)} s`
        + ` (local yaw ${yaw.toFixed(1)}, pitch ${pitch.toFixed(1)})`);
      break;
    }
    if (speaker === 'stablehand' && voice === 'castle') {
      const obstruction = groomObstruction();
      if (obstruction) faults.push(`${speaker} ${obstruction} at ${seconds.toFixed(2)} s`);
    }
    faults.push(...await drawnWhole());
    pictures.push(pictured('image/jpeg', part));
    await pause();
  }
  if (voice === 'castle' && !castleBodies.get(speaker)?.getObjectByName(speaker + ' mouth interior')) {
    faults.push('The recording played without opening ' + speaker + '’s mouth');
  }
  castleTalk.voice = savedVoice;
  him?.say(rest);
  if (him) him.mood = null;
  STAGED.speaker = null;
  return { pictures, before: SAYS.before / 60, url: saying.url, text: saying.text, faults };
}
/** how long before his first word he looks as he'll say it, and after the last one still (s: `KEPT`
 *  in audio/speech.ts) */
const MOOD_FIRST = 0.2;
const MOOD_KEPT = 1.6;

/** The frame as drawn, cut square round his head. */
const roundHead = (): string => pictured('image/png', squareRound(ROUND_HEAD));

/** The square round his head, `round` of its size kept on every side. */
function squareRound(round: number): { left: number; top: number; width: number; height: number } {
  const head = headOnScreen(headJoint()), across = Math.max(head.right - head.left, head.bottom - head.top);
  const side = Math.round(Math.min(across * (1 + 2 * round), innerHeight));
  const middle = { x: (head.left + head.right) / 2, y: (head.top + head.bottom) / 2 };
  const left = Math.round(Math.min(Math.max(middle.x - side / 2, 0), innerWidth - side));
  const top = Math.round(Math.min(Math.max(middle.y - side / 2, 0), innerHeight - side));
  return { left, top, width: side, height: side };
}

const booted = boot();
Object.assign(window, { talkStage: { booted, show, film, faces, say, onRound, misframed, unseen, release,
  step: () => step } });
