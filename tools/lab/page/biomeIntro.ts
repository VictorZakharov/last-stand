// `lab biomeintro`: a battleground's first-visit scene (game/biomeIntro.ts) in the Crypt and the Thornwood, on the
// real way in (a run begun from the lobby, `beginRun` in main.ts). Per biome it checks, on a fresh browser store:
// - it plays on the first run and not on the second (and the seen list is the player's, not a hero's);
// - while it plays: the countdown is held (its flag), the hero is out of sight and seized (no gear in view), the page's HUD is
//   put away, the engine's panels and labels are off, the camera is a staged shot away from the hero, and no frame is
//   blown out (`NEAR_WHITE` share) nor jumps in brightness faster than `FLASH_STEP` over `FLASH_SPAN` s;
// - a held E skips it (less than `SKIP_LATE` s of holding), and afterwards the hero is shown and free, the HUD and
//   panels are back, the views have the camera, and the countdown runs again;
// - it ends by itself at `INTRO.for` too, with the same things given back.
// Pictured at fixed moments (`lab.screen`: the player's own view); the canary leaves E unheard, which the skip check
// must miss.
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import type { BiomeId } from '../../../src/data/biomes';
import { INTRO, INTRO_KEYS, INTRO_LAB, INTRO_LOG, endIntro, introPlaying, introTime } from '../../../src/game/biomeIntro';
import { forgetIntros, introSeen, SEEN_KEY } from '../../../src/game/biomeIntroSeen';
import { INTRO_HOLD } from '../../../src/game/introHold';
import { cameraStaged } from '../../../src/core/renderer';
import { drawFrame, lightOf } from './light';
import { toLobby } from './hallMoves';

/** the moments of the scene pictured (s into it) */
const MOMENTS = [0.3, 2, 4, 6, 8, 9];
/** a frame this share white or more is blown out; the most of the frame that may be */
const BLOWN = 0.02;
/** the mean brightness may not move more than this share of white within `FLASH_SPAN` s (three flashes a second is a
 *  hazard: a step this large twice a second would be one) */
const FLASH_STEP = 0.25, FLASH_SPAN = 0.35;
/** a held E skips within this long (s) of holding, with the frames' slack */
const SKIP_LATE = INTRO.skipHold + 0.4;
/** the frames of a second (the lab steps a fixed clock) */
const FPS = 60;
/** frames held for the picture's settle and the views' glide back */
const BACK_FRAMES = 150;

const hudShown = (): boolean => !document.querySelector('#hud')?.classList.contains('hidden');

/** The scene of `biome` begun by the real way in, on a store that has seen nothing. */
async function begin(lab: Lab, biome: BiomeId): Promise<void> {
  // (a set-up can't wait for the view to settle while a scene has the camera: its run is begun with the scene off, left
  // for the village, and begun again from there by the lobby's own Start, as a player begins one)
  INTRO_LAB.on = false;
  await lab.setup({ fresh: true });
  await toLobby(lab);
  INTRO_LAB.on = true;
  G.arena.setBiome(biome);
  (window as unknown as { __dev: { start(): void } }).__dev.start();
  await lab.until(() => G.mode === 'run', 600, `biomeintro: the run in the ${biome} never began`);
  await lab.step(2);
}

/** What the scene put away, as it stands now. */
function awayNow(): { hero: boolean; hud: boolean; staged: boolean; held: boolean } {
  return { hero: !G.player.obj.visible, hud: !hudShown(), staged: cameraStaged(), held: G.run!.timer >= 0 && G.player.seized };
}

