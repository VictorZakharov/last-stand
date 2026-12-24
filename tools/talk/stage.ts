// The talk stage's page (tools/talk): the engine, the room of the one talked to with him in it, and the talk's screen
// over it, nothing else of the game, so a look of it is seen in seconds, not after the game's boot of minutes. The room
// is staged as the lab's headless host stages it (tools/lab/headless/stage.mjs), the camera flown by the talk's own
// code (`game/talkCam.ts`), what he says the game's (`data/talk.ts`), for a hero as `scenes.ts` has him.
// (first: it and the labels' layer import each other, and only this way round is either made in time)
import '../../src/ui/overlay/glyphs';
import { TALK_SHOTS } from '../../src/data/talkShots';
import { HemisphereLight, Vec3, World, type Node } from '../../src/engine/api/index.ts';
import { particles } from '../../src/fx/particles';
import { updateLights } from '../../src/fx/lights';
import { frameRect, initRenderer, overFrame, updateCamera, viewMode } from '../../src/core/renderer';
import { HOUSE_OBJECTS, type RoomId } from '../../src/data/houses';
import { said, SPEAKERS } from '../../src/data/talk';
import { drawRust } from '../../src/engine';
import { PLAIN_GRADE } from '../../src/engine/globals';
import { PIPELINES } from '../../src/engine/pipelinesAside';
import { odoTrades } from '../../src/entities/models/merchant';
import { frameTalk, talkCamera } from '../../src/game/talkCam';
import { G } from '../../src/state';
import { sendPainted } from '../../src/ui/overlay/atlas';
import { showId } from '../../src/ui/domCache';
import { anySheetDeferred } from '../../src/ui/kit/kitCounts';
import { drawModal } from '../../src/ui/modalSheet';
import { stillMaking } from '../../src/ui/kit/drawn';
import { boxOf } from '../lab/page/lab';
import { webGpuPixels } from '../lab/page/pixels';
import { liningLoaded } from '../../src/ui/overlay/paint';
import { initUIScale } from '../../src/ui/scale';
import { lightReply, repliesAt, writeLines, writeReplies, writeSpeaker } from '../../src/ui/screens/talk/talkCard';
import { TALK } from '../../src/ui/screens/talk/talkSheet';
import { scholarTalk } from '../../src/world/houses/library';
import { talkMugs, type TalkMugs } from '../../src/world/talkMugs';
import { keeperTalk } from '../../src/world/tavernKeeper';
import type { Room } from '../../src/world/rooms';
import { SCENES, type Scene } from './scenes';

declare global { interface Window { stageClock: { on(ms: number): void } } }

/** a frame's time (ms), and how many are drawn at most till the screen is whole */
const FRAME = 1000 / 60;
const MOST = 240;
/** the frames it must have stood whole for to be pictured */
const STILL = 4;
/** the frames he's given to settle at his work before he's talked to, and those of the talk run before its picture, the
 *  camera there and the screen come in: neither drawn */
const SETTLES = 90;
const COMES_IN = 110;
/** the frames he's given to get to work away from his place */
const WORKS = 2400;
const LINGERS = 60;
/** how far down his shop its door is (m, the room's own z) */
const BY_DOOR = 3;
/** how far off him the hero stands, over Odo's counter and beside the others (m) */
const ACROSS = 1.75;
const BESIDE = 1.6;
/** met away from his place: how far he may go on as he stops (m), how far off the camera he may face (rad), how high
 *  his face is (m) and how far from the picture's middle it may be (of half of it) */
const AWAY_BY = 0.9;
const AT_HOME = 0.3;
const STAYS_WITHIN = 0.6;
const FACES_WITHIN = 0.6;
const FACE_HIGH = 1.6;
const IN_VIEW = 0.8;
const metAt = new Vec3();
/** how much fuller the room's sky lights it than the staged rig: without the game's bounced light its corners are black */
const FULLER = 3.5;

/** A module by its plain address: an import of a name in a variable is given a query by Vite, and the page had a second
 *  copy of each module, the game's state among them. */
const load = new Function('id', 'return import(id)') as (id: string) => Promise<any>;

let room: Room;
let mugs: TalkMugs | null = null;
/** whether the talk leaves the hero in the picture */
let heroShown = true;

