// Pip's movement and positional sound. The cage goes with the wall, the joints
// move within it. What he does is read off the tavern's own time (net/placeLife.ts), so every
// hero of a party sees the same hop and hears the same call with nothing sent. His cage and body
// are built with the room (finchPerch.ts, in its worker); this is the page's.
import { Vec3 } from '../engine/api/index.ts';
import { hearthfinch } from '../core/sounds/hearthfinch';
import { placeLife } from '../net/placeLife';
import { G } from '../state';
import { mulberry, seedOfBeat } from '../util';
import { PERCH } from './finchCage';
import type { FinchParts } from './finchPerch';
import type { Updater } from './props';

const PI = Math.PI;

/** His day in stretches this long (s), each drawn from its own number: two hops, so he begins every one on the same
 *  foothold, and a phrase of two or three short whistles clear of them; and how often he looks elsewhere and blinks (s). */
const STRETCH = 38, LOOKS = 2.5, BLINKS = 5.2, BLINK = 0.135, HOP = 0.36;
interface Note { at: number; pitch: number; span: number; bend: number }

/** What he does in stretch `n` (times from its beginning, s). */
function stretch(n: number): { hops: number[]; notes: Note[] } {
  const rng = mulberry(seedOfBeat(6924, n));
  const hops = [4 + rng() * 9, 21 + rng() * 10];
  let at = rng() < 0.5 ? hops[0] + 1.5 + rng() * 5 : hops[1] + 1.5 + rng() * 3, pitch = 1350 + 300 * rng();
  const notes: Note[] = [];
  for (let left = rng() < 0.66 ? 2 : 3; left > 0; left--) {
    const span = 0.11 + rng() * 0.086;
    notes.push({ at, pitch, span, bend: left % 2 ? 0.76 + rng() * 0.11 : 1.23 + rng() * 0.24 });
    pitch *= 1.04 + rng() * 0.11;
    at += span + 0.064 + rng() * 0.085;
  }
  return { hops, notes };
}

/** The bill and sound share one clock, so a momentary stall can't leave a loop singing after the hero walks away. */
export function finchFlight(parts: FinchParts, quiet: () => boolean): Updater {
  const { feet, body, head, eyes, bill, tail, crest, wings } = parts;
  const source = new Vec3(), ears = new Vec3();
  let of = NaN, now = stretch(0), before = NaN;
  // Distance from the listener, independent of zoom. The ears follow the camera
  // as it orbits. The perch itself is under a wall frame in room coordinates.
  function sound(kind: 'wings' | 'feet' | 'chirp', pitch = 0, span = 0.16, bend = 1): void {
    if (G.arena.room !== 'tavern' || !G.player || document.hidden || quiet()) return;
    feet.getWorldPosition(source);
    // The floor above the cage shares the same flat navigation point.
    // Hear each note from the hero's actual head, including in a loft bed.
    const listener = G.player.model.joints?.head;
    if (listener) listener.getWorldPosition(ears);
    else {
      ears.copy(G.player.obj.position);
      ears.y += 1.56;
    }
    source.sub(ears);
    const m = G.camera.matrixWorld.elements;
    const right = source.x * m[0] + source.y * m[1] + source.z * m[2];
    hearthfinch.sing(kind, source.length(), right, pitch, span, bend);
  }
  return () => {
    const dt = placeLife.lived, whole = placeLife.time, n = Math.floor(whole / STRETCH), t = whole - n * STRETCH;
    if (n !== of) { of = n; now = stretch(n); before = t - dt; }
    /** whether this frame is the one `at` came in */
    const came = (at: number) => t >= at && before < at && t - before < 0.5;
    const look = mulberry(seedOfBeat(77, Math.floor(whole / LOOKS)));
    const yaw = (look() - 0.5) * 1.35, tilt = (look() - 0.5) * 0.43;
    const blinks = Math.floor(whole / BLINKS), blink = blinks * BLINKS + mulberry(seedOfBeat(31, blinks))() * (BLINKS - BLINK);
    eyes.scale.y = whole < blink || whole > blink + BLINK ? 1 : Math.max(0.055, Math.abs(Math.cos((whole - blink) * PI / BLINK)));
    head.rotation.y += (yaw - head.rotation.y) * (1 - Math.exp(-12 * dt));
    head.rotation.z += (tilt - head.rotation.z) * (1 - Math.exp(-9 * dt));

    // A soft shuffle between two footholds, with an anticipatory dip and a tail flick.
    const [first, second] = now.hops, side = t < first + HOP || t >= second + HOP ? -1 : 1;
    const hop = t < first + HOP ? first : t < second + HOP ? second : Infinity;
    if (came(first) || came(second)) sound('wings');
    if (came(first + HOP) || came(second + HOP)) sound('feet');
    const flight = Math.max(0, Math.min(1, (t - hop) / HOP));
    const lift = Math.sin(PI * flight);
    feet.position.x = 0.107 * side * Math.cos(PI * flight);
    body.rotation.y = 0.36 * side * Math.cos(PI * flight);
    feet.position.y = PERCH + 0.013 + lift * 0.079;
    body.position.y = 0.038 + 0.002 * Math.sin(4.2 * whole) - 0.012 * Math.max(0, 1 - Math.abs(t - hop) * 7);
    body.rotation.x = 0.035 * Math.sin(2.4 * whole) - 0.18 * lift;
    tail.rotation.x = -0.25 + 0.05 * Math.sin(3.3 * whole) + 0.26 * lift;
    tail.rotation.y = -0.06 * Math.sin(2.1 * whole);
    crest.rotation.x = 0.055 * Math.sin(4.7 * whole) - 0.19 * lift;
    // Sweep the tips out from the shoulder before starting the downstroke.
    const spread = Math.min(1, lift * 1.6), stroke = Math.sin(4 * PI * flight);
    for (let i = 0; i < wings.length; i++) {
      const s = i * 2 - 1;
      wings[i].wing.rotation.z = s * spread * (0.45 + 0.72 * stroke);
      wings[i].fan.rotation.y = -s * spread * (1.23 + 0.09 * stroke);
    }

    let singing = 0;
    for (const note of now.notes) {
      if (came(note.at)) sound('chirp', note.pitch, note.span, note.bend);
      if (t >= note.at && t < note.at + note.span) singing = Math.sin(PI * (t - note.at) / note.span);
    }
    before = t;
    bill.rotation.x = 0.34 * singing;
    head.rotation.x = 0.065 * Math.sin(whole * 2) - 0.17 * singing;
    crest.rotation.x += 0.11 * singing;
  };
}
