// The forge's smith at his work (world/places/forge.ts): a round he goes over and over, written as it's told: he works the
// bellows, draws the bar from the fire, beats it into a blade over two heats, quenches it, fits its hilt at the bench,
// grinds it, looks down its edge, hangs it in the rack, and feeds the fire for the next. Each errand is a stretch of a
// generator, a frame a step; what he holds is sent where the work needs it (smithTools.ts), and his hands go to it
// (entities/models/smith.ts). All of it in the forge's frame (data/forge.ts). It goes on by exact steps (`tick`), so every
// game of a party that steps it as often has it alike (net/sharedRound.ts), and is drawn a frame at a time (`draw`).
import { Node, Quat, Vec3 } from '../engine/api/index.ts';
import { ANVIL, BELLOWS, BENCH, COAL, GRINDSTONE, HEARTH, QUENCH, STOCK, SWORD_RACK } from '../data/forge';
import { HAY } from '../data/swordPickup';
import type { Smith } from '../entities/models/smith';
import { clamp, smooth } from '../util';
import type { Mark, Work } from './errands';
import { type ForgeParts, HAMMER_FORK, HAMMER_LIES } from './forgeTools';
import { barLength, type Blade, BLADE, HAMMER, type Hilted, laid, SHOVEL, type Tool } from './smithTools';
import { FORGE_GROUND } from './swordPickup';
import { Villager } from './villager';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const NORTH = Math.PI;
/** where he stands for each of his errands */
export const MARKS = {
  bellows: { x: BELLOWS.x + 0.2, z: BELLOWS.z + 1.42, yaw: NORTH - 0.05 },
  fire: { x: -0.62, z: -0.36, yaw: NORTH + 0.1 },
  anvil: { x: ANVIL.x + 0.13, z: ANVIL.z - 0.62, yaw: 0.02 },
  tub: { x: QUENCH.x - 0.12, z: QUENCH.z - 0.69, yaw: 0.06 },
  bench: { x: BENCH.x - 0.6, z: BENCH.z + 0.2, yaw: Math.PI / 2 },
  stone: { x: GRINDSTONE.x - 0.06, z: GRINDSTONE.z - 0.76, yaw: 0 },
  rest: { x: SWORD_RACK.x + 1.05, z: SWORD_RACK.z - 0.42, yaw: 0.35 },
  look: { x: GRINDSTONE.x - 0.75, z: GRINDSTONE.z - 0.95, yaw: -0.35 },
  coal: { x: COAL.x + 0.3, z: COAL.z + 1.22, yaw: NORTH + 0.12 },
  stoke: { x: HEARTH.x - 0.3, z: HEARTH.front + 0.9, yaw: NORTH - 0.24 },
  stock: { x: HEARTH.x - 0.82, z: HEARTH.front + 0.68, yaw: NORTH + 0.05 },
} as const satisfies Record<string, Mark>;
/** where the hammer waits, its head flat on the anvil's face and its handle in the fork before it, and the shovel, stuck in
 *  the coal */
const HAMMER_REST = { at: V(ANVIL.x + HAMMER_FORK.x - 0.1 * HAMMER_LIES.x, ANVIL.top + 0.0285, ANVIL.z + HAMMER_FORK.z - 0.1 * HAMMER_LIES.z), up: V(HAMMER_LIES.x, 0, HAMMER_LIES.z), face: V(0, 1, 0) };
const SHOVEL_REST = { at: V(COAL.x + 0.52, 1.2, COAL.z + 0.84), up: V(0.25, 1, 0.8), face: V(0, 1, -0.8) };
const HILT_REST = { at: V(BENCH.x - 0.17, BENCH.high + 0.024, BENCH.z + 0.5), up: V(-0.3, 0, 0.95), face: V(0, 1, 0) };
/** the bar in the fire: its tang out to him, its length in the coals */
const IN_FIRE = { at: V(HEARTH.x + 0.14, HEARTH.high + 0.17, HEARTH.front + 0.03), up: V(0.24, 0.2, 1), face: V(0, 1, 0) };

/** the pace of a blow (s), the share of it the hammer falls in, and how many blows a side of the blade takes */
const BLOW = { long: 0.96, falls: 0.25, side: 6 };
/** how fast a blade cools in the air (its heat a second), and what each blow takes */
const COOLS = 0.012, BLOW_TAKES = 0.018;

/** how far off his brow his palm's middle goes as its back wipes it, his headband between, and how far up it (m) */
const BROW = { off: 0.036, up: 0.012 };

/** What the smith's work does besides moving him: each called as it happens, places in the forge's frame. */
export interface SmithEvents {
  /** the hammer met the steel at `at`, `heat` hot */
  blow(at: Vec3, heat: number): void;
  /** the blade went into the water, `heat` hot, and is in it still (each frame) */
  quench(at: Vec3): void;
  steam(at: Vec3, share: number): void;
  /** the stone's edge on the steel, each frame, `press` hard */
  grind(at: Vec3, dt: number, press: number, spin: number): void;
  /** the bellows pressed (0 to 1 as they shut, each frame), and each breath begun */
  breathe(share: number, dt: number): void;
  puff(): void;
  /** a shovel of coal thrown on the fire, scooped from the heap */
  scoop(at: Vec3): void;
  stoke(at: Vec3): void;
  /** the sword hung in the rack, a tool set down */
  hang(at: Vec3): void;
  set(at: Vec3): void;
}

