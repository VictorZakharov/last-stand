// The game's world drawn by the Rust engine (Bulwark, `pkg/`, VictorZakharov/last-stand#973). The world is the
// engine's as it changes (`stage.ts`): a node under it is the engine's node from the moment it comes under it, a
// mesh's records are kept on its node (`draws.ts`), and a frame writes only what moved and what changed, then the
// frame's globals (camera, sun and its shadow's view, sky, point lights, fog) and the particles. Nothing walks the
// world each frame.
// Its parts, each a module beside it: what they share (`core.ts`), the nodes (`stage.ts`), the draws (`draws.ts`),
// the maps (`maps.ts`), the materials (`materials.ts`), the geometry and bones (`geometry.ts`), the lights
// (`lights.ts`), the kinds of see-through (`seeKinds.ts`), the particles (`sprites.ts`), the foes drawn as one
// (`bodies.ts`) and the frame's globals (`globals.ts`). Here: a frame drawn or written down.
import type { Geometry, Material, Mesh, Node, PerspectiveCamera, Texture, VolumeTexture, World } from './api/index.ts';
import type { Engine, InitOutput } from './pkg/bulwark';
import { writeOutlined } from './outlined';
import type { LookHost } from './index';
import { perfClock } from '../core/perfClock';
import { shownPlace, shownPointLights } from '../core/webgpu';
import { Core, MAX_MAP, RECORD } from './core';
import { Geometries } from './geometry';
import type { MeshClusters } from './clusters';
import { lookOf } from './custom';
import { Ahead } from './ahead';
import { LampShadows } from './lampShadows';
import { AHEAD, engineWorkDone } from './pipelinesAside';
import { SHADING_WAITS } from './shadingWaits';
import { G } from '../state';
import { syncHeroesAsOne } from '../entities/models/heroAsOne';
import { lampShadowsAllowed } from '../core/lamps';
import { LightCache } from './lightCache';
import { Air } from './air';
import { worldGrade } from './worldGrade';
import { greyed } from './greyGrade';
import { Marks } from './marks';
import { GLOBALS, PLAIN_GRADE, TUNE, shadowSizeOf, writeGlobals, type Grade } from './globals';
import { Levels } from './levels';
import { FrameLook } from './frameLook';
import { Lights } from './lights';
import { Bodies } from './bodies';
import { Draws } from './draws';
import { meshesAskedInDraw, type AskedInDraw } from './askedInDraw';
import { Maps } from './maps';
import { Materials, type AnyMaterial, type MaterialsLooked } from './materials';
import { SEE_FLAGS, SeeKinds } from './seeKinds';
import { Sprites } from './sprites';
import { Stage } from './stage';
import { clusteredBefore, clusteredCut } from './clustered';
import { crowdHost } from './crowd';
import { recording, Tape, TAPE } from './tape';
import { uiDidRender } from './ui';
import { chairFieldFrame } from './chairFieldGate';

export { TUNE, type Grade } from './globals';
export type { FrameStats } from './core';

export class Bridge {
  private core: Core;
  private lastView = '';
  /** The engine's handle, for the calls of the parts kept apart from the bridge (the overlay: engine/overlay.ts). */
  get handle(): Engine { return this.core.engine; }
  /** The engine's memory's size (bytes): a WebAssembly memory only grows (`lab memory` holds it across waves). */
  get memoryBytes(): number { return this.core.memory.byteLength; }
  private maps: Maps;
  private seeKinds: SeeKinds;
  private materials: Materials;
  private geometries: Geometries;
  private lit: Lights;
  private lampShadows: LampShadows;
  private lightCache: LightCache;
  /** the light in the air (`air.ts`) */
  private readonly air: Air;
  /** the marks laid on the ground (`marks.ts`) */
  private readonly marks: Marks;
  /** what the quality level asks of the engine (`levels.ts`) */
  readonly levels: Levels;
  private readonly frameLook: FrameLook;
  private particles: Sprites;
  /** the world's nodes in the engine (`stage.ts`), and what their meshes draw (`draws.ts`) */
  readonly stage: Stage;
  readonly draws: Draws;
  /** the foes drawn as one (`bodies.ts`) */
  readonly bodies: Bodies;
  /** what a frame handed over and drew */
  readonly stats: Core['stats'];
  /** what the last frame asked of its materials, by look (a harness's) */
  get materialsLooked(): MaterialsLooked { return this.materials.counted; }
  /** the version of `volume` the engine holds, -1 for none (a harness's) */
  volumeHeld(volume: VolumeTexture): number { return this.materials.volumeHeld(volume); }
  /** what wasn't handed over, by its kind, on the last frame */
  readonly skipped: Core['skipped'];
  /** how many of each the engine holds */
  readonly held: Core['held'];
  /** what's handed over ahead of its first frame (`ahead.ts`) */
  readonly ahead: Ahead;
  /** A harness's: whether the engine holds a map of `texture` now (`lab knownlands`, `lab foeplates`). */
  mapHeld(texture: Texture): boolean {
    return this.maps.holds(texture);
  }

