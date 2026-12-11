// `lab trialcam`: every Trials cutscene's camera read frame by frame from its first frame till the player's own view
// has the camera back (round 28, Kenneth: "smooth throughout... no snap... capped turn speed and jerk"), judged by
// `cutsceneCamera.ts`: the ruins' waking, the Stone Chamber's, the way down to the Trial with the Deep's intro after
// it, and the way back. Each is played as in play (the ruins woken by E held at the stair with the key, Begin
// pressed at the stone, the Deep's way back held), the chamber's begun as its harness begins it.
import type { Lab, Report } from './lab';
import { cameraFrames, cameraMotion, cameraSaid, cameraWrong, type CameraMotion } from './cutsceneCamera';
import { begin, kept, leave, type Seen } from './trialShots';
import { intoChamber } from './trialTunnel';
import { stand } from './houses';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { CRACK } from '../../../src/data/trials';
import { villageObject } from '../../../src/game/village';
import { holdHour } from '../../../src/game/clock';
import { wakingNow } from '../../../src/game/ruinsWake';
import { chamberWakingNow, feedChamberWake } from '../../../src/game/chamberWake';
import { introOn } from '../../../src/game/trialIntro';
import { wayStep } from '../../../src/game/trialRise';
import { viewSettled } from '../../../src/core/renderer';
import type { TrialsQuestApi } from '../../../src/game/trialsQuest';
import { SCENE_CAMERA } from '../../../src/game/sceneCamera';

/** `lab trialcam`'s options: its canary (the scenes' cuts made snaps again, `SCENE_CAMERA.snap`). */
export interface TrialCameraOptions { canary: boolean }

/** the most frames a scene is read for (the chamber's waking is 55.5 s) and how long E is held to begin one */
const MOST = 4200, HOLD_E = 75, SETTLE = 30;

/** One scene: its name and how it's played, reading its frames. */
interface Scene { name: string; play: (lab: Lab, seen: Seen) => Promise<CameraMotion | null> }

/** The quest's states, as the game hands them to a harness. */
function quest(): TrialsQuestApi {
  const api = (G as unknown as { trialsQuest?: TrialsQuestApi }).trialsQuest;
  if (!api?.setRuins) throw new Error('lab: trialcam: this tree has no ruins states (G.trialsQuest.setRuins)');
  return api;
}

/** Whether a scene or the glide back from it still has the camera. */
const until = (playing: () => boolean) => (): boolean => playing() || !viewSettled();

/** The ruins' waking: E held at the stair with the key in hand, read till his own view has the camera back. */
async function ruins(lab: Lab): Promise<CameraMotion | null> {
  holdHour(22);
  quest().setRuins('key');
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: trialcam: the village has no stair');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await lab.step(SETTLE);
  for (let frame = 0; frame < HOLD_E && !wakingNow(); frame++) await lab.step(1, () => ({ keys: ['e'] }));
  if (!wakingNow()) return null;
  return cameraMotion(await cameraFrames(lab, until(wakingNow), MOST));
}

/** The Stone Chamber's waking, begun at the foot of the stair as its harness begins it, on the frames' own clock. */
async function chamber(lab: Lab): Promise<CameraMotion | null> {
  await intoChamber(lab);
  await lab.step(SETTLE);
  feedChamberWake(null);
  if (!chamberWakingNow()) return null;
  return cameraMotion(await cameraFrames(lab, until(chamberWakingNow), MOST));
}

/** The way down to the Trial from Begin pressed, and the Deep's intro after it, read till his own view is back. */
async function down(lab: Lab, seen: Seen): Promise<CameraMotion | null> {
  if (!await begin(lab, seen)) return null;
  const playing = (): boolean => Boolean(wayStep()) || introOn();
  return cameraMotion(await cameraFrames(lab, until(playing), MOST, { keys: kept, browser: true }));
}

/** The way back from the Deep's rune circle, read till his own view is back. */
async function back(lab: Lab, seen: Seen): Promise<CameraMotion | null> {
  if (!await leave(lab, seen)) return null;
  const playing = (): boolean => Boolean(wayStep());
  return cameraMotion(await cameraFrames(lab, until(playing), MOST, { keys: kept, browser: true }));
}

/** The scenes in the order they're played: each after the one before it. */
const SCENES: Scene[] = [
  { name: 'the ruins waking', play: (lab) => ruins(lab) },
  { name: 'the chamber waking', play: (lab) => chamber(lab) },
  { name: 'the way down and the intro', play: down },
  { name: 'the way back', play: back },
];

/** Every Trials cutscene's camera, a line each and its problems. */
export async function trialCamera(lab: Lab, options: TrialCameraOptions): Promise<Report> {
  await toVillage(lab);
  if (!G.arena.rooms?.trials) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  await lab.reduceMotion(false);
  const seen: Seen = { lines: [], problems: [], moments: [] };
  const lines: string[] = [], problems: string[] = [], caught: string[] = [];
  SCENE_CAMERA.snap = options.canary;
  try {
    for (const scene of SCENES) {
      const motion = await scene.play(lab, seen);
      if (!motion) {
        problems.push(`${scene.name}: it never began`);
        continue;
      }
      lines.push(`${scene.name}: ${cameraSaid(motion)}`);
      for (const jump of motion.jumps.slice(0, 6)) lines.push(`  jump at ${jump}`);
      const wrong = cameraWrong(scene.name, motion);
      (options.canary ? caught : problems).push(...wrong);
    }
  } finally {
    SCENE_CAMERA.snap = false;
  }
  lines.push(...seen.lines);
  problems.push(...seen.problems);
  if (options.canary) {
    lines.push(`canary: the cuts made snaps again: ${caught.length ? `caught (${caught.length})` : 'missed'}`);
    if (!caught.length) problems.push('canary: the scenes\' snapped cuts went unseen');
  }
  return { text: lines.join('\n'), problems };
}