/** What he works with. */
export interface SmithThings { hammer: Tool; blade: Blade; hilt: Hilted; shovel: Tool; parts: ForgeParts }

/** The smith's round, run a frame at a time (`step`), his root and all he holds placed in the forge's frame. */
export class SmithLife extends Villager {
  /** what he's at (a harness's, and the lab's pictures) */
  doing = 'bellows';
  /** how many swords hang in the rack */
  hung = 4;
  /** what he does once the rack is full (smithPacks.ts), before he goes back to his fire */
  order: ((life: SmithLife) => Work) | null = null;
  /** the donkey's hay brought to it (smithFeeds.ts), to last so long (s) */
  feed: ((life: SmithLife, lasts: number) => Work) | null = null;
  /** a hero near enough to be looked at (the forge's frame), or null */
  guest: Vec3 | null = null;
  private work: Work;
  private breath = 0.35;
  /** Signed rate about the axle (+x), rad/s. The near edge runs down against the blade. */
  private spin = 0;
  private greeted = 0;

  /** `ground`: what he's under, lying where the forge does (its own frame), in the village or with him in Odo's shop. */
  constructor(private readonly smith: Smith, ground: Node, private readonly things: SmithThings, private readonly tell: SmithEvents) {
    super(smith, ground, MARKS.bellows, FORGE_GROUND);
    this.braced = true;
    const { hammer, blade, hilt, shovel } = things;
    this.tools = [hammer, blade, hilt, shovel];
    this.lay();
    this.work = this.round();
    this.work.next();
  }

  /** Told as he begins on another sword: nothing in his hands, and nothing half done. */
  begins: (() => void) | null = null;
  /** how many he has begun on */
  made = 0;

  /** Begun on another sword as he did where `at` says, `made` of them behind him and `hung` in the rack. */
  restart(hung: number, made = 0, at: Mark = MARKS.fire): void {
    const { blade, hilt, shovel } = this.things;
    this.made = made;
    this.hung = hung;
    for (const tool of this.tools) tool.taken = false;
    for (const tool of this.tools) tool.node.visible = tool === blade || tool === hilt || !(tool.node.name.startsWith('carried'));
    (shovel.node.userData.load as Node).visible = false;
    this.left = this.right = this.look = this.bring = this.after = null;
    this.nod = 0;
    this.wearsHilt = false;
    this.doing = 'bellows';
    this.putAt(at);
    this.lay();
    this.work = this.round();
    this.work.next();
  }

  /** All he works with where it's kept, a bar in the fire, himself at his bellows. */
  private lay(): void {
    const { hammer, blade, hilt, shovel, parts } = this.things;
    parts.hang(this.hung);
    this.nextHilt();
    this.rest(hammer, HAMMER_REST);
    this.rest(shovel, SHOVEL_REST);
    this.rest(hilt, HILT_REST);
    this.rest(blade, IN_FIRE);
    blade.heat = 0.35;
    blade.shape = blade.bright = 0;
    blade.look();
    this.feels(0, true);
    this.stand();
    this.smith.placed();
  }

  /** The hilt laid out on the bench is the one that hangs where his next sword goes. */
  private nextHilt(): void { this.things.hilt.wears(Math.min(this.hung, SWORD_RACK.slots - 1)); }

  /** `dt` s of his round, nothing drawn. */
  tick(dt: number): void {
    this.dt = dt;
    const { things } = this, { blade } = things;
    this.work.next(dt);
    if (blade.heat > 0 && this.doing !== 'bellows') blade.heat = Math.max(0, blade.heat - COOLS * dt);
    things.parts.wheel.rotation.x += this.spin * dt;
    this.spin *= Math.exp(-0.5 * dt);
  }

  /** A frame of it drawn, his round gone on `gone` s since the last; `seen` false, he's only stood where he is. */
  draw(dt: number, gone: number, seen = true): void {
    if (!seen) { this.feels(dt, true); this.unseen(); this.after?.(); return; }
    this.feels(dt);
    this.things.blade.look();
    this.show(dt, gone);
    this.follow(dt);
    this.keepHilt();
  }

  /** What he looks at, in the world: his work, or for a moment now and then the hero who's come by. */
  override lookNow(): Vec3 | null {
    const busy = this.doing === 'hammer' || this.doing === 'quench' || this.doing === 'grind';
    if (this.guest) this.greeted += this.dt; else this.greeted = 0;
    // (at him as he comes, and again every so often; never away from a blow)
    const glance = this.guest && !busy && this.greeted % 11 < 2.6;
    const at = glance ? this.guest : this.look;
    return at ? this.ground.localToWorld(this.gaze.copy(at)) : null;
  }

  // --- his round -----------------------------------------------------------------------------------------------------

