// `lab rustcheck`: what a first play of the Rust engine's preview found wrong, each held as a check, on the page a
// player gets (the plain address). The owner's reports, in the order they came: every foe of a fight hidden, the
// game stopped for 5 to 20 s at each change of place, a hero stood a pace off his own outline, the hall of heroes
// lit as the square at noon, its roof black from above, a dark rectangle on a battleground's floor, a skill's own
// effects not drawn, and the engine stopped for good by a canvas nothing had drawn on.
import { plantedFaults } from './rustFaults';
import { settings as traceSettings } from '../../../src/perf/upload';
import { blankCanvas, lookPaintedLate, lookTakesItsMapAgain, mapPaintedLate, mapWrittenAgain } from './rustMaps';
import { grassPlacedOnce } from './rustFields';
import { goneWholeLeftOut } from './rustGone';
import { holdsMoreKeepsItsAir } from './rustGrown';
import { rangeReachesTheEngine } from './rustRange';
import { houseRuleHolds } from './rustHouseRule';
import { doorwaysLeaveTheFrame, stillSameFrame } from './rustStill';
import { brokenDownSameFrame } from './rustPartsCheck';
import { levelSwitchLeavesNothingOut, plainShaderSameFrame } from './rustPlain';
import { revealDrawnWhole, sceneWaitsItsPipelines } from './rustReveal';
import { overCanvasCleared } from './rustOver';
import { labelsByTheEngine } from './rustLabels';
import { uiAtTheScreensPixels } from './rustScreen';
import { flamesAtFewerPixels } from './rustFlames';
import { type Checked, failed, passed } from './rustPixels';
import { frames, THREE_DRAWS_MOST } from './rustFrames';
import { hallFromAbove, house, lampShadows, lightCache, shelter, sunShadowInTurns } from './rustVillageChecks';
import { glowGoneInTheFog } from './rustSight';
import { sunCastsShadows } from './rustSun';
import { airAsTheLevelAsks } from './rustAir';
import { bloodAtLowHealth, frameShotHoldsTheFrame, photoLookDrawn } from './rustLook';
import { grassBandsEdgeToEdge, grassDrawnByItsRings } from './rustGrass';
import { bodiesAsOne, drawnFor } from './rustAsOne';
import { DirectionalLight, Mat4, Node, PerspectiveCamera, Vec2, Vec3 } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import type { BiomeId } from '../../../src/data/biomes';
import { G } from '../../../src/state';
import { qualityLevel } from '../../../src/core/quality';
import { QUALITY } from '../../../src/data/quality';
import { RUST, rustSceneSize } from '../../../src/engine';
import type { Bridge } from '../../../src/engine/bridge';
import {
  bloomShareNow, sceneSamples, sceneSize,
} from '../../../src/core/renderer';
import { drawnLabels } from '../../../src/ui/overlay/layer';
import { outlineShown } from '../../../src/ui/overlay/outline';
import { projectionOf } from '../../../src/engine/globals';
import type { RoomId } from '../../../src/data/houses';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import { standAt } from './draws';
import { settleCamera } from '../../../src/core/renderer';
import { standIn } from './light';
import { foesAt } from './death';
import { crowdPlaces } from './crowd';
import { pressing } from './cast';

/** Selection of Rust renderer checks to run. */
export interface RustCheckCommand {
  biome: BiomeId;
  /** the house walked into and out of */
  room: string;
  /** foes stood before the hero in the fight */
  foes: number;
  /** the checks run, by their functions' names (every one where none is named) */
  only?: string[];
}

/** how far a shown object's place in the world may be from where its own position puts it (m) */
const PLACED_WITHIN = 1e-3;
/** how long each skill is held (frames), and how far ahead it's aimed (m) */
const CAST_FRAMES = 50;
const CAST_AHEAD = 8;

/** what an address once chose a renderer by: nothing reads them now, and nothing of the lab's may ask */
const RENDERER_QUERIES = ['renderer', 'meshlets', 'lights'];

/** the renderers the pause menu's Performance tab offers (#1323: WebGL2 where WebGPU is missing, or by choice) */
const RENDERERS = 'WebGPU, WebGL2';

