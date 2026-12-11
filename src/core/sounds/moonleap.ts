// The ranger's Moonleap's sounds (combat/skills/moonleap.ts): the owner's own recordings (`src/audio/sfx/`, cut by
// `npm run music -- sfx`: the spring, the float's loop, the landing, a moon arrow's loose, the mark and the headshot),
// fetched the first time a hero has the skill (`core/clips.ts`), and until they're in, made of core/audio.ts's voices:
// air, earth and the bow, nothing with a pitch. Every game plays them for its own hero and its partners' as it plays
// the leap's cast; the mark is her own screen's alone, as the mark is.
import launchUrl from '../../audio/sfx/sfx-moonleap-launch.mp3?url&no-inline';
import floatUrl from '../../audio/sfx/sfx-moonleap-float.mp3?url&no-inline';
import landingUrl from '../../audio/sfx/sfx-moonleap-landing.mp3?url&no-inline';
import looseUrl from '../../audio/sfx/sfx-moonleap-loose.mp3?url&no-inline';
import markUrl from '../../audio/sfx/sfx-moonleap-mark.mp3?url&no-inline';
import headshotUrl from '../../audio/sfx/sfx-moonleap-headshot.mp3?url&no-inline';
import { glide, grit, guard, playClip, rumble, sfx, swellAt, throttle, thump, voice, whump, type ClipPlaying } from '../audio';
import { Clip } from '../clips';
import { on } from '../../events';
import { G } from '../../state';

/** the owner's clips, each fetched once a hero has the skill */
export const MOON_CLIPS = {
  launch: new Clip(launchUrl), float: new Clip(floatUrl), landing: new Clip(landingUrl),
  loose: new Clip(looseUrl), mark: new Clip(markUrl), headshot: new Clip(headshotUrl),
};
/** where the float's file loops (s: as `npm run music -- sfxloop` printed it; the file's pad either side) */
const FLOAT_LOOP: [number, number] = [0.5, 4.1];
/** each clip's level: its loudest half second within 1 dB of the game's own sound of its kind, rendered by `lab sound`
 *  (the spring and the landing against Bull Rush's launch and landing, -29.9 and -23.5 dB; the float against the
 *  procedural float's middle, about -50; the loose against a Nockshot's, -40.6; the mark against a bow come to full
 *  draw, -43.8; the headshot against the arrow's hit that played there before, -43.6) */
const GAIN = { launch: 0.447, float: 0.355, landing: 0.9, loose: 0.174, mark: 1.413, headshot: 0.26 };
/** the float's fade in as she leaves the ground and out as she lands (s), a loose's fade under the next (s), and the
 *  share a loose's pitch strays either way (one take, each played a little apart) */
const FLOAT_IN = 0.35, FLOAT_OUT = 0.3, LOOSE_UNDER = 0.08, LOOSE_STRAY = 0.04;
/** the faults `lab moonleap --canary` plants: the headshot played late (s), the float never stopped, the mark every
 *  frame it shows */
export const MOON_CLIP_FAULTS = { late: 0, floatKept: false, markEvery: false };

/** Every clip asked for, once a hero has the skill: bound on a key, or a partner's leap seen. */
export function wantMoonClips(): void {
  for (const clip of Object.values(MOON_CLIPS)) void clip.want();
}
const hasMoonleap = (): boolean => G.players.some((p) => !!p.loadout && Object.values(p.loadout).includes('moonleap'));
on('skillBound', () => { if (hasMoonleap()) wantMoonClips(); });
on('waveStarted', () => { if (hasMoonleap()) wantMoonClips(); });

// ---- the stand-ins, played till the clips are in ----

/** The spring off the ground: the earth pushed away under her. */
function spring(): void {
  const v = voice(0, 0.55);
  whump(v, 0, 0.45, 0.3);
  grit(v, 10, 0.01, 0.25, 500, 2200, 0.05);
  v.start(); v.stopAt(v.t + 0.6);
}

/** The float: the air going by, low and muffled as through water, swelling as she rises and dying as she comes down
 *  over `secs` s. */
