// Odo's body as he restocks the shelf (`lab odo`): his spine's lean off upright, his neck's bend (his head's tilt off
// his chest), his eyes on the jar as he reaches for it, and his shoulders over the crate's top. From play, bent over
// the crate his trunk stooped deep at the waist and his head hung below his shoulders, his chin on his chest: "that
// neck does not look healthy". A man taking a jar off a crate bends his knees and hips, his back fairly straight, his
// head up and his eyes on the jar.
import type { Odo } from '../../../src/entities/models/merchant';
import type { Thing } from '../../../src/entities/models/odoLife';
import { Maths, Vec3 } from './sceneApi.ts';

/** The most a reading found, and where. */
interface Most { depth: number; at: string }

/** What is read of his body every frame he restocks. */
export interface Posture {
  /** his spine's lean off upright, its base to his neck (degrees) */
  lean: Most;
  /** his head's tilt off his chest's up (degrees) */
  neck: Most;
  /** his eyes' way off the jar he reaches for, until he takes it (degrees), and how many frames that was read */
  gaze: Most & { read: number };
  /** how far a shoulder stood under the crate's top (m) */
  shoulder: Most;
  /** where the jars stood on the crate as the shop opened (the shop's frame) */
  crate?: Vec3[];
  /** frames since he last glanced at the hero */
  sinceGlance: number;
}

/** the most his spine may lean, his neck bend and his eyes look off the jar (degrees) */
export const POSTURE_MOST = { lean: 35, neck: 25, gaze: 15 };
/** the canary's stoop (rad): his spine bent at its base and his head hung on his neck, as he stood before */
const CANARY_STOOP = { spine: 0.45, neck: 0.6 };
/** how near his left wrist must be to a jar on the crate for him to be reaching for it (m) */
const REACHING = 0.45;
/** how far toward the jar his left hand must be sent for him to be reaching for it (0 to 1) */
const REACH_SENT = 0.5;
/** how near the jar his left hand must be sent for it to be the one he reaches for (m, his frame: to its wrist) */
const SENT_NEAR = 0.25;

/** how many frames after a glance at the hero his eyes are back on the jar he reaches for */
const BACK_ON_JAR = 45;

/** A posture read of nothing yet. */
export function freshPosture(): Posture {
  const none = (): Most => ({ depth: 0, at: 'none' });
  return { lean: none(), neck: none(), gaze: { ...none(), read: 0 }, shoulder: none(), sinceGlance: 0 };
}

/** `depth` kept in `most` if it's more */
function more(most: Most, depth: number, at: string): void {
  if (depth > most.depth) Object.assign(most, { depth, at });
}

/** The angle between two unit vectors (degrees). */
function degreesBetween(a: Vec3, b: Vec3): number {
  return Maths.radToDeg(Math.acos(Math.min(1, Math.max(-1, a.dot(b)))));
}

/** The jar on the crate his left hand is reaching for, if any: not yet taken, still where it stood on the crate
 *  (`crate`), his wrist near it. */
function jarReached(odo: Odo, crate: Vec3[]): Thing | undefined {
  const { handL } = odo.joints;
  const wrist = handL.getWorldPosition(new Vec3());
  const stillThere = (jar: Thing) => crate.some((at) => at.distanceTo(jar.at.pos) < 0.01);
  const onCrate = odo.life.shop.stock.jars.filter((jar) => jar.obj.parent === odo.root.parent && stillThere(jar));
  // (the one his hand is sent to: carrying one, his wrist passed near the one left on the crate)
  const sentTo = (jar: Thing) => odo.life.toMe(jar.at.pos.clone()).distanceTo(odo.life.doing.L.at) < SENT_NEAR;
  return onCrate.find((jar) => sentTo(jar) && jar.obj.getWorldPosition(new Vec3()).distanceTo(wrist) < REACHING);
}

/** Where his eyes look from (between them) and which way (their way out of the face, as turned in their sockets). */
function eyesOf(odo: Odo): { from: Vec3; way: Vec3 } {
  const eyes: Vec3[] = [];
  const ways: Vec3[] = [];
  odo.joints.head.traverse((part) => {
    if (part.name !== 'eye') return;
    eyes.push(part.getWorldPosition(new Vec3()));
    ways.push(new Vec3(0, 0, 1).transformDirection(part.matrixWorld));
  });
  const from = eyes.reduce((sum, at) => sum.add(at), new Vec3()).multiplyScalar(1 / Math.max(1, eyes.length));
  const way = ways.reduce((sum, at) => sum.add(at), new Vec3()).normalize();
  return { from, way };
}

