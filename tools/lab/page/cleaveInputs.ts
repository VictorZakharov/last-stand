// HUD for the spectator camera. The lab points at a world position, so
// project that same point into the shot, never reuse the player camera's
// screen coordinates. Edges and hold times come from every simulation step.
import type { Frame, Lab } from './lab';
import { input } from '../../../src/core/input';
import { G } from '../../../src/state';
import { Vec3 } from './sceneApi';

const gold = '#ffc36a', ink = '#0a0e15', white = '#fff7e9';

/** Point along the same line when a foe has yet to enter the close
 *  view. Send the game a reachable mouse position before it takes input. */
export function aimInView(origin: Vec3, aim: Vec3): Vec3 {
  const p = aim.clone();
  const fits = () => {
    p.project(G.camera);
    return Math.abs(p.x) <= 0.94 && p.y >= -0.87 && p.y <= 0.67;
  };
  if (fits()) return aim;
  let lo = 0, hi = 1;
  for (let i = 0; i < 10; i++) {
    const t = (lo + hi) * 0.5;
    p.copy(origin).lerp(aim, t);
    if (fits()) lo = t;
    else hi = t;
  }
  return p.copy(origin).lerp(aim, lo);
}

/** What the hero is told to do each frame of an encounter. */
export class CleaveInputs {
  private held = -1;
  private up = -60;
  private at = 0;
  private keys: string[] = [];
  private aim = new Vec3();
  private trail: { x: number; y: number }[] = [];
  private form = 0;
  private step = 'Ready';
  private lastHit = -60;
  private pace?: number;
  private loadout?: string;

  constructor(private readonly weapon: string, private readonly quarter = false, private readonly bottom = false) {}

  /** Show the actual travel speed and keys, leaving the boots unobstructed. */
  static running(weapon: string): CleaveInputs {
    const panel = new CleaveInputs(weapon);
    panel.pace = 0;
    return panel;
  }

  read(i: number, input: Frame, lab: Lab, contact: boolean): void {
    this.at = i;
    this.keys = input.keys ?? [];
    if (this.pace !== undefined) {
      this.pace = Math.hypot(lab.player.vel.x, lab.player.vel.z);
      return;
    }
    if (input.m0 && this.held < 0) this.held = i;
    if (!input.m0 && this.held >= 0) {
      this.up = i;
      this.held = -1;
    }
    this.aim.copy(input.aim!);
    const { weapon, offWeapon, shield } = lab.player.gear;
    if (weapon && this.weapon === weapon) {
      this.loadout = offWeapon === weapon ? 'Dual ' + weapon.toLowerCase() + 's'
        : offWeapon ? weapon + ' + ' + offWeapon : shield ? weapon + ' + shield' : weapon;
    }
    if (contact) this.lastHit = i;
    const c = lab.player.casting;
    if (lab.player.interrupted) {
      this.form = 0;
      this.step = 'Interrupted';
    } else if (c) {
      const form = c.form ?? 0;
      this.form = Math.min(form + 1, 3);
      this.step = [this.weapon === 'Maul' ? 'Slam' : this.weapon === 'Mace' ? 'Opening blow' : 'Opening cut', 'Return',
        offWeapon && this.weapon !== 'Mace' ? 'Crossing blades' : 'Overhead', 'Turning sweep'][form];
      if (c.motion?.style === 'dual' && c.motion.cut === 'reverse') {
        this.step = c.motion.tight ? 'Close turn' : 'Rising turn';
      }
    } else if (lab.player.sword) {
      const { drawn, walking } = lab.player.sword;
      this.form = 0;
      this.step = !drawn && !walking ? 'Sheathed' : !walking ? 'Sheathing' : drawn < 1 ? 'Drawing'
        : i - this.lastHit < 38 ? 'Recovery' : 'Ready';
    } else if (!input.m0) {
      this.form = 0;
      this.step = this.lastHit >= 0 ? 'Recovery' : 'Ready';
    }
  }

