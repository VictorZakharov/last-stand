// Motes of light drawn in onto a drawn arrow's head once the bow is drawn to full (combat/skills/ranger.ts
// `drawGlint`), the sign the shot is at its strongest: specks spiralling in from round it and fading into the head,
// until it's loosed (shown as the bow was drawn, they didn't say when it was full). One quad faces
// the camera from the arrowhead (a child of the model's `arrowHead`, so it rides the arrow in every view) and its
// fragment shader places the motes, each with a short trail. Its reach is as far as the motes come from in the world,
// and never more than a share of the view's height: the world's particles fade within 3.5 m of the camera
// (fx/particles.ts), so through the eyes, the arrowhead under a metre off, nothing of them showed. Nothing gathers at
// the head itself: a star of light there read as a bright spark, and was too bright in every view.
import { AdditiveBlending, Color, LookMaterial, Mesh, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { addEffect } from './effects';
import { effectLook, num, rgb, effectShader } from '../engine/effects';
import type { Player } from '../entities/player';

/** (a deep gold: paler, tone mapping washed it to white) */
const COLOR = 0xffc45a;
/** how far round the head the motes come from: in the world (m), and at most as a share of the view's height */
const REACH = 0.8, REACH_SHARE = 0.04;
/** the motes, how bright each is at its brightest (under the bloom's threshold over the ground: at 1.4, they bloomed
 *  into soft discs, and those near each other into blobs of glare), how wide (a share of the view's height: the same
 *  few pixels in every view), and how long a streak each leaves behind it (a share of its way in) */
const MOTES = 24, BRIGHT = 1.2, DOT = 0.0018, TRAIL = 0.12;
/** how near the head (a share of the reach) the motes are gone, and from how far they dim on their way to it */
const NEAR = 0.12, DIM_FROM = 0.45;
/** how fast it comes as the draw reaches full and goes as it's loosed (a share a second): eased, never switched */
const RISE = 10, FALL = 7;
/** how far towards the camera it's drawn, so the bow's limb, the hand round the arrow and the arm before it over the
 *  shoulder don't cut it (m: at 6 cm, the drawing arm hid half of them over the shoulder); it's sized where it's drawn,
 *  so it's the same on the screen */
const LIFT = 0.2;

const quad = shapes.plane(2, 2);
quad.userData.shared = true;

function motesMaterial(): LookMaterial {
  return effectLook(new LookMaterial({
    uniforms: {
      uStrength: { value: 0 }, uFire: { value: 0 }, uTime: { value: 0 }, uColor: { value: new Color(COLOR) },
    },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }), 'glint-motes', MOTES_HOOKS, {
    numbers(u, out) {
      out[0] = num(u, 'uStrength'); out[1] = num(u, 'uTime'); out[2] = num(u, 'uFire');
      rgb(u, 'uColor', out, 4);
    },
  });
}

/** the motes for the Rust engine (src/engine/effects.ts). The quad faces the camera in the
 *  world: its middle drawn towards the camera, its corners out along the camera's own axes (the vertex's `shift`). */
const MOTES_HOOKS = /* wgsl */ `
fn glint_hash(n: f32) -> f32 {
  return fract(sin(n * 12.9898) * 43758.5453);
}
fn glint_at(life: f32, start: f32, turn: f32) -> vec2f {
  let r = 0.08 + 0.84 * pow(1.0 - clamp(life, 0.0, 1.0), 1.4);
  let ang = start + life * turn;
  return vec2f(cos(ang), sin(ang)) * r;
}

fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let p = (*v).rest.xy;
  let right = g.cam_right.xyz;
  let up = g.cam_up.xyz;
  // (the middle from the camera)
  let away = (*v).origin - g.cam_pos.xyz;
  let centre = away * (1.0 - ${LIFT.toFixed(3)} / max(length(away), ${(LIFT * 2).toFixed(3)}));
  let depth = max(dot(centre, cross(up, right)), 0.05);
  // (the projection's [1][1]: what a step up the view comes to on the screen)
  let tall = 2.0 * depth / abs((g.view_proj * vec4f(up, 0.0)).y);
  let reach = min(${REACH.toFixed(3)}, ${REACH_SHARE.toFixed(3)} * tall);
  (*v).position = vec3f(0.0);
  (*v).shift = centre - away + (right * p.x + up * p.y) * reach;
  (*v).c0 = vec4f(p, ${DOT.toFixed(4)} * tall / reach, 0.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let strength = m.c[0].x;
  let time = m.c[0].y;
  let color = m.c[1].rgb;
  let at = in.c0.xy;
  let dotWidth = in.c0.z;
  var light = 0.0;
  for (var i = 0; i < ${MOTES}; i++) {
    let fi = f32(i);
    let speed = 0.8 + 0.6 * glint_hash(fi + 1.0);
    let phase = glint_hash(fi + 31.0);
    let start = glint_hash(fi + 57.0) * 6.2831853;
    let turn = 1.8 + 1.2 * glint_hash(fi + 83.0);
    let life = fract(time * speed + phase);
    let head = glint_at(life, start, turn);
    let tail = glint_at(life - ${TRAIL.toFixed(2)}, start, turn);
    let along = head - tail;
    let u = clamp(dot(at - tail, along) / max(dot(along, along), 1e-6), 0.0, 1.0);
    let d = length(at - tail - along * u);
    let fade = smoothstep(0.0, 0.25, life) * smoothstep(${NEAR.toFixed(2)}, ${DIM_FROM.toFixed(2)}, length(head));
    light += exp(-d * d / (dotWidth * dotWidth)) * (0.15 + 0.85 * u * u) * fade;
  }
  let k = light * ${BRIGHT.toFixed(2)} * strength;
  var glow = color * k;
  var alpha = k;
  if (m.c[0].z > 0.5) {
    // A steady hot core with three rising tongues. Bend only the tips, keeping the base on the arrowhead.
    let h = at.y + 0.09;
    let x = at.x + 0.08 * h * sin(13.0 * h - 6.0 * time);
    let y = h / (0.86 + 0.08 * sin(5.0 * time));
    let taper = 1.0 - smoothstep(0.0, 0.85, y);
    let d = length(vec2f(x / (0.05 + 0.18 * taper), (y - 0.26) * 2.0));
    let core = 1.0 - smoothstep(0.0, 0.78, d);
    var flame = 1.0 - smoothstep(0.35, 1.0, d);
    for (var side = -1; side <= 1; side += 2) {
      let a = f32(side);
      let offset = vec2f(x - a * (0.13 + 0.11 * h), h - 0.2 - 0.055 * sin(7.0 * time + a));
      flame += 0.64 * (1.0 - smoothstep(0.1, 1.0, length(offset * vec2f(10.0, 4.0))));
    }
    alpha = max(k, strength * flame);
    glow += strength * (vec3f(1.9, 0.18, 0.008) * flame + vec3f(2.0, 1.45, 0.21) * core);
  }
  (*s).base = vec4f(glow, alpha);
  (*s).fog = 0.0;
  return true;
}
`;

/** One of each of its materials, for the warm-up (core/shaders.ts). */
export function warmGlintMotes(): Mesh[] {
  return [new Mesh(quad, motesMaterial())];
}

/** A hero's motes: shown while asked for each frame, eased out once they aren't. */
class Motes {
  readonly mesh = new Mesh(quad, motesMaterial());
  strength = 0;
  private wanted = false;
  private time = 0;

  constructor() {
    // (by its name a measure finds it, to draw the frame without it: tools/lab `draw`)
    this.mesh.name = 'glintMotes';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }

  /** Shown this frame on `on` (the arrowhead). */
  want(on: Node, color: number, fire: boolean): void {
    this.mesh.material.uniforms.uFire.value = fire ? 1 : 0;
    (this.mesh.material.uniforms.uColor.value as Color).setHex(color);
    if (this.mesh.parent !== on) on.add(this.mesh);
    this.wanted = true;
  }

  /** A frame: eased towards shown or gone; false once gone. */
  step(dt: number): boolean {
    this.time += dt;
    const goal = this.wanted ? 1 : 0;
    const rate = this.wanted ? RISE : FALL;
    this.strength += Math.sign(goal - this.strength) * Math.min(Math.abs(goal - this.strength), rate * dt);
    this.wanted = false;
    const u = this.mesh.material.uniforms;
    u.uStrength.value = this.strength * this.strength * (3 - 2 * this.strength);
    u.uTime.value = this.time;
    this.mesh.visible = this.strength > 0;
    return this.strength > 0 || goal > 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
  }
}

const motes = new WeakMap<Player, Motes>();

/** `player`'s motes shown this frame on its arrowhead (none for a model without one). */
export function glintMotes(player: Player, color = COLOR, fire = false): void {
  const head = player.model.arrowHead;
  if (!head) return;
  let shown = motes.get(player);
  if (!shown) {
    const made = new Motes();
    motes.set(player, made);
    addEffect({
      standing: true,
      update: (dt) => made.step(dt),
      dispose: () => {
        made.dispose();
        if (motes.get(player) === made) motes.delete(player);
      },
    });
    shown = made;
  }
  shown.want(head, color, fire);
}

/** How strongly `player`'s motes show this frame (0 to 1, 0 with none): what a measure reads (tools/lab `draw`). */
export function glintShown(player: Player): number {
  const shown = motes.get(player);
  return shown?.mesh.visible ? shown.strength : 0;
}

// (its effect's shader listed for the engine as this module loads: joined with the other effects')
effectShader('glint-motes', MOTES_HOOKS);
