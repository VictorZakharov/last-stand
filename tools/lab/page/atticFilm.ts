// `lab attic --film`: a part of Odo's quest filmed as it's played, with what is heard under it. Whatever the part does
// with the lab's frames is filmed: every `EVERY`th frame it steps is pictured by the browser (the captions and signs
// with it) and handed to the node side, which writes it at once, as thousands held in the page would not fit. The
// quest's own sounds are noted at the frame each was made at and played again, with the music each frame asked for,
// into one offline mix the film's length: the lab's clock runs slower than sound does.
import { MUSIC_LEVEL, WHOLE_TRACKS } from '../../../src/core/music';
import { playInto } from '../../../src/core/audio';
import { atticSounds } from '../../../src/core/sounds/shutters';
import { hornSounds } from '../../../src/core/sounds/hornCall';
import { TRACKS, type TrackId } from '../../../src/data/music';
import { hornMusic } from '../../../src/game/hornScene';
import type { Lab, Pictured, Report } from './lab';
import { base64Of } from './sound';
import { wavBytes } from './soundMeasure';

declare global {
  interface Window { __labAtticFrame?: () => Promise<void> }
}

/** the film's frames a second, the game's frames to one of them, and the mix's rate */
const FPS = 30, EVERY = 60 / FPS, RATE = 48_000;
/** the village's own tune, under what the scene has none of its own for */
const VILLAGE: TrackId = 'quiet-beginnings';

/** A sound made at `at` (s into the film), and a stretch of a track heard from `from` to `to`. */
interface Cue { at: number; play: () => void }
interface Stretch { track: TrackId | null; from: number; to: number; fadeIn: number; fadeOut: number }

/** `sounds`' every call noted as made now, as well as made; the function gives them back. */
function noted(sounds: Record<string, (...args: never[]) => unknown>, cues: Cue[], now: () => number): () => void {
  const own = { ...sounds };
  for (const [name, play] of Object.entries(own)) {
    sounds[name] = (...args: never[]) => {
      cues.push({ at: now(), play: () => { play(...args); } });
      return play(...args);
    };
  }
  return () => { Object.assign(sounds, own); };
}

/** The sounds and the music of a film `seconds` long, as a WAV in base64. */
async function mixed(cues: Cue[], stretches: Stretch[], seconds: number): Promise<string> {
  const c = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE), left = new Map<TrackId, number>();
  for (const { track, from, to, fadeIn, fadeOut } of stretches) {
    if (!track) continue;
    const bytes = await (await fetch(WHOLE_TRACKS[track])).arrayBuffer();
    const source = c.createBufferSource(), level = c.createGain(), most = MUSIC_LEVEL * (TRACKS[track].gain ?? 1);
    source.buffer = await c.decodeAudioData(bytes);
    level.gain.setValueAtTime(0, from);
    level.gain.linearRampToValueAtTime(most, from + fadeIn);
    level.gain.setValueAtTime(most, Math.max(from + fadeIn, to));
    level.gain.linearRampToValueAtTime(0, Math.max(from + fadeIn, to) + fadeOut);
    source.connect(level).connect(c.destination);
    // (heard on from where it was left, as the game does)
    source.start(from, left.get(track) ?? 0);
    left.set(track, (left.get(track) ?? 0) + to - from);
  }
  const restore = playInto(c);
  try {
    // (a context can be stopped once at a moment: the cues of one frame are played together)
    const at = new Map<number, Cue[]>();
    for (const cue of cues) {
      const when = Math.round(cue.at * RATE / 128) * 128 / RATE;
      at.set(when, [...at.get(when) ?? [], cue]);
    }
    for (const [when, together] of at) {
      if (when >= seconds) continue;
      void c.suspend(when).then(() => {
        for (const cue of together) cue.play();
        return c.resume();
      });
    }
    const heard = await c.startRendering();
    return base64Of(wavBytes([heard.getChannelData(0), heard.getChannelData(1)], RATE));
  } finally {
    restore();
  }
}

/** What a filmed part gives the node side: its report, its sound and its frames a second. */
export interface Filmed extends Report { wav: string; fps: number }

/** `part` played and filmed, its own pictures left out. */
export async function filmed(lab: Lab, part: () => Promise<Report>): Promise<Filmed> {
  const capture = window.__labAtticFrame, screenshot = window.__labScreenshot;
  if (!capture) throw new Error('lab: attic: this page has nowhere to send a film');
  let frame = 0;
  const cues: Cue[] = [], stretches: Stretch[] = [], now = (): number => frame / 60;
  const back = [noted(atticSounds, cues, now), noted(hornSounds, cues, now)];
  const step = lab.step.bind(lab), picture = lab.screenNow.bind(lab);
  const none: Pictured = { label: '', tiles: [], notes: [] };
  window.__labScreenshot = async () => {
    await capture();
    return '';
  };
  lab.step = async (count, input, measure) => {
    const rows = [];
    for (let f = 0; f < count; f++) {
      rows.push(...await step(1, input && (() => input(f)), measure && (() => measure(f))));
      const wanted = hornMusic(), track = wanted ? wanted.track : VILLAGE, last = stretches.at(-1);
      if (last && last.track === track) last.to = now();
      else {
        if (last) last.fadeOut = wanted?.fade.out ?? 1.5;
        stretches.push({ track, from: now(), to: now(), fadeIn: wanted?.fade.in ?? 1.5, fadeOut: 1.5 });
      }
      if (frame++ % EVERY === 0) await picture('film');
    }
    return rows;
  };
  lab.screen = lab.screenNow = async () => none;
  let report: Report;
  try {
    report = await part();
  } finally {
    // (its own methods again, the class's)
    for (const own of ['step', 'screen', 'screenNow'] as const) delete (lab as Partial<Lab>)[own];
    window.__labScreenshot = screenshot;
    for (const restore of back) restore();
  }
  const wav = await mixed(cues, stretches, frame / 60);
  const tracks = stretches.map((s) => `${s.track ?? 'silence'} ${s.from.toFixed(1)}`).join(', ');
  const text = `${report.text}\nfilmed: ${(frame / 60).toFixed(1)} s, ${cues.length} sounds; the music: ${tracks}`;
  return { text, problems: report.problems, moments: [], wav, fps: FPS };
}
