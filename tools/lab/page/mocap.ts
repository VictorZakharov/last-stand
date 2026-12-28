// tools/lab mocap: the hero posed as a motion-capture clip has its person at a moment (`mocapClip.ts`), pictured and
// read as the pick-up's keys take a body (`lab live mocap`).
import { Quat, Vec3 } from './sceneApi.ts';
import { clipOf, poseAt, type Clip } from './mocapClip';
import type { Lab, Tile } from './lab';
import { picture, type LivePicture } from './live';

const _bone = new Quat();
const _facing = new Vec3();

/** What the pick-up's keys take from a body (`PICK` in `models/warrior.ts`), read off the clip at a moment in the
 *  hero's metres and its person's frame: the hips' drop from standing and how far back of the ankles they are, the
 *  trunk's lean forward from upright (hips to neck) and the head's (neck to head's top), each hand's height over the
 *  floor and how far ahead of the ankles. */
export interface BodyRead {
  drop: number;
  back: number;
  lean: number;
  head: number;
  hands: { height: number; ahead: number }[];
}

const _a = new Vec3();
const _b = new Vec3();
const _ankles = new Vec3();

/** The body as the clip has it now (sampled), as the pick-up's keys take it; `scale` the hero's metres a unit. */
function bodyRead(clip: Clip, scale: number): BodyRead {
  const at = (name: string, out: Vec3) => clip.bones.get(name)!.getWorldPosition(out);
  clip.bones.get('Hips')!.getWorldQuaternion(_bone);
  const ahead = _facing.set(0, 0, 1).applyQuaternion(_bone).setY(0).normalize().clone();
  at('LeftFoot', _ankles).add(at('RightFoot', _a)).multiplyScalar(0.5);
  const hips = at('Hips', new Vec3());
  const leanOf = (from: string, to: string) => {
    const way = at(to, _b).sub(at(from, _a));
    return Math.atan2(way.dot(ahead), way.y);
  };
  const hand = (name: string) => {
    const place = at(name, _a);
    return { height: (place.y - clip.floor) * scale, ahead: place.clone().sub(_ankles).dot(ahead) * scale };
  };
  return {
    drop: (clip.standing - (hips.y - clip.floor)) * scale,
    back: -hips.clone().sub(_ankles).dot(ahead) * scale,
    lean: leanOf('Hips', 'Neck1'),
    head: leanOf('Neck1', 'Head') - leanOf('Hips', 'Neck1'),
    hands: [hand('RightHand'), hand('LeftHand')],
  };
}

/** A body read as a note: metres to the centimetre, angles in radians as the keys take them. */
function describeBody(body: BodyRead): string {
  const cm = (metres: number) => (metres * 100).toFixed(0);
  const [right, left] = body.hands.map((hand) => `${cm(hand.height)} up ${cm(hand.ahead)} ahead`);
  return `drop ${body.drop.toFixed(2)} back ${body.back.toFixed(2)} lean ${body.lean.toFixed(2)} `
    + `head ${body.head.toFixed(2)}; hands (cm) R ${right}, L ${left}`;
}

/** A clip's length, as words. */
function describeClip(clip: Clip): string {
  return `${clip.name}: ${clip.seconds.toFixed(2)} s, ${clip.frames} frames`;
}

/** `lab live mocap`'s command: the clip (its text, the first time it's named) and the moments to picture. */
export interface LiveMocap {
  name: string;
  text?: string;
  times: number[];
  picture: LivePicture;
}

/** A moment of a clip, pictured: a row of a sheet. */
export interface MocapMoment {
  label: string;
  tiles: Tile[];
  notes: string[];
}

/** `lab live mocap`: the hero posed as the clip has its person at each of `times`, pictured at each; left posed at the
 *  last, for `live picture` to picture again in any look. */
export async function mocap(lab: Lab, command: LiveMocap): Promise<{ text: string; moments: MocapMoment[] }> {
  const clip = clipOf(command.name, command.text);
  const outside = command.times.filter((at) => at < 0 || at > clip.seconds);
  if (outside.length) throw new Error(`live mocap: ${outside.join(', ')} s is outside ${describeClip(clip)}`);
  const moments: MocapMoment[] = [];
  const lines = [describeClip(clip)];
  const scale = (lab.joints.P.thighL + lab.joints.P.shinL) / clip.leg;
  for (const at of command.times) {
    poseAt(lab.joints, clip, at);
    const body = describeBody(bodyRead(clip, scale));
    lines.push(`${at.toFixed(2)} s: ${body}`);
    const tiles = command.picture.views?.length === 0 ? [] : (await picture(lab, command.picture)).tiles;
    moments.push({ label: `${clip.name} at ${at.toFixed(2)} s`, tiles, notes: [body] });
  }
  return { text: lines.join('\n'), moments };
}
