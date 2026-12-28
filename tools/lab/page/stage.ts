// The animation stage uses only a model, a flat floor, the draw clock and
// Bulwark. Keep tick and camera separate so orbiting cannot change a pose.
import { Color, DirectionalLight, type Node, HemisphereLight, LitMaterial, Mesh, PerspectiveCamera, Quat, Vec3,
  World } from '../../../src/engine/api/index.ts';
import { box } from '../../../src/engine/api/shapes/index.ts';
import { bootRust, drawRust } from '../../../src/engine';
import { PLAIN_GRADE, TUNE } from '../../../src/engine/globals';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { buildWarrior } from '../../../src/entities/models/warrior';
import { buildHumanoid } from '../../../src/entities/models/rig';
import { SwordReady } from '../../../src/combat/swordReady';
import { SwordStroke, swordPreparation } from '../../../src/combat/swordStroke';
import { chainLink, chooseMove, cleaveBeat, finishOf, type Finish } from '../../../src/combat/cleaveMotion';
import warrior from '../../../src/data/classes/warrior';
import { SWORD_CARRY } from '../../../src/data/sword';
import { CLEAVE } from '../../../src/data/balance';
import { Orbit } from '../../handdemo/orbit';
import { clipOf, poseAt, type Clip } from './mocapClip';

const view = document.querySelector<HTMLElement>('#view')!;
const play = document.querySelector<HTMLButtonElement>('#play')!;
const status = document.querySelector<HTMLOutputElement>('#status')!;
const frame = document.querySelector<HTMLInputElement>('#frame')!;
const rate = document.querySelector<HTMLSelectElement>('#rate')!;
const angle = document.querySelector<HTMLSelectElement>('#viewpoint')!;
const move = document.querySelector<HTMLInputElement>('#move')!;
const target = document.querySelector<HTMLInputElement>('#target')!;
const cut = document.querySelector<HTMLSelectElement>('#cut')!;
TUNE.screenCanvas = TUNE.doorways = 0;
const { canvas } = await bootRust(view, false);
const scene = new World(), camera = new PerspectiveCamera(47, 1, 0.02, 60);
const orbit = new Orbit(camera, canvas, new Vec3());
const origin = new Vec3(10, 0, 10); // clear of the default dais in groundHeight
scene.background = new Color(0xf4f5f6);
const floor = new Mesh(box(40, 0.02, 40), new LitMaterial({ color: 0xf3f3f3, roughness: 1 }));
floor.position.copy(origin).y = -0.01;
const sun = new DirectionalLight(0xfff2de, 2.1);
sun.position.set(-0.5, 0.8, 0.5);
const rim = new DirectionalLight(0xe0efff, 1.2);
rim.position.set(0.6, 0.4, -0.8);
scene.add(floor, new HemisphereLight(0xf8faff, 0xbec0c4, 1.55), sun, rim);
const hero = buildWarrior();
hero.setGear!({ weapon: 'Sword', offWeapon: null, twoHanded: false, shield: false,
  chest: true, hands: true, helm: false, rarity: {} });
