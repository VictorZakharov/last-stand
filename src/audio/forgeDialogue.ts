// A listener hears the same line that just appeared over the speaker. Don't
// queue the intervening lines on a late join, or send text to a network voice.
export class ForgeDialogue {
  private current?: { engine: SpeechSynthesis; line: SpeechSynthesisUtterance; remaining: number };

  constructor() {
    if (typeof window === 'undefined') return;
    try { window.speechSynthesis?.getVoices(); } catch { /* restricted webview */ }
  }

  get active(): boolean { return !!this.current; }

  stop(): void {
    const active = this.current;
    if (!active) return;
    this.current = undefined;
    try { active.engine.cancel(); } catch { /* device removed */ }
  }

  step(dt: number, audible: boolean): void {
    if (this.current && (!audible || (this.current.remaining -= dt) <= 0)) this.stop();
  }

  say(who: 'odo' | 'smith', words: string, seconds: number, gain: number): void {
    this.stop();
    if (!(gain > 0) || typeof window === 'undefined' || document.hidden ||
      typeof SpeechSynthesisUtterance === 'undefined') return;
    try {
      const engine = window.speechSynthesis;
      const local = engine?.getVoices().filter(v => v.localService && /^en(?:[-_]|$)/i.test(v.lang));
      if (!local?.length || engine.speaking || engine.pending) return;
      const named = local.filter(v => /david|mark|george|daniel|alex\b|fred\b|james|aaron|guy\b|ryan|oliver|richard/i.test(v.name));
      const cast = named.length ? named : local;
      const line = new SpeechSynthesisUtterance(words);
      line.voice = cast[who === 'smith' && cast.length > 1 ? 1 : 0];
      line.lang = line.voice.lang;
      line.pitch = who === 'odo' ? 1.04 : .9;
      line.rate = Math.min(1.22, Math.max(who === 'odo' ? 1.04 : .96, words.split(/\s+/).length / (seconds * 2.8)));
      line.volume = Math.min(1, .86 * gain);
      line.onend = line.onerror = () => {
        if (this.current?.line === line) this.current = undefined;
      };
      this.current = { engine, line, remaining: seconds + .18 };
      engine.speak(line);
    } catch { this.stop(); }
  }
}

export const forgeDialogue = new ForgeDialogue();
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) forgeDialogue.stop(); });
}
