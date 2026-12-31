// The lamps' shadows on the engine: for each lamp of the village, the depth of what stands still round it drawn into
// six maps, the faces of a cube round it (Bulwark's gpu/lamps.rs), which the lit shader reads as the game's own reads
// its atlas (core/lamps.ts `lampShadowAt`). Asked for where the game asks three for its atlas (world/lampAtlas.ts
// `bakeLampShadows`), and drawn a lamp a frame at the head of the frames after, so no frame waits on all of them.
// From play, of the lamps shining through every wall and post: "and lights have no shadows".
import {
  InstancedMesh, Mat4, Mesh, Node, PerspectiveCamera, PointLight, Sphere, Vec3,
} from './api/index.ts';
import { lampList, LAMPS_MOST } from '../core/lamps';
import { RECORD, type Core } from './core';
import { GLOBALS, projectionOf, TUNE } from './globals';
import { RUST } from './index';
import { stillCasters } from './stillCasters';
import { StillMaps, type StillMap } from './stillMaps';
import { isStillRoom } from './stillRooms';

/** what's nearer a lamp than this casts nothing (m): `NEAR` in world/lampAtlas.ts, `LAMP_NEAR` in the engine's lit.wgsl */
const LAMP_NEAR = 0.3;
/** the faces of the cube round a lamp, in the maps' order: the way each looks and its up (world/lampAtlas.ts `FACES`,
 *  the lit shader's `lamp_reaches`) */
const FACES: { axis: Vec3; up: Vec3 }[] = [
  { axis: new Vec3(1, 0, 0), up: new Vec3(0, 1, 0) },
  { axis: new Vec3(-1, 0, 0), up: new Vec3(0, 1, 0) },
  { axis: new Vec3(0, 1, 0), up: new Vec3(0, 0, 1) },
  { axis: new Vec3(0, -1, 0), up: new Vec3(0, 0, 1) },
  { axis: new Vec3(0, 0, 1), up: new Vec3(0, 1, 0) },
  { axis: new Vec3(0, 0, -1), up: new Vec3(0, 1, 0) },
];

/** the lamps whose shadows of what moves are drawn each frame (Bulwark's `LAMP_MOVERS`), their maps after the still
 *  lamps' */
const MOVER_LAMPS = 2;
/** a place's own lights that cast the shadow of what stands still round them (Bulwark's `LAMP_OWN`), their maps
 *  after the movers': a biome's two warmest (its braziers, its bonfires), a room's hearth and chandelier
 *  (world/props.ts `staticShadow`) */
const OWN_LIGHTS = 4;

const at = new Vec3(), ahead = new Vec3(), centre = new Vec3();
const projection = new Mat4(), faceView = new Mat4();
const sphere = new Sphere();

export class LampShadows {
  /** what casts into the lamps' shadows: the game's own choice (world/lampAtlas.ts `casts`) */
  private casters: Mesh[] = [];
  /** the lamps whose faces are still to draw, in turn */
  private waiting: number[] = [];
  /** the lamps whose faces are drawn: their lights read them */
  private drawn = new Set<number>();
  private camera = new PerspectiveCamera(90, 1, LAMP_NEAR, 1);
  /** how far a lamp reaches in the frame's own loop, which reads its faces that far (`lightCache.ts`; set by the
   *  bridge) */
  reachOf: (lamp: number, reach: number) => number = (_lamp, reach) => reach;
  /** how many lamps were last asked for */
  private asked = 0;
  /** the place's own casting lights, each how far its faces are asked for and whether they're drawn, what casts into
   *  them, and those still to draw */
  private maps = new StillMaps<PointLight>();
  private own: StillMap<PointLight>[] = [];
  private ownCasters: Mesh[] = [];
  private ownWaiting: number[] = [];
  /** how far one of them reaches in the frame's loop, which reads its faces that far (set by the bridge) */
  ownReachOf: (light: PointLight) => number = (light) => light.distance;

  /** the faces drawn this frame: of what stands still, and of the movers' holding one (the frame's stats) */
  readonly facesNow = { still: 0, movers: 0 };

