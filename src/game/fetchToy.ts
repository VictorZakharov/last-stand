import { LitMaterial, Mesh, Raycaster, Vec2, Vec3 } from '../engine/api';
import { sphere, torus } from '../engine/api/shapes/index';
import { input, isDown, overPanels } from '../core/input';
import { G } from '../state';
import { footing } from '../world/footing';

export const RADIUS = 0.054;
const gold = 0xffcd65;

/** Four panels of saddle leather with raised piping and waxed cross stitches. */
export function makeBall(): Mesh {
  const ball = new Mesh(sphere(RADIUS, 32, 20), new LitMaterial({ color: 0xbd431d, roughness: 0.65 }));
  ball.name = 'Fetch ball';
  const cord = new LitMaterial({ color: 0x59251b, roughness: 0.89 });
  const thread = new LitMaterial({ color: gold, roughness: 0.94 });
  const piping = torus(RADIUS - 0.001, 0.003, 6, 40);
  const stitch = sphere(1, 6, 4);
  for (const side of [0, Math.PI / 2]) {
    const seam = new Mesh(piping, cord);
    seam.rotation.y = side;
    ball.add(seam);
    for (let i = 0; i < 24; i++) {
      const a = (i + 0.5) * Math.PI / 12;
      const loop = new Mesh(stitch, thread);
      loop.position.set(0.055 * Math.cos(a), 0.055 * Math.sin(a), 0);
      loop.scale.set(0.0018, 0.0018, 0.006);
      loop.rotation.set(0, 0.24, a, 'ZXY');
      seam.add(loop);
    }
  }
  return ball;
}

let target: Mesh | undefined;
export function mark(at?: [number, number], power = 0): void {
  if (!at) { target?.removeFromParent(); return; }
  if (!target) {
    const brass = new LitMaterial({ color: gold, roughness: 0.74 });
    target = new Mesh(torus(0.24, 0.018, 6, 40), brass);
    target.name = 'Fetch aim';
    target.rotation.x = -Math.PI / 2;
    const bead = sphere(0.032, 8, 6);
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * i / 6, dot = new Mesh(bead, brass);
      dot.position.set(0.32 * Math.sin(a), 0.32 * Math.cos(a), 0);
      target.add(dot);
    }
  }
  if (!target.parent) G.scene.add(target);
  target.position.set(at[0], footing(...at) + 0.045, at[1]);
  target.children.forEach((dot, i) => { dot.visible = i < power * 12; });
}

const ray = new Raycaster(), ndc = new Vec2();
export class ThrowControl {
  private finger?: number;
  private x = 0;
  private y = 0;
  private ready = false;
  private held = -1;
  power = 0;
  cancelled = false;
  yaw: number;
  private listeners = new AbortController();

  constructor(yaw: number) {
    this.yaw = yaw;
    const opts = { signal: this.listeners.signal, capture: true };
    const track = (e: PointerEvent) => {
      if (this.finger !== e.pointerId) return;
      this.x = e.clientX;
      this.y = e.clientY;
      e.stopPropagation();
    };
    window.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch' || this.finger !== undefined || !(e.target instanceof HTMLCanvasElement)
          || overPanels.at(e.clientX, e.clientY)) return;
      this.finger = e.pointerId;
      track(e);
    }, opts);
    window.addEventListener('pointermove', track, opts);
    window.addEventListener('pointerup', e => {
      track(e);
      if (this.finger === e.pointerId) this.finger = undefined;
    }, opts);
    window.addEventListener('pointercancel', e => { if (this.finger === e.pointerId) this.cancelled = true; }, opts);
    window.addEventListener('blur', () => { this.cancelled = true; }, opts);
  }

  close(): void { this.listeners.abort(); mark(); }

  /** Aim on the thrower's plane, even over a tree or another player's model. */
  update(pos: Vec3): boolean {
    const down = isDown('mouse0') || isDown(' ') || this.finger !== undefined;
    if (!this.ready) { this.ready = !down; return false; }
    const { mouse, touchMode } = input;
    if (touchMode ? this.finger !== undefined : !mouse.overUI && (mouse.x || mouse.y)) {
      ndc.set(2 * (touchMode ? this.x : mouse.x) / innerWidth - 1, 1 - 2 * (touchMode ? this.y : mouse.y) / innerHeight);
      ray.setFromCamera(ndc, G.camera);
      const { origin, direction } = ray.ray;
      if (direction.y < -0.01) {
        const hit = ray.ray.at((pos.y - origin.y) / direction.y, new Vec3());
        if (hit.distanceTo(pos) > 0.28) this.yaw = Math.atan2(hit.x - pos.x, hit.z - pos.z);
      }
    }
    if (down && this.held < 0) this.held = G.time;
    this.power = this.held < 0 ? 0 : Math.min(1, (G.time - this.held) / 1.14);
    if (down || this.held < 0) return false;
    this.held = -1;
    return true;
  }
}
