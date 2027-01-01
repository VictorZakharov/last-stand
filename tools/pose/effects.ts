// The strikes' own effects in the studio (`--fx`): the trail behind his weapon, and the mark, the sparks and the wound
// where it lands, drawn by the game's own code on the game's own foes, at night. A look tried in the game took a film
// of a fight, minutes each; here it takes seconds.
import {
  Color, DirectionalLight, HemisphereLight, Mesh, type Node, UnlitMaterial, Vec3, type PerspectiveCamera, type World,
} from '../../src/engine/api/index.ts';
import { cutLine } from '../../src/fx/cutLine.ts';
import { initEffects, updateEffects } from '../../src/fx/effects.ts';
import { particles } from '../../src/fx/particles.ts';
import { groundStruck, strikeMark } from '../../src/fx/strikeMark.ts';
import { updateSwingTrails } from '../../src/fx/swingTrail.ts';
import { openWound, woundedPart } from '../../src/fx/wound.ts';
import { buildModel } from '../../src/entities/models/index.ts';
import { Recoil } from '../../src/entities/impact.ts';
import { plane } from '../../src/engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../src/core/textures.ts';
import { clamp, smooth } from '../../src/util.ts';
import { G } from '../../src/state.ts';
import type { Model } from '../../src/types.ts';
import type { Striker } from './striker.ts';

/** the foes struck, and how tall they stand (m) */
const FOE = 'husk';
const FOE_TALL = 1.75;
/** how near a foe's middle the weapon must pass to strike it (m), how fast (m/s), and between which beats */
const NEAR = 0.42;
const FAST = 5;
const STRIKES_FROM = 0.7;
const STRIKES_TO = 1.6;
/** how far up its haft a weapon can strike from (of the way to its head) */
const STRIKES_BY = [0.35, 0.6, 0.8, 1] as const;
const BLUNT: readonly string[] = ['Maul', 'Mace'];
const SPARK = 0xffe2b0;

interface Struck {
  model: Model;
  at: Vec3;
  chest: Node;
  recoil: Recoil;
  struckAt: number;
  from: number;
  down: boolean;
}

let ready = false;

/** Soft contact under a moving boot. */
function softSpot() {
  const canvas = canvasOf(96);
  const ctx = ctx2d(canvas);
  const fall = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  fall.addColorStop(0, 'rgba(0,0,0,0.82)');
  fall.addColorStop(0.42, 'rgba(0,0,0,0.36)');
  fall.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fall;
  ctx.fillRect(0, 0, 96, 96);
  const map = textureFromCanvas(canvas);
  const material = new UnlitMaterial({ map, transparent: true, depthWrite: false });
  return {
    material,
    dispose() {
      material.dispose();
      map.dispose();
    },
  };
}

/** A strike's effects, run beside `striker` in `scene`. */
export class StrikeEffects {
  private readonly foes: Struck[];
  private readonly hit = new Set<Struck>();
  private readonly was = new Map<string, Vec3[]>();
  private readonly contacts: { joint: Node; shade: Mesh; boot: boolean }[] = [];
  private readonly spot?: ReturnType<typeof softSpot>;
  private beat = 0;
  private clock = 0;

  constructor(private readonly striker: Striker, private readonly scene: World, foes: readonly [number, number][]) {
    G.scene = scene;
    if (!ready) initEffects();
    ready = true;
    particles.clear();
    const spar = !!striker.motion.strikeBody?.travel;
    scene.background = new Color(spar ? 0x2a3747 : 0x0b0f1a);
    for (const light of scene.children) {
      if (light instanceof DirectionalLight) light.intensity *= spar ? 1 : 0.42;
      if (light instanceof HemisphereLight) light.intensity *= spar ? 0.9 : 0.3;
    }
    this.foes = foes.map(([left, ahead]) => {
      const model = buildModel(FOE);
      model.root.position.set(left, 0, ahead);
      model.root.rotation.y = Math.atan2(-left, -ahead);
      scene.add(model.root);
      model.root.updateMatrixWorld(true);
      return { model, at: new Vec3(left, 1.15, ahead), chest: model.joints?.chest ?? model.root,
        recoil: new Recoil(), from: ahead, struckAt: -Infinity, down: false };
    });
    // A moving camera on a plain floor otherwise hides both the plant and the lift.
    const spot = this.spot = spar ? softSpot() : undefined;
    if (spot) for (const { joints } of [striker.model, ...this.foes.map(foe => foe.model)]) {
      if (!joints) continue;
      for (const joint of [joints.ankleL, joints.ankleR, joints.hips, joints.chest]) {
        const boot = joint === joints.ankleL || joint === joints.ankleR;
        const size = boot ? 0.59 : 1.58;
        const shade = new Mesh(plane(size, size).rotateX(-Math.PI / 2), spot.material);
        scene.add(shade);
        this.contacts.push({ joint, shade, boot });
      }
    }
  }