hero.root.position.copy(origin);
scene.add(hero.root);
const dummy = buildHumanoid({ skin: new LitMaterial({ color: 0x8998a8, roughness: 0.84 }) });
dummy.root.rotation.y = Math.PI;
dummy.root.position.copy(origin).z += 1.95;
dummy.root.visible = false;
scene.add(dummy.root);
const sword = new SwordReady(), host = { getRenderTarget: () => null };
const grade = { ...PLAIN_GRADE, bloomShare: 0, vignette: 0 };
const views: Record<string, [number, number, number]> = {
  front: [0, 0.22, 2.92], side: [-2.85, 0.22, 0.34], top: [0, 3, 0.04],
  back: [1.6, 0.65, -2.3], belt: [1.25, 0.54, 1.16],
};
let detail = 0;
function viewpoint(name: string) {
  if (!Object.hasOwn(views, name)) throw Error('No stage view ' + name);
  angle.value = name;
  orbit.target.copy(origin).y = name === 'belt' ? 1.22 : 1;
  if (target.checked) orbit.target.z += 0.92;
  if (cut.value !== 'tap' && name !== 'belt') orbit.target.y = 1.2;
  camera.position.set(...views[name]).multiplyScalar(target.checked ? 1.52
    : cut.value !== 'tap' && name !== 'belt' ? 1.36 : 1).add(orbit.target);
}
// Use the same order as Player.update. A held draw gets its first
// cast tick on the frame request() succeeds, a tap never queues one.
const duration = 0.42, hit = duration * 0.55;
let began = -Infinity, stroke: SwordStroke;
/** whether the cut begun is the one straight out of the sheath */
let fromDraw = false;
function opener(frame: number) {
  const t = (frame - began + 1) / 60;
  if (began === -Infinity) return null;
  const lead = fromDraw ? 0 : swordPreparation(hit);
  if (t >= duration + lead) return cut.value === 'chain' ? linked(t - duration - lead) : null;
  const cleave = cleaveBeat({ style: 'single', cut: 'hew', side: fromDraw ? -1 : 1, fromDraw }, t, hit + lead,
    duration + lead, lead, 0);
  cleave.stroke = stroke.at(t - lead, false, chainLink(cleave.move));
  cleave.bodies = [];
  return { name: 'swing', t: t / (duration + lead), cleave, hand: cleave.move.side, form: CLEAVE.OPEN };
}
// The cuts that follow with the button held, timed as the cast times them.
const warriorCuts = warrior.skills.find(skill => skill.impl === 'cleave')!.combo!.cuts;
const linkStrokes = [CLEAVE.RETURN, CLEAVE.DRIVE].map(form => {
  const { time, fireAt } = warriorCuts[form];
  const whole = duration * time;
  return { form, whole, fires: whole * fireAt, stroke: new SwordStroke(whole * fireAt, whole * (1 - fireAt), 1.26) };
});
function linked(t: number) {
  let from: Finish = { side: 1, high: false };
  for (const [i, link] of linkStrokes.entries()) {
    const move = chooseMove('single', link.form, 0, 0, false, from);
    if (t < link.whole) {
      const cleave = cleaveBeat(move, t, link.fires, link.whole, 0, 0);
      cleave.stroke = link.stroke.at(t, false, i + 1);
      cleave.bodies = [];
      return { name: link.form === CLEAVE.DRIVE ? 'chop' : 'swing', t: t / link.whole, cleave, hand: move.side,
        form: link.form };
    }
    t -= link.whole;
    from = finishOf(move);
  }
  return null;
}
// A motion-capture clip in place of the attack: the hero moves as its person does from `from` seconds on, `speed`
// times as fast, the Sword in his hand (what a cut or a stride made here is held against).
interface Recorded { clip: Clip; from: number; speed: number }
let recorded: Recorded | null = null;
function asRecorded(frame: number) {
  const { clip, from, speed } = recorded!;
  poseAt(hero.joints!, clip, Math.min(clip.seconds, from + frame / 60 * speed), from);
}
let at = -61, phase = 0;
function pose(to: number, reset = false) {
  if (!Number.isInteger(to) || to < 0 || to > 240) throw Error('Stage frame must be 0 to 240');
  if (reset || to < at) {
    hero.reset?.();
    sword.reset();
    began = -Infinity;
    // As in the arena, let the planted stance settle before input.
    at = -61;
    phase = 0;
  }
  while (at < to) {
    at++;
    sword.step(1 / 60, began !== -Infinity && (at - began) / 60 < duration + (fromDraw ? 0 : swordPreparation(hit)));
    const hold = cut.value === 'hold';
    const pressed = at === 9 || (hold && at > 9) || ((cut.value === 'cut' || cut.value === 'chain') && at === 60);
    if (began === -Infinity && pressed && sword.request()) {
      began = at;
      stroke = new SwordStroke(hit, duration - hit, hold ? 0.49 : 1.26);
      fromDraw = sword.fromDraw;
      sword.attack();
    }
    const action = opener(at);
    const speed = move.checked ? sword.walking ? SWORD_CARRY.walk : 1 : 0;
    phase += speed * 14 / 60;
    hero.animate({ t: 1 + at / 60, dt: 1 / 60, phase, move: speed, action,
      hit: 0, dead: -1, swordDraw: recorded ? 1 : sword.drawn,
      over: recorded ? () => asRecorded(Math.max(0, at)) : undefined });
    hero.finishPose?.();
    hero.root.updateMatrixWorld(true);
    follow();
  }
  frame.value = String(at);
  const state = opener(at) ? 'Opening cut'
    : !sword.walking ? sword.drawn ? 'Returning' : 'Seated' : sword.drawn === 1 ? 'Ready' : 'Drawing';
  status.value = 'Frame ' + at + '  ·  ' + state;
}
function draw() {
  const w = Math.max(1, view.clientWidth), h = Math.max(1, view.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  orbit.update();
  drawRust(scene, camera, at / 60, w, h, host, grade);
}
// The first draw can omit every model while WebGPU compiles its
// pipelines. Wait only on those used here, without advancing the clock.
async function ready() {
  const started = performance.now();
  for (;;) {
    const missing = PIPELINES.unready;
    draw();
    if (PIPELINES.refused) throw Error('Bulwark refused a stage pipeline');
    if (PIPELINES.unready === missing) return;
    if (performance.now() - started > 8000) throw Error('Bulwark stage did not finish drawing');
    await new Promise(requestAnimationFrame);
  }
}
// The drawn grip about the chest, along the way he faces, in the terms a cut is keyed in
// (centimetres, x to his left): its place, the way of the blade and the
// side the palm is on. The shoulders say how much room the arm has.
function held() {
  const j = hero.joints!, grip = hero.carried![0], chest = j.chest;
  const base = chest.getWorldPosition(new Vec3());
  const cm = (v: Vec3) => [v.x, v.y, v.z].map(n => Math.round(n * 100));
  const place = (n: Node) => cm(n.getWorldPosition(new Vec3()).sub(base));
  const way = (x: number, y: number, z: number) => {
    return cm(grip.localToWorld(new Vec3(x, y, z)).sub(grip.getWorldPosition(new Vec3())).normalize());
  };
  return { at: place(grip), blade: way(0, 1, 0), x: way(1, 0, 0), z: way(0, 0, 1),
    // (the grip's turn in the hand, which lines the edge up)
    inHand: j.handR.getWorldQuaternion(new Quat()).invert().multiply(grip.getWorldQuaternion(new Quat())).toArray()
      .map(n => +n.toFixed(3)),
    shoulder: place(j.shoulderR), elbow: place(j.elbowR), left: place(j.handL),
    // The ankles and the hips on the floor's axes, to read a step's timing.
    feet: [j.ankleL, j.ankleR, j.hips].map(n => cm(n.getWorldPosition(new Vec3()).sub(origin))) };
}
// How the drawn blade meets the air, tick by tick: the speed of its
// striking point (m/s) and how far its edge is off the way it travels
// (degrees: 0 cuts, 90 slaps with the flat). Read after every pose.
const strike = { was: new Vec3(), now: new Vec3(), speed: 0, slap: 0 };
function follow() {
  const grip = hero.carried![0], middle = grip.getWorldPosition(new Vec3());
  const axis = (x: number, y: number) => grip.localToWorld(new Vec3(x, y, 0)).sub(middle).normalize();
  strike.was.copy(strike.now);
  grip.localToWorld(strike.now.set(0, 0.85, 0));
  const way = strike.now.clone().sub(strike.was);
  strike.speed = way.length() * 60;
  way.addScaledVector(axis(0, 1), -way.dot(axis(0, 1))).normalize();
  strike.slap = Math.asin(Math.min(1, Math.abs(way.dot(axis(1, 0))))) * 180 / Math.PI;
}
let clock = 0, running = false, previous = 0;
function pause() {
  running = false;
  play.textContent = 'Play';
}
function update(now: number) {
  if (!running) return;
  clock += Math.min(100, now - previous) * Number(rate.value) * 0.06;
  previous = now;
  const tick = Math.min(240, Math.floor(clock));
  if (tick !== at) {
    pose(tick);
    draw();
  }
  if (tick === 240) pause();
  else requestAnimationFrame(update);
}
play.onclick = () => {
  if (running) return pause();
  clock = at === 240 ? 0 : at;
  previous = performance.now();
  running = true;
  play.textContent = 'Pause';
  requestAnimationFrame(update);
};
frame.oninput = () => {
  pause();
  pose(Number(frame.value));
  draw();
};
move.onchange = cut.onchange = () => {
  viewpoint(angle.value);
  pose(at, true);
  draw();
};
angle.onchange = target.onchange = () => {
  dummy.root.visible = target.checked;
  viewpoint(angle.value);
  draw();
};
canvas.addEventListener('pointermove', e => { if (e.buttons) draw(); });
canvas.addEventListener('wheel', draw);
window.addEventListener('resize', draw);
viewpoint('belt');
pose(0);
await ready();

// The CLI uses the same controls. Issuing another view or changing a
// registered parameter keeps the WebGPU device and both rigs alive.
Object.assign(window,
  { motionStage: async (n: number, name: string, moving: boolean, show: boolean, tune: Record<string, number>,
  input = 'tap',
  clip?: { name: string; text?: string; from: number; speed: number } | null) => {
  pause();
  for (const [field, value] of Object.entries(tune)) {
    if (field === 'detail') detail = value;
    else window.__tune!('swordCarry.' + field, [value]);
  }
  if (clip !== undefined) recorded = clip && { clip: clipOf(clip.name, clip.text), from: clip.from, speed: clip.speed };
  const reset = clip !== undefined || move.checked !== moving || cut.value !== input || Object.keys(tune).length > 0;
  cut.value = input;
  move.checked = moving;
  dummy.root.visible = target.checked = show;
  viewpoint(name);
  pose(n, reset);
  if (detail > 0) {
    hero.carried![0].getWorldPosition(orbit.target);
    camera.position.set(...views[name]).setLength(detail).add(orbit.target);
  }
  await ready();
  // (read in the task that drew it, while the canvas still holds the frame)
  const shot = canvas.toDataURL('image/jpeg', 0.94);
  return { shot, frame: at, state: status.value, speed: +strike.speed.toFixed(1), slap: Math.round(strike.slap),
    held: held() };
} });