/** The page is the one a player gets: the engine on the plain address, the pause menu offering its two builds. */
function playersPage(): Checked {
  const asked = RENDERER_QUERIES.filter((name) => new URLSearchParams(location.search).has(name));
  if (asked.length) return failed(`the page's address asks for a renderer (${asked.join(', ')}): there is one`);
  if (!RUST.bridge) return failed(`the engine isn't drawing: ${RUST.failed || 'not booted'}`);
  const offered = [...document.querySelectorAll('#opt-renderer button')].map(button => button.textContent);
  if (offered.join(', ') !== RENDERERS)
    return failed(`the pause menu offers ${offered.join(', ') || 'none'}, not ${RENDERERS}`);
  // (on the loading screen alone, which is gone from the page by now: from the owner, off the lobby's logo "so
  // that users dont need to stare at it all the time")
  if (document.querySelector('.logo-powered')) return failed('the logo of the lobby says Powered by Bulwark');
  return passed('the plain address draws by the engine, the pause menu offers ' + RENDERERS);
}

/** An object by its name and its parents', nearest first, up to the scene: what a list of the misplaced names. */
function pathOf(object: Node): string {
  const names: string[] = [];
  for (let at: Node | null = object; at && at !== G.scene; at = at.parent) {
    names.push(at.name || at.type);
  }
  return names.join(' < ');
}

/** Every shown object stands where its own position, turn and scale put it under its parent. */
function placedRight(where: string): Checked {
  const expected = new Mat4();
  const local = new Mat4();
  const off: string[] = [];
  let checked = 0;
  const visit = (object: Node): void => {
    if (!object.visible) return;
    // (a piece of a foe drawn as one is left unplaced unseen, placed where it's read: `models/bodyAsOne.ts`)
    if (object.userData.unplaced) return;
    if (object.parent && object.matrixAutoUpdate && object.matrixWorldAutoUpdate) {
      local.compose(object.position, object.quaternion, object.scale);
      expected.multiplyMatrices(object.parent.matrixWorld, local);
      const now = object.matrixWorld.elements;
      const apart = Math.max(...expected.elements.map((value, index) => Math.abs(value - now[index])));
      checked++;
      if (apart > PLACED_WITHIN) off.push(`${pathOf(object)} ${apart.toFixed(3)} m`);
    }
    object.children.forEach(visit);
  };
  visit(G.scene);
  if (off.length)
    return failed(
      `${where}: ${off.length} of ${checked} shown objects off their place: ${off.slice(0, 4).join(', ')}`
    );
  return passed(`${where}: all ${checked} shown objects where their positions put them`);
}

/** The engine drawing with the samples and the sun's shadow map the game's quality level asks for: at its own 4
 *  samples and 2048 whatever the level, a phone at Very low held 35 to 40 frames a second (from play). */
function quality(bridge: Bridge): Checked {
  const asked = RUST.backend === 'webgl2' ? 1 : sceneSamples() >= 4 ? 4 : 1;
  const sun = G.scene.getObjectByProperty('isDirectionalLight', true) as DirectionalLight | undefined;
  const { shadowSize, bloomShare } = bridge.levels.now();
  const temporal = QUALITY[qualityLevel()].temporalAA && RUST.tune.temporalAA > 0;
  if (bridge.handle.temporal_resolved() !== temporal) {
    return failed(`expected temporal AA ${temporal ? 'on' : 'off'} at ${qualityLevel()} on ${RUST.backend}`);
  }
  // (and its bloom at the level's share of the pixels: whole at every level, Very low drew a bloom the game
  // draws none of, 4 ms of a phone's 47 ms frame)
  if (bloomShare !== bloomShareNow()) {
    return failed(`the engine's bloom is at ${bloomShare} of the pixels each way, the level's at ${bloomShareNow()}`);
  }
  const samples = bridge.handle.scene_samples();
  if (samples !== asked) return failed(`${RUST.backend} draws ${samples} samples a pixel, expected ${asked}`);
  const reported = traceSettings().msaa;
  if (reported !== samples) return failed(`the trace reports ${reported} samples, the engine draws ${samples}`);
  // (and at the level's pixels: sized by three's own target, it drew the screen's every pixel at every level)
  const drawn = rustSceneSize();
  const wanted = sceneSize(new Vec2());
  if (drawn.width !== wanted.x || drawn.height !== wanted.y) {
    return failed(`the engine draws ${drawn.width}x${drawn.height}, the level's scene is ${wanted.x}x${wanted.y}`);
  }
  const map = sun?.shadow.mapSize.x ?? shadowSize;
  if (shadowSize !== map) return failed(`the engine's shadow map is ${shadowSize} a side, the level's ${map}`);
  const aa = temporal ? 'TAA on' : 'TAA off';
  return passed(`${RUST.backend} ${qualityLevel()}: ${samples}x, ${aa}, shadow map ${shadowSize}`);
}



