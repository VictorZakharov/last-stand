// The strikes' own effects in the studio (`--fx`): the trail behind his weapon, and the mark, the sparks and the wound
// where it lands, drawn by the game's own code on the game's own foes, at night. A look tried in the game took a film
// of a fight, minutes each; here it takes seconds.
import {
  Color, DirectionalLight, HemisphereLight, Mesh, Vec3, type Node, type PerspectiveCamera, type World,
} from '../../src/engine/api/index.ts';
import { cutLine } from '../../src/fx/cutLine.ts';
import { initEffects, updateEffects } from '../../src/fx/effects.ts';
import { particles } from '../../src/fx/particles.ts';
import { groundStruck, strikeMark } from '../../src/fx/strikeMark.ts';
import { updateSwingTrails } from '../../src/fx/swingTrail.ts';
import { openWound, woundedPart } from '../../src/fx/wound.ts';
import { buildModel } from '../../src/entities/models/index.ts';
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

interface Struck { model: Model; at: Vec3; chest: Node }

let ready = false;

/** A strike's effects, run beside `striker` in `scene`. */
export class StrikeEffects {
  private readonly foes: Struck[];
  private readonly hit = new Set<Struck>();
  private readonly was = new Map<string, Vec3[]>();
  private beat = 0;
  private clock = 0;

  constructor(private readonly striker: Striker, private readonly scene: World, foes: readonly [number, number][]) {
    G.scene = scene;
    if (!ready) initEffects();
    ready = true;
    particles.clear();
    scene.background = new Color(0x0b0f1a);
    for (const light of scene.children) {
      if (light instanceof DirectionalLight) light.intensity *= 0.42;
      if (light instanceof HemisphereLight) light.intensity *= 0.3;
    }
    this.foes = foes.map(([left, ahead]) => {
      const model = buildModel(FOE);
      model.root.position.set(left, 0, ahead);
      model.root.rotation.y = Math.atan2(-left, -ahead);
      scene.add(model.root);
      model.root.updateMatrixWorld(true);
      return { model, at: new Vec3(left, 1.15, ahead), chest: model.joints?.chest ?? model.root };
    });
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
    // (his model alone, and for the trails alone: the engine asks a player for more than the studio's hero has)
    G.players = [{ model: this.striker.model }] as unknown as typeof G.players;
    updateSwingTrails();
    G.players = [];
    updateEffects(dt);
    particles.update(dt);
  }

  private strikes(side: 'right' | 'left', dt: number): void {
    const points = this.striker.along(side, STRIKES_BY);
    const before = this.was.get(side);
    this.was.set(side, points);
    if (!before || !points.length || this.beat < STRIKES_FROM || this.beat > STRIKES_TO) return;
    for (const foe of this.foes) {
      if (this.hit.has(foe)) continue;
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
    for (const { model } of this.foes) model.dispose();
  }
}