  private* round(): Work {
    for (;; this.made++) {
      this.begins?.();
      yield* this.workBellows(4);
      yield* this.drawOut();
      yield* this.hammerOut(0, 0.55, BLOW.side + 1);
      yield* this.backToFire();
      yield* this.workBellows(3);
      yield* this.drawOut();
      yield* this.hammerOut(0.55, 1, BLOW.side);
      yield* this.quenchIt();
      yield* this.fitHilt();
      yield* this.grindIt();
      yield* this.lookAlong();
      yield* this.hangIt();
      const lasts = HAY.lasts[this.hung];
      if (this.hung >= SWORD_RACK.slots && this.order) yield* this.order(this);
      else if (lasts && this.feed) yield* this.feed(this, lasts);
      else if (this.made % 2 === 0) yield* this.wipeBrow();
      yield* this.shovelCoal();
      yield* this.nextBar();
    }
  }

  /** Something to do while he waits, `k` of them done: his brow, the fire, the bellows. */
  chore(k: number): Work { return [() => this.wipeBrow(), () => this.workBellows(2), () => this.shovelCoal()][k % 3](); }

  /** The bellows drawn down by their pull and let up, the fire answering each breath, the bar in it heating. */
  private* workBellows(times: number): Work {
    const { parts, blade } = this.things, pull = V(0, 0, 0);
    yield* this.walk(MARKS.bellows);
    this.doing = 'bellows';
    this.look = V(HEARTH.fire.x, 1.0, HEARTH.fire.z);
    this.right = { at: pull, dir: V(1, 0, 0), r: 0.016, elbow: 0.45 };
    parts.pull(pull);
    yield* this.act(0.35, () => { parts.breathe(this.breath); parts.pull(pull); });
    for (let k = 0; k < times; k++) {
      let puffed = false;
      yield* this.act(1.55, (s) => {
        // (down in the first half as the lid lifts and fills, up as it falls and blows)
        const open = s < 0.42 ? smooth(s / 0.42) : 1 - smooth((s - 0.42) / 0.58);
        this.breath = 0.12 + 0.82 * open;
        parts.breathe(this.breath);
        parts.pull(pull);
        const blowing = s > 0.42 ? Math.sin((Math.PI * (s - 0.42)) / 0.58) : 0;
        if (blowing > 0 && !puffed) { puffed = true; this.tell.puff(); }
        this.tell.breathe(blowing, this.dt);
        blade.heat = Math.min(0.96, blade.heat + blowing * this.dt * 0.3);
        this.settle(0.1 + 0.16 * open, -0.1 - 0.12 * open, 0.02 + 0.05 * open, -0.04 * open);
      });
    }
    this.right = null;
  }

  /** The bar taken by its tang and drawn from the coals. */
  private* drawOut(): Work {
    const { blade } = this.things;
    yield* this.walk(MARKS.fire);
    this.doing = 'draw';
    this.look = V(HEARTH.fire.x, 1.0, HEARTH.front);
    this.left = { tool: blade, along: BLADE.tang, r: BLADE.r, elbow: 0.25 };
    yield* this.act(0.5, () => { this.settle(0.3, 0.14, 0.03); this.rest(blade, IN_FIRE); });
    blade.ease(0.75);
    this.look = null;
    this.bring = () => this.carry(blade, 0.2, 1.02, 0.4, V(0.1, -0.35, -1), V(0, 1, 0.1));
    yield* this.act(0.7, () => { this.settle(0.08, 0.06, 0.02); this.bring!(); });
  }