/** The engine's view is the camera's own, with what the game sets on it beside its field of view: the hero
 *  selection screen draws the hall to one side of its panel (a view offset), and worked out from the field of
 *  view alone the engine's heroes stood a hero's width off the outline drawn round the one in focus. */
function viewOffsetKept(): Checked {
  const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 100);
  camera.setViewOffset(1600, 900, 300, 0, 1600, 900);
  camera.updateProjectionMatrix();
  const offset = projectionOf(camera, new Mat4()).elements[8];
  if (Math.abs(offset) < 0.1)
    return failed("a camera's view offset is lost on the engine: its frame stands off three's overlays");
  return passed("the engine's view keeps a camera's view offset (the hero selection screen's)");
}

/** Seen through his eyes, the hero's arms and what they hold are drawn (the game's pass of their own: from play,
 *  "no warrior weapon in first person"). */
async function armsThroughTheEyes(lab: Lab, bridge: Bridge, biome: BiomeId): Promise<Checked> {
  // (stood through his eyes as the lab stands a hero in a view: the view switched alone, his arms kept the world's)
  await standIn(lab, { biome, view: 'first', facing: 0, fresh: true });
  lab.drawing = true;
  await lab.step(10);
  const arms = bridge.stats.arms;
  // (a hero with no lens of his arms' own, the mage, has them drawn among the world's: nothing to hold here)
  if (!G.player.model.armsFov)
    return passed('through his eyes his arms are drawn among the world, with no lens of their own');
  if (!arms) return failed('through his eyes none of his arms or what they hold is drawn by the engine');
  return passed(`through his eyes ${arms} meshes of his arms and what they hold drawn by their own view`);
}

/**
 * In the hall from above: what's see-through and thinned by nothing is drawn solid, with what's opaque (the
 * village's walls were drawn blended, after everything, the farthest first: 2.6 ms of the square's 19 ms frame at
 * High as a phone), and the heroes' pieces cast their shadows from fewer triangles. The canary: with the switch
 * off none is drawn solid.
 */
async function solidAndCoarse(lab: Lab, bridge: Bridge): Promise<Checked> {
  await lab.step(2);
  const { solid } = bridge.stats;
  let casters = bridge.stats.casters;
  // (the shadow's fewer triangles are made a slice a frame: waited for)
  for (let frame = 0; frame < 600 && !casters; frame++) {
    await lab.step(1);
    casters = bridge.stats.casters;
  }
  // (the houses' rule set aside with it: a house's part is drawn solid whatever the switch says, `rust.houseRule`)
  const rule = RUST.tune.houseRule;
  RUST.tune.solidSee = 0;
  RUST.tune.houseRule = 0;
  await lab.step(2);
  const blended = bridge.stats.solid;
  RUST.tune.solidSee = 1;
  RUST.tune.houseRule = rule;
  await lab.step(2);
  if (!solid) return failed('nothing see-through is drawn solid: the village\'s walls blended, after everything');
  if (blended) return failed(`with the switch off ${blended} see-through records are still drawn solid`);
  if (!casters) return failed('no piece of a hero\'s casts from fewer triangles: every triangle in the shadow');
  return passed(`${solid} see-through records drawn solid, ${casters} of the heroes' pieces cast from fewer triangles`);
}

