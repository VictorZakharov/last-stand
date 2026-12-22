// The Bell-Warden (entities/bellWarden.ts), the Ossuary Cantor's guard: a cracked bronze bell floating in the air,
// held up by what haunts it: its ghost about it (models/bellGhosts.ts), a pale light hanging under its mouth and a glow
// on the floor beneath. No frame, no yoke, no bearers (from Victor's review: "It's not natural to have small people
// carry such a big bell, and it looks lame when they turn... make a floating bell", "For the final time, can you make
// bells float? Their catapult harness looks very lame"). Built at a whole bell's size and scaled down whole by `Enemy`
// as a guard (`asGuard.size`).
//
// - **It floats** heavily where it rose: a slow bob and sway, never moved or turned (a guard stands).
// - **Its toll**: the bell swings about its own crown as a pendulum, its mouth back, through and out to its forward end
//   as the warning ends (`ActionState.hit`), wider each swing, then dying away (`tollSwing`, `BELL_WARDEN.swing`),
//   shuddering as it rings; the light in its split and its clapper glowing over the warning.
// - **As it falls** its haunting fails and it sinks to the floor, tipped on its lip, its ghost scattered.
// Drawn in its crowd (models/crowd.ts): every change is a joint's place or a glow's strength, nothing hidden.
import { Mesh, Texture, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { additive, createKit } from '../../core/materials';
import { grunge, pbrMaterialMaps, radialDecal } from '../../core/textures';
import { ramp } from './rig';
import { Sculpt } from './shapes';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import { BELL, bellRig } from './sculpts/bosses/bellwarden/rig';
import { bellGhosts, type GhostCue } from './bellGhosts';
import { BELL_WARDEN } from '../../data/foes/bellwarden';
import type { AnimState, Model } from '../../types';

const { lip: LIP, high: BELL_H, crown: CROWN_Y } = BELL;
/** how far it sinks as it falls, its haunting failing (its lip on the floor) */
const SINK_DOWN = CROWN_Y - BELL_H - 0.05;

/** the light in its split and its thin cracks at rest, and how much brighter as it tolls */
const MOON = { rest: 1.1, toll: 1.5 };
/** its clapper's, a pearl whose shade shows at rest */
const PEARL = { rest: 1.1, toll: 1.4 };

export function buildBellWarden(): Model {
  const steps = bellWardenSteps();
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** Its model built a piece a step (models/form/lay.ts). */
export function* bellWardenSteps(): Generator<void, Model, undefined> {
  // (its edge as it dissolves a deep blue: the pale toll's light at three times strength blew its fall out white)
  const kit = createKit(0x3a5cff);
  // (each its colours in its vertex colours: the bronze worn bright and gone green, sculpts/bosses/bellwarden/)
  const own = { color: 0xffffff, vertexColors: true };
  const dents = pbrMaterialMaps(grunge(), 1, 1);
  const bronze = kit.std({
    ...own, metalness: 0.62, roughness: 0.4, ...dents, map: null, normalScale: new Vec2(0.7, 0.7),
  });
  bronze.userData.triplanar = 0.7;
  const moon = kit.std({ ...own, emissive: 0xc8d8ff, emissiveMap: glowRamp(), emissiveIntensity: MOON.rest, roughness: 0.6 });
  const clapper = kit.std({
    ...own, emissive: 0xdce8ff, emissiveMap: glowRamp(), emissiveIntensity: PEARL.rest, roughness: 0.3,
  });

  // (`hover` bobs and sways; `swing` at the crown swings the bell as a pendulum for a toll; `clap` hangs inside it)
  const rig = bellRig();
  const { root, hover, swing, clap } = rig;
  const S = new Sculpt('bellwarden').glow(clapper).glow(moon);
  yield* sculptSteps(S, 'bellwarden', rig, { bronze, moon, clapper });

  // the glow on the floor under it: the haunting holding it up (its own mesh, added light: the ground flash's program)
  const pool = additive(0xb8ccff, 0.8, 0.45);
  pool.map = floorGlow();
  const under = new Mesh(shapes.plane(2, 2).rotateX(-Math.PI / 2), pool);
  under.name = 'bell\'s glow under it';
  under.scale.setScalar(LIP * 1.9);
  under.position.y = 0.06;
  root.add(under);
  // the ghosts haunting it (models/bellGhosts.ts): its own meshes, not its crowd's
  const ghosts = bellGhosts(root);
  // (where the game finds them: a ghost seizes a hero who comes too near, entities/bellWarden.ts)
  root.userData.ghosts = ghosts.seen;
  // (its bell and what it hangs from, where `lab boss --parts swing` reads its swing about its crown and its lag)
  root.userData.bell = swing;
  root.userData.hover = hover;
  const cue: GhostCue = { rush: 0, burst: 0, scatter: 0, bell: new Vec3() };

  // what it eases through: its sinking as it falls, its shudder as it rings
  let down = 0, shudder = 0;

  function animate(st: AnimState): void {
    const { t, dt } = st, a = st.action;
    const dead = st.dead >= 0 ? st.dead : 0;
    // (eased: it sinks as it falls, its haunting failing)
    down += ((dead > 0 ? 1 : 0) - down) * (1 - Math.exp(-dt * 2.2));
    const sink = down * SINK_DOWN;
    const held = 1 - down;
    // floating: a slow bob and drift, the bob its weight's (slower and smaller as it sinks)
    hover.position.y = -sink + (Math.sin(t * 0.85) * 0.14 + Math.sin(t * 0.37 + 1) * 0.06) * held;
    hover.position.x = Math.sin(t * 0.29) * 0.08 * held;
    hover.rotation.set(Math.sin(t * 0.61) * 0.02 * held + down * 0.35, 0, Math.sin(t * 0.47) * 0.02 * held);

    // the bell: swaying a little about its crown; for a toll swung as a pendulum (`tollSwing`)
    const sw = BELL_WARDEN.swing;
    let swingX = Math.sin(t * 0.9) * 0.025 * held, glow = 0.12;
    cue.rush = 0;
    cue.burst = 0;
    if (a?.name === 'toll') {
      const h = a.hit ?? 0.5, back = ramp(a.t, 0, h * 0.85), after = ramp(a.t, h, 1);
      // (the ghosts drawn into the bell over the warning's second half, thrown out of it as it tolls)
      cue.rush = ramp(a.t, h * 0.35, h * 0.95) * (a.t < h ? 1 : 0);
      cue.burst = a.t >= h ? Math.min(1, ramp(a.t, h, Math.min(1, h + 0.3)) + 1e-3) : 0;
      swingX += tollSwing(a.t, h, sw.amp, sw.after);
      // (it shudders as it rings: a small quick tremor dying away after the strike)
      // (eased in over its first moments: begun at full it jolted the bell as a catapult's arm does)
      const u = a.t >= h ? Math.min(1, (a.t - h) / Math.max(0.05, (1 - h) * 0.6)) : 1;
      shudder = (1 - u) ** 2 * Math.min(1, u * 6);
      // (its split brightens over the warning and fades after: once a toll, no faster than the root's flash rule)
      glow = 0.12 + 3.2 * back * (1 - after) ** 2;
    } else shudder = 0;
    // (its shudder about the crown's own axis, as its swing is: a bell rings in the plane it swings in)
    swing.rotation.x = (swingX + Math.sin(t * 22) * 0.008 * shudder) * held;
    moon.emissiveIntensity = MOON.rest + (glow - 0.12) * MOON.toll;
    // the clapper hangs behind the bell's swing, its light brighter as it tolls
    clap.rotation.x = -swingX * 0.6 + Math.sin(t * 1.7) * 0.08;
    clap.rotation.z = Math.sin(t * 1.3) * 0.06;
    clapper.emissiveIntensity = PEARL.rest + (glow - 0.12) * PEARL.toll;
    // the glow under it: its haunting, faint as it fails
    pool.opacity = (0.45 + 0.15 * Math.sin(t * 1.1) + glow * 0.08) * (1 - down * 0.8);
    under.scale.setScalar(LIP * (1.9 - sink * 0.15));

    // its ghost: round the bell, into it for a toll, scattered as it falls
    cue.scatter = Math.max(down, dead);
    cue.bell.set(0, hover.position.y + CROWN_Y - BELL_H * 0.6, 0);
    ghosts.update(t, cue);
  }

  return {
    root, kit, animate, height: CROWN_Y - 1.2,
    reset() {
      down = shudder = 0;
      ghosts.reset();
    },
    dispose() {
      kit.dispose();
      ghosts.dispose();
      pool.dispose();
      under.geometry.dispose();
    },
  };
}

/** the floor glow's picture, made once: a soft round light fading to nothing (its colour fading to black: added
 *  light reads the colour, not the alpha, and a white faded by its alpha alone drew a flat disc with a hard edge) */
let floorGlowMap: Texture | null = null;
const floorGlow = (): Texture => (floorGlowMap ??= radialDecal('rgba(255,255,255,1)', 'rgba(0,0,0,1)', false));

/**
 * The bell's turn about its crown through a toll at share `s` of its action, its strike at `h` (rad, forward positive):
 * a pendulum set swinging from rest, back, through and to its forward end `amp` as the warning ends, each swing wider
 * than the last (`width`), the clapper striking at that end; then dying away from rest there by `after` over the rest
 * of the action, as a damped pendulum let go at the top of its swing. Smooth through the strike (no change of speed):
 * swung back and flung through on straight ramps, it jolted 350 rad/s², a catapult's arm.
 */
function tollSwing(s: number, h: number, amp: number, after: number): number {
  if (s < h) {
    const u = s / h;
    // (wider with each swing, full at the strike, where it stops widening)
    const width = amp * (1 - 0.55 * (1 - u) ** 2);
    return -width * Math.sin(1.5 * Math.PI * u);
  }
  const u = (s - h) / Math.max(1e-6, 1 - h), turn = 1.5 * Math.PI;
  return amp * Math.exp(-after * u) * (Math.cos(turn * u) + (after / turn) * Math.sin(turn * u));
}