  constructor(private core: Core) {}

  private active = true;

  /** Release the backing array while this quality level ignores shadows. Keep the village's
   *  request so a switch back repaints it, with no old slots visible in the meantime. */
  enabled(on: boolean): boolean {
    if (this.active === on) return on;
    this.active = on;
    this.again();
    if (!on) {
      this.core.engine.release_lamp_shadows();
      this.maps = new StillMaps<PointLight>();
      this.ownAsked = '';
      this.own = [];
      this.ownWaiting = [];
      this.ownCasters = [];
      this.taking.length = 0;
      this.movedInto.clear();
    }
    return on;
  }

  /** The first `lamps` lamps' shadows asked for, of `casters` as they stand (their world matrices made). A lamp
   *  drawn before keeps its maps in use until it's drawn again. */
  ask(casters: Mesh[], lamps: number): void {
    this.casters = casters;
    this.asked = Math.min(lamps, LAMPS_MOST);
    this.waiting = Array.from({ length: this.active ? this.asked : 0 }, (_, lamp) => lamp);
  }

  /** what the place's own lights were last asked for: the place, its props' state, the lights by their ids */
  private ownAsked = '';

  /**
   * The shown `place`'s own casting lights kept drawn: of its `lights`, the lit ones that cast (`staticShadow`),
   * the `OWN_LIGHTS` nearest `eye`; asked again when the place, those lights, how far one reaches in the frame's
   * loop (its light baked, a level switched) or its props' state (`rev`) change: left as they were drawn at Low,
   * within a metre of each brazier, High's hall had no shadow of them till another place was shown.
   * (The game draws three's from a hook of three's render, which the engine never runs.)
   */
  keepOwn(place: Node | undefined, lights: readonly PointLight[], rev: number, eye: Vec3): void {
    const casting = place ? lights.filter((light) => light.castShadow && light.intensity > 0) : [];
    if (casting.length > OWN_LIGHTS) {
      const off = new Map(casting.map((light) => [light, light.getWorldPosition(centre).distanceToSquared(eye)]));
      casting.sort((a, b) => off.get(a)! - off.get(b)!);
      casting.length = OWN_LIGHTS;
      // (in one order however near each is, so a step among them asks for nothing)
      casting.sort((a, b) => a.id - b.id);
    }
    const asked = `${place?.id} ${rev} ${casting.map((light) => `${light.id}:${this.ownReachOf(light)}`).join(',')}`;
    if (asked === this.ownAsked) return;
    this.ownAsked = asked;
    // (its merged casters only where the plain levels bake the same shadow: hidden by them at High alone, a crypt's
    // brazier would light the stone it stands on at Low and leave it dark at High)
    // With no maps to draw, clear the previous place's lights without updating
    // the entire new place's matrices or collecting casters nobody will read.
    const merged = !!place && isStillRoom(place);
    // Static maps already ignore a flame's small animated offset while the place is shown.
    // Keep the same shadow when coming back to it, even at a different phase of its flicker.
    const key = `${place?.id}/${rev}/${place?.family}/${merged}`;
    this.own = this.maps.select(casting.map(light => ({ light, key, reach: this.ownReachOf(light) })), OWN_LIGHTS);
    this.ownWaiting = this.own.flatMap((map, i) => map.pending ? [i] : []);
    this.ownCasters = place && this.ownWaiting.length ? stillCasters(place, merged) : [];
  }

  /** One of the place's own lights' place among the maps, or -1 while it has none drawn. */
  ownSlot(light: PointLight): number {
    const map = this.own.find((own) => own.light === light && own.drawn);
    return map ? LAMPS_MOST + MOVER_LAMPS + map.slot : -1;
  }

  /** Every lamp's faces to draw again, none read meanwhile: the lamps reach another distance in the frame's loop
   *  now, and a face's depth is laid out by how far its lamp reaches. */
  again(): void {
    this.drawn.clear();
    this.moverKey = '';
    this.waiting = Array.from({ length: this.active ? this.asked : 0 }, (_, lamp) => lamp);
  }