/**
 * The page's game has one canvas, the engine's, and it takes the pointer (#973: three's renderer, whose canvas lay
 * over the engine's for the world's labels and the outline, is gone; the engine draws them). Its canary: a canvas of
 * three's laid over it, as there was, is found.
 */
async function overCanvas(lab: Lab): Promise<Checked> {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    await lab.step(3);
    const wrong = canvasWrong();
    const planted = plantedCanvas();
    const caught = canvasWrong();
    planted.remove();
    const shown = `${drawnLabels().length} labels${outlineShown() ? ' and an outline' : ''}`;
    if (wrong) return failed(wrong);
    if (!caught) return failed('canary: a canvas laid over the engine\'s went unseen');
    return passed(`one canvas, the engine's, taking the pointer (${shown} drawn by it; the canary: ${caught})`);
  } finally {
    lab.drawing = drawing;
  }
}

/** What's wrong with the game's canvases, or null: one, the engine's, the game's input taking it, and the
 *  pointer at the screen's middle meeting it or the page's UI over it. */
function canvasWrong(): string | null {
  const engine = document.getElementById('rust-canvas');
  const others = [...document.querySelectorAll('#game canvas')].filter((canvas) => canvas !== engine);
  if (!engine) return 'no engine canvas on the page';
  if (G.renderer.domElement !== engine) return 'the game\'s input takes another canvas than the engine\'s';
  if (others.length) return `${others.length} more canvas${others.length > 1 ? 'es' : ''} over the game`;
  const middle = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
  if (middle instanceof HTMLCanvasElement && middle !== engine) return 'the pointer meets another canvas';
  return null;
}

/** The canary's canvas: one laid over the game's, as three's was. */
function plantedCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  document.getElementById('game')!.appendChild(canvas);
  return canvas;
}

/** Every foe of the fight is handed to the engine, and three draws none of the scene; each drawn as one. */
async function fight(lab: Lab, bridge: Bridge, foes: number): Promise<Checked[]> {
  const spots = crowdPlaces(foes, G.player.pos, G.player.facing);
  const standing = await foesAt(lab, spots, spots.map(() => 1));
  const drawing = lab.drawing;
  lab.drawing = true;
  bridge.watched = new Set();
  let three = 0;
  try {
    three = (await frames(lab, 4)).three;
  } finally {
    lab.drawing = drawing;
  }
  const watched = bridge.watched;
  bridge.watched = null;
  const hidden = standing.filter((foe) => !drawnFor(foe, watched));
  const asOne = await bodiesAsOne(standing);
  if (hidden.length)
    return [
      failed(`${hidden.length} of ${standing.length} foes aren't drawn by the engine (${hidden[0].type})`),
      asOne,
    ];
  if (three > THREE_DRAWS_MOST)
    return [failed(`in the fight three drew ${three} things of its own in a frame`), asOne];
  return [
    passed(`all ${standing.length} foes drawn by the engine, ${bridge.stats.draws} draws; three's own ${three}`),
    asOne,
  ];
}

/** Each skill on the hero's keys held in turn: nothing of it left undrawn. */
async function casts(lab: Lab, bridge: Bridge): Promise<Checked[]> {
  const hero = G.player;
  const drawing = lab.drawing;
  const checked: Checked[] = [];
  lab.drawing = true;
  try {
    for (const key of SKILL_KEYS) {
      const def = hero.skillAt(key)?.def;
      if (!def) continue;
      const ahead = new Vec3(Math.sin(hero.facing), 0, Math.cos(hero.facing)).multiplyScalar(CAST_AHEAD);
      const aim = hero.pos.clone().add(ahead);
      const undrawn = new Map<string, number>();
      const made = RUST.pipelines.made;
      for (let frame = 0; frame < CAST_FRAMES; frame++) {
        hero.cooldowns.clear();
        hero.energy = hero.stats.maxEnergy;
        hero.life = hero.stats.maxLife;
        // (let go for the last third: a drawn shot's arrow and an aimed skill's cast come as its key lifts)
        await lab.step(1, () => pressing(key, aim, frame < CAST_FRAMES * 2 / 3));
        for (const [kind, count] of bridge.skipped) undrawn.set(kind, Math.max(undrawn.get(kind) ?? 0, count));
      }
      const left = [...undrawn].map(([kind, count]) => `${kind} ${count}`).join(', ');
      // (a pipeline first asked for as a skill is cast was a hold of 2 to 4 s in play: all are to be made by
      // the warm-ups, under a loading bar)
      const late = RUST.pipelines.made - made;
      const name = `${hero.cls.id}'s ${def.name} (${key})`;
      if (left) checked.push(failed(`${name}: not drawn by the engine: ${left}`));
      else if (late) checked.push(failed(`${name}: ${late} pipelines first asked for as it was cast, not warmed`));
      else checked.push(passed(`${name} drawn whole, with pipelines made before it`));
      await lab.step(20, () => ({ aim }));
    }
  } finally {
    lab.drawing = drawing;
  }
  return checked;
}