/** His posture read this frame if he's restocking (`canary`: his old stoop planted first, which must be caught). */
export function readPosture(odo: Odo, posture: Posture, canary: boolean): void {
  posture.crate ??= odo.life.shop.stock.jars.map((jar) => jar.home.pos.clone());
  if (odo.life.now !== 'stock') return;
  const { spine, neck, chest, head, shoulderL, shoulderR } = odo.joints;
  const bent = odo.life.doing.bend > 0.05;
  if (canary && bent) {
    spine.rotateX(CANARY_STOOP.spine);
    neck.rotateX(CANARY_STOOP.neck);
    odo.root.updateMatrixWorld(true);
  }
  const at = `bent ${odo.life.doing.bend.toFixed(2)}, crouched ${odo.life.doing.crouch.toFixed(2)} m`;
  const base = spine.getWorldPosition(new Vec3());
  const top = neck.getWorldPosition(new Vec3());
  more(posture.lean, degreesBetween(top.sub(base).normalize(), new Vec3(0, 1, 0)), at);
  const chestUp = new Vec3(0, 1, 0).transformDirection(chest.matrixWorld);
  const headUp = new Vec3(0, 1, 0).transformDirection(head.matrixWorld);
  more(posture.neck, degreesBetween(headUp, chestUp), at);
  // (reaching: his left hand sent most of the way to it, not passing it as he walks up)
  // (and his hand empty: carrying one past the crate, the one left on it lay where his hand was sent)
  const carrying = odo.life.shop.stock.jars.some((held) => held.obj.parent === odo.joints.handL);
  const reaching = odo.life.doing.L.w > REACH_SENT && !carrying;
  // (glancing at the hero as he reaches, he looks at them, and for a moment after his eyes are on their way back)
  posture.sinceGlance = odo.life.glancing > 0 ? 0 : posture.sinceGlance + 1;
  const jar = reaching ? jarReached(odo, posture.crate) : undefined;
  if (!jar) return;
  const crateTop = odo.root.parent!.localToWorld(jar.at.pos.clone()).y;
  for (const [side, shoulder] of [['left', shoulderL], ['right', shoulderR]] as const) {
    more(posture.shoulder, crateTop - shoulder.getWorldPosition(new Vec3()).y, `his ${side} shoulder, ${at}`);
  }
  if (posture.sinceGlance < BACK_ON_JAR) return;
  const eyes = eyesOf(odo);
  const belly = jar.obj.localToWorld(new Vec3(0, odo.life.shop.stock.hold.belly, 0));
  posture.gaze.read++;
  more(posture.gaze, degreesBetween(eyes.way, belly.sub(eyes.from).normalize()), at);
}

/** His posture said in lines, and each reading past its most a problem. */
export function judgePosture(posture: Posture, lines: string[], problems: string[]): void {
  const { lean, neck, gaze, shoulder } = posture;
  lines.push(`restocking: his spine leaned at most ${lean.depth.toFixed(1)} degrees off upright (${lean.at}), `
    + `his neck bent at most ${neck.depth.toFixed(1)} off his chest (${neck.at})`);
  if (lean.depth > POSTURE_MOST.lean) {
    const over = `${lean.depth.toFixed(1)} degrees, over ${POSTURE_MOST.lean}`;
    problems.push(`restocking, his spine leaned ${over} (${lean.at})`);
  }
  if (neck.depth > POSTURE_MOST.neck) {
    const over = `${neck.depth.toFixed(1)} degrees, over ${POSTURE_MOST.neck}`;
    problems.push(`restocking, his neck bent ${over} (${neck.at})`);
  }
  if (!gaze.read) {
    problems.push('restocking, he was never read reaching for a jar on the crate');
    return;
  }
  lines.push(`reaching for a jar: his eyes at most ${gaze.depth.toFixed(1)} degrees off it over ${gaze.read} frames `
    + `(${gaze.at}), a shoulder at most ${(shoulder.depth * 100).toFixed(1)} cm under the crate's top`);
  if (gaze.depth > POSTURE_MOST.gaze) {
    problems.push(`reaching for a jar, his eyes looked ${gaze.depth.toFixed(1)} degrees off it (${gaze.at})`);
  }
  if (shoulder.depth > 0) {
    problems.push(`reaching for a jar, ${shoulder.at} came ${(shoulder.depth * 100).toFixed(1)} cm under the crate`);
  }
}

/** Whether the canary's stoop was caught: his spine and his neck each past its most. */
export function stoopCaught(posture: Posture): boolean {
  return posture.lean.depth > POSTURE_MOST.lean && posture.neck.depth > POSTURE_MOST.neck;
}
