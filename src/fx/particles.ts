// Point particles, moved and drawn by the engine (Bulwark's gpu/particles.rs): an additive pool (glows, sparks)
// and an alpha-blended one (smoke, dust, debris). A pool only stages what's spawned; the engine's bridge sends a
// frame's spawns at once (`engine/sprites.ts`), and the engine keeps every particle on the GPU, moves them all in
// one compute pass a frame and draws them in one call. The page's cost is the particles born, never those alive:
// the pools moved every particle here and sent them all again each frame, 400 KB a frame at wave 36 (#973).
import {
  AdditiveBlending, Blending, Color, ColorRepresentation, floats, InstancedAttribute, InstancedGeometry, LookMaterial,
  Material, Mesh, NormalBlending, World,
} from '../engine/api/index.ts';
import { nearGlow } from '../core/materials';
import { tunable } from '../core/tuning';
import { dazedField } from './dazed';
import { particleQuads } from './particleNodes';

/** Options for spawning one particle. Colors are linear RGB and may exceed 1 (HDR). */
export interface ParticleSpawn {
  x: number; y: number; z: number;
  vx?: number; vy?: number; vz?: number;
  life?: number;
  /** how much of its life is gone already, s (a harness's: a particle whole at once, past its fade in) */
  age?: number;
  size?: number; sizeEnd?: number;
  color: Color; colorEnd?: Color;
  alpha?: number;
  gravity?: number;
  drag?: number;
}

/** The floats a particle is spawned with, as the engine reads them (Bulwark's `PARTICLE_FLOATS`, particles.wgsl's
 *  `Particle`): where it is and its life left; its velocity and its whole life; its sizes at birth and at death,
 *  its alpha, its gravity; its colour at birth and its drag; its colour at death and a float unused. */
export const PARTICLE_FLOATS = 20;

/** how many births a pool remembers (`Pool.born`): what a harness reads of where its particles are */
const BORN_KEPT = 4096;

/** A pool's spawns staged for the engine, and how many the engine said may be alive. */
class Pool {
  /** how many slots each band of life may have on the GPU (the engine keeps a pool in bands, a ring a band, each
   *  grown as it needs): a particle spawned past them takes its band's oldest's */
  readonly max: number;
  /** the frame's spawns, `PARTICLE_FLOATS` each, and how many */
  private staged: Float32Array;
  stagedCount = 0;
  /** how many the engine counted alive a frame or two ago, and the slots it moves and draws a frame (those alive
   *  and the dead among them: an ember's long life held a ring's window open behind every spark born after it, and
   *  the engine moved 8,410 slots for 1,185 alive before it kept them in bands) */
  alive = 0;
  moved = 0;
  /** the time to move them on by at the next frame, s */
  dt = 0;
  /** asked to let every particle go at the next frame */
  cleared = false;
  /** the pool's clock (s), and its last `BORN_KEPT` births: where each was born and when it dies by that clock */
  private now = 0;
  private births = new Float32Array(BORN_KEPT * 4);
  private birthsCount = 0;
  readonly mat: LookMaterial;
  /** the pool's stand-in in the scene: its visibility is the pool's (a harness or the profiler hides a pool by it),
   *  and what reads the scene finds the particles by it (`userData.particles`). The engine draws its ring, not it. */
  readonly points: Mesh<InstancedGeometry, Material>;