/** Run the selected renderer checks and collect their findings. */
export async function rustCheck(lab: Lab, command: RustCheckCommand): Promise<Report> {
  const bridge = RUST.bridge;
  const said: string[] = [];
  const consoleError = console.error;
  console.error = (...parts: unknown[]) => {
    said.push(parts.map(String).join(' '));
    consoleError(...parts);
  };
  const checks: Checked[] = [];
  const only = command.only ?? [];
  const unknown = new Set(only);
  /** One check run, unless `--only` names others. */
  const held = async (name: string, check: () => Checked | Checked[] | Promise<Checked | Checked[]>): Promise<void> => {
    unknown.delete(name);
    if (!only.length || only.includes(name)) checks.push(...[await check()].flat());
  };
  await held('playersPage', playersPage);
  try {
    if (bridge) {
      // The lab's village setup can warm every skill. Test a cold sample before that setup.
      if (only.includes('strawmanWarm')) {
        const { strawmanWarm } = await import('./skillWarm');
        await held('strawmanWarm', strawmanWarm);
        if (!unknown.size) return report(lab, checks, said);
      }
      if (only.includes('spareBuild')) {
        const { spareBuild } = await import('./spareBuild');
        await held('spareBuild', spareBuild);
        if (!unknown.size) return report(lab, checks, said);
      }
      if (only.includes('colossusWarm')) {
        const { colossusWarm } = await import('./colossusWarm');
        await held('colossusWarm', colossusWarm);
        if (!unknown.size) return report(lab, checks, said);
      }
      await standAt(lab, { biome: command.biome, view: 'top', village: true, hour: 12 });
      lab.drawing = true;
      // (it swings round to him over 45 frames, which the first checks of a whole run took up: one run alone paused
      // the game with him off the screen)
      settleCamera(G.player.pos);
      await lab.step(5);
      await held('placedRight', () => placedRight('the village'));
      await held('shelter', () => shelter(bridge, 'the village', true));
      await held('quality', () => quality(bridge));
      if (only.includes('webglCalls')) {
        const { webglCalls } = await import('./webglCalls');
        await held('webglCalls', () => webglCalls(lab));
      }
      // (early, from above over the village: read later in the run, after the checks that hold a frame or a look,
      // its card read the grey of the place behind it)
      await held('mapWrittenAgain', () => mapWrittenAgain(lab));
      await held('lookPaintedLate', () => lookPaintedLate(lab));
      await held('viewOffsetKept', () => viewOffsetKept());
      await held('rangeReachesTheEngine', () => rangeReachesTheEngine(lab));
      await held('lampShadows', () => lampShadows(lab, bridge));
      await held('lightCache', () => lightCache(bridge));
      await held('grassBandsEdgeToEdge', () => grassBandsEdgeToEdge());
      await held('grassDrawnByItsRings', () => grassDrawnByItsRings());
      await held('grassPlacedOnce', () => grassPlacedOnce(lab, bridge));
      await held('sunCastsShadows', () => sunCastsShadows(lab));
      await held('airAsTheLevelAsks', () => airAsTheLevelAsks(lab));
      await held('holdsMoreKeepsItsAir', () => holdsMoreKeepsItsAir(lab));
      await held('glowGoneInTheFog', () => glowGoneInTheFog(lab));
      await held('photoLookDrawn', () => photoLookDrawn(lab));
      await held('frameShotHoldsTheFrame', () => frameShotHoldsTheFrame(lab));
      await held('lookTakesItsMapAgain', () => lookTakesItsMapAgain(lab, bridge));
      await held('hallFromAbove', () => hallFromAbove(lab, bridge));
      await held('solidAndCoarse', () => solidAndCoarse(lab, bridge));
      await held('flamesAtFewerPixels', () => flamesAtFewerPixels(lab, bridge));
      await held('sunShadowInTurns', () => sunShadowInTurns(lab, bridge));
      await held('overCanvas', () => overCanvas(lab));
      await held('overCanvasCleared', () => overCanvasCleared(lab));
      await held('labelsByTheEngine', () => labelsByTheEngine(lab));
      await held('uiAtTheScreensPixels', () => uiAtTheScreensPixels(lab));
      await held('house', () => house(lab, bridge, command.room as RoomId));
      await held('blankCanvas', () => blankCanvas(lab, bridge));
      await held('mapPaintedLate', () => mapPaintedLate(lab, bridge));
      await held('levelSwitchLeavesNothingOut', () => levelSwitchLeavesNothingOut(lab));
      await held('plainShaderSameFrame', () => plainShaderSameFrame(lab));
      await held('sceneWaitsItsPipelines', () => sceneWaitsItsPipelines(lab));
      await held('revealDrawnWhole', () => revealDrawnWhole(lab));
      await held('stillSameFrame', () => stillSameFrame(lab));
      await held('brokenDownSameFrame', () => brokenDownSameFrame(lab, bridge));
      await held('doorwaysLeaveTheFrame', () => doorwaysLeaveTheFrame(lab, bridge));
      await held('goneWholeLeftOut', () => goneWholeLeftOut(lab, bridge));
      await held('houseRuleHolds', () => houseRuleHolds(lab));
      // (none of the fight's asked for: its run isn't set up)
      if (only.length && !unknown.size) return report(lab, checks, said);
      await standIn(lab, { biome: command.biome, view: 'third', facing: 0, fresh: true });
      lab.drawing = true;
      await lab.step(5);
      await held('placedRight', () => placedRight(`the ${command.biome}`));
      await held('shelter', () => shelter(bridge, `the ${command.biome}`, false));
      // (in a run: the lobby shows no low-Health look)
      await held('bloodAtLowHealth', () => bloodAtLowHealth(lab));
      await held('fight', () => fight(lab, bridge, command.foes));
      await held('casts', () => casts(lab, bridge));
      await held('armsThroughTheEyes', () => armsThroughTheEyes(lab, bridge, command.biome));
    }
  } finally {
    console.error = consoleError;
    lab.drawing = false;
  }
  if (unknown.size) throw new Error(`lab: rustcheck: no check is called ${[...unknown].join(', ')}`);
  // (last, with the checks' own ear off the console: a plant says a panic there)
  if (bridge && !only.length) {
    lab.drawing = true;
    const faults = await plantedFaults(lab);
    lab.drawing = false;
    checks.push(
      faults.problems.length ? { line: `  WRONG: ${faults.line}`, problems: faults.problems } : passed(faults.line)
    );
  }
  return report(lab, checks, said);
}

/** The checks' report, what the console said while they drew among its problems. */
async function report(lab: Lab, checks: Checked[], said: string[]): Promise<Report> {
  const problems = checks.flatMap((check) => check.problems);
  for (const line of new Set(said)) problems.push(`said while drawing: ${line.slice(0, 600)}`);
  const pictured = await lab.screen(`the ${G.player.cls.id}'s fight as the check left it`);
  const head = `the Rust engine's check, as the ${G.player.cls.id}: ${checks.length - problems.length} of ` +
    `${checks.length} hold`;
  const moments = [...checks.flatMap((check) => check.moments ?? []), pictured];
  return { text: [head, ...checks.map((check) => check.line)].join('\n'), problems, moments };
}
