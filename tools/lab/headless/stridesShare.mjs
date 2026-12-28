// A process of `lab strides`: a class's hero built in Node and run through `lab stride`'s runs by the page's own
// measure
// (`page/stride.ts`), which is handed what it asks of the lab: the hero, a set-up and a step.
import { buildHero } from './hero.mjs';
import { gameHost } from './host.mjs';
import { stageSeat } from './seatStage.mjs';
import { paintNothing } from './unpainted.mjs';

const STEP = 1 / 60;
/** frames he stands after a set-up: till the last blow is done and an arrow is back in its quiver (one hero runs them
 *  all) */
const STANDS = 120;
/** how far ahead of him he aims as he is set up (m) */
const AIMS = 10;
/** the random numbers each run starts from, so a run says the same whatever ran before it */
const SEED = 7;
/** the armour he can be seen wearing (`page/lab.ts`'s) */
const ARMOUR = ['helm', 'chest', 'hands'];

const { classId, ...asked } = JSON.parse(process.argv[2]);
// (the ways of holding weapons are the warrior's)
if (classId !== 'warrior') delete asked.gear;
const host = await gameHost({ width: 1280, height: 720 });
const { load } = host;
await paintNothing(load);
const { Node, PerspectiveCamera } = await load('/src/engine/api/index.ts');
const { G } = await load('/src/state.ts');
G.scene = new Node();
G.renderer = { domElement: { width: 1280, height: 720, clientWidth: 1280, clientHeight: 720 } };
G.time = 0;
(await load('/src/fx/lights.ts')).initLights(G.scene);
(await load('/src/fx/particles.ts')).particles.init(G.scene);
G.camera = new PerspectiveCamera(50, 16 / 9, 0.1, 100);
G.camera.position.set(0, 14, 10);
G.camera.updateMatrixWorld(true);
// (its level floor alone: he runs far past the seat)
await stageSeat(load, 'log');
G.arena.obstacles = [];
G.arena.seats = [];
// (a battleground's, whose wall a shot asks for; its floor stays level)
G.arena.biome = 'crypt';
G.arena.place = 'crypt';
G.mode = 'run';
const hero = await buildHero(load, classId);
// (loaded once the hero has loaded the game's modules in his order: first, the overlay's were met half made)
const { input } = await load('/src/core/input.ts');
const renderer = await load('/src/core/renderer.ts');
const { CAMERA } = await load('/src/data/balance.ts');
const { setTunes } = await load('/tools/lab/page/tunes.ts');
const { gearAs } = await load('/tools/lab/page/gearHeld.ts');
hero.sits = false;
hero.sandbox = false;

/** The keys and the aim of a frame, as the lab's page puts them in the game's input. */
function press({ keys = [], m0 = false, m2 = false, aim, look }) {
  for (const key of [...input.down]) if (!keys.includes(key)) input.down.delete(key);
  for (const key of keys) {
    if (!input.down.has(key)) input.pressed.add(key);
    input.down.add(key);
  }
  if (m0 && !input.mouse.left) input.pressed.add('mouse0');
  input.mouse.left = m0;
  if (m0) input.down.add('mouse0');
  if (m2 && !input.mouse.right) input.pressed.add('mouse2');
  input.mouse.right = m2;
  if (m2) input.down.add('mouse2');
  if (look) renderer.lookBy(look[0], look[1]);
  // (the aim given whole, never found by a ray from the camera: there is no view here)
  if (aim) {
    input.aim = aim;
    input.ground.copy(aim);
  }
}

/** What `page/stride.ts` asks of the lab. */
const lab = {
  player: hero,
  get model() { return hero.model; },
  get joints() { return hero.model.joints; },

  async setup({ at = [0, 0], facing = 0, gear, weapon, offhand, nocked, tune, wear, view = 'top', yaw = 0 }) {
    setTunes(tune ?? {});
    // (his keys go by the camera's way: over his shoulder it looks the way he faces)
    renderer.setView(view);
    if (view === 'top') renderer.faceCamera(yaw - Math.PI);
    else renderer.lookBy((renderer.cameraYaw() - (facing - Math.PI)) / CAMERA.lookSpeed, 0);
    if (gear) {
      hero.gear = gearAs(hero.cls, hero.gear, gear, weapon);
      hero.fitToGear();
      hero.model.setGear?.(hero.gear);
    }
    if (offhand) {
      hero.gear = { ...hero.gear, bases: { ...hero.gear.bases, offhand } };
      hero.model.setGear?.(hero.gear);
    }
    if (wear) {
      const worn = Object.fromEntries(ARMOUR.map((piece) => [piece, wear.includes(piece)]));
      hero.gear = { ...hero.gear, ...worn };
      hero.model.setGear?.(hero.gear);
    }
    const { x, y, z } = { x: at[0], y: 0, z: at[1] };
    // (aimed the way he is placed: left on the run before's aim, he set off from standing by turning half round)
    press({ aim: hero.pos.clone().set(x + Math.sin(facing) * AIMS, y, z + Math.cos(facing) * AIMS) });
    hero.place(hero.pos.clone().set(x, y, z), facing);
    hero.vel.set(0, 0, 0);
    hero.facing = facing;
    hero.model.reset?.();
    globalThis.__labSeed?.(SEED);
    await this.step(STANDS);
    if (nocked) hero.nocked = 1;
  },

  async step(count, frame = () => ({}), measure = () => undefined) {
    const rows = [];
    for (let f = 0; f < count; f++) {
      hero.life = hero.stats.maxLife;
      hero.energy = hero.stats.maxEnergy;
      press(frame(f));
      G.time += STEP;
      G.dt = STEP;
      hero.update(STEP, true);
      hero.model.root.updateMatrixWorld(true);
      input.pressed.clear();
      rows.push(measure(f));
    }
    return rows;
  },
};

const { stride } = await load('/tools/lab/page/stride.ts');
const { lines, problems } = await stride(lab, asked);
await new Promise((sent) => process.send({ lines, problems }, sent));
process.exit(0);