  constructor(max: number, blending: Blending) {
    this.max = max;
    this.staged = new Float32Array(256 * PARTICLE_FLOATS);
    this.mat = new LookMaterial({ uniforms: {}, transparent: true, depthWrite: false, blending });
    // glowing (additive) particles dim with distance like every effect glow
    if (blending === AdditiveBlending) nearGlow(this.mat);
    const none = (size: number) => new InstancedAttribute(new Float32Array(size), size);
    this.points = particleQuads({ aCenter: none(3), aColor: none(4), aSize: none(1) }, this.mat);
    this.points.geometry.setAttribute('position', floats([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    // (the profiler's particles: src/perf/sceneParts.ts)
    this.points.userData.particles = true;
    this.points.frustumCulled = false;
    this.points.renderOrder = blending === AdditiveBlending ? 20 : 10;
  }

  /** How many there may be: those alive as of the last frame and those spawned since (the perf overlay's count). */
  get count(): number {
    return this.cleared ? this.stagedCount : this.alive + this.stagedCount;
  }

  spawn(o: ParticleSpawn): void {
    if (this.stagedCount * PARTICLE_FLOATS >= this.staged.length) {
      const grown = new Float32Array(this.staged.length * 2);
      grown.set(this.staged);
      this.staged = grown;
    }
    const f = this.staged, at = this.stagedCount++ * PARTICLE_FLOATS;
    const whole = o.life || 1;
    const c = o.color, ce = o.colorEnd || c;
    const size = o.size ?? 0.3;
    f[at] = o.x; f[at + 1] = o.y; f[at + 2] = o.z; f[at + 3] = Math.max(1e-4, whole - (o.age ?? 0));
    f[at + 4] = o.vx || 0; f[at + 5] = o.vy || 0; f[at + 6] = o.vz || 0; f[at + 7] = whole;
    f[at + 8] = size; f[at + 9] = o.sizeEnd ?? size; f[at + 10] = o.alpha ?? 1; f[at + 11] = o.gravity || 0;
    f[at + 12] = c.r; f[at + 13] = c.g; f[at + 14] = c.b; f[at + 15] = o.drag || 0;
    f[at + 16] = ce.r; f[at + 17] = ce.g; f[at + 18] = ce.b; f[at + 19] = 0;
    const born = (this.birthsCount++ % BORN_KEPT) * 4;
    this.births[born] = o.x; this.births[born + 1] = o.y; this.births[born + 2] = o.z;
    this.births[born + 3] = this.now + f[at + 3];
  }

  /** Where each particle still alive among the last `BORN_KEPT` born was born (x, y, z each): the engine moves them
   *  on the GPU, so a harness reads where they came from, not where they are. */
  born(): number[] {
    const places: number[] = [];
    for (let at = 0; at < Math.min(this.birthsCount, BORN_KEPT); at++) {
      if (this.births[at * 4 + 3] > this.now) places.push(...this.births.subarray(at * 4, at * 4 + 3));
    }
    return places;
  }

  /** The frame's spawns, taken to be sent: none staged after. */
  takeStaged(): Float32Array {
    const taken = this.staged.subarray(0, this.stagedCount * PARTICLE_FLOATS);
    this.stagedCount = 0;
    return taken;
  }

  update(dt: number): void {
    this.dt += dt;
    this.now += dt;
  }

  clear(): void {
    this.stagedCount = 0;
    this.cleared = true;
    this.birthsCount = 0;
  }
}

export const particles = {
  glow: null as unknown as Pool,
  smoke: null as unknown as Pool,
  init(scene: World): void {
    // (the rings' room on the GPU: 112 bytes a particle, 3.7 MB for the two)
    this.glow = new Pool(1 << 15, AdditiveBlending);
    this.smoke = new Pool(1 << 13, NormalBlending);
    this.glow.points.name = 'particles: glow';
    this.smoke.points.name = 'particles: smoke';
    scene.add(this.glow.points, this.smoke.points);
    dazedField.init(scene);
  },
  update(dt: number): void { this.glow.update(dt); this.smoke.update(dt); dazedField.update(); },
  clear(): void { this.glow.clear(); this.smoke.clear(); dazedField.clear(); },
};

/** Color helper: hex (or color) scaled into HDR range. */
export const col = (hex: ColorRepresentation, mul = 1): Color => new Color(hex).multiplyScalar(mul);

// Convenience emitters -------------------------------------------------------

type Vec3Like = { x: number; y: number; z: number };

/** the share of a burst's, a puff's or debris' particles spawned (the quality level's: Very low's half), and how many
 *  of `count` that is, never none */
let particleShare = 1;
export function setParticleShare(share: number): void { particleShare = share; }
const thinned = (count: number): number => count <= 1 ? count : Math.max(1, Math.round(count * particleShare));

/** whether chimney, fire, mist and impact smoke spawns (the quality level's `smoke`, or the player's Advanced
 *  choice): embers, debris, glows and skill trails keep spawning, only the soft smoke quads stop */
let smokeOn = true;
/** dev builds: smoke held off whatever the setting (`--tune smoke.off=1`), so the lab times a frame without it */
const SMOKE_TUNE = tunable('smoke', { off: 0 });
export const smokeEnabled = (): boolean => smokeOn && !SMOKE_TUNE.off;
/** Smoke on or off, live: switched off, the smoke pool lets every particle go at the next frame, so the screen
 *  clears at once (debris shares that pool, and its 1 s of life is lost with it). Nothing compiles. */
export function setSmokeEnabled(on: boolean): void {
  if (smokeOn && !on) particles.smoke.clear();
  smokeOn = on;
}

export interface BurstOpts {
  count?: number; color?: ColorRepresentation; colorEnd?: ColorRepresentation | null; intensity?: number;
  speed?: number; up?: number; life?: number; size?: number; sizeEnd?: number; gravity?: number; drag?: number; spread?: number;
}

export function burst(pos: Vec3Like, { count = 20, color = 0xffffff, colorEnd = null, intensity = 3, speed = 5, up = 2, life = 0.6, size = 0.25, sizeEnd = 0.02, gravity = 6, drag = 2, spread = 0.2 }: BurstOpts = {}): void {
  const c = col(color, intensity), ce = colorEnd != null ? col(colorEnd, intensity * 0.5) : c.clone().multiplyScalar(0.3);
  for (let i = 0, n = thinned(count); i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
    particles.glow.spawn({
      x: pos.x + (Math.random() - 0.5) * spread, y: pos.y + (Math.random() - 0.5) * spread, z: pos.z + (Math.random() - 0.5) * spread,
      vx: Math.cos(a) * s, vy: up * (0.3 + Math.random()), vz: Math.sin(a) * s,
      life: life * (0.5 + Math.random() * 0.7), size: size * (0.6 + Math.random() * 0.8), sizeEnd,
      color: c, colorEnd: ce, gravity, drag,
    });
  }
}

export interface SmokeOpts { count?: number; color?: ColorRepresentation; alpha?: number; size?: number; sizeEnd?: number; life?: number; speed?: number; rise?: number }

export function smokePuff(pos: Vec3Like, { count = 8, color = 0x111118, alpha = 0.55, size = 1.4, sizeEnd = 3, life = 1.4, speed = 1.2, rise = 0.8 }: SmokeOpts = {}): void {
  if (!smokeEnabled()) return;
  const c = col(color);
  for (let i = 0, n = thinned(count); i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * Math.random();
    particles.smoke.spawn({
      x: pos.x + (Math.random() - 0.5) * 0.5, y: pos.y + Math.random() * 0.4, z: pos.z + (Math.random() - 0.5) * 0.5,
      vx: Math.cos(a) * s, vy: rise * (0.5 + Math.random()), vz: Math.sin(a) * s,
      life: life * (0.6 + Math.random() * 0.6), size, sizeEnd, color: c, alpha, drag: 1.5,
    });
  }
}

export interface DebrisOpts { count?: number; color?: ColorRepresentation; speed?: number; size?: number; life?: number }

export function debris(pos: Vec3Like, { count = 10, color = 0x2a2a30, speed = 6, size = 0.18, life = 1.1 }: DebrisOpts = {}): void {
  const c = col(color);
  for (let i = 0, n = thinned(count); i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
    particles.smoke.spawn({
      x: pos.x, y: pos.y + 0.2, z: pos.z,
      vx: Math.cos(a) * s, vy: 3 + Math.random() * 5, vz: Math.sin(a) * s,
      life, size: size * (0.5 + Math.random()), sizeEnd: size * 0.6, color: c, alpha: 1, gravity: 20, drag: 0.5,
    });
  }
}