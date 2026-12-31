// What the scene holds handed to the engine ahead of its first frame: each mesh's geometry, its materials with
// their maps, and the pipeline each will draw with, so a place first shown, a warm-up's sample or a skill's
// effect first cast compiles nothing in the frame it's first drawn in.
import type { Geometry, InstancedGeometry, Material, Mesh, Node, SkinnedMesh, World } from './api/index.ts';
import { perfClock } from '../core/perfClock';
import type { SeeThrough } from '../core/seeThrough';
import { liesInLayers } from '../core/inLayers';
import type { Core } from './core';
import { lookOf } from './custom';
import { CROWD_CLOSE, IN_CROWD, TUNE } from './globals';
import { isEffect } from './quarter';
import type { Geometries } from './geometry';
import type { AnyMaterial, Materials } from './materials';
import { AHEAD, ASKING, HANDED, handOverPaced, PIPELINES } from './pipelinesAside';
import { canAssemble, stageMeshes } from './pkg/bulwark.js';
import { isLettered } from '../core/lettered';

/** `mesh`'s path up its parents, each by its name or type: what a dev build's census names it by. */
function meshPath(mesh: Mesh): string {
  const names: string[] = [];
  for (let at: Node | null = mesh; at; at = at.parent) names.unshift(at.name || at.type);
  return names.join(' / ');
}

/** the frames `walk` rests after a walk of the whole scene before it looks again; under the loading screens a few
 *  alone (`AHEAD_REST_LOADING`): the boot adds to the scene after a walk there, and resting 600 frames the village's
 *  shadow caster, its chest's hoard and the rooms' casters were first met as the lobby showed, 125k vertices among
 *  them, frames of 100 to 170 ms with the CPU 4 times slower (`npm run stalls -- --scenario lobby --cpu-slowdown 4
 *  --read "window.__slowMeshes()"`, `slowMeshes.ts`) */
const AHEAD_REST = 600;
const AHEAD_REST_LOADING = 4;

/** What of a mesh has a turn of its own as it's handed over: this much for the GPU, some 2 ms of the page's time. */
const TURN_BYTES = 1 << 20;

/** Whether `mesh` is one the engine draws in a way of its own, with nothing to hand over. */
const notPrepared = (mesh: Mesh): boolean => !!mesh.userData.particles || mesh.name === 'dazed stars';

/** Whether `material`'s kind of see-through may be drawn as a layer of which the nearest alone is (`flagsOf` in
 *  seeKinds.ts: a roof's own layers, and a house's part under the houses' rule that isn't a column). */
function mayLayer(material: Material): boolean {
  const see = (material as Material & { seeThrough?: SeeThrough }).seeThrough;
  if (liesInLayers(material)) return true;
  return !!see?.blended && (!!see.oneLayer || (!!see.cover && !see.reach));
}

/** Whether `material` is a column's under the houses' rule: thinned as one, drawn under the layers. */
function standsUnder(material: Material): boolean {
  const see = (material as Material & { seeThrough?: SeeThrough }).seeThrough;
  return !!see?.blended && !!see.cover && !!see.reach;
}

/** The rooms' own pipelines (a room's roof and walls drawn in two rounds while he stands in it): whether a walk
 *  of the whole scene has asked for them, and whether they've all compiled since. Till then a room is drawn as
 *  from outside it (`SeeKinds.write`): drawn in two rounds with its pipelines still compiling, the hall was
 *  left out of the frames he walked in on. */
export const ROOMS = { asked: false, ready: false };

/** Whether `mesh` is of a body marked `IN_CROWD`. */
function inCrowd(mesh: Mesh): boolean {
  for (let at: Node | null = mesh; at; at = at.parent) if (at.userData[IN_CROWD]) return true;
  return false;
}

export class Ahead {
  private stack: Node[] = [];
  private rest = 0;
  /** whether the loading screens were done with when this walk began (it asks for the rooms' pipelines then),
   *  and whether a walk has begun since they were */
  private late = false;
  private begunLate = false;
  /** the places this walk passes over (`AHEAD.passedOver`) */
  private passed: ReadonlySet<Node> | null = null;
  /** each effect's material met (its id, skinned, counted), by `id|skinned|counted`, till its pipeline at a
   *  quarter of the pixels is asked for (`readyQuarters`); after, each is asked for as it's met */
  private quarters = new Map<string, [number, boolean, boolean]>();
  private quartersAsked = false;
  /** each material met (its id, skinned, counted, an effect's), by `id|skinned|counted`, till its look's own
   *  pipelines are asked for (`readyQuarters`); one met after stays drawn by the joined ones */
  private aparts = new Map<string, [number, boolean, boolean, boolean]>();

