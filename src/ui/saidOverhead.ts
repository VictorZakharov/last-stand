// A villager's few words over his head out of doors (Odo and the smith over a load of swords: game/swordPickup.ts), in the
// overlay's own lettering, up as long as he says them, then faded: no panel, nothing to press.
import { anchorLabel, textArt } from './floaters';
import { OUTLINE } from './overlay/paint';
import { ORDER, type Label } from './overlay/layer';

const LOOK = { face: 'display', size: 15, weight: 700, spacing: 0.3, color: '#f6ead0', shadows: OUTLINE } as const;
const FADE = 0.3;

export class SaidOverhead {
  private label: Label | null = null;
  private left = 0;

  /** `at`: where the words stand (the world), or null while he can't be seen. */
  constructor(private readonly at: () => { x: number; y: number; z: number } | null) {}

  say(line: string, secs: number): void {
    this.label ??= anchorLabel(ORDER.tag, () => (this.left > 0 ? this.at() : null), 'fade', true);
    this.label.show(textArt(line, LOOK));
    this.left = secs;
  }

  /** A frame gone by. */
  step(dt: number): void {
    if (this.left <= 0) return;
    this.left = Math.max(0, this.left - dt);
    if (this.label) this.label.alpha = Math.min(1, this.left / FADE);
  }

  hush(): void { this.left = 0; }
}
