// The owner's recorded sound effects (`src/audio/sfx/`, cut by `npm run music -- sfx`): each is fetched and decoded
// the first time it's wanted, never at the install (scripts/pwa.ts keeps .webm and .mp3 out of the offline precache
// and caches each as it's fetched), so a player who never meets its skill downloads none of it. Until one is in, or
// where it can't be (offline before it was ever fetched, no WebAudio), its sound's procedural stand-in plays.
import { audioContext } from './audio';
import { audioFiles, decode, type AudioFiles } from '../audio/recording';

const urls = import.meta.glob<string>('../audio/sfx/sfx-*.{webm,mp3}',
  { eager: true, query: '?url&no-inline', import: 'default' });

/** The two URLs stay in the bundle. Only want() fetches the audio. */
export class Clip implements AudioFiles {
  readonly url: string;
  readonly fallback: string;
  /** its samples, decoded in the game's context: null till they're in */
  buffer: AudioBuffer | null = null;
  private asked: Promise<void> | null = null;

  constructor(name: string) {
    const files = audioFiles(urls, '../audio/sfx/sfx-' + name);
    this.url = files.url;
    this.fallback = files.fallback;
  }

  /** Fetched and decoded, once (asked again after a failure, as the game asks again). */
  want(): Promise<void> {
    const ctx = audioContext();
    if (!ctx) return Promise.resolve();
    this.asked ??= this.load(ctx);
    return this.asked;
  }

  private async load(ctx: AudioContext): Promise<void> {
    try {
      this.buffer = await decode(ctx, this);
    } catch { /* its stand-in plays */ }
    if (!this.buffer) this.asked = null;
  }
}