function air(secs: number): () => void {
  const v = voice(0, 0.55);
  // (the rush past her: a dark band of noise sliding down as she slows at the top, and up again as she falls)
  const rush = glide(v, 'lowpass', 0.7, [[0, 900], [0.25, 520], [secs * 0.5, 260], [secs * 0.92, 480]]);
  v.loop(rush); rush.connect(swellAt(v, 0.02, 0.5, 0.22, secs * 0.9));
  // (and a softer whistle of wind over it, its band wandering slowly: never a note, as it's wide)
  const wind = glide(v, 'bandpass', 1.2, [[0, 1400], [secs * 0.3, 700], [secs * 0.7, 900], [secs, 1200]]);
  v.loop(wind); wind.connect(swellAt(v, 0.3, secs * 0.45, 0.05, secs * 0.6));
  v.start(); v.stopAt(v.t + secs + 0.4);
  return () => { v.end(FLOAT_OUT); };
}

/** A moon arrow loosed in the slowed air: the string's thrum stretched into a deep pull of breath. */
function breath(): void {
  const v = voice(0, 0.5);
  const pull = glide(v, 'bandpass', 2.2, [[0, 2200], [0.22, 520], [0.45, 300]]);
  v.loop(pull); pull.connect(swellAt(v, 0, 0.04, 0.18, 0.4));
  v.start(); v.stopAt(v.t + 0.55);
}

/** The landing: her weight on the ground, the dust thrown out in a ring and the earth's answer under it. */
function thud(): void {
  const v = voice(0, 0.4);
  thump(v, 0, 1800, 160, 0.6, 0.35);
  grit(v, 22, 0.01, 0.4, 600, 4200, 0.06);
  rumble(v, 0.02, 0.22, 0.6);
  v.start(); v.stopAt(v.t + 1);
}

/** The mark settling on a head: a breath of bright air. */
function glint(): void {
  const v = voice(0, 0.6);
  const shine = glide(v, 'bandpass', 3, [[0, 5200], [0.2, 3000]]);
  v.loop(shine); shine.connect(swellAt(v, 0, 0.03, 0.05, 0.25));
  v.start(); v.stopAt(v.t + 0.35);
}

// ---- the leap's sounds ----

/** the loose still ringing, faded under the next */
let lastLoose: ClipPlaying | null = null;

/** The spring and the float over `secs` s: returns the float's stop, called as she lands or the leap is cut short. */
function rise(secs: number): () => void {
  const { launch, float } = MOON_CLIPS;
  if (launch.buffer) playClip(launch.buffer, { gain: GAIN.launch });
  else spring();
  let stop: () => void;
  if (float.buffer) {
    const loop = playClip(float.buffer, { gain: GAIN.float, loop: FLOAT_LOOP, fadeIn: FLOAT_IN });
    stop = () => { if (!MOON_CLIP_FAULTS.floatKept) loop?.end(FLOAT_OUT); };
  } else stop = air(secs);
  // (stopped once: as she lands, and again as the leap's watch ends)
  let stopped = false;
  return () => { if (!stopped) stop(); stopped = true; };
}

/** A moon arrow loosed (`pull` 0..1: how hard the bow drove it): the recorded loose, its pitch a little apart from the
 *  last, the last faded under it; till it's in, a Nockshot's loose and a breath of slowed air under it. */
function loose(pull: number): void {
  const clip = MOON_CLIPS.loose.buffer;
  if (!clip) {
    sfx.bow(pull);
    breath();
    return;
  }
  lastLoose?.end(LOOSE_UNDER);
  lastLoose = playClip(clip, { gain: GAIN.loose, rate: 1 + (Math.random() * 2 - 1) * LOOSE_STRAY });
}

/** the leap's spring and float, a moon arrow's loose, the landing, the mark on a new head and the headshot */
export const moonleapSounds = {
  rise: guard((secs: number): (() => void) => {
    if (throttle('moonleapRise', 300)) return () => undefined;
    return rise(secs);
  }, 'cue'),
  loose: guard((pull: number) => { if (throttle('moonleapLoose', 60)) return; loose(pull); }),
  land: guard(() => {
    if (throttle('moonleapLand', 300)) return;
    const clip = MOON_CLIPS.landing.buffer;
    if (clip) playClip(clip, { gain: GAIN.landing }); else thud();
  }, 'cue'),
  mark: guard(() => {
    const clip = MOON_CLIPS.mark.buffer;
    if (clip) playClip(clip, { gain: GAIN.mark }); else glint();
  }),
  /** the moon arrow in a head, on the frame its hit is dealt: the clip's impact is its first sample */
  headshot: guard(() => {
    const clip = MOON_CLIPS.headshot.buffer;
    if (clip) playClip(clip, { gain: GAIN.headshot, delay: MOON_CLIP_FAULTS.late }); else sfx.arrowHit(1.2);
  }, 'cue'),
};
