// The Marshal's Medallion. The conversation ends on acceptance. The hero and the scholar resume
// only once the reward card is put away. No other copy of the artifact is visible in the library.
import type { Scholar } from '../../../entities/models/scholar';
import { Vec3 } from '../../../engine/api/index.ts';
import { wordsOf } from '../../../data/moods';
import { G } from '../../../state';
import { holdToSkip } from '../../holdToSkip';
import { stageCamera } from '../../../core/renderer';
import { ledgerScore } from '../../../core/ledgerScore';
import { flashFree, release, type LightSlot } from '../../../fx/lights';
import { hollisSpeech } from '../../../audio/hollisSpeech';
import { hollisLines, takeItAt } from '../../../core/hollisVoice';
import { challengeRewardDone, challengeRewardReady, challengesCleared, claimChallengeReward } from '../../../game/challengeReward';
import { scholarTalk } from '../../../world/houses/library';
import { hollisVault } from '../../../world/roomLives/library';
import { chuckleShot, ease } from '../../../world/hollisVault';
import { glowMedallion, heldMedallionAt, refreshMedallion } from '../../../world/trophies/medallion';
import { visitedHome } from '../../../game/home';
import { screen } from '../../screenKit';
import { dialog } from '../../dialogs';
import { artifactOpen, openArtifact } from './artifact';

export const FILM_SECONDS = 26;

/** The score and the shared mesh follow the same first clear, then clockwise round the rim. */
export const lightsAt = (t: number, count: number) => Math.min(count, Math.max(0, 1 + Math.floor((t - 14.65) / 0.42)));
const lines = hollisLines.map(({ spoken, delay, text }) => ({ at: spoken + delay - 0.1, text: wordsOf(text) }));
const now = () => performance.now() / 1000;
const caption = () => document.getElementById('hollis-scene')!;
let scene: {
  time: () => number; freeze: () => void; restore: () => void; score: ReturnType<typeof ledgerScore>;
  speech: ReturnType<Scholar['beginSpeech']>;
  card: boolean; skip: ReturnType<typeof holdToSkip>; last: number; idle: boolean; shown: boolean; light: LightSlot | null;
  claim: () => boolean;
  reduced: boolean; line: number; count: number; crest: Element | null;
} | null = null;

export const handOverOn = (): boolean => !!scene;

/** The first four cuts are composed in the desk's frame. For the last two the hands set the mark. */
function picture(t: number, still: boolean): void {
  const at = hollisVault!.point;
  const wide = Math.max(1, 0.96 / G.camera.aspect);
  function shot(pos: Vec3, look: Vec3, fov: number) {
    stageCamera({ pos, look, fov: Math.min(85, fov * wide) }, true);
  }
  const move = (from: number, duration: number) => still ? 0.5 : ease(t, from, duration);
  if (t < 2.3) {
    shot(at(0.28 - move(0, 2.3) * 0.1, 1.44, 1.28), at(0, 1.24, 0), 31);
  } else if (chuckleShot(t)) {
    shot(at(0.16, 1.38, 1.18), at(0, 1.245, 0.06), 29);
  } else if (t < 7.4) {
    const k = move(2.3, 5.1);
    // Leave room for the hand on the pull as it rises toward the lens.
    const lift = still ? 0.65 : ease(t, 4.7, 0.95) - ease(t, 5.8, 1.25);
    shot(at(-0.058 + k * 0.11, 1.55 - k * 0.09 + 0.085 * lift, 0.76),
      at(0, 0.86, 0.579 - 0.059 * lift), 37);
  } else if (t < 11.4) {
    const k = move(8.8, 2.6);
    shot(at(0.43 - k * 0.17, 1.34, 1.09 + k * 0.29), at(0, 0.928 + k * 0.19, 0.518 - k * 0.185), 36);
  } else {
    const look = heldMedallionAt(new Vec3());
    if (!look) return;
    const front = at(0, 0, 1).sub(at(0, 0, 0)).normalize();
    const k = still ? Number(t >= 13) : ease(t, 11.4, 2.5);
    const leave = still ? Number(t >= takeItAt - 0.47) : ease(t, takeItAt - 1.93, 1.83);
    // Settle over the desk before the offer. Following the moving palms here
    // would pull the camera back by exactly the distance he reaches forward.
    if (leave > 0) look.lerp(at(0, 1.14, 0.50), leave);
    const side = new Vec3(-front.z, 0, front.x);
    // Arc round the rim at a constant radius while the stones wake. Blend into
    // the same side of the pullback so the lens never doubles back on the offer.
    const turn = (move(13.55, 6.1) - 0.5) * 0.6;
    const orbit = k * (1 - leave);
    const pos = look.clone().addScaledVector(front, 0.815 - 0.695 * k + 0.76 * leave
      + 0.098 * (Math.cos(turn) - 1) * orbit)
      .addScaledVector(side, -0.26 * (1 - k) + 0.098 * Math.sin(turn) * orbit + 0.29 * leave);
    pos.y += 0.186 + 0.284 * k - 0.09 * leave;
    // Centre the tray before the lens gets close, keeping the pearl clear of the caption.
    look.addScaledVector(front, 0.022 - 0.255 * (1 - k) ** 2 - 0.226 * leave);
    // Leave room below the extended fingers for the speaker's name and subtitle.
    look.addScaledVector(side, -0.03 * leave);
    look.y -= 0.025 * leave + 0.036 * (1 - k);
    shot(pos, look, 36 - 5 * k + 5 * leave);
  }
}