  /** A harness's: the meshes handed to the engine since it was set (`lab rustcheck`: every foe of a fight drawn). */
  watched: Set<Node> | null = null;

  constructor(engine: Engine, wasm: InitOutput) {
    const core = this.core = new Core(engine, wasm);
    this.maps = new Maps(core);
    this.seeKinds = new SeeKinds(core);
    this.materials = new Materials(core, this.maps, this.seeKinds);
    this.geometries = new Geometries(core);
    this.lit = new Lights(core);
    this.lampShadows = new LampShadows(core);
    this.lit.lampSlot = (lamp) => this.lampShadows.slot(lamp);
    this.lit.lampTaking = () => this.lampShadows.taking;
    this.lightCache = new LightCache(core);
    this.air = new Air(core);
    this.marks = new Marks(core);
    this.levels = new Levels(core);
    this.frameLook = new FrameLook(core, this.maps);
    this.ahead = new Ahead(core, this.geometries, this.materials);
    this.lit.lampReach = this.lampShadows.reachOf = (lamp, reach) => this.lightCache.reachOf(lamp, reach);
    this.lit.ownReach = this.lampShadows.ownReachOf = (light) => this.lightCache.ownReach(light);
    this.lit.ownSlot = (light) => this.lampShadows.ownSlot(light);
    this.particles = new Sprites(core);
    this.draws = new Draws(core, this.materials, this.geometries, this.seeKinds);
    this.ahead.prepared = (mesh) => this.draws.writeAhead(mesh);
    this.stage = new Stage(core, wasm, this.draws);
    crowdHost({ engine: core.engine, wasm, posedBy: (crowd) => { this.stage.crowd = crowd; } });
    this.bodies = new Bodies(core, this.draws);
    this.stats = core.stats;
    this.skipped = core.skipped;
    this.held = core.held;
  }

  /** What's kept of what was handed over forgotten: the next frame hands everything over again. */
  private forget(): void {
    this.core.preparation.reset();
    this.bodies.forget();
    this.draws.forget();
    this.geometries.forget();
    this.maps.forget();
    this.materials.forget();
  }

  /**
   * A frame drawn and written down as a tape (`tape.ts`): everything handed over anew, its maps no larger than
   * `mostMap` a side, for the engine's own harness to draw with no browser. The engine keeps what was handed over
   * before and for the tape too (a harness's page, not a player's: nothing is dropped).
   */
  capture(width: number, height: number, mostMap: number, ...frame: Parameters<Bridge['draw']>): Blob {
    const core = this.core, engine = core.engine, tape = new Tape(width, height);
    core.engine = recording(engine, tape);
    core.tape = tape;
    core.mostMap = mostMap;
    this.forget();
    try {
      this.draw(...frame);
    } finally {
      core.engine = engine;
      core.tape = null;
      core.mostMap = MAX_MAP;
      this.forget();
    }
    return tape.blob();
  }

  /**
   * Every frame from now on written down as a tape and handed to `taken` as it's drawn (null: none from now on), each
   * holding what was handed over since the one before: the first everything, as `capture`'s. A harness's (the lab's
   * headless host, tools/lab/headless): the engine runs for its CPU side alone and the tapes are drawn natively by
   * Bulwark's frame server, which keeps what each hands over.
   */
  streamTapes(width: number, height: number, taken: ((tape: Blob) => void) | null): void {
    const core = this.core;
    if (!taken) {
      core.engine = this.streamed ?? core.engine;
      core.tape = null;
      core.streaming = false;
      this.streamed = this.tapeTaken = null;
      this.forget();
      return;
    }
    let tape = new Tape(width, height);
    // (one recording for the whole run, writing on the frame's own tape)
    const writer = { call: (op: number, args: Parameters<Tape['call']>[1]) => tape.call(op, args) } as Tape;
    this.streamed ??= core.engine;
    core.engine = recording(this.streamed, writer, true);
    core.tape = tape;
    core.streaming = true;
    this.forget();
    this.tapeTaken = () => {
      const done = tape;
      tape = core.tape = new Tape(width, height);
      taken(done.blob());
    };
  }
  /** the engine as it was before `streamTapes` wrapped it, and what hands a streamed frame's tape on */
  private streamed: Engine | null = null;
  private tapeTaken: (() => void) | null = null;