  /** The bar laid on the anvil and beaten, turned over halfway, drawn along under the hammer a blow at a time. */
  private* hammerOut(from: number, to: number, side: number): Work {
    const { blade, hammer } = this.things;
    yield* this.walk(MARKS.anvil, [-0.2, 0.45]);
    this.doing = 'hammer';
    const face = V(ANVIL.x + 0.02, ANVIL.top + 0.012, ANVIL.z), out = V(1, 0.03, -0.3).normalize();
    // (how much of it is past the hammer, out toward his fist: never so far that a blow misses it)
    const long = (): number => BLADE.long * barLength(blade.shape);
    let drawn = long() * 0.68, roll = 0;
    const guard = V(0, 0, 0), flat = V(0, 1, 0);
    const lay = (): void => {
      flat.set(0, Math.cos(roll), -Math.sin(roll));
      guard.copy(face).addScaledVector(out, drawn);
      blade.still = true;
      blade.to(guard, laid(out, flat, this.q), this.dt);
    };
    this.look = face;
    blade.ease(0.5);
    this.bring = null;
    this.right = { tool: hammer, along: 0, r: HAMMER.r, elbow: 0.35 };
    yield* this.act(0.5, () => { this.settle(0.3, -0.1, 0.04); lay(); this.rest(hammer, HAMMER_REST); });
    // (the hammer's way: flat on the steel at 0, back over his shoulder at 1)
    const grip = V(0, 0, 0), handle = V(0, 0, 0), down = V(0, 0, 0), level = V(0.36, 0, 0.93).normalize();
    const swing = (up: number): void => {
      const a = up * 1.95 - 0.03 * (1 - up);
      handle.copy(level).multiplyScalar(Math.cos(a)).add(V(0, Math.sin(a), 0));
      down.set(0, -Math.cos(a), 0).addScaledVector(level, Math.sin(a));
      // (his fist rises before him and back as his elbow folds)
      grip.copy(face).add(V(0, 0.012 + HAMMER.face, 0)).addScaledVector(level, -HAMMER.head);
      grip.add(V(-0.1 * up, 0.46 * smooth(up) + 0.05 * Math.sin(up * Math.PI), -0.15 * up));
      hammer.still = up < 0.4;
      hammer.to(grip, laid(handle, V(0, 0, 0).crossVectors(down, handle), this.q), this.dt);
    };
    hammer.ease(0.5, 0.05);
    yield* this.act(0.5, (s) => { this.settle(0.26, -0.2 * s, 0.03); lay(); swing(0.72 * smooth(s)); });
    const blows = side * 2;
    for (let k = 0; k < blows; k++) {
      let struck = false;
      const start = drawn, next = long() * (0.28 + 0.4 * Math.abs((((k * 2 + 1) / side) % 2) - 1)), begin = k % side ? 0 : 0.42;
      if (k === side) {
        // turned over: the hammer held up, the blade rolled in his fist
        yield* this.act(0.55, (s) => { roll = Math.PI * smooth(s); lay(); swing(0.72 * smooth(Math.min(1, s * 1.5))); this.settle(0.24, -0.16, 0.03); });
      }
      yield* this.act(BLOW.long * (1 - begin), (_s, t) => {
        const p = begin + t / BLOW.long, falls = 1 - BLOW.falls;
        // (a short bounce off the last blow, up, a breath at the top, and down, faster all the way)
        const up = p < falls ? (begin ? 0.72 + 0.28 * smooth((p - begin) / (falls - begin)) : smooth(clamp(p / (falls * 0.9), 0, 1)) + 0.06 * Math.sin(Math.min(1, p / 0.16) * Math.PI))
          : 1 - ((p - falls) / BLOW.falls) ** 2.1;
        drawn = start + (next - start) * smooth(clamp((p - 0.12) / 0.4, 0, 1));
        lay();
        swing(Math.max(0, up));
        this.body.brisk = p < falls ? 1.1 : 3;
        this.settle(0.2 + 0.23 * (1 - up), 0.12 - 0.42 * up, 0.02 + 0.06 * (1 - up), -0.06 * up);
        if (p >= 0.995 && !struck) {
          struck = true;
          this.tell.blow(face, blade.heat);
          blade.heat = Math.max(0.2, blade.heat - BLOW_TAKES);
          blade.shape = from + (to - from) * ((k + 1) / blows);
        }
      });
    }
    // the hammer laid back on the heel, the blade drawn clear of it
    this.body.brisk = 1;
    hammer.ease(0.6, 0.1);
    const last = drawn;
    yield* this.act(0.62, (s) => { this.settle(0.28, -0.02, 0.03); drawn = last + (long() * 0.66 - last) * smooth(s); lay(); this.rest(hammer, HAMMER_REST); });
    this.tell.set(HAMMER_REST.at);
    this.right = null;
    blade.ease(0.75);
    this.look = null;
    this.bring = () => this.carry(blade, 0.22, 1.06, 0.36, V(0.25, -0.2, -1), V(0, 1, 0.1));
    yield* this.act(0.5, () => { this.settle(0.1); this.bring!(); });
  }

  /** The blade, gone dull, put back among the coals. */
  private* backToFire(): Work {
    const { blade } = this.things;
    yield* this.walk(MARKS.fire, [-0.25, 0.4]);
    this.doing = 'fire';
    this.look = V(HEARTH.fire.x, 1.0, HEARTH.fire.z);
    this.bring = null;
    blade.ease(0.8);
    yield* this.act(0.95, () => { this.settle(0.3, 0.14, 0.03); this.rest(blade, IN_FIRE); });
    this.left = null;
  }

  /** The blade run into the tub point first, held under as the water boils off it, stirred, and drawn out black. */
  private* quenchIt(): Work {
    const { blade } = this.things, { x, z, water } = QUENCH;
    yield* this.walk(MARKS.tub);
    this.doing = 'quench';
    this.bring = null;
    this.look = V(x, water, z);
    const guard = V(0, 0, 0), up = V(0, 0, 0), side = V(1, 0, 0.1), mouth = V(x, water, z);
    // (how it goes in: tipped over the rim, stood up as it sinks, its point never through a stave)
    const sink = (deep: number, stir = 0): void => {
      const tilt = 0.78 * (1 - smooth(clamp(deep / 0.55, 0, 1)));
      up.set(0.12 + Math.sin(stir) * 0.05, Math.cos(tilt), -Math.sin(tilt) + Math.cos(stir * 0.7) * 0.03).normalize();
      // (the point's way: down the tub's middle from over the water)
      guard.set(x + Math.sin(stir) * 0.03, 0.81 - 0.67 * deep, z + 0.03).addScaledVector(up, BLADE.long);
      blade.still = false;
      blade.to(guard, laid(up, side, this.q), this.dt);
    };
    blade.ease(0.7);
    yield* this.act(0.8, () => { this.settle(0.16, 0.02, 0.0); sink(0); });
    const hot = blade.heat;
    let told = false;
    yield* this.act(0.5, (s) => {
      sink(smooth(s));
      this.settle(0.16 + 0.24 * s, 0, 0.01 + 0.05 * s);
      if (s > 0.12 && !told) { told = true; this.tell.quench(mouth); }
      if (told) this.tell.steam(mouth, 1);
      blade.heat = hot * (1 - 0.6 * s);
    });
    yield* this.act(2.1, (s, t) => {
      sink(1 - 0.05 * Math.sin(t * 3) ** 2, t * 3.4);
      blade.heat = hot * 0.4 * (1 - smooth(Math.min(1, s * 1.6)));
      this.tell.steam(mouth, (1 - s) ** 1.5);
    });
    yield* this.act(0.75, (s) => { sink(1 - smooth(s)); this.settle(0.4 - 0.26 * s, 0, 0.05 - 0.05 * s); });
    blade.ease(0.85);
    this.look = null;
    this.bring = () => this.carry(blade, 0.2, 1.08, 0.38, V(0.2, -0.3, -1), V(0, 1, 0.1));
    yield* this.act(0.55, () => { this.settle(0.08); this.bring!(); });
  }

