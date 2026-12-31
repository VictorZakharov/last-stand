// `lab insights --shake`'s canary: the view through the eyes at a book as it followed the hands before #964's k8,
// kept here as it was in src/game/study.ts (eyesAtBook), so the lab can put it back (`holdEyesBy`) and find it shake.
// From Kenneth's clip: "In first person, camera starts to shake very aggressively". Its lines are the game's as they
// were, but for their lines' breaks; they're not this tool's style, so the canary is the follow as it shipped.
/* eslint-disable */
import { Quat, Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { holdEyesBy } from '../../../src/core/renderer';
import { eyesOf } from '../../../src/entities/models/readPose';
import { study } from '../../../src/world/studyBooks';
import { readerOf } from '../../../src/game/studyBooks';
import { heroEyes, studying } from '../../../src/game/study';
import type { Player } from '../../../src/entities/player';

/** through the eyes at a book: the share of half the view a hand at work or the book in it is kept within, the most
 *  the view turns off his head's look to keep them there (rad), how fast it eases back (1/s), and the fastest it turns
 *  (rad/s: a quick turn of the head; turned at once, it jerked 50 degrees in a twentieth of a second as a hand set
 *  out) */
const EYES_HANDS = { inView: 0.42, most: 1.2, follow: 20, speed: 3 };
/** a hand's reach past which it's followed by the view: as it starts to move, before it's at work (0.3, where
 *  `lab insights --eyes` holds it to the view), so the view has turned to it by then */
const AT_WORK = 0.05;
/** the first person view's height (deg: `CAMERA.first.fov`) */
const EYES_FOV = 66;
/** how far ahead of his eyes' joints the view stands (m), clear of his face */
const EYES_AHEAD = 0.04;
const _eyeAt = new Vec3(), _eyeQ = new Quat(), _toHand = new Vec3();
const _viewF = new Vec3(), _viewR = new Vec3(), _viewU = new Vec3(), _up = new Vec3(0, 1, 0);
/** how far the view turns off his head's look to keep his work in it, up (pitch) and round (yaw), in rad, followed
 *  frame to frame */
const eyesOff = { pitch: 0, yaw: 0, t: 0 };
/** the view's way as it was last given (none: not given since he came to a book), turned on from at `speed` at most:
 *  his head's own look snaps 38 degrees in a twentieth of a second as he turns to the case, which through his eyes
 *  was a jerk */
let eyesWas: Vec3 | null = null;

/** The turns of the view that keep every one of `offs` (angles off its middle) within `half` of it, the least and the
 *  most (where they can't all be, both the middle between) */
function turnsKeeping(offs: number[], half: number): { low: number; high: number } {
  if (!offs.length) return { low: -Infinity, high: Infinity };
  const low = Math.max(...offs) - half, high = Math.min(...offs) + half;
  return low <= high ? { low, high } : { low: (low + high) / 2, high: (low + high) / 2 };
}

/** One way of the view's turn off his head's look (`off`) moved on a frame, by `step` at most: at once by as
 *  little as keeps his work in view where it's slipping out (`low`, `high`: the turns from where the view stands
 *  that keep it), else eased (`ease`, a share) back toward his head's own look as near as keeps it; held to `most`
 *  either way. */
function turnOn(off: number, turns: { low: number; high: number }, ease: number, most: number, step: number): number {
  const keep = (v: number): number => Math.max(-most, Math.min(most, Math.max(off - step, Math.min(off + step, v))));
  // (slipping out: turned at once to the nearer edge of what keeps it)
  if (turns.low > 0) return keep(off + turns.low);
  if (turns.high < 0) return keep(off + turns.high);
  // (all in view: eased toward his head's look, no further than keeps it)
  const home = Math.min(Math.max(0, off + turns.low), off + turns.high);
  return keep(off + (home - off) * ease);
}

/** `look` turned from the way last given by `most` (rad) at most, and kept as the way last given. */
function turnedAtMost(look: Vec3, most: number): void {
  if (eyesWas) {
    const turned = Math.acos(Math.max(-1, Math.min(1, look.dot(eyesWas))));
    if (turned > most) look.copy(eyesWas.clone().lerp(look, most / turned)).normalize();
  }
  eyesWas = (eyesWas ?? new Vec3()).copy(look);
}

/** His eyes and their look while he's at a book (`holdEyesBy`): the view through the eyes is his head's, looking
 *  where he looks (from Kenneth's play: his hands showed as he gripped the book, then went, the view his own and the
 *  hands placed under it while the book stayed in the world), turned up, down or round past it to keep the hands at
 *  work and the book in them in view. */
function eyesAtBook(p: Player, at: Vec3, look: Vec3): boolean {
  // (as it stood before k8, unchanged but for its reads of the study through its exports)
  const s = studying(), reader = s && s.phase !== 'walk' ? readerOf(p) : null;
  const j = p.model.joints;
  if (!reader || !j) {
    eyesOff.pitch = eyesOff.yaw = 0;
    eyesWas = null;
    return false;
  }
  const eyes = eyesOf(j.head);
  at.set(0, 0, 0);
  if (eyes.length) {
    for (const e of eyes) at.add(e.getWorldPosition(_eyeAt));
    at.divideScalar(eyes.length);
  } else j.head.getWorldPosition(at);
  look.set(0, 0, 1).applyQuaternion(j.head.getWorldQuaternion(_eyeQ)).normalize();
  at.addScaledVector(look, EYES_AHEAD);
  const level = Math.asin(Math.max(-1, Math.min(1, look.y))), heading = Math.atan2(look.x, look.z);
  // (each hand at work, and the book while one is)
  const targets: Vec3[] = [];
  if (reader.act.reachL > AT_WORK) targets.push(j.handL.getWorldPosition(new Vec3()));
  if (reader.act.reachR > AT_WORK) targets.push(j.handR.getWorldPosition(new Vec3()));
  const k = p.slot % 4;
  const book = study.open[k]?.visible ? study.open[k] : study.closed[k]?.visible ? study.closed[k] : null;
  if (book && targets.length) targets.push(book.getWorldPosition(new Vec3()));
  // (read as angles in the view as it stands, its own up and right: tipped steeply down, a hand off to one side
  // lands lower on the screen than its angle off his head's look in the world's terms says, and fell off its foot)
  const viewPitch = Math.max(-1.35, Math.min(1.2, level + eyesOff.pitch)), viewYaw = heading + eyesOff.yaw;
  _viewF.set(Math.sin(viewYaw) * Math.cos(viewPitch), Math.sin(viewPitch), Math.cos(viewYaw) * Math.cos(viewPitch));
  _viewR.crossVectors(_up, _viewF).normalize();
  _viewU.crossVectors(_viewF, _viewR);
  const ups: number[] = [], rounds: number[] = [];
  for (const target of targets) {
    _toHand.subVectors(target, at);
    const ahead = _toHand.dot(_viewF);
    ups.push(Math.atan2(_toHand.dot(_viewU), ahead));
    rounds.push(Math.atan2(_toHand.dot(_viewR), ahead));
  }
  const half = ((EYES_FOV * Math.PI) / 180) / 2, wide = Math.atan(Math.tan(half) * (G.camera.aspect || 16 / 9));
  // (with nothing to keep in view, eased back to where his head looks)
  const dt = Math.max(0, Math.min(0.1, G.time - eyesOff.t)), ease = Math.min(1, EYES_HANDS.follow * dt);
  eyesOff.t = G.time;
  const step = EYES_HANDS.speed * dt;
  eyesOff.pitch = turnOn(eyesOff.pitch, turnsKeeping(ups, half * EYES_HANDS.inView), ease, EYES_HANDS.most, step);
  eyesOff.yaw = turnOn(eyesOff.yaw, turnsKeeping(rounds, wide * EYES_HANDS.inView), ease, EYES_HANDS.most, step);
  const pitch = Math.max(-1.35, Math.min(1.2, level + eyesOff.pitch)), yaw = heading + eyesOff.yaw;
  look.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  turnedAtMost(look, EYES_HANDS.speed * dt);
  return true;
}

/** The view through the eyes followed as it was before k8 while `on`, and by the game's follow again after. */
export function shakyEyes(on: boolean): void {
  eyesOff.pitch = eyesOff.yaw = 0;
  eyesWas = null;
  holdEyesBy(on ? (at, look) => eyesAtBook(G.player, at, look) : heroEyes);
}