  /** told of each mesh handed over: its first records written then where they wait (`Draws.writeAhead`) */
  prepared: (mesh: Mesh) => void = () => {};

  /** the geometries the pool may draw one day (`poolMay`), and the materials made ready on each geometry: the pool
   *  draws whatever mesh has a geometry it holds the clusters of, with that mesh's material */
  private mayPool = new WeakSet<Geometry>();
  private readiedOn = new WeakMap<Geometry, Set<number>>();
  private readonly webgl: boolean;
  constructor(private core: Core, private geometries: Geometries, private materials: Materials) {
    this.webgl = core.engine.backend() === 'webgl2';
  }

  /**
   * `geometry` one the pool may draw (a hero's piece, as he's built): the pool's pipelines made now for every material
   * made ready on it, and for any made ready on it after. The pool makes a material's as it first comes into its cut,
   * and Hailfletch's arrows, sharing the bow's arrows' geometry in a material of their own, were first pooled far into
   * a fight: three pipelines asked for in play (`lab perf arrowRain`, frame 101).
   */
  poolMay(geometry: Geometry, material: AnyMaterial): void {
    if (this.core.engine.backend() !== 'webgpu') return;
    this.mayPool.add(geometry);
    this.readyPooledMaterial(material);
    for (const readied of this.readiedOn.get(geometry) ?? []) this.core.engine.ready_material_pooled(readied);
  }

  /** Request only the clustered variants, before the first matching piece has a geometry. */
  readyPooledMaterial(material: AnyMaterial): void {
    const id = this.materials.materialId(material);
    if (id) this.core.engine.ready_material_pooled(id);
  }

  /** The village's rigid draws need no geometry to begin compiling. */
  readyRigidMaterial(material: AnyMaterial): void {
    const id = this.materials.materialId(material);
    if (id) this.core.engine.ready_material(id, false, false);
  }

  /** A material's pipeline for a counted draw (a crowd's one mesh), asked before there's a geometry. */
  readyCountedMaterial(material: AnyMaterial): void {
    const id = this.materials.materialId(material);
    if (id) this.core.engine.ready_material(id, false, true);
  }

  /** The rigid, skinned and clustered draws share the material. None needs its geometry to compile. */
  readyBodyMaterial(material: AnyMaterial, pooled: boolean): void {
    const id = this.materials.materialId(material);
    if (!id) return;
    this.core.engine.ready_material(id, false, false);
    this.core.engine.ready_material(id, true, false);
    if (pooled) this.core.engine.ready_material_pooled(id);
  }

  /** `id` made ready on `geometry`: its pool's pipelines too where the pool may draw it. */
  private readiedFor(geometry: Geometry, id: number): void {
    let ids = this.readiedOn.get(geometry);
    if (!ids) this.readiedOn.set(geometry, ids = new Set());
    if (ids.has(id)) return;
    ids.add(id);
    if (this.mayPool.has(geometry)) this.core.engine.ready_material_pooled(id);
  }