  /** the movers' faces that hold something drawn: cleared before they're left */
  private movedInto = new Set<number>();
  /** last baked mover lamps key and mover poses, so stationary movers skip redundant 144 Hz face bakes */
  private moverKey = '';
  private moverPos: number[] = [];
  private moverSkipped = 0;
  /** the lamps the movers stand by this frame, each with its map of them: `lights.ts` adds a light for each that
   *  takes away what the lamp lit where a mover stands between */
  taking: Taking[] = [];

  /**
   * The shadows of what moves, at the head of a frame: for the `MOVER_LAMPS` lit lamps nearest a mover and reaching
   * it, the movers alone drawn into six faces of their own, as far as the lamp's light reaches whole. The still
   * maps hold what stands still and are drawn once: a hero by a lamp cast no shadow from it (from play: "no shadows
   * from lights.... only shadow from moon"). `record` writes a mesh's record as a frame's walk would.
   *
   * With `hold` (a frame whose sun shadow is kept at 72 Hz on a 144 Hz screen), WebGL2 keeps the faces while movers
   * haven't jumped; when all movers stand still, faces refresh every 4th frame (~36 Hz for idle breathing), avoiding
   * 5 redundant WebGL2 `bake_lamp_face` submissions (~1.3 ms/frame) while standing in the village.
   */
  moved(everyMover: readonly Node[], hold = false): void {
    // (each mover's place read once: with a room of 64 heroes it was read again for every lamp, by every lamp)
    const places = this.moverPlaces(everyMover);
    const by: { lamp: number; off: number }[] = [];
    for (let lamp = 0; lamp < this.asked && everyMover.length; lamp++) {
      const place = (1 + lamp * 2) * 4;
      if (lampList[place + 7] === 0 || !this.drawn.has(lamp)) continue;
      at.fromArray(lampList, place);
      let off = Infinity;
      for (let i = 0; i < everyMover.length; i++) off = Math.min(off, distanceAt(places, i, at));
      if (off < lampList[place + 3]) by.push({ lamp, off });
    }
    by.sort((a, b) => a.off - b.off);
    const chosen = by.slice(0, MOVER_LAMPS);
    // (the movers the chosen lamps' light reaches alone: each was walked piece by piece and drawn into the lamps'
    // faces, every player of the room, wherever he stood; with 63 partners that was half the bridge's frame)
    const movers = everyMover.filter((_, i) => chosen.some(({ lamp }) => reachedBy(places, i, lamp)));
    const key = chosen.map((c) => c.lamp).join(',');
    const poseLen = movers.length * 4;
    if (key && key === this.moverKey && this.taking.length === chosen.length && this.moverPos.length === poseLen) {
      let maxMove = 0, maxTurn = 0;
      for (let i = 0; i < movers.length; i++) {
        movers[i].getWorldPosition(centre);
        const o = i * 4;
        const dx = centre.x - this.moverPos[o], dy = centre.y - this.moverPos[o + 1], dz = centre.z - this.moverPos[o + 2];
        maxMove = Math.max(maxMove, Math.hypot(dx, dy, dz));
        maxTurn = Math.max(maxTurn, Math.abs(movers[i].rotation.y - this.moverPos[o + 3]));
      }
      const still = maxMove < 0.01 && maxTurn < 0.01;
      // (one who moves is drawn every frame: kept for two frames more, his faces stood up to 15 cm behind him, and he
      // and what he holds slid through his own old shadow and out of it, 20 times a second (Victor, on #1685: "some
      // glitch at night, crossbow flickers when moving"; `lab crossbow --parts night`). WebGL2 alone keeps the turns,
      // each face a submission of its own there)
      const inTurns = RUST.backend === 'webgl2' || TUNE.lampTurns > 0;
      const movePace = inTurns && maxMove < 0.15 && (hold || this.moverSkipped < (RUST.backend === 'webgl2' ? 3 : 2));
      if ((still && this.moverSkipped < 11) || movePace) {
        this.moverSkipped++;
        return;
      }
    }
    this.moverKey = key;
    this.moverSkipped = 0;
    this.moverPos.length = poseLen;
    for (let i = 0; i < movers.length; i++) {
      movers[i].getWorldPosition(centre);
      const o = i * 4;
      this.moverPos[o] = centre.x;
      this.moverPos[o + 1] = centre.y;
      this.moverPos[o + 2] = centre.z;
      this.moverPos[o + 3] = movers[i].rotation.y;
    }
    this.taking.length = 0;
    if (!chosen.length) return;
    const camera = this.camera;
    // (the faces alone are told: the engine draws each from the frame's own records of what moves, `MOVER` in
    // draws.ts, culled by the face's view. The page walked every mover's pieces and wrote their records again for
    // the faces, a frame at a time: with 63 partners by the lamps, half the bridge's frame)
    const faces = this.faces6;
    faces.length = 0;
    for (const [k, { lamp }] of chosen.entries()) {
      const place = (1 + lamp * 2) * 4, reach = lampList[place + 3];
      at.fromArray(lampList, place);
      camera.far = reach;
      camera.updateProjectionMatrix();
      camera.position.copy(at);
      for (const [face, { axis, up }] of FACES.entries()) {
        // (a face no mover falls in isn't drawn: of a cube's six, a hero by a lamp is in one or two. One drawn
        // before is cleared once, by a draw of nothing)
        const layer = (LAMPS_MOST + k) * FACES.length + face;
        const inFace = movers.some((mover) => fallsIn(mover.getWorldPosition(centre).sub(at), axis));
        if (!inFace && !this.movedInto.has(layer)) continue;
        if (inFace) this.movedInto.add(layer);
        else this.movedInto.delete(layer);
        camera.up.copy(up);
        camera.lookAt(ahead.copy(at).add(axis));
        camera.updateMatrixWorld();
        faceView.multiplyMatrices(projectionOf(camera, projection), camera.matrixWorldInverse);
        faces.push(layer, inFace ? 1 : 0, at.x, at.y, at.z, ...faceView.elements, reach);
        if (inFace) this.facesNow.movers++;
      }
      this.taking.push({ lamp, slot: LAMPS_MOST + k });
    }
    if (faces.length) this.core.engine.set_mover_faces(new Float32Array(faces));
  }

