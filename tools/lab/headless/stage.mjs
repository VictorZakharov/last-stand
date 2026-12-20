// A house's room stood in Node as the arena stands it, with nothing else of the game: the arena's light rig, the room
// readied and shown as `roomSteps` and `showRoom` in `src/world/arena.ts` do it, and stand-ins for what its updaters
// read of the game (`G.arena`, `G.player`). DUPLICATED from arena.ts (the rig in `buildArena`, `roomSteps`,
// `showRoom`, `setLook`): arena.ts builds the village with them, which a room's check never needs. Extracting the
// rig and the room's readying out of arena.ts, for both to share, is the first step of the porting plan
// (`AGENTS.md` here).

/** The lab's frame: 17067 steps of 1/1024 ms, a hair over a 60th of a second (`node/browser.mjs`'s clock). */
export const FRAME_S = 17067 / 1024 / 1000;

/** The arena's moon as `buildArena` sets it. */
const MOON = { mapSize: 4096, reach: 34, near: 1, far: 90, bias: -0.0004, normalBias: 0.03 };

/** A stand-in hero: where he stands and faces, a body of a man's height that nothing draws. */
function standInHero(api) {
  const root = new api.Node();
  return {
    pos: new api.Vec3(),
    facing: 0,
    inScene: true,
    obj: root,
    model: { root, height: 1.8 },
    framedHeight: () => 1.8,
    place(at, facing) {
      this.pos.copy(at);
      this.facing = facing;
    },
  };
}

/** The arena's sun and sky as `buildArena` makes them, in `scene`. */
function lightRig(api, scene) {
  const hemi = new api.HemisphereLight();
  const moon = new api.DirectionalLight();
  moon.target.position.set(0, 0, 0);
  moon.castShadow = true;
  moon.shadow.mapSize.set(MOON.mapSize, MOON.mapSize);
  const box = moon.shadow.camera;
  box.left = box.bottom = -MOON.reach;
  box.right = box.top = MOON.reach;
  box.near = MOON.near;
  box.far = MOON.far;
  moon.shadow.bias = MOON.bias;
  moon.shadow.normalBias = MOON.normalBias;
  scene.add(hemi, moon, moon.target);
  scene.fog = new api.Fog(0);
  return { hemi, moon };
}

/** The moon's shadow camera placed for `look` (arena.ts' `shadowCameraFor`). */
function shadowCameraFor(moon, look) {
  const camera = moon.shadow.camera.clone();
  camera.position.set(...look.moon.pos);
  camera.lookAt(moon.target.position);
  camera.updateProjectionMatrix();
  return camera;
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
  const { bakeStaticShadows } = await load('/src/world/shadowBake.ts');
  const { trimShadowCasters } = await load('/src/world/culling.ts');
  const { mergeRoom } = await load('/src/world/rooms.ts');
  const { rigMorePointLights } = await load('/src/core/webgpu.ts');
  const { setRelief } = await load('/src/world/ground.ts');
  const { envMap } = await load('/src/world/props.ts');
  const renderer = await load('/src/core/renderer.ts');
  const { particles } = await load('/src/fx/particles.ts');
  const quality = await load('/src/core/quality.ts');
  const scene = G.scene;
  const { hemi, moon } = lightRig(api, scene);
  particles.init(scene);
  // (built on this thread: the game builds it in a worker, `src/world/roomWorker.ts`)
  BUILT_APART.delete(id);
  const built = await stepsDone(houses.sceneSteps(id));
  const room = built[id];
  // (arena.ts' `roomSteps`)
  const done = room.group.userData.stillDone === true;
  if (!done) bakeStaticShadows(room.group, true);
  trimShadowCasters(room.group, shadowCameraFor(moon, room.look));
  if (!done) mergeRoom(room.group);
  room.group.matrixAutoUpdate = false;
  room.group.updateMatrixWorld(true);
  scene.add(room.group);
  rigMorePointLights(room.group);
  G.player = standInHero(api);
  G.players = [G.player];
  G.enemies = [];
  G.arena = {
    room: id, place: 'village', hallShown: false, villageDaylight: 0, moon, rooms: { [id]: room },
    roomOf: () => room,
    sunShadowChanged: () => undefined,
  };
  // (the lab's level: `node/side.mjs` boots every page at High)
  quality.useQuality('high');
  // (arena.ts' `showRoom` and `setLook`)
  room.group.visible = true;
  setRelief(room.relief);
  const look = room.look;
  scene.background.set(look.background);
  Object.assign(scene.fog, { near: look.fog.near, far: look.fog.far });
  scene.fog.color.set(look.fog.color);
  hemi.color.set(look.hemi.sky);
  hemi.groundColor.set(look.hemi.ground);
  hemi.intensity = look.hemi.intensity;
  moon.color.set(look.moon.color);
  moon.intensity = look.moon.intensity;
  moon.position.set(...look.moon.pos);
  scene.environmentIntensity = look.envIntensity;
  scene.environment = envMap(null, look.env);
  renderer.setAdaptScale(look.adapt ?? 1);
  G.time = 0;
  /** A frame of the room and the camera, as `main.ts`'s frame runs them for a hero standing in it. */
  function step(dt = FRAME_S) {
    G.time += dt;
    room.update(dt, G.time);
    particles.update(dt);
    const hero = G.player;
    renderer.updateCamera(dt, hero.pos, hero.model.height, hero.pos.y);
    G.camera.updateMatrixWorld();
    room.cutAway(G.camera.getWorldPosition(new api.Vec3()), renderer.viewMode() !== 'top');
  }
  return { room, step, G, api, renderer };
}