  /**
   * What the scene holds that the engine hasn't met handed over ahead of its first frame, hidden or not, for up to
   * `budget` ms a call: each mesh's geometry, its materials with their maps, and the pipeline each will draw with.
   * A place first shown handed everything over in its first frame, and the browser compiled each pipeline as it was
   * first drawn with: the village's first frame after the hero was picked waited 1.3 s on the GPU with no script
   * running, and the loading screen 5.7 s (a report from play, Q8CV-74H0). Walks the whole scene a part a call, then
   * rests `AHEAD_REST` frames before looking again (the battlegrounds are built later, at Start).
   *
   * The village isn't walked while a fight is readied or fought (`AHEAD.passedOver`): its houses' layers, asked for two
   * at a time behind the lobby, were most of what a portal pressed early waited for (2.6 s of a cold 9.3 s bar, `npm run
   * stalls -- --scenario boot --cold-return`), and the fight draws none of them. Back in it, it's walked at once.
   */
  walk(scene: World, budget: number): void {
    const shown = !Number.isFinite(PIPELINES.waitLeft);
    const passed = AHEAD.passedOver?.() ?? null;
    if (!passed !== !this.passed) {
      this.stack.length = 0;
      this.rest = 0;
    }
    this.passed = passed;
    // (the first walk after the loading screens begins at once, not after the rest of the last one's)
    if (shown && !this.begunLate && !this.stack.length) this.rest = 0;
    if (this.rest > 0) { this.rest--; return; }
    const stack = this.stack;
    if (!stack.length) {
      stack.push(scene);
      this.late = shown;
      this.begunLate ||= shown;
    }
    if (!this.walkFor(budget)) return;
    this.rest = this.late ? AHEAD_REST : AHEAD_REST_LOADING;
    if (this.late && !this.passed) ROOMS.asked = true;
  }

  /** The walk's stack met for up to `budget` ms: whether it was met whole. */
  private walkFor(budget: number): boolean {
    const stack = this.stack;
    const until = perfClock.now() + budget;
    let visited = 0;
    while (stack.length) {
      // Behind the live scene (`this.late`), cap concurrent room-layer pipeline compiles so Chrome's GPU
      // process doesn't stall presentation with a burst of 12 simultaneous compiles right after `loadingLeft`.
      if (this.late && PIPELINES.compiling >= 2) return false;
      const object = stack.pop()!;
      if (this.passed?.has(object)) continue;
      const isMesh = !!(object as Mesh).isMesh;
      if (isMesh) this.prepareMesh(object as Mesh);
      const children = object.children;
      for (let i = 0; i < children.length; i++) stack.push(children[i]);
      // Check the clock after every mesh (a single unuploaded mesh can take several ms) and every 16 non-mesh nodes.
      if ((isMesh || ++visited % 16 === 0) && perfClock.now() >= until) return false;
    }
    return true;
  }

  /** `objects` and all under them handed over ahead with the pipelines they'll draw with, shown or not and in
   *  the scene or not: a warm-up's samples (core/shaders.ts), which the scene's walk never meets. A skill's
   *  effect first met as it was cast compiled its pipeline in that frame, 2 to 4 s from play. */
  prepare(objects: readonly Node[]): void {
    for (const object of objects) {
      object.traverse((part) => { if ((part as Mesh).isMesh) this.prepareMesh(part as Mesh); });
    }
  }

  /** `prepare` in turns: the GPU's queue waited for every few MB handed over (`handOverPaced`), so the GPU's
   *  process takes them in blocks the compositor draws between, in slices of the page's own time: long ones under a
   *  loading screen, a painted frame between them so its bar goes on, and short ones once the lobby is live
   *  (`!Number.isFinite(PIPELINES.waitLeft)`), so background warm-ups never hold 144 Hz frames late after load. What's
   *  wanted soon asks for more of each of those frames (`slice`, ms), and waits for one between two. */
  async handOver(objects: readonly Node[], slice = 0, pause?: () => Promise<void>): Promise<void> {
    const meshes: Mesh[] = [];
    for (const object of objects) {
      object.traverse((part) => { if ((part as Mesh).isMesh) meshes.push(part as Mesh); });
    }
    let lastYield = perfClock.now();
    for (const mesh of meshes) for (const _ of this.turnsOf(mesh)) {
      const live = !Number.isFinite(PIPELINES.waitLeft) && !(AHEAD.readying?.() ?? false);
      const took = perfClock.now() - lastYield;
      if (pause && took >= slice) {
        // A room may share its paint deadline with construction.
        await pause();
        lastYield = perfClock.now();
      } else if (!pause && took >= (live ? slice || 1 : 25)) {
        // (under the boot loading screen or a biome/room readying bar, yield to the next painted frame every 25 ms so
        // Chrome paints the loading animation instead of coalescing back-to-back setTimeout(0) slices into one 350 ms
        // LOAF; once the lobby is live, pace both backends to 1 ms per rAF so background warm-ups never miss 144 Hz)
        const frames = live && !slice && took > 2 ? 2 : 1;
        for (let f = 0; f < frames; f++) {
          await new Promise<void>((resolve) => {
            let gone = false;
            const go = (): void => { if (!gone) { gone = true; resolve(); } };
            requestAnimationFrame(() => setTimeout(go, 0));
            setTimeout(go, 100);
          });
        }
        lastYield = perfClock.now();
      }
      if (!this.webgl) await handOverPaced();
    }
  }