  /** the faces of what moves told to the engine this frame, `MOVER_FACE_FLOATS` (22) each: kept from frame to frame */
  private faces6: number[] = [];

  /** Each mover's place in the world, three numbers a mover, kept from frame to frame. */
  private moverPlaces(movers: readonly Node[]): Float32Array {
    if (this.placesKept.length < movers.length * 3) this.placesKept = new Float32Array(movers.length * 3);
    for (let i = 0; i < movers.length; i++) movers[i].getWorldPosition(centre).toArray(this.placesKept, i * 3);
    return this.placesKept;
  }

  private placesKept = new Float32Array(0);

  /** A lamp's place among the maps (its own number), or -1 while its faces aren't drawn. */
  slot(lamp: number): number {
    return this.drawn.has(lamp) ? lamp : -1;
  }

  /** How many lamps' shadows are drawn, and how many wait. */
  now(): { drawn: number; waiting: number; own: number } {
    const own = this.own.filter((light) => light.drawn).length;
    return { drawn: this.drawn.size, waiting: this.waiting.length + this.ownWaiting.length, own };
  }

  /**
   * The next waiting lamp's six faces drawn, at the head of a frame: `record` writes a caster's record as a frame's
   * walk would (the frame's own records are written after, over these). The casters in the lamp's reach are written
   * once for its six faces; each face's view goes where the sun's does in the globals, which the frame writes again.
   */
  step(record: (mesh: Mesh) => void): void {
    const lamp = this.waiting.shift();
    if (lamp === undefined) {
      // (then one of the place's own lights, by the same six faces)
      const next = this.ownWaiting.shift();
      const own = next === undefined ? undefined : this.own[next];
      if (next === undefined || !own) return;
      own.light.getWorldPosition(at);
      if (!(own.reach > LAMP_NEAR)) return;
      this.faces(record, this.ownCasters, own.reach, LAMPS_MOST + MOVER_LAMPS + own.slot);
      own.drawn = true;
      own.pending = false;
      return;
    }
    const place = (1 + lamp * 2) * 4;
    at.fromArray(lampList, place);
    // (as far as its light is read: the lit shader takes the faces' far plane from the light's own reach)
    const reach = this.reachOf(lamp, lampList[place + 3]);
    if (!(reach > LAMP_NEAR)) return;
    this.faces(record, this.casters, reach, lamp);
    this.drawn.add(lamp);
  }