  /** At the bench: the blade laid down, a hilt slid up its tang and knocked home. */
  private* fitHilt(): Work {
    const { blade, hilt } = this.things, top = BENCH.high + BENCH.blocks;
    yield* this.walk(MARKS.bench, [1.35, 0.35]);
    this.doing = 'bench';
    this.bring = null;
    const lies = { at: V(BENCH.x - 0.14, top, BENCH.z + 0.16), up: V(0.02, 0, 1), face: V(0, 1, 0) };
    this.look = V(lies.at.x, top, lies.at.z);
    blade.ease(0.7);
    this.left = { tool: blade, along: BLADE.tang, r: BLADE.r, elbow: 0.4 };
    yield* this.act(0.75, () => { this.settle(0.26, -0.1, 0.03); this.rest(blade, lies); });
    this.tell.set(lies.at);
    // his left hand shifts down onto the blade, his right takes the hilt up
    this.left = { tool: blade, along: -0.24, r: 0.013, elbow: 0.45 };
    this.right = { tool: hilt, along: 0.07, r: 0.017, elbow: 0.4 };
    yield* this.act(0.5, () => { this.rest(blade, lies); this.rest(hilt, HILT_REST); });
    const on = V(0, 0, 0), way = V(...lies.up.toArray()).normalize(), turn = new Quat();
    const slide = (off: number, twist = 0): void => {
      on.copy(lies.at).addScaledVector(way, off);
      hilt.still = true;
      hilt.to(on, laid(way, V(Math.sin(twist), Math.cos(twist), 0), turn), this.dt);
    };
    hilt.ease(0.5);
    yield* this.act(0.6, () => { this.rest(blade, lies); slide(0.2); this.settle(0.24, -0.16, 0.03); });
    yield* this.act(0.8, (s) => { this.rest(blade, lies); slide(0.2 - 0.17 * smooth(s), 0.5 * Math.sin(s * 9) * (1 - s)); });
    for (let k = 0; k < 3; k++) {
      let knocked = false;
      yield* this.act(0.4, (s) => {
        this.rest(blade, lies);
        slide(0.03 - 0.01 * (k + smooth(clamp((s - 0.6) / 0.15, 0, 1))));
        this.settle(0.24 + 0.05 * Math.sin(s * Math.PI), -0.16, 0.03);
        if (s > 0.72 && !knocked) { knocked = true; this.tell.set(lies.at); }
      });
    }
    // the sword taken up by it, turned to the light
    this.left = null;
    this.look = null;
    this.right = { tool: blade, along: 0.066, r: 0.0155, elbow: 0.3 };
    blade.ease(0.8);
    this.wearsHilt = true;
    this.bring = () => { this.carry(blade, -0.24, 1.04, 0.34, V(0.12, -0.42, -1), V(0.3, 1, 0)); };
    yield* this.act(0.6, () => { this.settle(0.08); this.bring!(); });
  }

  /** whether the hilt goes with the blade now */
  private wearsHilt = false;
  /** The hilt kept on the blade it's fitted to, once all that moves the blade is done. */
  private keepHilt(): void {
    const { blade, hilt } = this.things;
    if (!this.wearsHilt) return;
    hilt.to(blade.at, blade.turn, this.dt);
    hilt.node.position.copy(blade.node.position);
  }

