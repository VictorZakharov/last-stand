// The one "Hold E to skip" every cutscene shows (the biomes' first visit, the Trials', the village tour, any to come):
// the same label, place, key box, fill and hold time, by E on a keyboard and by a finger held down on a touch screen
// ("Hold to skip"). A cutscene calls `holdToSkip` as it begins, `update(dt)` each frame with the game's step and
// `dispose()` as it ends; it never draws a skip label of its own (`npm run lab -- skiplabel` fails any that does).
import { input, isDown } from '../core/input';

/** how long the key or the finger is held to skip (s): the same in every cutscene */
export const SKIP_HOLD = 0.9;

export interface SkipHoldOptions {
  /** called once, as the hold fills */
  onSkip: () => void;
  /** seconds held to skip (default `SKIP_HOLD`: leave it, so every cutscene is alike) */
  holdSeconds?: number;
  /** a harness's: the key and the finger are not heard (the canary of a check) */
  deaf?: () => boolean;
}

export interface SkipHold {
  /** a frame: the hold's progress by the game's step, the label's words for the input in hand */
  update(dt: number): void;
  /** show or hide the label (a cutscene shows it a moment after it begins) */
  show(on: boolean): void;
  /** 0 to 1, how far the hold has filled */
  progress(): number;
  /** the label and the listeners away */
  dispose(): void;
}

/** the label's class: what `lab skiplabel` looks for on a page */
export const SKIP_CLASS = 'skip-hold';

export function holdToSkip(options: SkipHoldOptions): SkipHold {
  const need = options.holdSeconds ?? SKIP_HOLD;
  const el = document.createElement('div');
  el.className = SKIP_CLASS;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<span class="sh-text"></span><i class="sh-fill"></i>';
  const text = el.querySelector('.sh-text') as HTMLElement;
  const fill = el.querySelector('.sh-fill') as HTMLElement;
  document.body.append(el);

  let touching = false, held = 0, fired = false, words = '';
  const down = (e: PointerEvent): void => { if (e.pointerType === 'touch') touching = true; };
  const up = (): void => { touching = false; };
  window.addEventListener('pointerdown', down, true);
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', up, true);

  const say = (): void => {
    const next = input.touchMode ? 'Hold to skip' : 'Hold <kbd>E</kbd> to skip';
    if (next !== words) { words = next; text.innerHTML = next; }
  };
  say();

  return {
    update(dt) {
      say();
      const heard = !options.deaf?.();
      const on = heard && (isDown('e') || touching);
      held = on ? held + dt : Math.max(0, held - dt * 2);
      fill.style.transform = `scaleX(${Math.min(1, held / need)})`;
      if (held >= need && !fired) { fired = true; options.onSkip(); }
    },
    show(on) { el.style.opacity = on ? '1' : '0'; },
    progress: () => Math.min(1, held / need),
    dispose() {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      el.remove();
    },
  };
}
