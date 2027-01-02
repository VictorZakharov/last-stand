// The campfire stays live behind two views of the same party. Both are optional on a slow connection.
import { CLIPS, yardAt } from '../../../data/tour';
import { Panel, layer } from '../../kit/panel';
import { safeInsets } from '../../kit/safeArea';
import { uiScales } from '../../scale';
import battleUrl from './tour-battle.webm?url';
import { paintRoster, rosterArt } from './tourRoster';

const line = CLIPS.find(clip => clip.id === 'campfire')!;
const showParty = line.start + 0.55;
export const battleAt = line.start + line.parts[1].start;
export const battleFps = 30;

/** Read by the lab when it advances the tour one frame at a time. */
export let inset: CampfireInset | undefined;

export class CampfireInset {
  private portraits = rosterArt();
  private battle = document.createElement('video');
  private panel?: Panel;
  private requested = -1;
  frame = -1;

  constructor(private manual: boolean) {
    inset = this;
    const clip = this.battle;
    clip.muted = true;
    clip.playsInline = true;
    clip.preload = 'auto';
    // The worker caches complete responses. A video element alone requests partial byte ranges.
    void fetch(battleUrl).then(async response => {
      if (!response.ok) return;
      const movie = await response.blob();
      if (inset === this) clip.src = URL.createObjectURL(movie);
    }).catch(() => { /* Keep the roster if the clip isn't available offline. */ });
  }

  get rect() { return this.panel?.rect(); }
  get playback() {
    const v = this.battle;
    return { ready: v.readyState, time: v.currentTime, seeking: v.seeking, requested: this.requested,
      width: v.videoWidth, error: v.error?.message };
  }

  update(t: number, playing: boolean): void {
    const clip = this.battle;
    if (t < showParty || t >= yardAt || !playing) {
      if (!clip.paused) clip.pause();
      this.panel?.remove();
      this.panel = undefined;
      this.frame = -1;
      return;
    }
    const elapsed = t - battleAt;
    const want = Math.floor(elapsed * battleFps + 1e-6);
    if (elapsed >= 0 && clip.readyState >= 1) {
      // Real playback follows the voice, including a buffer pause. A manual film has no wall clock.
      if (this.manual && this.requested !== want) {
        this.requested = want;
        clip.currentTime = (want + 0.5) / battleFps;
      } else if (!this.manual) {
        if (!clip.seeking && Math.abs(clip.currentTime - elapsed) > 0.18) clip.currentTime = elapsed;
        if (clip.paused && !clip.ended) void clip.play().catch(() => { this.manual = true; });
      }
    }
    const ready = elapsed >= 0 && clip.readyState >= 2 && !clip.seeking;
    const upright = innerWidth < 1.1 * innerHeight;
    const safe = safeInsets();
    const k = uiScales.ui;
    const w = Math.min(innerWidth * (upright ? 0.84 : 0.425), innerHeight * (upright ? 0.49 : 0.8));
    const h = w / 1.6;
    const top = safe.top + (upright ? 0.059 : 0.145) * innerHeight;
    const left = upright ? (innerWidth - w) / 2 : innerWidth * 0.955 - safe.right - w;
    const opacity = Math.min(1, (t - showParty) / 0.27, (yardAt - t) / 0.22);
    const panel = this.panel ??= new Panel(layer(48), {}, {}, 'ui');
    panel.style({ position: 'absolute', inset: [top / k, 'auto', 'auto', left / k],
      width: w / k, height: h / k, border: 2 });
    panel.look({ border: '#d8ab67', radius: 7, opacity, shadow: { color: 'rgba(0,0,0,.86)', blur: 16 } });
    if (ready) this.frame = Math.floor(clip.currentTime * battleFps);
    else if (elapsed < 0) this.frame = -1;
    else if (this.frame >= 0) return;
    const width = Math.round(w / k), height = Math.round(h / k);
    if (ready) {
      panel.picture('fight-' + this.frame + '-' + width, width, height,
        c => c.drawImage(clip, 0, 0, width, height), 'stream');
    } else {
      const loaded = this.portraits.map(image => image.naturalWidth).join('-');
      panel.picture('roster-' + width + '-' + loaded, width, height,
        c => paintRoster(c, this.portraits, width, height));
    }
  }

  dispose(): void {
    this.panel?.remove();
    this.battle.pause();
    if (this.battle.src) URL.revokeObjectURL(this.battle.src);
    this.battle.removeAttribute('src');
    this.battle.load();
    inset = undefined;
  }
}