  /** The six faces round `at` drawn of `casters` within `reach` of it, into the maps' place `slot`. */
  private faces(record: (mesh: Mesh) => void, casters: Mesh[], reach: number, slot: number): void {
    const core = this.core;
    core.count = core.boneFloats = 0;
    for (const mesh of casters) {
      if (!inReach(mesh, reach)) continue;
      record(mesh);
    }
    const camera = this.camera;
    camera.far = reach;
    camera.updateProjectionMatrix();
    camera.position.copy(at);
    for (const [k, { axis, up }] of FACES.entries()) {
      camera.up.copy(up);
      camera.lookAt(ahead.copy(at).add(axis));
      camera.updateMatrixWorld();
      core.freshViews();
      faceView.multiplyMatrices(projectionOf(camera, projection), camera.matrixWorldInverse)
        .toArray(core.globals, GLOBALS.shadowView);
      at.toArray(core.globals, GLOBALS.camPos);
      // (written down on a stream's tape as it's baked: a frame's tape holds the frame's records alone)
      if (core.streaming) {
        const records = core.records.slice(0, core.count * RECORD);
        core.tape?.lampFace(slot * FACES.length + k, records, new Float32Array(0), core.globals.slice());
      }
      core.engine.bake_lamp_face(slot * FACES.length + k, core.count, 0);
      this.facesNow.still++;
    }
    core.freshViews();
    core.count = core.boneFloats = 0;
  }
}

/** A lamp a mover stands by, and its place among the movers' maps. */
export interface Taking { lamp: number; slot: number }

/** a mover's round, m: what of it may reach into a face beside the one its middle is in (`HERO_ROUND`,
 *  world/lampShadows.ts, its middle a metre up) */
const MOVER_ROUND = 2.5;

/** Whether a mover whose feet are `off` from a lamp may fall in the face of its cube that looks along `axis`: ahead
 *  of the lamp that way, and no further to a side than ahead, by its round. */
/** How far mover `i` (its place in `places`) stands from `point`. */
function distanceAt(places: Float32Array, i: number, point: Vec3): number {
  return Math.hypot(places[i * 3] - point.x, places[i * 3 + 1] - point.y, places[i * 3 + 2] - point.z);
}

/** How far past a lamp's reach a mover's middle may stand and his body still be in it (m): a hero's reach from his
 *  middle, his arms and what he holds. */
const MOVER_REACH = 1.5;

/** Whether `lamp`'s light reaches mover `i` (his body, not his middle alone). */
function reachedBy(places: Float32Array, i: number, lamp: number): boolean {
  const place = (1 + lamp * 2) * 4;
  at.fromArray(lampList, place);
  return distanceAt(places, i, at) < lampList[place + 3] + MOVER_REACH;
}

function fallsIn(off: Vec3, axis: Vec3): boolean {
  const along = off.dot(axis);
  if (along < -MOVER_ROUND) return false;
  const aside = Math.sqrt(Math.max(off.lengthSq() - along * along, 0));
  // (a face's corner is root two as far aside as ahead)
  return aside <= along * Math.SQRT2 + MOVER_ROUND * 1.5;
}

/** Whether `mesh` may stand within `reach` of the lamp at `at`: by its geometry's sphere where it stands; a mesh of
 *  instances (the posts, the trunks) is left to the engine, which culls each. */
function inReach(mesh: Mesh, reach: number): boolean {
  if ((mesh as unknown as InstancedMesh).isInstancedMesh) return true;
  const geometry = mesh.geometry;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  sphere.copy(geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld);
  return centre.copy(sphere.center).distanceTo(at) < reach + sphere.radius;
}
