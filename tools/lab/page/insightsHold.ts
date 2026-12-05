// `lab insights`'s read of how the hero holds the open book as he reads (#964, entities/models/bookHold.ts): each hand
// read off its own drawn joints (its palm by its knuckles and its thumb, not by the turn the pose gave its wrist), its
// palm to the cover's back, its fingers up the book, its thumb on its palm's side; and his neck's bow from his chest
// (models/anatomy.ts `measureBody`, as a clinician reads it). From Kenneth's play: "Why are hands other way" (each
// hand turned half round on its forearm, its palm away from the book: the wrist's turn was read with the palm's way
// reversed, and the old read of the wrists against the cover passed it), and "he is looking down too much, neck looks
// unnatural" (bowed 50 degrees, his chin on his chest).
import { Vec3 } from './sceneApi.ts';
import type { Hand } from '../../../src/entities/models/hands';
import { measureBody } from '../../../src/entities/models/anatomy';
import type { Joints } from '../../../src/entities/models/rig';
import type { Node } from './sceneApi.ts';
import { G } from '../../../src/state';
import { study } from '../../../src/world/studyBooks';

/** how far a palm may face from the cover's back, and the fingers from straight up the book (degrees), and how far his
 *  neck may bow from his chest (degrees: Hollis's own 37 to 38 reading standing, by this measure, `hollisNeck`; the
 *  hero's pose is Hollis's, actPose.ts, and a few degrees over it caught by this) */
const LIMIT = { palm: 30, fingers: 30, neck: 42 };

const deg = (cos: number): number => (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
const at = (node: { getWorldPosition(v: Vec3): Vec3 }): Vec3 => node.getWorldPosition(new Vec3());

/** `hand`'s palm's way and its fingers' way (world), read off its drawn joints: the fingers from its wrist to its
 *  middle finger's tip, the palm square to them and to its knuckles' row, on the side its thumb's root is. */
function handWays(hand: Hand): { palm: Vec3; fingers: Vec3 } {
  hand.vis.updateWorldMatrix(true, true);
  const wrist = at(hand.vis), middle = hand.f[2];
  const tip = middle.j[middle.j.length - 1].localToWorld(new Vec3(0, -middle.len[middle.len.length - 1], 0));
  const fingers = tip.sub(wrist).normalize();
  const across = at(hand.f[0].j[0]).sub(at(hand.f[hand.f.length - 1].j[0]));
  const palm = new Vec3().crossVectors(across, fingers).normalize();
  if (at(hand.thumb.j[0]).sub(wrist).dot(palm) < 0) palm.negate();
  return { palm, fingers };
}

/** How far Hollis's neck bows from his chest (degrees), read by the same measure as a hero's: his rig's joints found
 *  by their names (`scholar <joint>`) under `root`. */
export function hollisNeck(root: Node): number {
  const joints = new Proxy({}, { get: (_, key) => root.getObjectByName(`scholar ${String(key)}`) }) as Joints;
  return measureBody(joints)['neck.flexion'];
}

/** Each hand holding the open book with its palm to the cover's back and its fingers up it, read off the hand as drawn;
 *  and his neck bowed no further than Hollis's. */
export function holdAsHollis(lines: string[], problems: string[]): void {
  const k = G.player.slot % 4, open = study.open[k], hands = G.player.model.hands;
  if (!hands || !open.visible) {
    problems.push('no hands or no open book to read the hold of');
    return;
  }
  open.updateMatrixWorld(true);
  const toReader = new Vec3(0, 1, 0).transformDirection(open.matrixWorld);
  const upPage = new Vec3(0, 0, -1).transformDirection(open.matrixWorld);
  const said = (['L', 'R'] as const).map((side) => {
    const { palm, fingers } = handWays(hands[side]);
    const palmOff = deg(palm.dot(toReader)), fingersOff = deg(fingers.dot(upPage));
    if (palmOff > LIMIT.palm) problems.push(`his ${side} palm faces ${palmOff.toFixed(0)}° off the cover's back`);
    if (fingersOff > LIMIT.fingers) {
      problems.push(`his ${side} fingers point ${fingersOff.toFixed(0)}° off up the book`);
    }
    return `${side} palm ${palmOff.toFixed(0)}° off the cover's back, fingers ${fingersOff.toFixed(0)}° off up it`;
  });
  const neck = measureBody(G.player.model.joints!)['neck.flexion'];
  lines.push(`his hands on the open book: ${said.join(', ')}; his neck bowed ${neck.toFixed(0)}° from his chest`);
  if (neck > LIMIT.neck) {
    problems.push(`his neck bowed ${neck.toFixed(0)}° from his chest (Hollis's own 38, ${LIMIT.neck} at most)`);
  }
}