  /**
   * The frame just drawn written on `tape` as the engine drew it: the page's records, then those its nodes, its
   * crowd and its kept records drew, with their bones and bodies (`drawn_records`). The page's own records alone
   * were most of a frame once; the game draws through the nodes since, and a fight's tape held one record.
   * `TAPE.pageOnly` writes the page's alone, as it was: a lab canary's.
   */
  private tapeFrame(tape: Tape, globals: Float32Array, clear: readonly number[]): void {
    const core = this.core, engine = core.engine;
    if (TAPE.pageOnly) {
      tape.frame(core.records.slice(0, core.count * RECORD), core.bones.slice(0, core.boneFloats), globals, clear);
      return;
    }
    const records = Float32Array.from(engine.drawn_records());
    const bones = Float32Array.from(engine.drawn_bones());
    tape.frame(records, bones, globals, clear, Float32Array.from(engine.drawn_bodies()));
  }

  /** `geometry`'s clusters said to the engine's pool (`clusters.ts`; null: none). */
  setClusters(geometry: Geometry, clusters: MeshClusters | null): void {
    this.geometries.clustered.set(geometry, clusters, this.geometries.idOf(geometry));
  }

  /** The most of the screen's pixels a pooled thing's level may be off its surface by (the engine's 1 at first). */
  setPoolPixels(most: number): void {
    this.core.engine.set_pool_pixels(most);
  }

  /** What the pool drew last frame: its things, its draws and its triangles (the levels chosen, before the cut). */
  poolDrawn(): { things: number; draws: number; triangles: number; clusters: number; kept: number } {
    // (the clusters its levels held and those the GPU's cut kept in view, read back a frame or two late)
    const [things, draws, triangles, clusters = 0, kept = 0] = this.core.engine.pool_drawn();
    return { things, draws, triangles, clusters, kept };
  }

  /** A harness's: the pool's vertex buffer in bytes, as made, as taken and as taken by meshes let go, the meshes
   *  it refused for want of room (each drawn as any mesh: past the device's largest buffer, #1595), and its cut's
   *  buffers in bytes (the frame's draws and their corners). */
  poolHeld(): { made: number; taken: number; lost: number; refused: number; cut: number } {
    const [made = 0, taken = 0, lost = 0, refused = 0, cut = 0] = this.core.engine.pool_held();
    return { made, taken, lost, refused, cut };
  }

  /** A harness's: the pool's buffers held to `bytes` at most from now on, as a smaller device's limit holds them. */
  setPoolMost(bytes: number): void {
    this.core.engine.set_pool_most(bytes);
  }

  /** A harness's: what the last frame's planned draws drew, by the engine's mesh, the scene's triangles and the sun's
   *  shadow's (the pool's, the placed fields' and the lamps' aren't among them), and a geometry's id to name them by. */
  drawnByMesh(): { mesh: number; scene: number; sun: number }[] {
    const flat = this.core.engine.drawn_by_mesh();
    const drawn: { mesh: number; scene: number; sun: number }[] = [];
    for (let at = 0; at + 2 < flat.length; at += 3) drawn.push({ mesh: flat[at], scene: flat[at + 1], sun: flat[at + 2] });
    return drawn;
  }

  /** `geometry`'s id in the engine (0: never handed over), for a harness naming what `drawnByMesh` lists. */
  geometryIdOf(geometry: Geometry): number {
    return this.geometries.idOf(geometry);
  }

  /** `material`'s pipelines in the engine's pool made now, ahead of its first pooled draw (the engine's
   *  `ready_material_pooled`): for a piece the pool may take, as its hero is built. The pool makes them only as a
   *  material first comes into its cut, and a hero's two-sided piece came into it far into a fight. */
  readyPooled(geometry: Geometry, material: AnyMaterial): void {
    this.ahead.poolMay(geometry, material);
  }

  /** Whether the engine draws `geometry` by its clusters. */
  clustersSaid(geometry: Geometry): boolean {
    return this.geometries.clustered.said(geometry);
  }

  /** Whether the engine refused `geometry`'s clusters: drawn as any geometry since. */
  clustersRefused(geometry: Geometry): boolean {
    return this.geometries.clustered.refused(geometry);
  }

