// A talk's share of the screen's pixels put to use (`talkSharp.ts` says which): apart from it, as that is read in Node
// by its tests. The player's own Resolution is left as it is, and a level that draws every pixel has nothing to gain.
import { qualityLevel, resolutionSetting, sceneShareNow } from '../core/quality';
import { cameraStaged, setCloseShare } from '../core/renderer';
import { recorder } from '../perf/recorder';
import { G } from '../state';
import { talkFilmed } from './talkCam';
import { TalkSharp } from './talkSharp';

const sharp = new TalkSharp();
/** the level and the screen its share was found on */
let foundOn = '';
/** the share as last said in the performance trace */
let said = 0;

/** A frame of `dt` s: the scene drawn sharp while the camera is on someone in his room, talked to or in a scene of his
 *  (`may`: not at a game of chess, which goes on for many minutes; nor in Odo's memory, a village with a battle in it
 *  that is a room only as it's built: at every pixel its fight took a laptop 126 ms a frame). Whether it is. */
export function talkDrawnSharp(dt: number, may: boolean): boolean {
  const on = `${qualityLevel()} ${innerWidth}x${innerHeight}`;
  if (on !== foundOn) sharp.again();
  foundOn = on;
  const looked = talkFilmed() || (!!G.arena.room && G.arena.room !== 'oldWall' && cameraStaged());
  const share = sharp.frame(dt, may && looked && resolutionSetting() === 'auto' && sceneShareNow() < 1);
  setCloseShare(share);
  if (share !== said) recorder.mark(share ? `a talk drawn at ${share * 100}%` : `the level's own ${sceneShareNow() * 100}% again`);
  said = share;
  return share > 0;
}
