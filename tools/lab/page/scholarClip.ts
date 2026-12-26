// `lab scholar --clip`: Brother Hollis filmed at normal speed through the eyes of a hero stood in his library, his gaze
// on him. First, sat at his table, he's spoken to: he looks up from his book, his hand comes down from his beard, he
// speaks and blinks, and he goes back to it. Then he's walked up to from the door, so he goes from one fineness to the
// next on film. Then he gets up from his book, walks to a shelf and takes a book from it. A film shows what a sheet of
// moments can't: his coat as he walks, his beard as his head turns, a head that pops. The command's node
// side joins the frames (sceneFilm.mjs).
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import type { Scholar } from '../../../src/entities/models/scholar';
import type { Rounds } from '../../../src/world/scholarRounds';
import { faceCamera, lookBy, saveCamera, settleCamera } from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { G } from '../../../src/state';
import { SEEN_FROM } from './scholar';
import { viewAs } from './houses';
import { builtRoom } from './roomFrame';
import { grownOn } from './scholarGrown';
import { scholarTalk } from '../../../src/world/houses/library';
import { canvasOf, readOpaque } from './pixels';

/** the film: a frame every so many of the clock's sixty a second, and the most it lasts (s) */
export const CLIP = { every: 4, most: 13 };
/** the beat of his browse the film ends on, and how long into it (frames) */
const ENDS_ON = { beat: 'looking a book over', after: 90 };

/** his talk: where the hero stands (in his room), when he's spoken to and let go, how long it's filmed (s), and
 *  the middle of the screen that's kept: whole, his face was 80 pixels of it */
const TALK = { from: [-2.1, 1.9], begins: 1, ends: 7, most: 9, share: 0.5 } as const;
/** him walked up to: from how far off his face to how near (m), how long it takes (s), and the middle of the screen
 *  that's kept */
const APPROACH = { from: 5.4, to: 1.1, lasts: 4, share: 0.5 } as const;
/** how fast he says a syllable and a word of them (a second), as his recordings run */
const SPEECH = { syllables: 4.2, words: 1.1 };
/** the frames' quality as JPEG: as PNG, 13 s of them were over half a gigabyte, more than one message holds */
const QUALITY = 0.92;

/** The middle `share` of the screen each way as it stands, kept small. */
function frameNow(label: string, share = 1): Pictured {
  const size = { width: Math.round(innerWidth * share), height: Math.round(innerHeight * share) };
  const canvas = canvasOf(readOpaque({
    left: Math.round((innerWidth - size.width) / 2), top: Math.round((innerHeight - size.height) / 2), ...size,
  }));
  const { width, height } = canvas;
  return { label, notes: [], tiles: [{ view: 'film', png: canvas.toDataURL('image/jpeg', QUALITY), width, height }] };
}

/** His lips `time` seconds into what he says: syllables in words, and a pause between them. */
function spoken(time: number): { open: number; round: number; smile: number; brow: number } {
  const word = Math.max(0, Math.sin(2 * Math.PI * SPEECH.words * time));
  const syllable = Math.abs(Math.sin(Math.PI * SPEECH.syllables * time));
  return { open: 0.7 * word * syllable, round: 0.4 * word * (1 - syllable), smile: 0, brow: 0.2 * word };
}

/** He's spoken to at his table, and answers. */
async function talkFilmed(lab: Lab, scholar: Scholar, moments: Pictured[]): Promise<void> {
  const [x, z] = TALK.from;
  G.player.place(new Vec3(x, 0, z).applyMatrix4(builtRoom('library').group.matrixWorld), 0);
  for (let frame = 0; frame < TALK.most * 60; frame++) {
    const time = frame / 60;
    const talking = time > TALK.begins && time < TALK.ends;
    scholarTalk.talking = talking;
    // (his lips as the game's voice moves them: main's has none to move)
    scholar.say?.(talking && time > TALK.begins + 1 ? spoken(time) : spoken(0));
    lookAtHim(scholar);
    lookAtHisFace(scholar);
    await lab.step(1);
    if (frame % CLIP.every === 0) moments.push(frameNow(`talk-${frame}`, TALK.share));
  }
  scholarTalk.talking = false;
}

/** He's walked up to from before his table, reading. */
async function approachFilmed(lab: Lab, scholar: Scholar, moments: Pictured[]): Promise<void> {
  const him = scholar.root.getWorldPosition(new Vec3());
  const ahead = new Vec3(0, 0, 1).transformDirection(scholar.root.matrixWorld).setY(0).normalize();
  const frames = APPROACH.lasts * 60;
  for (let frame = 0; frame <= frames; frame++) {
    const away = APPROACH.from + (APPROACH.to - APPROACH.from) * (frame / frames);
    G.player.place(him.clone().addScaledVector(ahead, away).setY(G.player.pos.y), 0);
    lookAtHim(scholar);
    lookAtHisFace(scholar);
    await lab.step(1);
    if (frame % CLIP.every === 0) moments.push(frameNow(`approach-${frame}`, APPROACH.share));
  }
}

/** The hero's gaze turned onto him. */
function lookAtHim(scholar: Scholar): void {
  const hero = G.player;
  const him = scholar.root.getWorldPosition(new Vec3());
  const facing = Math.atan2(him.x - hero.pos.x, him.z - hero.pos.z);
  hero.place(hero.pos.clone(), facing);
  faceCamera(facing);
  settleCamera(hero.pos);
}

/** The hero's gaze tilted down onto his face, by as much as the last frame's stood off it. */
function lookAtHisFace(scholar: Scholar): void {
  const { camera } = G;
  const face = scholar.root.getObjectByName('scholar head')!.getWorldPosition(new Vec3());
  const to = face.sub(camera.position);
  const ahead = new Vec3(0, 0, -1).applyQuaternion(camera.quaternion);
  const off = Math.asin(ahead.y) - Math.atan2(to.y, Math.hypot(to.x, to.z));
  lookBy(0, off / CAMERA.lookSpeed);
  settleCamera(G.player.pos);
}

/** `lab scholar --clip`, the hero in the library with him sat at his table. */
export async function scholarClip(lab: Lab, scholar: Scholar, rounds: Rounds): Promise<Report> {
  await viewAs(lab, 'first');
  const [x, z] = SEEN_FROM;
  G.player.place(new Vec3(x, 0, z).applyMatrix4(builtRoom('library').group.matrixWorld), 0);
  const problems: string[] = [];
  await grownOn(lab, scholar, problems);
  const moments: Pictured[] = [];
  // (his talk tilts the hero's gaze down onto his face: level again for the walk)
  const level = saveCamera();
  await talkFilmed(lab, scholar, moments);
  await approachFilmed(lab, scholar, moments);
  level();
  G.player.place(new Vec3(x, 0, z).applyMatrix4(builtRoom('library').group.matrixWorld), 0);
  const beats: string[] = [];
  let inBeat = 0;
  rounds.hold = false;
  rounds.begin('browse');
  for (let frame = 0; frame < CLIP.most * 60; frame++) {
    lookAtHim(scholar);
    await lab.step(1);
    if (beats.at(-1) !== rounds.doing) {
      beats.push(rounds.doing);
      inBeat = 0;
    }
    if (frame % CLIP.every === 0) moments.push(frameNow(`walk-${frame}`));
    if (rounds.doing === ENDS_ON.beat && ++inBeat > ENDS_ON.after) break;
  }
  rounds.hold = true;
  if (!beats.some((beat) => beat.startsWith('getting up'))) problems.push('the clip: he never got up');
  return { text: `filmed: ${beats.join(' > ')}`, problems, moments };
}