  /** Whether the engine draws `geometry` by its clusters. */
  clustersDrawn(geometry: Geometry): boolean {
    return this.geometries.clustered.drawn(geometry);
  }

  /** `mesh`'s geometry's id in the engine, by the attribute its look places it by (0: none yet). */
  private meshIdOf(mesh: Mesh): number {
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    return this.geometries.geometryId(mesh.geometry, material ? lookOf(material)?.position : undefined, mesh);
  }

  /** `mesh`'s records in this frame alone (a lamp's casters, an outline). */
  private addMesh(mesh: Mesh): void {
    this.draws.recordNow(mesh);
  }

  /** The first `lamps` lamps' shadows asked for, of `casters` (`lampShadows.ts`): drawn a lamp a frame. They light
   *  `place`, the light cache's while it's shown. */
  bakeLamps(casters: Mesh[], lamps: number, place: Node): void {
    this.lampShadows.ask(casters, lamps);
    this.lightCache.ask(casters, place);
  }
  /** Upload light-cache shadow-caster geometries in paced slices before the first live draw. */
  warmLampCasters(): Promise<void> {
    return this.ahead.handOver(this.lightCache.castersList());
  }
  /** The covered village draw has already supplied all the casters. Advance its
   *  remaining light slices without redrawing the scene each time. Keep one submit
   *  in flight and leave the next draw in charge as soon as rendering resumes. */
  async bakeWhileCovered(): Promise<void> {
    const frame = this.core.frame;
    while (this.lightCache.baking()) {
      await engineWorkDone();
      if (this.core.frame !== frame || !this.lightCache.baking()) return;
      if (this.lightCache.step(mesh => this.addMesh(mesh), this.levels.plainLevel)) this.lampShadows.again();
    }
  }
  /** Whether the shown place's still lights are being baked, a step a frame. */
  get lightBaking(): boolean { return this.lightCache.baking(); }
  /** A harness's: the meshes drawn by batches whose pipeline a frame's draw met first (`askedInDraw.ts`). */
  askedInDraw(scene: Node): AskedInDraw[] {
    return meshesAskedInDraw(this.core, this.materials, this.geometries, scene);
  }
  /** A harness's: the lamps in the engine's light cache and its last bake (`lightCache.ts`). */
  lightCacheNow(): ReturnType<LightCache['now']> { return this.lightCache.now(); }
  /** A harness's: whether the light cache has a multi-frame bake under way (`lightCache.ts`). */
  lightCacheBaking(): boolean { return this.lightCache.baking(); }
  /** A harness's: whether light-cache bakes finish synchronously on the next draw (`lightCache.ts`). */
  setLightCacheSync(on: boolean): void { this.lightCache.setSyncBake(on); }
  /** A harness's: how many lamps' shadows are drawn, and how many wait. */
  lampShadowsNow(): ReturnType<LampShadows['now']> { return this.lampShadows.now(); }
  /** A harness's: every lamp's shadow of what stands still asked again, drawn a lamp a frame (a canary's). */
  lampShadowsAgain(): void { this.lampShadows.again(); }
  /** A harness's: the last frame's point lights, a line each (`Lights.pointLines`). */
  pointLines(): string[] { return this.lit.pointLines(); }

  /** The page's shaders' names by the engine's ids for them. */
  shaderNames(): Map<number, string> { return this.materials.shaderNames(); }

  /** A harness's: whether a see-through material is drawn solid this frame, with what's opaque. */
  drawnSolid(material: Material): boolean { return (this.seeKinds.flagsOf(material) & SEE_FLAGS.solid) !== 0; }

  /** A harness's: a material's see-through flags this frame, as its records carry them (`SEE_FLAGS`). */
  seenFlags(material: Material): number { return this.seeKinds.flagsOf(material); }

  /** A harness's: how many kinds of see-through the engine holds, and how many of them thin anything this frame (a
   *  hole, a share of the whole, a door open). */
  seeKindsNow(): { held: number; thinning: number } { return this.seeKinds.now(); }

  /** A harness's: how many point lights the last frame was lit by (a place's own, the effects', the lamps'). */
  pointsNow(): number { return this.lit.points; }

  /** A harness's: the point lights the last frame was lit by as the engine was handed them, 8 numbers each (its
   *  place, its reach, its colour times its intensity, its decay and shadow's slot). */
  pointLightsNow(): Float32Array {
    return this.core.globals.slice(GLOBALS.points, GLOBALS.points + this.lit.points * 8);
  }