async function oneBiome(lab: Lab, biome: BiomeId, canary: boolean, lines: string[], problems: string[], moments: Pictured[]): Promise<void> {
  const tag = `${biome}:`;
  forgetIntros();
  INTRO_LAB.on = true;
  INTRO_KEYS.deaf = false;
  const began = INTRO_LOG.began;
  await begin(lab, biome);
  if (!introPlaying() || INTRO_LOG.began !== began + 1) { problems.push(`${tag} the first run began without its scene`); return; }
  if (!introSeen(biome) || !(localStorage.getItem(SEEN_KEY) ?? '').includes(biome)) problems.push(`${tag} the scene was not kept as seen`);

  // --- while it plays ---
  const means: number[] = [];
  let blown = 0, away = awayNow(), nextMoment = 0, flashAt = 0;
  for (let frame = 0; frame < INTRO.for * FPS - 40 && introPlaying(); frame++) {
    await lab.step(1);
    away = awayNow();
    if (frame % 10 === 0) {
      const light = lightOf(drawFrame(lab));
      means.push(light.mean);
      blown = Math.max(blown, light.nearWhite);
      const span = Math.round(FLASH_SPAN * FPS / 10);
      for (let back = 1; back <= span && back < means.length; back++) {
        flashAt = Math.max(flashAt, Math.abs(means[means.length - 1] - means[means.length - 1 - back]));
      }
    }
    if (nextMoment < MOMENTS.length && introTime() >= MOMENTS[nextMoment]) {
      moments.push(await lab.screen(`${biome} ${MOMENTS[nextMoment]} s`));
      nextMoment++;
    }
  }
  if (!away.hero) problems.push(`${tag} the hero (and his gear) was in view during the scene`);
  if (!away.hud) problems.push(`${tag} the HUD was up during the scene`);
  if (!away.staged) problems.push(`${tag} the camera was never the scene's`);
  if (!away.held) problems.push(`${tag} the hero was free during the scene`);
  // (the lab holds every run's countdown at infinity, so the hold is read as the flag `updateRun` obeys)
  if (!INTRO_HOLD.on) problems.push(`${tag} the run's countdown was not held during the scene`);
  if (blown > BLOWN) problems.push(`${tag} a frame was ${(blown * 100).toFixed(1)}% blown out (limit ${BLOWN * 100}%)`);
  if (flashAt > FLASH_STEP) problems.push(`${tag} the frame's brightness moved ${(flashAt * 100).toFixed(0)}% of white within ${FLASH_SPAN} s`);
  lines.push(`${biome}: ${means.length} frames read, brightest ${(Math.max(...means) * 100).toFixed(1)}%, most blown out ${(blown * 100).toFixed(2)}%, largest brightness step ${(flashAt * 100).toFixed(1)}% in ${FLASH_SPAN} s`);

  // --- it ends by itself, with everything given back ---
  await lab.until(() => !introPlaying(), 400, `${tag} the scene never ended`);
  await lab.step(BACK_FRAMES);
  givenBack(`${tag} after it played out`, problems);
  if (!(INTRO_LOG.last.endsWith('played'))) problems.push(`${tag} it ended as "${INTRO_LOG.last}", not played out`);
  if (INTRO_HOLD.on) problems.push(`${tag} the countdown is still held after the scene`);

  // --- once: the second run has none, whoever the hero ---
  await begin(lab, biome);
  if (introPlaying() || INTRO_LOG.began !== began + 1) problems.push(`${tag} the scene played on the second run`);
  lines.push(`${biome}: second run, no scene (${introSeen(biome) ? 'kept as seen' : 'NOT kept'})`);

  // --- skip by a held E ---
  forgetIntros();
  if (canary) INTRO_KEYS.deaf = true;
  await begin(lab, biome);
  if (!introPlaying()) { problems.push(`${tag} the scene did not play for the skip`); return; }
  await lab.step(120);
  const held = await heldE(lab);
  const skipped = !introPlaying() && INTRO_LOG.last.endsWith('skipped');
  if (!skipped) problems.push(`${tag} a held E did not skip the scene (held ${held.toFixed(2)} s)${canary ? ' [canary: expected]' : ''}`);
  else if (held > SKIP_LATE) problems.push(`${tag} the skip took ${held.toFixed(2)} s of E (limit ${SKIP_LATE.toFixed(2)})`);
  lines.push(`${biome}: skipped by E held ${held.toFixed(2)} s: ${skipped}`);
  INTRO_KEYS.deaf = false;
  // (a scene no E could end, ended here, so the next set-up isn't under it)
  if (!skipped) endIntro('left');
  if (skipped) {
    if (INTRO_HOLD.on) problems.push(`${tag} the countdown is still held after the skip`);
    moments.push(await lab.screen(`${biome} before, as main has it (no scene)`));
    await lab.step(BACK_FRAMES);
    givenBack(`${tag} after the skip`, problems);
  }
  INTRO_LAB.on = false;
}

/** E held until the scene ends (at most `INTRO.skipHold` plus slack), the seconds held. */
async function heldE(lab: Lab): Promise<number> {
  let frames = 0;
  while (introPlaying() && frames < (SKIP_LATE + 1) * FPS) {
    await lab.step(1, () => ({ keys: ['e'] }));
    frames++;
  }
  return frames / FPS;
}

/** The hero, the panels and the views as they are once a scene is over. */
function givenBack(when: string, problems: string[]): void {
  if (!G.player.obj.visible) problems.push(`${when}: the hero is still out of sight`);
  if (G.player.seized) problems.push(`${when}: the hero is still seized`);
  if (!hudShown()) problems.push(`${when}: the HUD is still away`);
  if (cameraStaged()) problems.push(`${when}: the camera is still the scene's`);
  // (made once and kept, drawn by the engine while it's `.on`: `ui/biomeIntroSheet.ts`)
  if (document.querySelector('#biome-intro.on')) problems.push(`${when}: the title or the skip prompt is still shown`);
}

/** The scenes of both battlegrounds checked. */
export async function biomeIntro(lab: Lab, canary: boolean): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  lab.drawing = true;
  for (const biome of ['crypt', 'forest'] as const) await oneBiome(lab, biome, canary, lines, problems, moments);
  // (the canary's E is unheard: the skip check must have said so, which is what it's for)
  if (canary) {
    const missed = problems.filter((p) => p.includes('[canary: expected]'));
    const rest = problems.filter((p) => !p.includes('[canary: expected]'));
    problems.length = 0;
    if (missed.length < 2) problems.push('the canary (E unheard) went unseen by the skip check');
    else lines.push(`the canary was caught in both biomes (${missed.length} skip problems)`);
    problems.push(...rest);
  }
  return { text: lines.join('\n'), problems, moments };
}
