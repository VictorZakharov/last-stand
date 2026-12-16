// The animation stage uses only a model, a flat floor, the draw clock and
// Bulwark. Keep tick and camera separate so orbiting cannot change a pose.
import { Color, DirectionalLight, HemisphereLight, LitMaterial, Mesh, PerspectiveCamera, Vec3, World } from '../../../src/engine/api/index.ts';
import { box } from '../../../src/engine/api/shapes/index.ts';
import { bootRust, drawRust } from '../../../src/engine';
import { PLAIN_GRADE, TUNE } from '../../../src/engine/globals';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { buildWarrior } from '../../../src/entities/models/warrior';
import { buildHumanoid } from '../../../src/entities/models/rig';
import { SwordReady } from '../../../src/combat/swordReady';
import { SwordStroke } from '../../../src/combat/swordStroke';
import { cleaveBeat } from '../../../src/combat/cleaveMotion';
import { SWORD_CARRY } from '../../../src/data/sword';
import { CLEAVE } from '../../../src/data/balance';
import { Orbit } from '../../handdemo/orbit';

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
  camera.position.set(...views[name]).multiplyScalar(target.checked ? 1.52 : cut.value !== 'tap' && name !== 'belt' ? 1.36 : 1).add(orbit.target);
}
// Use the same order as Player.update. A held draw gets its first
// cast tick on the frame request() succeeds, a tap never queues one.
const duration = 0.42, hit = duration * 0.55;
let began = -Infinity, stroke: SwordStroke;
function opener(frame: number) {
  const t = (frame - began + 1) / 60;
  if (t >= duration) return null;
  const { fromDraw } = stroke;
  const cleave = cleaveBeat({ style: 'single', cut: 'hew', side: fromDraw ? -1 : 1, fromDraw }, t, hit, duration, 0, 0);
  cleave.stroke = stroke.at(t);
  cleave.bodies = [];
  return { name: 'swing', t: t / duration, cleave, hand: cleave.move.side, form: CLEAVE.OPEN };
}
let at = -61, phase = 0;
function pose(to: number, reset = false) {
  if (!Number.isInteger(to) || to < 0 || to > 180) throw Error('Stage frame must be 0 to 180');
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
    sword.step(1 / 60, (at - began) / 60 < duration);
    const hold = cut.value === 'hold';
    const pressed = at === 9 || (hold && at > 9) || (cut.value === 'cut' && at === 60);
    if (began === -Infinity && pressed && sword.request()) {
      began = at;
      stroke = new SwordStroke(hit, duration - hit, hold ? 0.49 : 1.26, sword.fromDraw);
      sword.attack();
    }
    const action = opener(at);
    const speed = move.checked ? sword.walking ? SWORD_CARRY.walk : 1 : 0;
    phase += speed * 14 / 60;
    hero.animate({ t: 1 + at / 60, dt: 1 / 60, phase, move: speed, action,
      hit: 0, dead: -1, swordDraw: sword.drawn });
    hero.finishPose?.();
    hero.root.updateMatrixWorld(true);
  }
  frame.value = String(at);
  const state = opener(at) ? 'Opening cut' : !sword.walking ? sword.drawn ? 'Returning' : 'Seated' : sword.drawn === 1 ? 'Ready' : 'Drawing';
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
let clock = 0, running = false, previous = 0;
function pause() {
  running = false;
  play.textContent = 'Play';
}
function update(now: number) {
  if (!running) return;
  clock += Math.min(100, now - previous) * Number(rate.value) * 0.06;
  previous = now;
  const tick = Math.min(180, Math.floor(clock));
  if (tick !== at) { pose(tick); draw(); }
  if (tick === 180) pause();
  else requestAnimationFrame(update);
}
play.onclick = () => {
  if (running) return pause();
  clock = at === 180 ? 0 : at;
  previous = performance.now();
  running = true;
  play.textContent = 'Pause';
  requestAnimationFrame(update);
};
frame.oninput = () => { pause(); pose(Number(frame.value)); draw(); };
move.onchange = cut.onchange = () => { viewpoint(angle.value); pose(at, true); draw(); };
angle.onchange = target.onchange = () => { dummy.root.visible = target.checked; viewpoint(angle.value); draw(); };
canvas.addEventListener('pointermove', e => { if (e.buttons) draw(); });
canvas.addEventListener('wheel', draw);
window.addEventListener('resize', draw);
viewpoint('belt');
pose(0);
await ready();

// The CLI uses the same controls. Issuing another view or changing a
// registered parameter keeps the WebGPU device and both rigs alive.
Object.assign(window, { motionStage: async (n: number, name: string, moving: boolean, show: boolean, tune: Record<string, number>, input = 'tap') => {
  pause();
  for (const [field, value] of Object.entries(tune)) {
    if (field === 'detail') detail = value;
    else window.__tune!('swordCarry.' + field, [value]);
  }
  const reset = move.checked !== moving || cut.value !== input || Object.keys(tune).length > 0;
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
  return { frame: at, state: status.value };
} });