async function boot(): Promise<void> {
  G.scene = new World();
  await initRenderer(document.getElementById('game')!, false, G.scene);
  const id = new URLSearchParams(location.search).get('room') as RoomId;
  const { stageRoom } = await load('/tools/lab/headless/stage.mjs');
  room = (await stageRoom(load, id)).room;
  for (const wait of room.seatFolk?.() ?? []) if (wait) await wait;
  const rounds = room.rounds?.();
  if (rounds) rounds.hold = true;
  room.odo?.()?.openShop();
  G.scene.traverse((light) => { if (light instanceof HemisphereLight) light.intensity *= FULLER; });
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
  G.player.place(room.group.localToWorld(new Vec3(x, 0, z)), Math.atan2(him.at[0] - x, him.at[1] - z));
  // (a hero at his counter calls Odo to it before the picture: he walks there from wherever he works)
  for (let k = 0; k < SETTLES; k++) run();
}

/** A frame of the room and the camera, not drawn. */
function run(): void {
  const dt = FRAME / 1000;
  window.stageClock.on(FRAME);
  G.time += dt;
  room.always?.(dt);
  mugs?.step(dt);
  talkCamera(dt);
  updateCamera(dt, G.player.pos, G.player.framedHeight());
  G.camera.updateMatrixWorld();
  room.update(dt, G.time);
  room.cutAway?.(G.camera.getWorldPosition(new Vec3()), viewMode() !== 'top');
  particles.update(dt);
  updateLights(dt);
}

function frame(): void {
  run();
  const { width, height } = frameRect();
  overFrame.panels(true);
  sendPainted();
  drawRust(G.scene, G.camera, G.time, width, height, G.renderer, PLAIN_GRADE);
}

const pause = (): Promise<void> => new Promise((done) => { setTimeout(done, 4); });

/** Frames drawn till nothing is left to paint. */
async function whole(): Promise<void> {
  let still = 0;
  for (let k = 0; k < MOST && still < STILL; k++) {
    const unready = PIPELINES.unready;
    frame();
    const waits = PIPELINES.unready !== unready || stillMaking() || anySheetDeferred();
    still = waits ? 0 : still + 1;
    await pause();
  }
}

function pictured(type: 'image/png' | 'image/jpeg'): string {
  const { width, height } = frameRect();
  const image = webGpuPixels({ left: 0, top: 0, width, height });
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
  writeLines(screen, lines, n.fact ? said(n.fact, hero) : null, n.tally?.(hero) ?? null);
  const shown = repliesAt(n, hero).map((reply) => ({ reply, heard: !!reply.chat && !!reply.to && hero.heard(reply.to) }));
  writeReplies(screen, shown, hero);
  lightReply(screen, focus);
}

/** The talk begun or ended, as `ui/screens/talk/talk.ts` does it. */
function talks(id: string | null): void {
  scholarTalk.talking = id === 'scholar';
  keeperTalk.talking = id === 'keeper';
  odoTrades(id === 'shopCounter');
  showId('talk', !!id);
  frameTalk(id ? HOUSE_OBJECTS.find((o) => o.id === id)! : null);
  if (!id) mugs?.away();
  else if (id === 'keeper' && (!mugs || mugs.done)) mugs = talkMugs(room.group, false);
}

/** His talk's shot. */
const shotNow = () => TALK_SHOTS[HOUSE_OBJECTS.find((o) => o.room === G.arena.room && SPEAKERS[o.id])!.id];

/** The one the room is for, his root in it. */
const bodyOf = (): Node => (room.odo?.()?.root ?? room.keeper?.()?.root ?? room.folk?.()?.root)!;

/** Where he stands on his room's floor. */
const placeOf = (): Vec3 => room.group.worldToLocal(bodyOf().getWorldPosition(new Vec3()));

/** How far he is from where his talk's shot has him (m). */
function offHisPlace(): number {
  const at = placeOf(), [x, , z] = shotNow().met;
  return Math.hypot(at.x - x, at.z - z);
}

/** Frames run till `there`, as many as he may take. */
function runTill(there: () => boolean): void {
  for (let k = 0; k < WORKS && !there(); k++) run();
}

