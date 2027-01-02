// A house's room stood in Node as the arena stands it, with nothing else of the game: the arena's light rig and the
// room readied and its look set by `src/world/arenaRig.ts`, as `buildArena`, `roomSteps` and `showRoom` in
// `world/arena.ts` use them (with no village built), and stand-ins for what its updaters read of the game
// (`G.arena`, `G.player`). The pooled lights and the glow of the door he nears run as the game's frame runs them
// (`fx/lights.ts`, `game/doorGlow.ts`): the Trials' way up lit him where he arrives, and without it he stood dark.

/** The lab's frame: 17067 steps of 1/1024 ms, a hair over a 60th of a second (`node/browser.mjs`'s clock). */
export const FRAME_S = 17067 / 1024 / 1000;

/** A stand-in hero, till a check builds him (`hero.mjs`): where he stands and faces, a body of a man's height that
 *  nothing draws. */
function standInHero(api) {
  const root = new api.Node();
  return {
    local: true,
    pos: new api.Vec3(),
    local: true,
    facing: 0,
    inScene: true,
    obj: root,
    model: { root, height: 1.8 },
    framedHeight: () => 1.8,
    place(at, facing) {
      this.pos.copy(at);
      root.position.copy(at);
      this.facing = facing;
    },
  };
}

/** Each yielded promise of a build's steps waited for, its result returned. */
async function stepsDone(steps) {
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
    if (next.value) await next.value;
  }
}

/**
 * Room `id` built, readied and shown, in the scene the engine draws (`G.scene`), lit as the arena lights it, with the
 * game's stand-ins set. Returns the room and a `step(dt)` that runs a frame of what the room and the camera do.
 * @param {(id: string) => Promise<any>} load the module runner's import
 * @param {string} id the room's id (`trials`)
 */
export async function stageRoom(load, id) {
  const api = await load('/src/engine/api/index.ts');
  const { G } = await load('/src/state.ts');
  const { BUILT_APART } = await load('/src/world/roomWorker.ts');
  const houses = await load('/src/world/houses.ts');
  const rig = await load('/src/world/arenaRig.ts');
  const { rigMorePointLights } = await load('/src/core/webgpu.ts');
  const { setRelief } = await load('/src/world/ground.ts');
  const { envMap } = await load('/src/world/props.ts');
  const renderer = await load('/src/core/renderer.ts');
  const { particles } = await load('/src/fx/particles.ts');
  const quality = await load('/src/core/quality.ts');
  const pool = await load('/src/fx/lights.ts');
  const { glowDoors } = await load('/src/game/doorGlow.ts');
  const { HOUSE_OBJECTS } = await load('/src/data/houses.ts');
  const { tellSight } = await load('/src/game/village.ts');
  const scene = G.scene;
  // (`main.ts` sets the pool up before the arena is built)
  pool.initLights(scene);
  const lights = rig.arenaLights(scene);
  const { moon } = lights;
  particles.init(scene);
  // (built on this thread: the game builds it in a worker, `src/world/roomWorker.ts`)
  BUILT_APART.delete(id);
  const built = await stepsDone(houses.sceneSteps(id));
  const room = built[id];
  // (arena.ts' `roomSteps`)
  await stepsDone(rig.readyRoom(room, moon));
  scene.add(room.group);
  rigMorePointLights(room.group);
  G.player = standInHero(api);
  G.players = [G.player];
  G.enemies = [];
  G.arena = {
    room: id, place: 'village', hallShown: false, villageDaylight: 0, moon, rooms: { [id]: room },
    roomOf: () => room,
    sunShadowChanged: () => undefined,
    // (what a hero's walk meets: the room's)
    obstacles: room.obstacles,
    seats: room.seats,
    wall: room.wall,
    props: [],
    propsRev: 0,
  };
  // (the lab's level: `node/side.mjs` boots every page at High)
  quality.useQuality('high');
  // (arena.ts' `showRoom` and `setLook`)
  room.group.visible = true;
  setRelief(room.relief);
  rig.setLookColours(lights, room.look);
  scene.environment = envMap(null, room.look.env);
  G.time = 0;
  /** the room's doors, whose glow `updateVillage` runs (`DOORS` in `game/village.ts`, those of the room alone) */
  const doors = HOUSE_OBJECTS.filter((o) => (o.use === 'enter' || o.use === 'leave') && o.room === id);
  /** A frame of the heroes, the camera and the room, in `main.ts`'s frame's order for a hero standing in it. */
  function step(dt = FRAME_S) {
    G.time += dt;
    for (const player of G.players) player.update?.(dt, true);
    // (a stand-in hero is never by a door: what reads his floor reads a hero's)
    if (G.player.update) glowDoors(doors, true, dt);
    const hero = G.player;
    // (from the floor he stands on, `floorUnder` in `main.ts`: his body's height, where his place's is the ground's
    // 0, and the camera stood 1.6 m low over the tunnel's floor)
    renderer.updateCamera(dt, hero.pos, hero.framedHeight(), hero.obj.position.y);
    G.camera.updateMatrixWorld();
    room.update(dt, G.time);
    room.cutAway(G.camera.getWorldPosition(new api.Vec3()), renderer.viewMode() !== 'top');
    particles.update(dt);
    pool.updateLights(dt);
    // (`updateVillage`'s fog of what he can see: the Trials' room hides what he can't from above, and without it 3
    // eyes there read him hidden where Chrome's frames had him plainly shown)
    tellSight(dt);
  }
  return { room, step, G, api, renderer };
}

/**
 * A staged room's villager seated in it, in the head and the body grown for him, as a player meets him: read in what
 * he's drawn in. Grown by the page's worker, the one this stage runs, in his soonest fineness (a second).
 * @param {import('./host.mjs').GameHost} host
 */
export async function seatFolk(host, room) {
  const { GROWING } = await host.load('/src/entities/models/person/growing.ts');
  GROWING.finest = false;
  globalThis.Worker = host.PageWorker;
  try {
    for (const wait of room.seatFolk()) if (wait) await wait;
  } finally {
    delete globalThis.Worker;
  }
  const him = room.keeper?.() ?? room.odo?.() ?? room.folk?.();
  if (!him.worn.real) throw new Error('no head and body were grown for him: nothing of him is drawn to read');
}