  /** A harness's: the shelter as the last frame had it (its box's least x and z and its most, the sky's share under
   *  it, its walls' tops). */
  shelterNow(): number[] { return this.lit.shelterNow(); }

  /** The lights the last frame was drawn under, as the globals hold them: for a report. */
  lights(): string { return this.lit.report(); }

  /** The lamps' and the places' casting lights' shadows for the frame, drawn ahead of it. */
  private lampsAhead(camera: PerspectiveCamera, shadowHeld: boolean): void {
    const add = (mesh: Mesh): void => this.addMesh(mesh);
    // (a lamp's shadow drawn ahead of the frame, whose own records are written over its casters')
    this.lampShadows.facesNow.still = this.lampShadows.facesNow.movers = 0;
    if (this.lightCache.step(add, this.levels.plainLevel)) this.lampShadows.again();
    if (!this.lampShadows.enabled(lampShadowsAllowed())) return;
    // (the shown place's own casting lights: asked again as the place, its lights or its props change)
    this.lampShadows.keepOwn(shownPlace(), shownPointLights(), AHEAD.propsRev, camera.position);
    this.lampShadows.step(add);
    // (only where the level reads the lamps' shadows at all: drawn at Very low, where nothing read them, the
    // movers' faces were 12 passes a frame for nothing, a phone's GPU split from 15% outside the frame to 48%)
    const moving = TUNE.lampShadows > 0 && TUNE.points;
    this.lampShadows.moved(moving ? G.players.map((player) => player.obj) : [], shadowHeld);
  }

  /** The frame's lights: the world's shown, and in the game's own world the shown place's (asked of the game) and the
   *  lamps. A scene drawn apart (a portrait, the lab's studio) is lit by its own alone: lit by the place's too, Bertram's
   *  portrait, staged where he stands in the tavern, took its hearth's and candles' light over the portrait's own,
   *  his shirt blown white and his face orange (from play: "looks oversaturated or burnt"). */
  private lightsNow(apart: boolean): void {
    for (const light of this.stage.lights) {
      // (the rig's copies of the shown place's lights are its own: the place's are added after)
      if (!light.userData.rigged && this.stage.seen(light)) this.lit.add(light);
    }
    if (apart) return;
    for (const light of shownPointLights()) this.lit.add(light);
    this.lit.addLamps();
  }

  /** A frame nothing reads passed over (a harness's, `RUST.passing`): what the game reads back of one drawn, the world's
   *  matrices, and the count of frames the heroes' merged meshes wait by. */
  passOver(world: World, camera: PerspectiveCamera): void {
    if (world === G.scene) syncHeroesAsOne(camera.position);
    world.updateMatrixWorld();
    camera.updateMatrixWorld();
  }