  /** What a step of `dt` shows, seen from `camera`. */
  step(dt: number, camera: PerspectiveCamera): void {
    this.clock += dt;
    G.time = 100 + this.clock;
    G.camera = camera;
    camera.updateMatrixWorld(true);
    if (this.striker.strikeBeat < this.beat) this.hit.clear();
    this.beat = this.striker.strikeBeat;
    for (const side of ['right', 'left'] as const) this.strikes(side, dt);
    if (this.striker.motion.strikeBody?.travel) for (const foe of this.foes) this.respond(foe, dt);
    for (const { shade, joint, boot } of this.contacts) {
      const { x, y, z } = joint.getWorldPosition(new Vec3());
      const scale = boot ? clamp(1.35 - y * 3.6, 0, 1) : clamp(1 - y * 0.7, 0, 1);
      shade.position.set(x, 0.009, z);
      shade.scale.set(scale * (boot ? 0.73 : 1), 1, scale);
    }
    // (his model alone, and for the trails alone: the engine asks a player for more than the studio's hero has)
    // The travelling study shows the actual blade. Its trajectory is posed in world space after the rig's update.
    G.players = this.striker.motion.strikeBody?.travel ? []
      : [{ model: this.striker.model }] as unknown as typeof G.players;
    updateSwingTrails();
    G.players = [];
    updateEffects(dt);
    particles.update(dt);
  }

  /** A sparring partner takes a step with the blow and goes down under the chop. */
  private respond(foe: Struck, dt: number): void {
    const { model, struckAt, down } = foe;
    const age = this.clock - struckAt;
    const { recoil, twist, back, crush, load, trail, catchStep } = foe.recoil.sample(this.clock, model.root.rotation.y);
    if (Number.isFinite(age)) {
      foe.at.z = foe.from + (down ? 0.21 : 0.43) * smooth(clamp(age / 0.34, 0, 1));
      model.root.position.z = foe.at.z;
    }
    model.animate({ t: this.clock, dt, move: 0, phase: 0, action: null, hit: 0, dead: -1,
      recoil, twist, back, crush, load, trail, catchStep, felled: down ? Math.min(age, 0.9) : -1, felledWay: 1 });
    model.finishPose?.();
    model.root.updateMatrixWorld(true);
  }

  private strikes(side: 'right' | 'left', dt: number): void {
    const points = this.striker.along(side, STRIKES_BY);
    const before = this.was.get(side);
    this.was.set(side, points);
    if (!before || !points.length || this.beat < STRIKES_FROM || this.beat > STRIKES_TO) return;
    for (const foe of this.foes) {
      if (this.hit.has(foe) || foe.down) continue;
      const meets = (point: Vec3): boolean =>
        Math.hypot(point.x - foe.at.x, point.z - foe.at.z) < NEAR && point.y < FOE_TALL;
      const by = points.findIndex(meets);
      if (by < 0) continue;
      const way = points[by].clone().sub(before[by]);
      if (way.length() / dt < FAST) continue;
      this.hit.add(foe);
      const length = points[points.length - 1].clone().sub(points[0]).normalize();
      this.land(foe, points[by], way.normalize(), length);
    }
  }

  private land(foe: Struck, at: Vec3, way: Vec3, length: Vec3): void {
    const { weapon, twoHanded } = this.striker.motion;
    if (this.striker.motion.strikeBody?.travel) {
      const down = this.striker.overhead;
      foe.down = down;
      foe.from = foe.at.z;
      foe.struckAt = this.clock;
      foe.recoil.add({ at: this.clock, down, hold: 0.06, rise: way.y, height: at.y / FOE_TALL },
        0.92, way.x, way.z, true);
    }
    const blunt = BLUNT.includes(weapon ?? '');
    const towards = at.clone().multiplyScalar(-1).setY(0).normalize();
    const point = foe.at.clone().setY(at.y).addScaledVector(towards, 0.16);
    const size = twoHanded ? 1.45 : 1;
    const into = towards.clone().negate();
    const line = blunt ? undefined : cutLine(way, into, length);
    strikeMark({ form: blunt ? 'crush' : 'cut', at: point, way, line, colour: SPARK, size, on: foe.chest,
      chips: 0x8f887a });
    const hard = twoHanded ? 1.2 : 1;
    const joints = foe.model.joints;
    const on = joints ? woundedPart(joints, point) : foe.chest;
    if (line) openWound({ kit: foe.model.kit.u, on, at: point, way: line, into, clear: 0.4, tall: FOE_TALL, hard });
    if (way.y < -0.7 && twoHanded) groundStruck(at.x, at.z, 1);
  }

  /** The trail's and the marks' meshes, for a picture's count of what is drawn. */
  get shown(): number {
    return this.scene.children.filter((child) => child instanceof Mesh && child.visible).length;
  }

  end(): void {
    G.players = [];
    updateSwingTrails();
    for (const { shade } of this.contacts) shade.geometry.dispose();
    this.spot?.dispose();
    for (const { model } of this.foes) model.dispose();
  }
}
