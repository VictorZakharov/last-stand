// The Hollow Star's look (combat/skills/hollowStar.ts): the star hurled to its spot (`StarFlight`), then the hole
// (`HoleLook`): a black core, a thin bright photon ring round it always facing the eye, a tilted accretion disk of
// streaks wheeling round it (a faint wider one turning slower), the ground under it darkened and bent in by spiral
// arms turning towards the middle, motes and dust drawn in along spirals, and at its end the whole of it drawn into
// the point and gone in one burst. Every glow is added light through `nearGlow`; nothing in it flashes but its end.
import {
  AdditiveBlending, CanvasTexture, Color, DoubleSide, Mesh, Node, UnlitMaterial, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { nearGlow } from '../core/materials';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { G } from '../state';
import { addEffect, shockwave } from './effects';
import { burst, col, particles, smokePuff } from './particles';
import { addShake } from '../core/renderer';
import { rand } from '../util';

const VIOLET = 0xb48cff, HOT = 0xf2e6ff, DEEP = 0x5a2cd0;
/** the core's radius, the disk's and the wide disk's outer radius (m), their tilt (rad) and turns (rad/s) */
const CORE = 0.95, DISK = 2.6, WIDE = 4.4, TILT = 0.32, DISK_SPIN = 1.9, WIDE_SPIN = 0.9, ARMS_SPIN = 0.7;

let textures: { disk: CanvasTexture; halo: CanvasTexture; arms: CanvasTexture; dark: CanvasTexture } | null = null;

/** The hole's pictures, painted once: white on black for added light, its colour the material's. */
function texturesFor(): NonNullable<typeof textures> {
  if (textures) return textures;
  const S = 512, h = S / 2;
  // the accretion disk: streaks wheeling round, densest and brightest at its inner edge, nothing inside it
  const disk = canvasOf(S), d = ctx2d(disk);
  d.fillStyle = '#000'; d.fillRect(0, 0, S, S);
  d.globalCompositeOperation = 'lighter';
  d.lineCap = 'round';
  for (let i = 0; i < 340; i++) {
    const k = Math.random() ** 1.8, r = h * (0.27 + 0.71 * k), a = rand(0, Math.PI * 2), len = rand(0.25, 1.4);
    const bright = (1 - k) ** 1.3 * 0.55 + 0.05;
    d.strokeStyle = `rgba(255,255,255,${bright})`;
    d.lineWidth = rand(1, 3.5) * (1.4 - k);
    d.beginPath(); d.arc(h, h, r, a, a + len); d.stroke();
  }
  const rim = d.createRadialGradient(h, h, h * 0.25, h, h, h * 0.42);
  rim.addColorStop(0, 'rgba(255,255,255,0)'); rim.addColorStop(0.25, 'rgba(255,255,255,0.7)'); rim.addColorStop(1, 'rgba(255,255,255,0)');
  d.fillStyle = rim; d.fillRect(0, 0, S, S);
  d.globalCompositeOperation = 'source-over';
  d.fillStyle = '#000'; d.beginPath(); d.arc(h, h, h * 0.25, 0, Math.PI * 2); d.fill();
  // fade out to its edge
  d.globalCompositeOperation = 'destination-in';
  const fade = d.createRadialGradient(h, h, h * 0.6, h, h, h);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  d.fillStyle = fade; d.fillRect(0, 0, S, S);
  // the photon ring: a thin bright ring at the core's edge, a soft glow out from it, nothing inside
  const halo = canvasOf(256), g = ctx2d(halo), hh = 128;
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  const ring = g.createRadialGradient(hh, hh, 0, hh, hh, hh);
  ring.addColorStop(0, 'rgba(0,0,0,1)'); ring.addColorStop(0.36, 'rgba(0,0,0,1)');
  ring.addColorStop(0.4, 'rgba(255,255,255,1)'); ring.addColorStop(0.47, 'rgba(200,170,255,0.45)');
  ring.addColorStop(0.7, 'rgba(120,80,220,0.12)'); ring.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = ring; g.fillRect(0, 0, 256, 256);
  // the ground's spiral arms, bent in towards the middle, and rings sinking into it
  const arms = canvasOf(S), m = ctx2d(arms);
  m.fillStyle = '#000'; m.fillRect(0, 0, S, S);
  m.globalCompositeOperation = 'lighter';
  for (let arm = 0; arm < 5; arm++) {
    const off = (arm / 5) * Math.PI * 2;
    for (let w = 0; w < 3; w++) {
      m.strokeStyle = `rgba(255,255,255,${0.16 - w * 0.04})`;
      m.lineWidth = 2 + w * 4;
      m.beginPath();
      for (let s = 0; s <= 120; s++) {
        const k = s / 120, r = h * (0.08 + 0.9 * k), a = off + Math.log(1 + 6 * k) * 2.4;
        const x = h + Math.cos(a) * r, y = h + Math.sin(a) * r;
        if (s === 0) m.moveTo(x, y); else m.lineTo(x, y);
      }
      m.stroke();
    }
  }
  for (let i = 1; i <= 6; i++) {
    const r = h * (1 - (1 - i / 7) ** 1.6);
    m.strokeStyle = `rgba(255,255,255,${0.05 + 0.02 * (6 - i)})`; m.lineWidth = 1.5;
    m.beginPath(); m.arc(h, h, r, 0, Math.PI * 2); m.stroke();
  }
  m.globalCompositeOperation = 'destination-in';
  const armsFade = m.createRadialGradient(h, h, 0, h, h, h);
  armsFade.addColorStop(0, 'rgba(0,0,0,0)'); armsFade.addColorStop(0.12, 'rgba(0,0,0,1)');
  armsFade.addColorStop(0.75, 'rgba(0,0,0,1)'); armsFade.addColorStop(1, 'rgba(0,0,0,0)');
  m.fillStyle = armsFade; m.fillRect(0, 0, S, S);
  // the ground darkened, deepest at the middle (blended, not added)
  const dark = canvasOf(256), k2 = ctx2d(dark);
  const pit = k2.createRadialGradient(128, 128, 0, 128, 128, 128);
  pit.addColorStop(0, 'rgba(6,0,14,0.95)'); pit.addColorStop(0.3, 'rgba(10,2,24,0.75)');
  pit.addColorStop(0.7, 'rgba(14,4,30,0.3)'); pit.addColorStop(1, 'rgba(14,4,30,0)');
  k2.fillStyle = pit; k2.fillRect(0, 0, 256, 256);
  textures = { disk: textureFromCanvas(disk), halo: textureFromCanvas(halo), arms: textureFromCanvas(arms), dark: textureFromCanvas(dark) };
  return textures;
}

const coreGeo = shapes.sphere(1, 32, 16), discGeo = shapes.circle(1, 64), starGeo = shapes.sphere(1, 16, 10);
const glowMaterial = (map: CanvasTexture, color: number, intensity: number): UnlitMaterial => nearGlow(new UnlitMaterial({
  map, color: new Color(color).multiplyScalar(intensity), transparent: true, blending: AdditiveBlending,
  depthWrite: false, side: DoubleSide,
}));
const coreMaterial = (): UnlitMaterial => new UnlitMaterial({ color: 0x000000 });
const darkMaterial = (): UnlitMaterial => new UnlitMaterial({ map: texturesFor().dark, transparent: true, depthWrite: false });
const starMaterial = (): UnlitMaterial => nearGlow(new UnlitMaterial({
  color: new Color(VIOLET).multiplyScalar(3), transparent: true, blending: AdditiveBlending, depthWrite: false,
}));

/** one of each of its meshes, for the warm-up (game/warmup.ts via the skill's `warm`) */
export function warmHole(): Mesh[] {
  const t = texturesFor();
  return [
    new Mesh(coreGeo, coreMaterial()), new Mesh(discGeo, glowMaterial(t.disk, VIOLET, 2.2)),
    new Mesh(discGeo, glowMaterial(t.halo, HOT, 2)), new Mesh(discGeo, darkMaterial()),
    new Mesh(discGeo, glowMaterial(t.arms, VIOLET, 1)), new Mesh(starGeo, starMaterial()),
  ];
}

const _toEye = new Vec3();

/** The black hole's look at (x, y the floor, z), its pull's reach `reach`. */
export class HoleLook {
  readonly group = new Node();
  private readonly core: Mesh;
  private readonly disk: Mesh; private readonly wide: Mesh; private readonly halo: Mesh;
  private readonly pit: Mesh; private readonly arms: Mesh;
  private readonly tilt = new Node();
  private readonly mats: UnlitMaterial[];
  private ending = -1;
  private readonly cy = 1.7;

  constructor(private readonly x: number, private readonly y: number, private readonly z: number, private readonly reach: number) {
    const t = texturesFor();
    const coreM = coreMaterial(), diskM = glowMaterial(t.disk, VIOLET, 2.2), wideM = glowMaterial(t.disk, DEEP, 1.1);
    const haloM = glowMaterial(t.halo, HOT, 2), pitM = darkMaterial(), armsM = glowMaterial(t.arms, VIOLET, 1);
    this.mats = [coreM, diskM, wideM, haloM, pitM, armsM];
    this.core = new Mesh(coreGeo, coreM);
    this.disk = new Mesh(discGeo, diskM); this.wide = new Mesh(discGeo, wideM);
    this.halo = new Mesh(discGeo, haloM);
    this.pit = new Mesh(discGeo, pitM); this.arms = new Mesh(discGeo, armsM);
    this.core.name = 'Hollow Star: core'; this.disk.name = 'Hollow Star: disk'; this.halo.name = 'Hollow Star: ring';
    this.pit.name = 'Hollow Star: well'; this.arms.name = 'Hollow Star: arms'; this.wide.name = 'Hollow Star: wide disk';
    for (const mesh of [this.pit, this.arms]) { mesh.rotation.x = -Math.PI / 2; mesh.scale.setScalar(reach); }
    this.pit.position.y = 0.04; this.arms.position.y = 0.06;
    this.disk.rotation.x = this.wide.rotation.x = -Math.PI / 2;
    this.tilt.position.y = this.cy;
    this.tilt.rotation.set(TILT, 0, TILT * 0.5);
    this.tilt.add(this.disk, this.wide);
    this.core.position.y = this.halo.position.y = this.cy;
    for (const mesh of [this.core, this.disk, this.wide, this.halo, this.pit, this.arms]) mesh.frustumCulled = false;
    this.group.add(this.pit, this.arms, this.tilt, this.core, this.halo);
    this.group.position.set(x, y, z);
    this.group.scale.setScalar(1);
    this.core.scale.setScalar(0.001);
    G.scene.add(this.group);
    // (a ring's band grows with it: spread over the whole reach it was a wide pale band, so kept within 3.5 m)
    shockwave({ x, y, z }, { color: DEEP, intensity: 2.2, from: Math.min(reach, 3.5), to: 0.6, life: 0.45 });
    smokePuff({ x, y, z }, { count: 6, color: 0x140a24, alpha: 0.5, size: 1.5, sizeEnd: 3 });
  }

  /** its look at `t` s open of `dur`, collapsing over `fall` s after */
  update(dt: number, t: number, dur: number, fall: number): void {
    const open = Math.min(1, t / 0.45), grow = 1 - (1 - open) ** 3;
    const end = t > dur ? Math.min(1, (t - dur) / fall) : 0, shut = (1 - end) ** 2;
    // (it swells a little as it fills, then drawn into the point)
    const core = CORE * grow * (1 + 0.15 * Math.min(1, t / dur)) * shut;
    this.core.scale.setScalar(Math.max(0.001, core));
    // (the ring's bright edge is at 0.4 of its quad: there it hugs the core, which reads black right up to it)
    this.halo.scale.setScalar(Math.max(0.001, core * 2.6));
    const spinUp = 1 + 3 * end;
    this.disk.rotation.z += dt * DISK_SPIN * spinUp;
    this.wide.rotation.z -= dt * WIDE_SPIN * spinUp * -1;
    this.arms.rotation.z += dt * ARMS_SPIN * spinUp;
    this.disk.scale.setScalar(Math.max(0.001, DISK * grow * (1 - end)));
    this.wide.scale.setScalar(Math.max(0.001, WIDE * grow * (1 - end) ** 1.5));
    const ground = grow * (1 - end);
    this.pit.scale.setScalar(Math.max(0.001, this.reach * ground));
    this.arms.scale.setScalar(Math.max(0.001, this.reach * ground));
    for (const m of this.mats) if (m !== this.mats[0]) m.opacity = ground;
    // the ring faces the eye
    this.halo.quaternion.copy(G.camera.quaternion);
    this.motes(dt, open * (1 - end));
  }

  /** motes of light and dust drawn in along spirals towards the core, `k` of their number */
  private motes(dt: number, k: number): void {
    if (k <= 0.01) return;
    const n = Math.round(70 * dt * k + Math.random() * 0.5), cy = this.y + this.cy;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), r = rand(1.2, this.reach), px = this.x + Math.cos(a) * r, pz = this.z + Math.sin(a) * r;
      const py = this.y + rand(0.1, 2.6);
      _toEye.set(this.x - px, cy - py, this.z - pz);
      const d = _toEye.length(), speed = 2.5 + r * 0.9;
      const ix = _toEye.x / d, iy = _toEye.y / d, iz = _toEye.z / d;
      // (inward and round: the way bends round the core as it goes in)
      const vx = (ix * 0.75 - iz * 0.66) * speed, vz = (iz * 0.75 + ix * 0.66) * speed, vy = iy * speed;
      const life = Math.min(1.4, (d / speed) * 1.05);
      if (i % 3 === 2) particles.smoke.spawn({ x: px, y: this.y + 0.2, z: pz, vx: vx * 0.7, vy: 0.4, vz: vz * 0.7, life, size: 0.5, sizeEnd: 0.15, color: col(0x1a1028), alpha: 0.35, drag: 0.3 });
      else particles.glow.spawn({
        x: px, y: py, z: pz, vx, vy, vz, life, size: rand(0.06, 0.16), sizeEnd: 0.02, drag: 0.2,
        color: col(i % 2 ? VIOLET : HOT, 1.8), colorEnd: col(DEEP, 0.4),
      });
    }
  }

  /** its collapse: one burst of light thrown out as the core goes (its light's flash is the skill's) */
  collapse(): void {
    if (this.ending >= 0) return;
    this.ending = 0;
    const at = { x: this.x, y: this.y + this.cy, z: this.z };
    burst(at, { count: 60, color: HOT, colorEnd: DEEP, speed: 10, up: 2, life: 0.7, size: 0.25, gravity: 2 });
    shockwave({ x: this.x, y: this.y, z: this.z }, { color: DEEP, intensity: 2.4, from: 0.5, to: Math.min(this.reach, 3.5), life: 0.5 });
    smokePuff({ x: this.x, y: this.y, z: this.z }, { count: 8, color: 0x1a1028, alpha: 0.45, size: 1.2, sizeEnd: 4 });
    addShake(0.25);
  }

  dispose(): void {
    G.scene.remove(this.group);
    for (const m of this.mats) m.dispose();
  }
}