  /** Prepare an offstage hierarchy before its first pose requests coarse indices. Small props cost
   *  less to load directly than to clone and send. Never let a pending answer install a dropped mesh. */
  *loadMeshes(root: Node, steps: readonly number[]): Generator<void | Promise<void>, void, undefined> {
    if (this.core.tape || !canAssemble()) return;
    const seen = new Set<Geometry>();
    const work: { source: Geometry; mesh: Mesh; steps?: readonly number[] }[] = [];
    root.traverse(node => {
      const mesh = node as Mesh;
      if (!mesh.isMesh || notPrepared(mesh)) return;
      const source = mesh.geometry;
      if (seen.has(source) || this.geometries.idOf(source) || (source as InstancedGeometry).isInstancedGeometry ||
          !(source.attributes.position?.count >= 1024)) return;
      const material = Array.isArray(mesh.material) ? undefined : mesh.material;
      if (material && lookOf(material)?.position) return;
      seen.add(source);
      work.push({ source, mesh, steps: material && material.alphaTest > 0 ? steps : undefined });
    });
    yield* stageMeshes(work, this.webgl, ({ source, mesh }) => {
      if (mesh.geometry !== source || this.core.tape || this.geometries.idOf(source)) return;
      this.geometries.geometryId(source, 'position', mesh);
    });
  }

