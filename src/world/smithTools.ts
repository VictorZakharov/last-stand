// What the forge's smith takes in his hands (world/smithLife.ts): his hammer, the blade he makes from a bar to a finished
// sword, the hilt he fits to it, his coal shovel. Each is laid with +y up its handle, and moves in the forge's own
// frame: sent somewhere (`to`), it goes there exactly, and a new errand is eased into from where it was (`ease`), so
// nothing jumps and nothing lags a blow.
import { CanvasTexture, Color, LitMaterial, Mat4, Mesh, Node, Quat, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { seeThrough } from '../core/seeThrough';
import { Batch, type ForgeMats } from './forgeKit';
import { bladeGeometry, laySword, SWORD } from './forgeTools';
import { hiltOf, HILTS } from './hilts';

const STEEL = 0x868d96, IRON = 0x4a4c52, ASH = 0xb58e62;

const _x = new Vec3(), _y = new Vec3(), _z = new Vec3(), _m = new Mat4();
/** The turn that lays a thing's +y along `up` and its +z as near `face` as that lets. */
export function laid(up: Vec3, face: Vec3, out: Quat): Quat {
  _y.copy(up).normalize();
  _x.crossVectors(_y, face).normalize();
  _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/** A thing carried and worked with: where it is in the forge's frame, eased from one errand into the next. */
export class Tool {
  readonly at = new Vec3();
  readonly turn = new Quat();
  /** laid on something (the anvil, the bench, the stone): his hand comes to it, it never gives to his hand */
  still = false;
  /** somebody has it in his hands, whether or not anybody's there to see it */
  taken = false;
  private readonly offAt = new Vec3();
  private readonly offTurn = new Quat();
  private readonly level = new Quat();
  private left = 0;
  private long = 0;
  private begun = false;
  private hop = 0;
  /** where it went last frame (m/s), and the way it was going as its errand changed */
  private readonly going = new Vec3();
  private readonly carried = new Vec3();
  private readonly before = new Vec3();

  constructor(readonly node: Node) {
    node.userData.noMerge = true;
  }

  /** From now it goes to a new errand, eased from where it is over `secs`, lifted `hop` m over what's between. */
  ease(secs: number, hop = 0): void {
    this.hop = hop;
    this.long = this.left = secs;
    this.begun = true;
  }

  /** Where it's to be this frame, `turn` its lay. */
  to(at: Vec3, turn: Quat, dt: number): void {
    if (this.begun) {
      this.begun = false;
      this.carried.copy(this.going);
      this.offAt.subVectors(this.at, at);
      this.offTurn.copy(turn).invert().multiply(this.turn);
    }
    this.before.copy(this.at);
    this.at.copy(at);
    this.turn.copy(turn);
    if (this.left > 0) {
      const t = this.left / this.long, k = t * t * t * (t * (6 * t - 15) + 10);
      this.at.addScaledVector(this.offAt, k);
      // (its way run on and spent, not stopped dead)
      this.at.addScaledVector(this.carried, (this.long - this.left) * t * t * t);
      this.at.y += this.hop * Math.sin(Math.PI * t) ** 2;
      this.turn.multiply(this.level.identity().slerp(this.offTurn, k));
      this.left = Math.max(0, this.left - dt);
    }
    if (dt > 0) this.going.subVectors(this.at, this.before).multiplyScalar(1 / dt);
    this.node.position.copy(this.at);
    this.node.quaternion.copy(this.turn);
  }

  /** The point `along` m up its handle (the forge's frame). */
  point(along: number, out: Vec3): Vec3 {
    return out.set(0, along, 0).applyQuaternion(this.turn).add(this.at);
  }

  /** The way a bar across its handle runs (the forge's frame). */
  side(out: Vec3): Vec3 {
    return out.set(1, 0, 0).applyQuaternion(this.turn);
  }

  /** The way its handle runs (the forge's frame). */
  way(out: Vec3): Vec3 {
    return out.set(0, 1, 0).applyQuaternion(this.turn);
  }
}

/** The hammer: a cross-peen's head at `HAMMER.head` up its ash handle, its faces to +x and -x, gripped at 0. */
export const HAMMER = { head: 0.27, face: 0.058, r: 0.0165 };
export function buildHammer(M: ForgeMats): Tool {
  const node = new Node(), metal = new Batch(1, 5001), wood = new Batch(1, 5002);
  node.name = 'smith hammer';
  wood.hewn(0.026, 0.4, 0.032, 0, 0.1, 0, { edge: 0.009, tint: ASH, grain: 'y' });
  wood.hewn(0.031, 0.06, 0.036, 0, -0.08, 0, { edge: 0.011, tint: ASH, grain: 'y' });
  metal.hewn(0.072, 0.05, 0.05, 0.012, HAMMER.head, 0, { edge: 0.009, tint: IRON });
  metal.hewn(0.026, 0.058, 0.058, HAMMER.face - 0.012, HAMMER.head, 0, { edge: 0.007, tint: STEEL });
  metal.hewn(0.04, 0.046, 0.05, -0.038, HAMMER.head, 0, { edge: 0.006, tint: IRON, turn: [0, 0, Math.PI / 2], top: [1, 0.22] });
  // (its grip bound in cord, a wedge driven in the eye, a band either side of it)
  for (let k = 0; k < 9; k++) wood.hewn(0.0335, 0.0085, 0.0385, 0, -0.072 + k * 0.0092, 0, { edge: 0.004, tint: k % 2 ? 0x4a2e1e : 0x5a3a26, grain: 'x' });
  metal.hewn(0.02, 0.012, 0.007, 0.006, HAMMER.head + 0.028, 0, { edge: 0.002, tint: STEEL });
  for (const s of [-1, 1]) metal.hewn(0.034, 0.006, 0.04, 0.002, HAMMER.head + s * 0.028, 0, { edge: 0.002, tint: STEEL });
  node.add(wood.mesh(M.woodFree, 'hammer handle'), metal.mesh(M.metal, 'hammer head'));
  return new Tool(node);
}

/** The shovel: a long handle from its grip at 0 down to a scoop at `SHOVEL.scoop`, its hollow to +z. */
export const SHOVEL = { scoop: -1.02, low: -0.34, r: 0.0165, bar: 0.045 };
export function buildShovel(M: ForgeMats): Tool {
  const node = new Node(), metal = new Batch(1, 5003), wood = new Batch(1, 5004);
  node.name = 'smith shovel';
  wood.rod([0, 0.03, 0], [0, -0.9, 0], 0.016, ASH);
  wood.hewn(0.13, 0.026, 0.026, 0, 0.045, 0, { edge: 0.01, tint: ASH, grain: 'x' });
  metal.rod([0, -0.82, 0], [0, -0.95, 0.0], 0.019, IRON);
  metal.hewn(0.2, 0.25, 0.012, 0, -1.04, -0.012, { edge: 0.005, tint: IRON });
  for (const s of [-1, 1]) metal.hewn(0.012, 0.24, 0.05, s * 0.1, -1.035, 0.01, { edge: 0.004, tint: IRON });
  metal.hewn(0.2, 0.012, 0.05, 0, -0.92, 0.01, { edge: 0.004, tint: IRON });
  metal.turned([[0.0195, 0], [0.021, 0.004], [0.021, 0.05], [0.0195, 0.054]], 0, -0.83, 0, STEEL, 10);
  metal.studs([[0, -0.93, 0.008], [-0.03, -0.95, 0.0], [0.03, -0.95, 0.0]], [0, 0, 1], 0.008, STEEL);
  const load = new Batch(1.2, 5005);
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4, r = 0.075 * Math.sqrt(k / 13);
    load.put(shapes.dodecahedron(0.03 + (k % 3) * 0.006, 0), Math.sin(a) * r, SHOVEL.scoop - 0.01 + Math.cos(a) * r, 0.02 + (k % 2) * 0.018, 0x26262a, [k, k * 2, 0]);
  }
  const coal = load.mesh(M.stoneFree, 'shovelled coal', false);
  coal.visible = false;
  node.add(wood.mesh(M.woodFree, 'shovel handle'), metal.mesh(M.metal, 'shovel scoop'), coal);
  node.userData.load = coal;
  return new Tool(node);
}

/** how a blade glows by its heat: black, dull red, orange, a yellow near white (linear, over 1 blooms) */
const HEATS: readonly [number, Color][] = [
  [0, new Color(0, 0, 0)], [0.25, new Color(0.22, 0.012, 0.002)], [0.5, new Color(1.3, 0.17, 0.02)], [0.75, new Color(3.1, 0.85, 0.1)], [1, new Color(5.2, 2.6, 0.7)],
];
/** Colour of steel at `heat` (0 to 1) into `out`. */
export function heatColour(heat: number, out: Color): Color {
  const k = Math.max(1, HEATS.findIndex(([at]) => at >= Math.min(1, heat))), [a, from] = HEATS[k - 1], [b, to] = HEATS[k];
  return out.copy(from).lerp(to, Math.max(0, Math.min(1, (heat - a) / (b - a))));
}

/** The blade in the making: its guard's place at 0, its point down -y, its tang up +y, gripped at `BLADE.tang`. */
export const BLADE = { long: SWORD.blade, tang: 0.075, r: 0.013, low: -0.6 };
/** a bar's length as a share of the blade's, by how far it's been drawn out */
export const barLength = (shape: number): number => 0.74 + 0.26 * shape;
export interface Blade extends Tool {
  /** how hot it is (0 to 1), and how far it is from a bar to a blade (0 to 1) */
  heat: number;
  shape: number;
  /** its steel bright from the stone (1) or black from the fire (0) */
  bright: number;
  /** its look put on its steel */
  look(): void;
}

export function buildBlade(M: ForgeMats): Blade {
  const node = new Node();
  node.name = 'smith blade';
  // (its glow falls off toward the hand: a picture down its length, its middle the hottest)
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const cx = c.getContext('2d')!, fade = cx.createLinearGradient(0, 0, 0, 64);
  for (const [at, v] of [[0, 20], [0.12, 90], [0.3, 235], [0.75, 255], [1, 200]] as const) fade.addColorStop(at, `rgb(${v},${v},${v})`);
  cx.fillStyle = fade;
  cx.fillRect(0, 0, 4, 64);
  const glow = new CanvasTexture(c);
  const steel = seeThrough(new LitMaterial({ name: 'forgedSteel', color: 0x2a2624, metalness: 0.55, roughness: 0.5, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: 0 }), 'prop');
  const geometry = bladeGeometry(BLADE.long, SWORD.half, SWORD.thick), uv = geometry.attributes.uv, at = geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 1 + at.getY(i) / BLADE.long);
  const body = new Mesh(geometry, steel);
  body.castShadow = true;
  const tang = new Batch(1, 5006);
  tang.hewn(0.015, 0.15, 0.009, 0, 0.062, 0, { edge: 0.003, tint: 0x3a3634, top: [0.8, 1] });
  node.add(body, tang.mesh(M.metal, 'blade tang', false));
  const tool = new Tool(node) as Blade, black = new Color(0x2c2826), bright = new Color(0xc9ced6);
  tool.heat = 0;
  tool.shape = 0;
  tool.bright = 0;
  tool.look = () => {
    // (a bar is short, narrow and thick; each blow draws it out)
    const s = tool.shape;
    body.scale.set(0.62 + 0.38 * s, barLength(s), 1.7 - 0.7 * s);
    steel.color.copy(black).lerp(bright, tool.bright);
    steel.metalness = 0.35 + 0.4 * tool.bright;
    steel.roughness = 0.62 - 0.3 * tool.bright;
    heatColour(tool.heat, steel.emissive);
    steel.emissiveIntensity = tool.heat > 0.01 ? 1 : 0;
  };
  tool.look();
  return tool;
}