  /** The edge brought to the turning stone, drawn along it from hilt to point and back, each side in turn. */
  private* grindIt(): Work {
    const { blade } = this.things, { x, z, axle, r } = GRINDSTONE;
    yield* this.walk(MARKS.stone, [1.75, 0.55]);
    this.doing = 'grind';
    this.bring = null;
    const a = 0.86, out = V(0, Math.sin(a), -Math.cos(a)), touch = V(x, axle, z).addScaledVector(out, r + 0.005), way = V(-1, 0.03, 0.02).normalize();
    const guard = V(0, 0, 0), flat = V(0, 0, 0);
    this.look = touch;
    let far = 0.12;
    const lay = (off: number, side: number): void => {
      guard.copy(touch).addScaledVector(out, off).addScaledVector(way, far);
      flat.copy(out).addScaledVector(V(0, Math.cos(a), Math.sin(a)), 0.2 * side).multiplyScalar(side);
      blade.still = true;
      blade.to(guard, laid(way, flat, this.q), this.dt);
    };
    blade.ease(0.7);
    this.left = { tool: blade, along: BLADE.low, r: 0.012, elbow: 0.5 };
    yield* this.act(0.8, () => { this.settle(0.3, 0, 0.03); lay(0.07, 1); this.spin = Math.max(-11, this.spin - this.dt * 14); });
    for (const side of [1, -1]) {
      if (side < 0) {
        blade.ease(0.5);
        yield* this.act(0.5, () => { lay(0.07, side); this.treadle(); });
      }
      yield* this.act(0.15, (s) => { lay(0.07 * (1 - s), side); this.treadle(); });
      yield* this.act(3.1, (s, t) => {
        far = 0.29 - 0.17 * Math.cos(s * Math.PI * 4);
        lay(0, side);
        this.treadle();
        this.settle(0.33 + 0.02 * Math.sin(t * 5.6), 0.08 * Math.cos(s * Math.PI * 4), 0.035 + 0.008 * Math.sin(t * 5.6));
        this.tell.grind(touch, this.dt, 0.75 + 0.25 * Math.sin(t * 4), this.spin);
        blade.bright = Math.min(1, blade.bright + this.dt / 5.6);
      });
      yield* this.act(0.15, (s) => { lay(0.07 * s, side); this.treadle(); });
    }
    // (up and off the stone before he turns with it)
    yield* this.act(0.3, (s) => { lay(0.07 + 0.16 * smooth(s), -1); this.settle(0.2, 0, 0.02); });
    this.left = null;
    blade.ease(0.6);
    this.look = null;
    this.bring = () => this.carry(blade, -0.26, 1.1, 0.3, V(0.12, -0.9, -0.5), V(1, 0, 0.2));
    yield* this.act(0.3, () => { this.settle(0.1); this.bring!(); });
  }

  /** his foot on the treadle: the stone kept turning */
  private treadle(): void { this.spin += (-12 - this.spin) * Math.min(1, this.dt * 3); }

  /** The sword held out to the light, its edge looked down, turned over. */
  private* lookAlong(): Work {
    const { blade } = this.things;
    yield* this.walk(MARKS.look);
    this.doing = 'look';
    this.bring = null;
    blade.ease(0.8);
    this.look = V(0, 0, 0);
    yield* this.act(3.4, (s, t) => {
      const roll = 1.3 * smooth(clamp((s - 0.35) / 0.25, 0, 1)) - 0.5 + 0.05 * Math.sin(t * 2);
      const up = V(-0.05, -0.36, -1);
      this.carry(blade, -0.17, 1.37 + 0.012 * Math.sin(t * 1.7), 0.34, up, V(Math.cos(roll), Math.sin(roll) * 0.94, -Math.sin(roll) * 0.34));
      this.mine(-0.1, 1.6, 1.2, this.look!);
      this.settle(-0.02, 0.05, 0.01, 0.05 * smooth(s));
    });
    blade.ease(0.6);
    this.look = null;
    this.bring = () => this.carry(blade, -0.27, 0.98, 0.3, V(0.05, -0.05, -1), V(1, 0.2, 0));
    yield* this.act(0.4, () => { this.settle(0.05); this.bring!(); });
  }

  /** The sword hung with the others: its guard over two pegs, its blade between them. */
  private* hangIt(): Work {
    const { blade, hilt, parts } = this.things;
    // (a full rack with nobody to fetch it: the oldest gone)
    if (this.hung >= SWORD_RACK.slots) parts.hang(--this.hung);
    const slot = parts.slot(this.hung, V(0, 0, 0)), nx = Math.sin(SWORD_RACK.facing), nz = Math.cos(SWORD_RACK.facing);
    const mark = { x: slot.x + nx * 0.66 + nz * 0.12, z: slot.z + nz * 0.66 - nx * 0.12, yaw: SWORD_RACK.facing + Math.PI };
    yield* this.walk(mark, [1.1, 0.72], [-1.2, 0.85]);
    this.doing = 'hang';
    this.bring = null;
    const way = V(0, 1, 0), face = V(nx, 0, nz), at = V(0, 0, 0);
    const bring = (out: number, up: number): void => { blade.to(at.copy(slot).add(V(nx * out, up, nz * out)), laid(way, face, this.q), this.dt); };
    this.look = slot;
    blade.ease(0.8);
    yield* this.act(0.95, () => { this.settle(0.1, 0.05, 0.01); bring(0.24, 0.07); });
    yield* this.act(0.5, (s) => { bring(0.24 * (1 - smooth(s)), 0.07); this.settle(0.1 + 0.12 * s, 0.1, 0.01); });
    yield* this.act(0.3, (s) => bring(0, 0.07 * (1 - smooth(s))));
    this.tell.hang(slot);
    this.hung++;
    parts.hang(this.hung);
    this.wearsHilt = false;
    blade.node.visible = false;
    hilt.node.visible = false;
    yield* this.act(0.25, () => undefined);
    this.right = null;
    yield* this.act(0.9, () => { this.settle(0.02, 0, 0.01, 0.04); });
    this.look = null;
  }