  /** `mesh` handed over a turn at a time: its shape, each picture it's drawn with, then the rest, what's light together
   *  (`TURN_BYTES`): a turn may wait a frame. All of it in one turn held the page 146 ms as a villager's head was put on,
   *  its skin alone four pictures (`lab scholar --grown`). */
  *turnsOf(mesh: Mesh): Generator<void, void, undefined> {
    let from = HANDED.bytes;
    const heavy = (): boolean => {
      if (HANDED.bytes - from < TURN_BYTES) return false;
      from = HANDED.bytes;
      return true;
    };
    const look = Array.isArray(mesh.material) ? undefined : lookOf(mesh.material);
    const counted = (mesh.geometry as InstancedGeometry).isInstancedGeometry;
    if (!notPrepared(mesh) && (look || !counted)) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (this.geometries.geometryId(mesh.geometry, look?.position, mesh)) {
        if (heavy()) yield;
        for (const material of materials) {
          if (!material) continue;
          for (const texture of this.materials.toHandOver(material as AnyMaterial)) {
            this.materials.handOver(texture);
            if (heavy()) yield;
          }
        }
      }
    }
    this.prepareMesh(mesh);
    yield;
  }

  /**
   * The effects' pipelines at a quarter of the screen's pixels (quarter.ts) asked for: those met so far, and each met
   * from now on as it's met. Asked as the fight is readied, after the loading screens (game/warmup.ts'
   * `effectsQuartered`): under them they were more for a phone's boot to wait for, and a skill cast before they're
   * made is drawn whole. The engine makes them only where the scene is drawn straight onto the screen, else as a
   * switch to that making meets them.
   */
  readyQuarters(): void {
    this.quartersAsked = true;
    for (const [id, skinned, counted] of this.quarters.values()) {
      this.core.engine.ready_material_quarter(id, skinned, counted);
    }
    this.quarters.clear();
    // (and each look's own pipelines, `TUNE.looksApart`: the engine makes them only while it's on)
    for (const [id, skinned, counted, quarter] of this.aparts.values()) {
      this.core.engine.ready_material_apart(id, skinned, counted, quarter);
    }
    this.aparts.clear();
  }

  /** The materials asked for apart by `readyQuarters` drawn by their looks' own pipelines from now on: once
   *  those are compiled, so nothing is left out of a frame. */
  useApart(): void {
    this.core.engine.use_apart();
  }

  /** An effect's material's pipeline at a quarter of the pixels: asked for now, or kept till `readyQuarters`. */
  private quarterOf(id: number, skinned: boolean, counted: boolean): void {
    if (this.quartersAsked) this.core.engine.ready_material_quarter(id, skinned, counted);
    else this.quarters.set(`${id}|${skinned}|${counted}`, [id, skinned, counted]);
  }

  /** A mesh's geometry, materials and pipelines made ready, as `addMesh` would meet them; in a dev build, the
   *  pipelines it asks for name it (`ASKING`). */
  private prepareMesh(mesh: Mesh): void {
    if (notPrepared(mesh)) return;
    if (!import.meta.env.DEV) {
      this.prepareMeshNow(mesh);
      this.prepared(mesh);
      return;
    }
    ASKING.mesh = meshPath(mesh);
    this.prepareMeshNow(mesh);
    ASKING.mesh = '';
    this.prepared(mesh);
  }

  /** A crowd's material made ready as it's drawn while `CROWD_CLOSE` is on. It's off now, so nothing waits for these:
   *  asked ahead, as a room's layers are, and not counted as first asked for in play (14, as the room was readied). */
  private readyCrowded(id: number, skinned: boolean, counted: boolean): void {
    const wasBehind = PIPELINES.behind;
    PIPELINES.behind = true;
    this.core.engine.set_skinned_first(true);
    try {
      this.core.engine.ready_material(id, skinned, counted);
    } finally {
      this.core.engine.set_skinned_first(false);
      PIPELINES.behind = wasBehind;
    }
  }

  /** `prepareMesh`'s work. */
  private prepareMeshNow(mesh: Mesh): void {
    const geometry = mesh.geometry;
    const single = Array.isArray(mesh.material) ? undefined : mesh.material;
    const look = single ? lookOf(single) : undefined;
    const counted = (geometry as InstancedGeometry).isInstancedGeometry;
    if (counted && !look) return;
    if (!this.geometries.geometryId(geometry, look?.position, mesh)) return;
    const skinned = !!(mesh as SkinnedMesh).isSkinnedMesh;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!material) continue;
      const id = this.materials.materialId(material as AnyMaterial);
      if (!id) continue;
      // (one of a crowd filmed close: with its pipelines as they're then, or the crowd's were first asked for in play)
      const crowded = skinned && !CROWD_CLOSE.on && TUNE.skinnedFirst <= 0 && inCrowd(mesh);
      if (crowded) this.readyCrowded(id, skinned, counted);
      else this.core.engine.ready_material(id, skinned, counted);
      if (!counted) this.readiedFor(geometry, id);
      // (what bears lettering: its pipeline at the screen's pixels with it, or its first draw there is left out)
      if (isLettered(material) && !counted) this.core.engine.ready_material_sharp(id, skinned);
      if (isEffect(material)) this.quarterOf(id, skinned, counted);
      // (its look's own pipelines, asked with the quarters; never a layer's, whose layers' pipelines are other)
      if (!this.quartersAsked && !mayLayer(material) && !standsUnder(material)) {
        this.aparts.set(`${id}|${skinned}|${counted}`, [id, skinned, counted, isEffect(material)]);
      }
      // (and its pipelines as a layer of which the nearest alone is drawn, a roof's or a wall's: made at its
      // first draw, they were first asked for in the boot's last step, which waited for them)
      // WebGL2 does synchronous work per room variant (two walk slices took 31 and 68 ms in the
      // fountain profile). Request them in the covered handover. Keep the 12 extra pipelines
      // off WebGPU's loading bar, where they can compile behind play.
      const roomLayers = this.webgl || this.late;
      // (the rooms' asked once the lobby shows are asked behind it, ahead of their need, as a warm-up's are:
      // counted as compiled in play, they failed the tutorial's walk into the hall, 6 pipelines)
      const wasBehind = PIPELINES.behind;
      PIPELINES.behind ||= this.late;
      try {
        if (mayLayer(material)) this.core.engine.ready_material_layers(id, skinned, counted, roomLayers);
        // (and a column's own depth, written before the layers' ghosts while a cover is opened whole: the
        // engine's `draw_under_depth`. With the rooms' own, after the lobby shows)
        else if (roomLayers && standsUnder(material)) {
          this.core.engine.ready_material_layers(id, skinned, counted, false);
        }
      } finally {
        PIPELINES.behind = wasBehind;
      }
    }
  }
}