/** The star hurled from `from` to `to` over `flight` s on a low arc, `arrive` called as it gets there. */
export class StarFlight {
  constructor(from: Vec3, to: Vec3, flight: number, arrive: () => void) {
    const mat = starMaterial(), star = new Mesh(starGeo, mat);
    star.name = 'Hollow Star: star';
    star.scale.setScalar(0.22);
    star.position.copy(from);
    G.scene.add(star);
    let t = 0;
    addEffect({
      update(dt) {
        t += dt;
        const k = Math.min(1, t / flight);
        star.position.lerpVectors(from, to, k);
        star.position.y += Math.sin(k * Math.PI) * 1.2;
        star.scale.setScalar(0.22 + 0.1 * Math.sin(t * 9));
        for (let i = 0; i < 3; i++) particles.glow.spawn({
          x: star.position.x + rand(-0.1, 0.1), y: star.position.y + rand(-0.1, 0.1), z: star.position.z + rand(-0.1, 0.1),
          vx: rand(-0.4, 0.4), vy: rand(-0.4, 0.4), vz: rand(-0.4, 0.4), life: 0.35, size: rand(0.1, 0.2), sizeEnd: 0.02,
          color: col(i ? VIOLET : HOT, 2), colorEnd: col(DEEP, 0.3), drag: 2,
        });
        if (k >= 1) { arrive(); return false; }
        return true;
      },
      dispose() { G.scene.remove(star); mat.dispose(); },
    });
  }
}