  /** The heat got to him: the back of his bare hand drawn across his brow from one temple to the other (from Kenneth:
   *  "should be not with side of hand ... probably back side"), his head turned along it, the sweat flicked off his
   *  fingers, and his shoulders let down with a long breath out. */
  private* wipeBrow(): Work {
    yield* this.walk(MARKS.rest);
    this.doing = 'brow';
    const at = V(0, 0, 0), into = V(0, 0, -1), fingers = V(1, 0, 0), brow = V(0, 0, 0), side = V(0, 0, 0), p = V(0, 0, 0);
    this.look = V(0, 0, 0);
    const wipes = this.right = { key: 'brow', at, dir: into, r: 0.01, elbow: 0.95, flat: fingers, curl: 0.16 };
    const place = (az: number, off: number, out: Vec3): Vec3 => this.ground.worldToLocal(this.smith.brow(az, off, out));
    // (its palm out, its back on his skin a finger's breadth up his brow, its fingers across to his left and a little up)
    const along = (az: number, off: number): void => {
      place(az, BROW.off + off, at);
      into.subVectors(place(az, BROW.off, p), place(az, BROW.off + 0.1, side)).normalize();
      fingers.subVectors(place(az + 0.35, BROW.off, side), p);
      fingers.addScaledVector(into, -fingers.dot(into)).normalize();
      fingers.y += 0.3;
      fingers.normalize();
      at.y += BROW.up;
    };
    const ahead = (down: number): Vec3 => this.mine(-0.05, 1.5 - down, 1.4, this.look!);
    yield* this.act(0.8, (s) => { along(0.42, 0.06 * (1 - smooth(s))); ahead(0.35 * s); this.nod = 0.12 * smooth(s); this.settle(0.05 + 0.05 * s, 0.1, 0.02, 0.05); });
    yield* this.act(1.05, (s) => {
      const k = smooth(s);
      along(0.42 - 1.3 * k, 0);
      ahead(0.35);
      this.nod = 0.12 + 0.05 * Math.sin(s * Math.PI);
      this.settle(0.1 - 0.06 * k, 0.1 - 0.3 * k, 0.02, 0.05 - 0.09 * k);
    });
    // off his temple, out and down past his side, and a flick at the end of it
    brow.copy(at);
    const from = into.clone(), to = this.mineWay(-0.9, 0.25, 0.1).normalize(), way = fingers.clone(), hangs = this.mineWay(0, -1, 0.35).normalize();
    yield* this.act(0.6, (s) => {
      const k = smooth(s);
      this.mine(-0.42, 1.0 + 0.04 * Math.sin(s * 9), 0.24, side);
      at.lerpVectors(brow, side, k).add(this.mineWay(-0.14 * Math.sin(s * Math.PI), 0, 0.14 * Math.sin(s * Math.PI)));
      into.lerpVectors(from, to, k).normalize();
      fingers.lerpVectors(way, hangs, k).normalize();
      wipes.curl = 0.16 + 0.3 * Math.sin(Math.max(0, s - 0.55) / 0.45 * Math.PI);
      this.nod = 0.12 * (1 - k);
      ahead(0.35 * (1 - k));
      this.settle(0.04, -0.2 + 0.1 * k, 0.01, -0.04);
    });
    this.right = null;
    this.look = null;
    // a long breath: up through his chest, and let go
    yield* this.act(1.5, (s) => { this.nod = -0.1 * Math.sin(Math.min(1, s * 1.7) * Math.PI); this.settle(s < 0.45 ? -0.07 : 0.07, 0, 0.005 + 0.02 * smooth(s), 0); });
    this.nod = 0;
  }

