// The village tour's captions and Skip button (game/tour.ts plays it): the sentence being said, in step with the
// voice, the title card at the close, and a button that skips the tour (as Esc, Space and Enter do). A press on the
// layer is its own, never the village's beneath it.
import { onTourFrame, captionAt, playTourVoice, tourNeedsPlay, tourPlaying, skipTour, tourFade, tourOn, tourTime } from '../../../game/tour';
import { sfx } from '../../../core/audio';
import { screen } from '../../screenKit';
import { drawTour } from './tourSheet';

let box: HTMLElement | null = null;
let caption: HTMLElement | null = null;
let title: HTMLElement | null = null;
let fade: HTMLElement | null = null;
let play: HTMLButtonElement | null = null;
let shown = false;

screen({
  init() {
    box = document.getElementById('tour');
    if (!box) return;
    caption = box.querySelector('.tour-caption');
    title = box.querySelector('.tour-title');
    fade = box.querySelector('.tour-fade');
    play = box.querySelector<HTMLButtonElement>('.tour-play');
    play?.addEventListener('click', (e) => {
      e.stopPropagation();
      playTourVoice();
    });
    drawTour();
    onTourFrame(update);
    box.addEventListener('pointerdown', (e) => e.stopPropagation());
    box.querySelector<HTMLButtonElement>('.tour-skip')!.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.click();
      skipTour();
    });
  },
});

function update(): void {
  if (!box || !caption || !title) return;
  const on = tourOn();
  if (on !== shown) {
    shown = on;
    box.classList.toggle('hidden', !on);
    if (!on) { caption.textContent = ''; title.style.opacity = '0'; if (fade) fade.style.opacity = '0'; }
  }
  if (!on) return;
  play?.classList.toggle('hidden', !tourNeedsPlay());
  const now = tourPlaying() ? captionAt(tourTime()) : { text: '', title: 0 };
  caption.classList.toggle('hidden', !now.text);
  if (caption.textContent !== now.text) caption.textContent = now.text;
  title.style.opacity = String(now.title);
  if (fade) fade.style.opacity = String(tourFade());
}
