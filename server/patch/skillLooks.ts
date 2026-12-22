// What a hero's skills look and sound like, with nothing to draw or hear, for the AI heroes the server plays. A skill
// makes its look, moves it and lets it go as it does in the game. What of a look a skill waits on or reads is kept: the
// time Stormcall's lightning takes to land, and where Maelstrom's storm stands.
import { Geometry, Mesh, Node, UnlitMaterial, Vec3, type World } from '../../src/engine/api/index.ts';
import { groundHeight } from '../../src/world/ground';
import type * as Snare from '../../src/core/sounds/snarebloom';
import type * as Eyes from '../../src/core/eyesEffects';
import type * as Scarecrow from '../../src/entities/models/scarecrow';
import type * as Laser from '../../src/fx/aimLaser';
import type * as Marker from '../../src/fx/castMarker';
import type * as Cinder from '../../src/fx/cinder';
import type * as Fire from '../../src/fx/firestorm';
import type * as Patch from '../../src/fx/floorPatch';
import type * as Glints from '../../src/fx/glintMotes';
import type * as Seals from '../../src/fx/mageSeals';
import type * as Streams from '../../src/fx/mageStreams';
import type * as Wind from '../../src/fx/rangerWind';
import type * as Bow from '../../src/entities/models/bow';
import type * as Arc from '../../src/fx/stormArc';
import type * as Spent from '../../src/fx/stuckArrows';
import type * as Charge from '../../src/fx/stormCharge';
import type * as War from '../../src/fx/warriorLight';
import type * as Outlines from '../../src/ui/overlay/outline';
import { addEffect } from '../../src/fx/effects';

const skip = () => undefined;
const shape = new Geometry();
const glow = new UnlitMaterial();
const mesh = () => new Mesh(shape, glow);

export const eyesPortal: typeof Eyes.eyesPortal = () => false;
export const snarebloomSounds: typeof Snare.snarebloomSounds = { bloom: skip, wither: skip };

// --- the ranger's -----------------------------------------------------------------------------------------------
export const LASER_POINTS: typeof Laser.LASER_POINTS = 160;
export const showLaser: typeof Laser.showLaser = skip;
export const warmLaser: typeof Laser.warmLaser = () => [];
export const glintMotes: typeof Glints.glintMotes = skip;
export const warmGlintMotes: typeof Glints.warmGlintMotes = () => [];
export const castMarker: typeof Marker.castMarker = () => ({ set: skip, dispose: skip });
export const arrowGeometry: typeof Bow.arrowGeometry = () => shape;
export const arrowMat = glow as unknown as typeof Spent.arrowMat;
/** A foe's body has no surface here (bodies.ts): a shot meets its circle and height, as it does a foe drawn by its crowd. */
export const BODIES_MET: typeof Spent.BODIES_MET = false;
export const castSolid: typeof Spent.castSolid = () => null;
/** An arrow meets a prop on its circle. */
export const propSurface: typeof Spent.propSurface = (_prop, at, dir, normal) => {
  normal.copy(dir).negate();
  return at.clone();
};
/** An arrow that ends is gone, with nothing left standing where it went in. */
export const SINK: typeof Spent.SINK = { ground: 0, prop: 0, body: 0 };
export const floorIsStone: typeof Spent.floorIsStone = () => true;
export const propIsStone: typeof Spent.propIsStone = () => true;
export const glance: typeof Spent.glance = skip;
export const keepingBodies: typeof Spent.keepingBodies = (look) => look();
export const stickAt: typeof Spent.stickAt = skip;
export const stickIn: typeof Spent.stickIn = () => true;
export const warmStuck: typeof Spent.warmStuck = () => [];
export const flight: typeof Wind.flight = shape;
export const windLight: typeof Wind.windLight = () => glow as ReturnType<typeof Wind.windLight>;
export const scatter: typeof Wind.scatter = skip;
export const scarecrowOutline: typeof Scarecrow.scarecrowOutline = () => shape;
export const buildScarecrow: typeof Scarecrow.buildScarecrow = () => {
  const root = new Node(), head = new Node();
  root.add(head);
  return { root, head };
};
export const outline: typeof Outlines.outline = skip;
export const outlinedLook: typeof Outlines.outlinedLook = () => null;

// --- the mage's -------------------------------------------------------------------------------------------------
export const flakeSpikes: typeof Seals.flakeSpikes = [];
export const spellSeal: typeof Seals.spellSeal = skip;
export const warmSeal: typeof Seals.warmSeal = mesh;
export const floorPatch: typeof Patch.floorPatch = () => shape;
export const lay: typeof Patch.lay = skip;
export const streamers: typeof Streams.streamers = () => shape;
export const streakLight: typeof Streams.streakLight = () => glow as ReturnType<typeof Streams.streakLight>;
export const streams: typeof Streams.streams = () => mesh() as ReturnType<typeof Streams.streams>;
export const trailBehind: typeof Streams.trailBehind = skip;
export const cinderOrb: typeof Cinder.cinderOrb = () => ({ mesh: mesh(), tick: skip, dispose: skip });
export const cinderBlast: typeof Cinder.cinderBlast = () => ({ update: () => false, dispose: skip });

/** Maelstrom's storm: where it stands, and how wide it is. */
export class Firestorm implements Pick<Fire.Firestorm, 'group' | 'radius'> {
  readonly group = new Node();
  constructor(readonly radius: number, _scene: World) {}
  burst(): void { /* no embers */ }
  update(_dt: number, x: number, z: number): void { this.group.position.set(x, groundHeight(x, z), z); }
  pointOn(x: number, ground: number, z: number, h: number, a: number): Vec3 {
    return new Vec3(x + Math.cos(a) * this.radius, ground + h, z + Math.sin(a) * this.radius);
  }
  dispose(): void { /* nothing was made */ }
}
export const warmFirestorm: typeof Fire.warmFirestorm = () => [];

/** Stormcall lands when its leader's tip does (fx/stormArc.ts `stormArc`: the same time, the same raised end). */
export const stormArc: typeof Arc.stormArc = (from, target, _power, _eyes, onArrive) => {
  const arrive = Math.max(0.16, Math.min(0.55, from.distanceTo(target) / 30));
  const to = target.clone().setY(Math.max(target.y, groundHeight(target.x, target.z) + 0.1));
  let t = 0;
  addEffect({
    update(dt) {
      t += dt;
      if (t < arrive) return true;
      onArrive(to);
      return false;
    },
    dispose() { /* nothing was made */ },
  });
  return arrive;
};
export const stormImpact: typeof Arc.stormImpact = skip;
export const stormLink: typeof Arc.stormLink = skip;
export const stormCharge: typeof Charge.stormCharge = () => ({
  mesh: mesh() as ReturnType<typeof Charge.stormCharge>['mesh'], update: skip, dispose: skip,
});

// --- the warrior's ----------------------------------------------------------------------------------------------
export const warBurst: typeof War.warBurst = skip;
export const warCharge: typeof War.warCharge = skip;
export const warLight: typeof War.warLight = () => mesh() as ReturnType<typeof War.warLight>;