/** A thing with a hilt that's one of hilts.ts's: `wears(k)` shows it with the `k`th. */
export class Hilted extends Tool {
  private readonly each: Mesh[] = [];
  /** which it wears */
  hilt = 0;
  wears(k: number): void {
    this.hilt = k;
    this.each.forEach((mesh, i) => { mesh.visible = i === k; });
  }
  with(make: (k: number) => Mesh): this {
    HILTS.forEach((_, k) => { const mesh = make(k); this.each.push(mesh); this.node.add(mesh); });
    this.wears(0);
    return this;
  }
}

/** A hilt on its own, ready for a tang, laid as a sword's is. */
export function buildHilt(M: ForgeMats): Hilted {
  const node = new Node();
  node.name = 'smith hilt';
  return new Hilted(node).with((k) => { const b = new Batch(1, 5007); hiltOf(k)(b); return b.mesh(M.metal, `hilt ${k}`); });
}

/** A finished sword's shape, in the forge's steel, its hilt the `k`th. */
export function swordMesh(M: ForgeMats, k: number): Mesh {
  const b = new Batch(1, 5008);
  laySword(b, k);
  return b.mesh(M.blade, 'finished sword');
}

/** A finished sword as `name` has it in hand from one place to another (oneSword.ts), out of sight till then. */
export function buildCarried(M: ForgeMats, name: string): Hilted {
  const node = new Node();
  node.name = `carried ${name}`;
  node.visible = false;
  return new Hilted(node).with((k) => swordMesh(M, k));
}