  /** Two shovels of coal from the bin onto the fire. */
  private* shovelCoal(): Work {
    const { shovel } = this.things, load = shovel.node.userData.load as Node;
    yield* this.walk(MARKS.coal, [-1.5, 0.35]);
    this.doing = 'coal';
    const heap = V(COAL.x + 0.02, 0.56, COAL.z + 0.2);
    const top = V(0, 0, 0), aim = V(0, 0, 0), way = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0);
    // (laid by its two ends: the grip at `top`, the scoop toward `aim`, its hollow up)
    const lay = (face = V(0, 1, 0.0)): void => { shovel.still = false; way.subVectors(top, aim).normalize(); shovel.to(top, laid(way, face, this.q), this.dt); };
    this.right = { tool: shovel, along: SHOVEL.bar, r: SHOVEL.r, elbow: 0.45, across: true };
    this.look = SHOVEL_REST.at;
    yield* this.act(0.7, () => { this.settle(0.14, -0.12, 0.02); this.rest(shovel, SHOVEL_REST); });
    this.left = { tool: shovel, along: SHOVEL.low, r: SHOVEL.r, elbow: 0.75, slide: [-0.62, -0.2] };
    // where it's drawn back to dig, in the heap, carried across him, and sent in at the fire's mouth
    const poised = (): void => { this.mine(-0.21, 1.17, 0.2, top); aim.copy(heap).add(V(0, 0.2, 0.3)); };
    const held = (): void => { this.mine(-0.3, 1.04, 0.3, top); this.mine(0.5, 0.94, 0.98, aim); };
    const swing = (secs: number, from: () => void, to: (s: number) => void, each: (s: number) => void): Work => this.act(secs, (s) => {
      from();
      a.copy(top);
      b.copy(aim);
      to(s);
      const k = smooth(s);
      top.lerpVectors(a, top, k);
      aim.lerpVectors(b, aim, k);
      each(s);
    });
    for (let k = 0; k < 2; k++) {
      this.look = heap;
      shovel.ease(0.75);
      yield* this.act(0.8, (s) => { poised(); lay(); this.settle(0.22, -0.3 - 0.1 * s, 0.05); });
      let bit = false;
      // (driven in off his back leg, then levered up with the load on it)
      const dug = (): void => { this.mine(-0.19, 1.02, 0.3, top); aim.set(heap.x, heap.y - 0.05, heap.z - 0.1); };
      yield* swing(0.4, poised, dug, (s) => {
        lay();
        this.body.brisk = 1.6;
        this.settle(0.26 + 0.2 * s, -0.4 + 0.12 * s, 0.05 + 0.07 * s);
        if (s > 0.7 && !bit) { bit = true; this.tell.scoop(heap); load.visible = true; }
      });
      this.body.brisk = 1;
      yield* swing(0.45, dug, () => { this.mine(-0.22, 1.0, 0.27, top); aim.copy(heap).add(V(0, 0.32, 0.12)); }, () => { lay(); this.settle(0.24, -0.26, 0.07); });
      shovel.ease(0.7);
      this.look = null;
      this.bring = () => { held(); lay(); };
      yield* this.act(0.5, () => { this.settle(0.08, -0.12, 0.03); this.bring!(); });
      yield* this.walk(MARKS.stoke);
      this.doing = 'stoke';
      this.bring = null;
      const mouth = V(HEARTH.fire.x, 1.12, HEARTH.fire.z);
      this.look = mouth;
      let threw = false;
      // (swung back past his hip, his weight with it; then in, his hips leading, tipped over as it stops, and drawn out)
      const drawn = (): void => { this.mine(-0.33, 1.03, 0.24, top); this.mine(0.3, 0.98, 1.05, aim); };
      const sent = (): void => { this.mine(-0.2, 1.12, 0.42, top); aim.copy(mouth); };
      yield* swing(0.45, held, drawn, (s) => { lay(); this.settle(0.02, -0.12 - 0.22 * s, 0.05); });
      yield* swing(0.36, drawn, sent, (s) => {
        const tip = smooth(clamp((s - 0.65) / 0.35, 0, 1));
        lay(V(Math.sin(tip * 1.3) * 0.9, Math.cos(tip * 1.3), 0));
        this.body.brisk = 1.8;
        this.settle(0.1 + 0.3 * s, -0.36, 0.05);
        if (s > 0.82 && !threw) { threw = true; load.visible = false; this.tell.stoke(mouth); }
      });
      this.body.brisk = 1;
      yield* this.act(0.22, (s) => { sent(); const tip = 1.3 + 0.25 * Math.sin(s * Math.PI * 2); lay(V(Math.sin(tip) * 0.9, Math.cos(tip), 0)); this.settle(0.4, -0.36, 0.05); });
      shovel.ease(0.75);
      this.look = null;
      this.bring = () => { held(); lay(); };
      yield* this.act(0.55, () => { this.settle(0.1, -0.1, 0.02); this.bring!(); });
      yield* this.walk(MARKS.coal);
      this.doing = 'coal';
      this.bring = null;
    }
    this.left = null;
    this.look = SHOVEL_REST.at;
    shovel.ease(0.8);
    yield* this.act(0.85, () => { this.settle(0.14, -0.1, 0.02); this.rest(shovel, SHOVEL_REST); });
    this.tell.set(SHOVEL_REST.at);
    this.right = null;
    this.look = null;
  }

  /** A fresh bar from those stood by the hearth, laid in the coals. */
  private* nextBar(): Work {
    const { blade, hilt } = this.things;
    yield* this.walk(MARKS.stock);
    this.doing = 'stock';
    const stood = { at: V(STOCK.x, 0.76, STOCK.z), up: V(0.1, 1, 0.12), face: V(0, 0, 1) };
    blade.node.visible = true;
    blade.heat = blade.shape = blade.bright = 0;
    this.rest(blade, stood);
    this.look = stood.at;
    this.left = { tool: blade, along: BLADE.tang, r: BLADE.r, elbow: 0.2 };
    yield* this.act(0.55, () => { this.settle(0.36, 0.12, 0.07); this.rest(blade, stood); });
    blade.ease(0.7);
    this.bring = () => this.carry(blade, 0.2, 1.05, 0.38, V(0.1, -0.3, -1), V(0, 1, 0.1));
    yield* this.act(0.5, () => { this.settle(0.08); this.bring!(); });
    yield* this.backToFire();
    // (the next hilt laid ready on the bench, his back to it)
    this.nextHilt();
    this.rest(hilt, HILT_REST);
    hilt.node.visible = true;
  }
}