export function startHandOver(): void {
  if (challengeRewardReady()) playHandOver(challengesCleared().length, claimChallengeReward);
}

/** Only a successful claim opens the artifact card. A replay has no reward to claim. */
export function playHandOver(count: number, claim: () => boolean): void {
  if (scene) return;
  const scholar = G.arena.room === 'library' && G.arena.rooms?.library?.folk?.();
  if (!scholar || !hollisVault || !G.player) {
    if (claim()) openArtifact('medallion');
    return;
  }
  const speech = scholar.beginSpeech();
  const start = now(), time = () => stopped ?? now() - start;
  let stopped: number | undefined;
  const crest = document.querySelector('.menu-crest:not(.hidden)');
  scene = {
    speech, time, restore: hollisVault.begin(scholar, time, G.camera.position), freeze: () => { stopped = time(); }, score: ledgerScore(),
    card: false, skip: holdToSkip(), last: 0, idle: G.player.idle, shown: G.player.obj.visible,
    light: flashFree({ color: 0xffe3b8, intensity: 0.35, distance: 1.65, hold: Infinity,
      pos: hollisVault.point(-0.32, 1.51, 0.86) }),
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    line: -1, count, claim, crest,
  };
  crest?.classList.add('hidden');
  G.player.show(false);
  G.player.idle = true;
  scholarTalk.talking = true;
  caption().classList.remove('hidden');
  frame();
}

function finishFilm(): void {
  caption().classList.add('hidden');
  scene?.skip.close();
  scene?.speech.stop();
  scene?.score.stop();
}

function end(): void {
  if (!scene) return;
  if (!scene.card) finishFilm();
  scene.restore();
  stageCamera(null, true);
  scene.crest?.classList.remove('hidden');
  G.player.show(scene.shown);
  scholarTalk.talking = false;
  glowMedallion(0);
  release(scene.light);
  G.player.idle = scene.idle;
  scene = null;
}

function frame(): void {
  if (!scene) {
    const owner = visitedHome();
    refreshMedallion(owner?.medallion ?? challengeRewardDone(), owner?.charge ?? challengesCleared().length);
    return;
  }
  if (G.arena.room !== 'library' || G.mode !== 'menu') {
    if (!scene.card) scene.claim();
    end();
    return;
  }
  G.player.idle = true;
  if (scene.card) {
    if (!artifactOpen()) end();
    return;
  }
  const t = scene.time();
  const dt = Math.min(0.1, t - scene.last);
  scene.last = t;
  if (t >= FILM_SECONDS || scene.skip.update(dt)) {
    finishFilm();
    scene.freeze();
    scene.card = true;
    if (scene.claim()) {
      refreshMedallion(true, scene.count);
      openArtifact('medallion');
    } else end();
    return;
  }
  let line = 0;
  while (line + 1 < lines.length && lines[line + 1].at <= t) line++;
  if (line !== scene.line) {
    scene.line = line;
    caption().querySelector('[aria-live]')!.textContent = lines[line].text;
    scholarTalk.lines++;
  }
  const lit = lightsAt(t, scene.count);
  refreshMedallion(false, lit);
  glowMedallion(ease(t, 11.1, 1.8) + 2 * ease(t, 14.2, 1.2));
  scene.speech.pose(...hollisSpeech(t));
  scene.score.play(t, lit);
  picture(t, scene.reduced);
}

screen({ init() {}, frame });
dialog({
  open: () => !!scene && !scene.card,
});