  paint(canvas: HTMLCanvasElement, gameview = false): void {
    const ctx = canvas.getContext('2d')!, { at, held, up } = this;
    const pressed = held >= 0, age = at - (pressed ? held : up);
    const p = this.aim.clone().project(G.camera);
    // The camera follows after taking the mouse. In play show the
    // coordinates it actually received, even during a fast reversal.
    const x = gameview ? input.mouse.x * 1600 / innerWidth : (1 + p.x) * 800;
    const y = gameview ? input.mouse.y * 900 / innerHeight : (1 - p.y) * 450;
    ctx.save();
    ctx.scale(canvas.width / 1600, canvas.height / 900);
    const box = (x: number, y: number, w: number, h: number, color: string, border: string, r = 6) => {
      ctx.fillStyle = color;
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.5;
      ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fill();
        ctx.stroke();
    };
    const label = (s: string, x: number, y: number, size: number, color = white, centre = false) => {
      ctx.font = 'bold ' + size + 'px Segoe UI, sans-serif';
      ctx.textAlign = centre ? 'center' : 'left';
      ctx.fillStyle = color;
      ctx.fillText(s, x, y);
    };
    const directions = (x: number, y: number) => {
      for (const [i, key] of ['w', 'a', 's', 'd'].entries()) {
        const down = this.keys.includes(key), u = i ? x + (i - 1) * 48 : x + 48, v = i ? y + 44 : y;
        box(u, v, 42, 38, down ? gold : '#1a2332', down ? white : '#455269');
        label(key.toUpperCase(), u + 21, v + 26, 20, down ? ink : '#bbc6d7', true);
      }
    };
    if (this.pace !== undefined) {
      box(26, 26, 430, 112, '#090e17ef', '#ac946455', 14);
      label(this.weapon, 51, 71, 22, gold);
      label(this.pace.toFixed(1) + ' m/s', 50, 111, 32);
      directions(297, 41);
      ctx.restore();
      return;
    }
    const accent = pressed ? gold : white;
    this.trail.push({ x, y });
    if (this.trail.length > 7) this.trail.shift();
    for (let n = 1; n < this.trail.length; n++) {
      const a = this.trail[n - 1], b = this.trail[n];
      ctx.globalAlpha = n / 10;
      ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = accent;
        ctx.lineWidth = n * 0.8;
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (age < 16) {
      ctx.globalAlpha = 1 - age / 16;
      ctx.beginPath();
        ctx.arc(x, y, 16 + 2.3 * age, 0, 2 * Math.PI);
      ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.save();
      ctx.translate(x, y);
    ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(5, 32);
      ctx.lineTo(12, 24);
    ctx.lineTo(19, 37);
      ctx.lineTo(25, 34);
      ctx.lineTo(18, 21);
      ctx.lineTo(30, 20);
      ctx.closePath();
    ctx.fillStyle = accent;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.fill();
      ctx.stroke();
    ctx.restore();
    // In the closest gameplay view the near boot reaches the bottom edge.
    if (gameview && !this.bottom) ctx.translate(0, -740);
    box(202, 764, 1196, 112, '#090e17ef', '#ac946455', 14);
    label(this.quarter ? 'RENDING CLEAVE    0.25×' : 'RENDING CLEAVE', 235, 809, 16, gold);
    label(this.loadout ?? this.weapon, 233, 848, 31);
    directions(496, 779);
    for (const [i, key] of ['LMB', 'RMB'].entries()) {
      const down = !i && pressed, u = 690 + i * 86;
      box(u, 791, 79, 57, down ? gold : '#1a2332', down ? white : '#455269');
      label(key, u + 39, 827, 20, down ? ink : '#bbc6d7', true);
    }
    const state = pressed ? age < 13 ? 'CLICK' : 'HOLD  ' + (age / 60).toFixed(1) + 's' : age < 20 ? 'RELEASE' : 'UP';
    label(state, 881, 827, 21, accent);
    for (let i = 0; i < 3; i++) {
      const fill = i < this.form ? at - this.lastHit < 6 ? white : gold : '#39445a';
      box(1117 + 80 * i, 797, 73, 7, fill, fill, 3);
    }
    label(this.step, 1116, 844, 26);
    ctx.restore();
  }
}
