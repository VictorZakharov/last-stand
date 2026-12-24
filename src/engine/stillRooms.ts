// A place's own still point lights in a light cache of its own (Bulwark's `set_light_place`): a room whose fires, and
// lights on its walls, never move says the box it stands in (`stillRoom`), and at the plain levels their light is
// baked once into a volume over it, which a pixel reads in one lookup, as the village's lamps' is (lightCache.ts). In
// the frame's loop each was worked out at every pixel of the room in its reach: the hall of heroes' ten reach all
// of it, and were 0.85 ms of a 4.2 ms frame at Very low on the lent 3060 (2560 by 1318 of scene, a 4K screen's).
//
// Its lights that cast the shadow of what stands still at High (`castShadow`: the hall's two braziers) are hidden by
// it as they're baked, the others by nothing, as there: baked through everything, each brazier lit the slabs it stands
// on through its own bowl, dark at High. The bake draws their cubes once; a frame pays nothing for it.
//
// Within `NEAR` m of itself such a light is still the frame's own: a cell is too coarse there. They swell with their
// fires, each on its own: baked they're read as one, by their mean. The hall's volume is 2.1 MB on the GPU (16 bytes
// a cell), made as it's first shown at such a level. Above the plain levels every one stays whole in the loop: a
// baked light keeps one way it comes from a cell, and the shine of each light on steel is High's to show. A level
// switched back reads the volume it had.
import { Vec3, type Mesh, type Node, type PointLight } from './api/index.ts';
import type { Core } from './core';
import { TUNE } from './globals';
import { stillCasters } from './stillCasters';
import { shownPointLights } from '../core/webgpu';

/** The box a room of still lights stands in (m), all that's seen of it: past it none of their light is read. */
export interface StillRoom {
  low: readonly [number, number, number];
  high: readonly [number, number, number];
}

/** a cell's side (m): a room's own, finer than the village's half metre as its lights stand nearer what they light */
const CELL = 0.3;
/** how near itself a baked light is the frame's own to work out (m) */
const NEAR = 1.2;
/** a light's decay this much over its own is hidden by nothing as it's baked (Bulwark's `UNHIDDEN`, gpu/cast.rs) */
const UNHIDDEN = 100;
/** the light cache's places: the village's lamps' is the first */
const LAMPS = 0;

const rooms = new WeakMap<Node, StillRoom>();

/** Every point light of `place`'s own said to stand still in `room`: baked together at the plain levels. */
export function stillRoom(place: Node, room: StillRoom): void { rooms.set(place, room); }

/** Whether `place`'s own lights are baked at the plain levels. */
export function isStillRoom(place: Node): boolean { return rooms.has(place); }

/** What a room's volume holds: its place in the engine's cache, what it was baked of, its lights and their strengths. */
interface Baked {
  id: number;
  key: string;
  /** each light, and its brightness as baked: its fullest, met first */
  full: Map<PointLight, number>;
  /** the bake done: its lights leave the frame's loop with it */
  done: boolean;
}

export class StillRooms {
  private baked = new WeakMap<Node, Baked>();
  private made = 0;
  /** the room whose volume is read now, none elsewhere */
  private now: Baked | null = null;

  constructor(private core: Core) {}

  /** Whether `place` is a room whose lights are baked, at a plain level (`plain`). */
  takes(place: Node | undefined, plain: boolean): place is Node {
    return !!place && plain && TUNE.stillRooms > 0 && rooms.has(place) && this.core.engine.backend() !== 'webgl2';
  }

  /** The lamps' volume taken up again: another place is shown, or another level. Whether a room's was read. */
  leave(): boolean {
    if (!this.now) return false;
    this.now = null;
    this.core.engine.set_light_place(LAMPS);
    this.core.freshViews();
    return true;
  }

  /** The room's volume baked, a step a frame, and read: at the head of a frame `place` is shown in. `record` writes
   *  the record of what hides its light as a frame's walk would (the frame's own are written after, over these). */
  step(place: Node, sync: boolean, record: (mesh: Mesh) => void): void {
    const { core } = this;
    let baked = this.baked.get(place);
    if (!baked) this.baked.set(place, baked = { id: LAMPS + ++this.made, key: '', full: new Map(), done: false });
    if (this.now !== baked) {
      core.engine.set_light_place(baked.id);
      // (the same light as the loop's, which has it till the bake is done: each surface's shine in its colour)
      core.engine.set_light_as_loop(true);
      core.freshViews();
      this.now = baked;
    }
    const { low, high } = rooms.get(place)!;
    const lights: number[] = [];
    for (const light of shownPointLights()) {
      const full = baked.full.get(light) ?? restOf(light);
      if (!(light.distance > NEAR)) continue;
      baked.full.set(light, full);
      const hung = this.placeOf(light);
      const { r, g, b } = light.color;
      const decay = light.decay + (light.castShadow ? 0 : UNHIDDEN);
      lights.push(hung.x, hung.y, hung.z, light.distance, r * full, g * full, b * full, decay);
    }
    const shadowed = TUNE.cacheShadows > 0;
    const key = `${shadowed}:${lights.join(',')}`;
    if (key !== baked.key) {
      baked.key = key;
      baked.done = false;
      core.count = core.boneFloats = 0;
      if (shadowed) for (const mesh of stillCasters(place, true)) record(mesh);
      core.freshViews();
      core.engine.bake_lights(new Float32Array([...low, ...high]), CELL, new Float32Array(lights), core.count, NEAR,
        new Float32Array(5));
      core.freshViews();
      core.count = core.boneFloats = 0;
    }
    while (!baked.done) {
      baked.done = !core.engine.bake_step();
      if (!sync) break;
    }
  }

  private places = new WeakMap<PointLight, Vec3>();
  /** Where a light was first met: a fire's sways with its flame by a few centimetres, and baked where it is now
   *  the volume would be made again every frame. */
  private placeOf(light: PointLight): Vec3 {
    let place = this.places.get(light);
    if (!place) this.places.set(light, place = light.getWorldPosition(new Vec3()));
    return place;
  }

  /** Whether a room's bake is under way. */
  get baking(): boolean { return !!this.now && !this.now.done; }

  /** How far a light of the room's reaches in the frame's loop: none said (undefined) where it isn't baked now. */
  reachOf(light: PointLight): number | undefined {
    return this.now?.done && this.now.full.has(light) ? Math.min(light.distance, NEAR) : undefined;
  }

  /** How bright the room's volume is read this frame: its lights now against as they were baked, each by its
   *  brightness. False where none is. */
  tell(): boolean {
    if (!this.now) return false;
    let now = 0, full = 0;
    // (none of it while it's baked: the frame's loop has the lights whole till then, and both lit the hall twice)
    if (this.now.done) {
      for (const [light, most] of this.now.full) {
        now += light.intensity;
        full += most;
      }
    }
    const { engine } = this.core;
    engine.set_light_strength(0, 0, full > 0 ? now / full : 0);
    engine.set_light_of_its_own(0, 0, 0, 0, 0);
    // (one reach over all of the room: read everywhere in it)
    engine.set_lights_apart(EVERYWHERE);
    return true;
  }
}

/** A fire's light at rest, between its puffs (world/fire.ts), or a steady light's brightness. */
const restOf = (light: PointLight): number => (light.userData.rest as number | undefined) ?? light.intensity;

/** the places' reaches past which the engine reads the volume everywhere (Bulwark's `set_lights_apart`: over eight) */
const EVERYWHERE = new Float32Array(36);
