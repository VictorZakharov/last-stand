import { cameraSettled } from '../../../src/core/renderer';
import { qualityLevel } from '../../../src/core/quality';
import { gpuDone } from '../../../src/core/webgpu';
import { skipTour, startTour, tourAdvance, tourLength, tourOn, tourPrompt, tourTime } from '../../../src/game/tour';
import { battleAt, battleFps, inset } from '../../../src/ui/screens/tour/campfireInset';
import { yardAt } from '../../../src/data/tour';
import { G } from '../../../src/state';
import { observePerfHud, takeGpuFrames } from '../../../src/ui/perfHud';
import { grassFarSeen, setGrassFarSeen } from '../../../src/world/meadow';
import type { Lab, Report } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { windOn } from './crest';
import { quantile } from './timing';

/** Capture the tour with the requested grass setting. */
export async function captureTour(lab: Lab, grass: boolean): Promise<Report> {
  if (!grass) await windOn(lab, true);
  lab.drawing = true;
  await lab.until(cameraSettled, 600, 'camera still moving');
  if (!startTour({ manual: true, silent: true, at: grass ? 4 : 0 })) throw new Error('Could not start tour');
  try {
    for (let i = 0; i < 1000 && !tourOn(); i++) {
      await lab.step(1);
      await window.__labClock.realFrame();
    }
    if (!tourOn()) throw new Error('Tour never began');
    await lab.step(1);
    return await (grass ? measureGrass(lab) : film(lab));
  } finally {
    skipTour();
    if (!grass) await windOn(lab, false);
  }
}

/** Hold a single opening view and alternate the order so warm-up and drift affect both sides. */
async function measureGrass(lab: Lab): Promise<Report> {
  if (qualityLevel() !== 'verylow' || !grassFarSeen()) throw new Error('Expected Very low with the tour grass in use');
  const normal: number[] = [], extended: number[] = [];
  observePerfHud(true);
  try {
    for (const lift of [false, true, true, false]) {
      setGrassFarSeen(lift);
      await lab.step(15);
      await gpuDone(G.renderer);
      takeGpuFrames();
      const samples = lift ? extended : normal;
      for (let i = 0; i < 60; i++) {
        await lab.step(1);
        await gpuDone(G.renderer);
        await new Promise(resolve => setTimeout(resolve, 0));
        for (const frame of takeGpuFrames()) if (!frame.parts || frame.whole) samples.push(frame.ms);
      }
    }
  } finally { observePerfHud(false); }
  function stats(values: number[]) {
    values.sort((a, b) => a - b);
    if (values.length < 10 || !quantile(values, 0.5)) throw new Error('Too few GPU timestamps');
    return `${values.length} frames, median ${quantile(values, 0.5).toFixed(2)} ms, p95 ${quantile(values,
      0.95).toFixed(2)} ms`;
  }
  return { text: `Very low GPU, normal reach: ${stats(normal)}. Tour reach: ${stats(extended)}.`, problems: [] };
}

type Send = (index: number, jpeg: string) => Promise<void>;
async function film(lab: Lab): Promise<Report> {
  const send = (window as Window & { __tourFrame?: Send }).__tourFrame;
  if (!send) throw new Error('No film recorder');
  let index = 0, windFrames = 0;
  const battle = new Set<number>();
  async function frame() {
    const area = { left: 0, top: 0, width: innerWidth, height: innerHeight };
    const picture = canvasOf(readOpaque(area));
    // The lettering breaks into particles on a separate full-screen WebGPU canvas.
    const wind = document.querySelector<HTMLCanvasElement>('canvas.tour-wind');
    if (wind?.style.visibility === 'visible') {
      picture.getContext('2d')!.drawImage(wind, 0, 0, picture.width, picture.height);
      windFrames++;
    }
    const jpeg = picture.toDataURL('image/jpeg', 0.94);
    await send!(index++, jpeg.slice(jpeg.indexOf(',') + 1));
  }
  while (tourOn() && index < 30 * (tourLength() + 1)) {
    if (tourTime() >= battleAt && tourTime() < yardAt) {
      await settleInset(lab);
      if (inset && inset.frame >= 0) battle.add(inset.frame);
    }
    await frame();
    const holding = index >= 105 && index < 126;
    if (index === 105) await lab.keyDown('KeyE');
    if (index === 126) await lab.keyUp('KeyE');
    for (let i = 0; i < 2 && tourOn(); i++) {
      tourAdvance(1 / 60);
      await lab.step(1, holding ? () => ({ keys: ['e'] }) : undefined);
    }
    if (index === 125) {
      const fill = tourPrompt()?.fill;
      if (!fill || (fill.rect()?.w ?? 0) < (fill.parent?.rect()?.w ?? Infinity)
        * 0.6) throw new Error('Missing hold progress');
    }
  }
  if (Math.abs(index / 30 - tourLength()) > 0.05) throw new Error('Unexpected film duration');
  // Leave the HUD visible for a beat, then show that the player can actually walk.
  const start = G.player.pos.clone();
  for (let i = 0; i < 30; i++) {
    await lab.step(2, i >= 5 && i < 24 ? () => ({ keys: ['d'] }) : undefined);
    await frame();
  }
  const walked = G.player.pos.distanceTo(start);
  if (G.player.idle || walked < 0.1) throw new Error('No movement after the title');
  if (!windFrames) throw new Error('Missing closing title particles');
  if (battle.size < 78) throw new Error('Only ' + battle.size + ' distinct co-op frames');
  return { text: `${index} frames at 30 fps including ${windFrames} wind frames and a ${walked.toFixed(
    2)} m walk`, problems: [] };
}

/** A seek completes on the media clock even while the lab holds the camera still. */
export async function settleInset(lab: Lab): Promise<void> {
  const due = Math.floor((tourTime() - battleAt) * battleFps + 1e-6);
  const until = window.__labClock.realNow() + 2500;
  while (inset?.frame !== due && window.__labClock.realNow() < until) {
    await new Promise(resolve => setTimeout(resolve, 5));
    await lab.step(1);
  }
  if (inset?.frame !== due) throw new Error('Expected co-op frame ' + due + ', saw ' + inset?.frame
    + ' ' + JSON.stringify(inset?.playback));
}
