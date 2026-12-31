// A talk's share of the screen's pixels put to use (`talkSharp.ts` says which): apart from it, as that is read in Node
// by its tests. The player's own Resolution is left as it is, and a level that draws every pixel has nothing to gain.
import { qualityLevel, resolutionSetting, sceneShareNow } from '../core/quality';
import { cameraStaged, setCloseShare } from '../core/renderer';
import { recorder } from '../perf/recorder';
import { G } from '../state';
import { talkFilmed } from './talkCam';
import { EscortSharp, TalkSharp } from './talkSharp';

const sharp = new TalkSharp();
const escort = new EscortSharp();
/** the level and the screen its share was found on */
let foundOn = '';
/** the share as last said in the performance trace */
let said = 0;

/** A frame of `dt` s: the scene drawn sharp while the camera is on someone in his room, talked to or in a scene of his
 *  (`may`: not at a game of chess, which goes on for many minutes). Whether it is. */
export function talkDrawnSharp(dt: number, may: boolean): boolean {
  const on = `${qualityLevel()} ${innerWidth}x${innerHeight}`;
  if (on !== foundOn) {
    sharp.again();
    escort.again();
  }
  foundOn = on;
  const room = G.arena.room;
  // The wagon walker's focus lasts from the first shot in the village (no room) to the end of the walk,
  // including Rowan's last words after the camera has cut back to play.
  const road = G.mode === 'menu' && (!room || room === 'wagon' || room === 'castle');
  const walking = road && !!G.player?.sceneLook;
  const looked = talkFilmed() || (!!room && cameraStaged() && !walking);
  const base = may && resolutionSetting() === 'auto' ? sceneShareNow() : 1;
  const talk = sharp.frame(dt, looked && base < 1);
  const walk = escort.frame(dt, walking, road && !looked ? base : 1, room === 'wagon' || room === 'castle');
  const share = talk || walk;
  setCloseShare(share);
  if (share !== said) recorder.mark(share ? `a talk drawn at ${share * 100}%` : `the level's own ${sceneShareNow() * 100}% again`);
  said = share;
  return share > 0;
}