  /** A frame of `world` from `camera`, drawn by the engine. */
  draw(world: World, camera: PerspectiveCamera, time: number, _host: LookHost | null = null,
    grade: Grade = PLAIN_GRADE): void {
    const began = perfClock.now();
    const core = this.core, stats = core.stats;
    core.frame++;
    core.count = core.boneFloats = 0;
    core.skipped.clear();
    stats.newMeshes = stats.movedMeshes = stats.newTextures = stats.newMaterials = stats.arms = 0;
    if (world === G.scene) syncHeroesAsOne(camera.position);
    this.stage.show(world);
    this.draws.begin({ camera, arms: grade.arms ?? null, grade });
    this.lit.begin();
    this.lampsAhead(camera, !!grade.shadowHeld);
    this.stage.place();
    const placed = perfClock.now();
    core.freshViews();
    core.globals.fill(0, GLOBALS.camPos, GLOBALS.floats);
    this.bodies.sync();
    // (the meshes drawn as clusters, their own records left for their shadows: `clustered.ts`)
    clusteredBefore();
    this.draws.frame((node) => this.stage.seen(node));
    stats.solid = this.draws.solid;
    stats.casters = this.draws.casters;
    stats.arms = this.draws.arms;
    // (what the page outlines, its records again beside the frame's for the outline's mask alone)
    if (!core.tape) writeOutlined(core, (mesh) => this.draws.recordNow(mesh, true), (mesh) => this.meshIdOf(mesh));
    if (this.watched) this.watch(this.watched);
    // (the light cache is read by a pixel's place in the world: put out for a scene apart, as the lamps are)
    const apart = world !== G.scene;
    const outdoors = !apart && (!G.arena.room || G.arena.roomOutdoors) && !G.arena.hallShown;
    const daylight = outdoors ? G.arena.villageDaylight : 0;
    if (outdoors) grade = worldGrade(grade, G.arena.place, daylight);
    grade = greyed(grade);
    this.lightsNow(apart);
    if (apart) this.lightCache.dark();
    else this.lightCache.tell();
    this.seeKinds.write();
    const clear = writeGlobals(core.globals, world, camera, time, this.lit, grade);
    // (the chair field, PR 1537's demonstration: its cut asked for with this frame's view while its room is shown)
    chairFieldFrame(core.engine, core.globals.slice(0, 19), !apart && G.arena.room === 'chairs',
      (material) => this.materials.materialId(material));
    // (a frame whose sun casts no shadow — e.g. an offscreen portrait with a default 512 DirectionalLight — must keep
    // the engine's current shadow map size so it never destroys and reallocates the main scene's 3072x3072 shadow maps)
    this.levels.tell(grade, this.lit.sun?.castShadow ? shadowSizeOf(this.lit.sun) : 0);
    // The same camera can enter a different world without moving. Portraits, photo captures and
    // diagnostic renders must never borrow the world's history or leave their pixels in it.
    const temporal = grade.temporalAA && TUNE.temporalAA > 0 && !TUNE.debug
      && !apart && camera === G.camera && !grade.look?.photo;
    const view = temporal ? `${G.arena.place}/${G.arena.room}/${G.arena.hallShown}/${!!grade.arms}` : '';
    if (temporal) core.engine.set_temporal_selective(TUNE.temporalAA === 1);
    core.engine.set_temporal_aa(!!temporal, this.lastView !== view);
    this.lastView = view;
    // (the meshes drawn as clusters: their cut asked for with this frame's view, `clustered.ts`)
    clusteredCut(core.engine, core.globals, apart ? null : world,
      (material) => this.materials.materialId(material));
    this.air.tell(grade.airCells ?? 0, apart, G.arena?.place, outdoors && !grade.lite, daylight);
    this.marks.tell(apart);
    this.frameLook.tell(grade);
    this.particles.send();
    core.freshViews();
    const written = perfClock.now();
    // (the globals as the page wrote them, before the engine's render puts the sun's held view in them)
    const globalsSent = core.tape ? core.globals.slice() : null;
    // (none of the scene's nodes with `rust.scene` 0, a profile's: the count of records alone left them all drawn,
    // the scene the engine's own since #973, and "every mesh of the scene" read 0.0 ms on a phone)
    core.engine.hide_nodes(TUNE.scene <= 0);
    SHADING_WAITS.tell(core.engine);
    core.engine.render(TUNE.scene > 0 ? core.count : 0, core.boneFloats, clear[0], clear[1], clear[2]);
    uiDidRender();
    if (core.tape && globalsSent) this.tapeFrame(core.tape, globalsSent, clear);
    this.tapeTaken?.();
    const drawn = perfClock.now();
    const [draws, shadowDraws, objects, culled, triangles, gpuMs, gpuReads, gpuBusy, shadowTriangles, shadowsKept,
      lowDraws, lightsLeftOut, fieldKept, fieldCounted] = core.engine.stats();
    Object.assign(stats, {
      still: 0, records: core.count + this.bodies.drawn().records, draws, shadowDraws, objects, culled, triangles, gpuMs,
      gpuReads, gpuBusy, shadowTriangles, shadowsKept, lowDraws, lightsLeftOut, fieldKept, fieldCounted,
      placeMs: placed - began, walkMs: written - placed, engineMs: drawn - written,
      lampFaces: this.lampShadows.facesNow.still, moverFaces: this.lampShadows.facesNow.movers,
    });
  }

  /** The engine's own counts taken of a frame it drew over a still scene (`render_over`): the scene's draws in it
   *  and the GPU's time as its clock comes back. Left untaken, the performance overlay showed the last whole frame's
   *  GPU time for as long as the game stayed paused (from play: "we have 16ms GPU when pause menu is open"). */
  overDrawn(): void {
    const [draws, shadowDraws, , , triangles, gpuMs, gpuReads, gpuBusy, shadowTriangles] = this.core.engine.stats();
    Object.assign(this.core.stats, { still: 1, draws, shadowDraws, triangles, gpuMs, gpuReads, gpuBusy,
      shadowTriangles });
  }

  /** Every mesh drawn this frame added to `watched` (a harness's). */
  private watch(watched: Set<Node>): void {
    this.draws.eachDrawn((mesh) => {
      if (this.stage.seen(mesh)) watched.add(mesh);
    });
  }
}
