// Trial cutscenes entered through the eyes. Check the actual model drawn on each shot and both handoffs to play.
import type { Lab, Report } from './lab';
import { intoChamber } from './intoChamber';
import { begin, kept, type Seen } from './trialShots';
import { letBrowserGo } from './browserTurns';
import { drawnCanvas } from './pixels';
import { G } from '../../../src/state';
import { cameraStaged, faceCamera, frameRect, viewMode, viewSettled } from '../../../src/core/renderer';
import { isViewModelActive, viewArms } from '../../../src/entities/viewModel';
import { putAway } from '../../../src/perf/consent';
import { keyScenePlaying } from '../../../src/game/keyScene';
import { feedWake, wakingNow } from '../../../src/game/ruinsWake';
import { feedChamberWake, chamberWakingNow } from '../../../src/game/chamberWake';
import { wayStep } from '../../../src/game/trialRise';
import { introOn } from '../../../src/game/trialIntro';
import { TRIAL } from '../../../src/game/trialState';
import { winTrialNow } from '../../../src/game/trialFight';
import { victoryPlaying } from '../../../src/game/victoryScene';

/** One discovery or the complete trip through the stone. */
export type EyeScene = 'key' | 'ruins' | 'chamber' | 'trial';

const settled = (): boolean => !cameraStaged() && viewSettled();
const inFirst = (): boolean => viewMode() === 'first' && settled() && isViewModelActive(G.player.model);

/** Play each scene at 60 Hz, taking every third frame for the optional film. */
export async function trialEyes(lab: Lab, scene: EyeScene, film: boolean, canary: boolean,
  takeKey: () => void): Promise<Report> {
  const seen: Seen = { lines: [], problems: [], moments: [] };
  if (scene === 'chamber' || scene === 'trial') await intoChamber(lab);
  await lab.useView('first');
  faceCamera(Math.PI);
  await lab.step(30);
  if (!inFirst()) throw new Error('Trial check did not start in first person');

  const canvas = document.createElement('canvas');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const drawing = lab.drawing;
  const shots = new Set<string>();
  const wrong: string[] = [];
  async function play(name: string, done: () => boolean, limit: number): Promise<void> {
    let tail = 0;
    for (let frame = 0; frame < limit; frame++) {
      lab.drawing = film && frame % 3 === 0;
      if (lab.drawing && frame % 30 === 0) putAway();
      // Read in the frame. The trip's promise can stage the intro before the next draw, still under black.
      await lab.step(1, kept, () => {
        if (!cameraStaged()) return;
        const shot = wayStep()?.kind ?? (introOn() ? 'intro' : victoryPlaying() ? 'gift' : name);
        if (canary && !shots.size) viewArms(G.player.model, true, G.camera);
        shots.add(shot);
        if (isViewModelActive(G.player.model)) wrong.push(shot + ' frame ' + frame);
      });
      if (lab.drawing) {
        const { left, top, width, height } = frameRect();
        ctx.drawImage(drawnCanvas(), left, top, width, height, 0, 0, canvas.width, canvas.height);
        const png = canvas.toDataURL('image/jpeg', 0.92);
        seen.moments.push({ label: name + '-' + frame, notes: [],
          tiles: [{ view: 'screen', png, width: canvas.width, height: canvas.height }] });
      }
      if (wayStep()?.kind === 'held') await letBrowserGo();
      if (frame % 300 === 0) await window.__labProgress?.(name + ' frame ' + frame);
      tail = done() && settled() ? tail + 1 : 0;
      if (tail >= 30) {
        if (!inFirst()) seen.problems.push(name + ' did not restore first person');
        return;
      }
    }
    throw new Error(name + ' never gave the camera back');
  }

  try {
    if (scene === 'trial') {
      if (!await begin(lab, seen)) throw new Error('The trial never began');
      await play('stone', () => TRIAL.on, 2400);
      if (!winTrialNow()) throw new Error('No fight to win');
      await play('reward', () => G.arena.room === 'trials' && !wayStep(), 1600);
    } else {
      if (scene === 'key') takeKey();
      if (scene === 'ruins') feedWake(null);
      if (scene === 'chamber') feedChamberWake(null);
      const playing = { key: keyScenePlaying, ruins: wakingNow, chamber: chamberWakingNow }[scene];
      await play(scene, () => !playing(), 4200);
    }
  } finally {
    lab.drawing = drawing;
  }
  const expected = scene === 'trial' ? ['rising', 'drawn', 'intro', 'gift', 'thrown', 'landed'] : [scene];
  for (const shot of expected) if (!shots.has(shot)) seen.problems.push('Missing shot: ' + shot);
  if (wrong.length !== Number(canary)) {
    seen.problems.push('Unexpected first-person frames in the shots: ' + (wrong.slice(0, 5).join(', ') || 'none'));
  }
  return { text: [...shots].join(', ') + ' — first-person frames in shots: ' + wrong.length,
    problems: seen.problems, moments: seen.moments };
}