/** The one talked to sent off to work away from his place, and the hero stood by him there. */
function sendOff(): void {
  const stand = (x: number, z: number): void => G.player.place(room.group.localToWorld(new Vec3(x, 0, z)), Math.PI);
  odoTrades(false);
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

/** The one talked to back at his place, the hero before him: Hollis held at his table, Bertram called to his tap. */
function comeBack(id: string): void {
  const him = HOUSE_OBJECTS.find((o) => o.id === id)!;
  const [x, z] = him.stand;
  G.player.place(room.group.localToWorld(new Vec3(x, 0, z)), Math.PI);
  const rounds = room.rounds?.();
  if (rounds) rounds.hold = true;
  keeperTalk.toBar = id === 'keeper';
  runTill(() => offHisPlace() < AT_HOME);
  keeperTalk.toBar = false;
}

/** What's wrong with how he's met away from his place: he stays there, turned to the camera, his face in the picture. */
function awayFaults(): string[] {
  const found: string[] = [];
  if (Math.hypot(metAt.x - shotNow().met[0], metAt.z - shotNow().met[2]) < AWAY_BY) found.push('he never left his place');
  const at = placeOf(), eye = room.group.worldToLocal(G.talkEye!.clone());
  const moved = Math.hypot(at.x - metAt.x, at.z - metAt.z);
  if (moved > STAYS_WITHIN) found.push(`he went ${moved.toFixed(2)} m off as he was talked to`);
  const ahead = new Vec3(0, 0, 1).transformDirection(bodyOf().matrixWorld);
  const off = Math.abs(ahead.angleTo(eye.sub(at).setY(0)));
  if (off > FACES_WITHIN) found.push(`he faces ${off.toFixed(2)} rad off the camera`);
  const face = bodyOf().getWorldPosition(new Vec3());
  face.setY(face.y + FACE_HIGH).project(G.camera);
  if (Math.abs(face.x) > IN_VIEW || Math.abs(face.y) > IN_VIEW) found.push('his face is out of the picture');
  return found;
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
    const over = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    if (over) found.push(`${name} lies over ${other}`);
  }));
  // (words wider than their box run out of it)
  for (const reply of document.querySelectorAll('#talk .tk-reply, #talk .tk-order')) {
    const box = boxOf(reply);
    for (const words of reply.querySelectorAll('.tx, .nm, .note')) {
      if (boxOf(words).width > box.width + 1) found.push(`"${words.textContent}" is wider than its button`);
    }
  }
  if (touch) for (const [name, box] of pressed) if (box.height < 32) found.push(`${name} is ${box.height.toFixed(0)} css px tall`);
  return found;
}

export interface Shown { picture: string; faults: string[] }

async function show(name: string, touch: boolean): Promise<Shown> {
  await booted;
  document.body.classList.toggle('touch', touch);
  if (SCENES[name].away) sendOff();
  else comeBack(SCENES[name].speaker);
  // (his talk opened and then written, in the game's order)
  talks(SCENES[name].speaker);
  write(SCENES[name]);
  frame();
  for (let k = 0; k < COMES_IN; k++) run();
  await whole();
  // (the canvas holds a frame only in the task that drew it)
  frame();
  const found = [...faults(touch), ...(SCENES[name].away ? awayFaults() : [])];
  return { picture: pictured('image/png'), faults: found };
}

/** The talk opened, the choice moved along, answered with the second scene and ended, a picture a frame. */
async function film(from: string, to: string): Promise<string[]> {
  await show(to, false);
  await show(from, false);
  talks(null);
  for (let k = 0; k < COMES_IN; k++) run();
  await whole();
  const pictures: string[] = [];
  const shoot = async (frames: number): Promise<void> => {
    for (let k = 0; k < frames; k++) {
      if (k % 2) { run(); continue; }
      frame();
      pictures.push(pictured('image/jpeg'));
      await pause();
    }
  };
  if (SCENES[from].away) sendOff();
  await shoot(16);
  talks(SCENES[from].speaker);
  write(SCENES[from]);
  await shoot(110);
  const screen = document.getElementById('talk')!;
  for (let i = 1; i < Math.min(5, screen.querySelectorAll('.tk-reply').length); i++) {
    lightReply(screen, i);
    await shoot(26);
  }
  write(SCENES[to]);
  await shoot(80);
  talks(null);
  await shoot(76);
  return pictures;
}

const booted = boot();
Object.assign(window, { talkStage: { booted, show, film } });
