// The village tour's captions and Skip button (game/tour.ts plays it): the sentence being said, in step with the
// voice, the title card at the close, and a button that skips the tour (as Esc, Space and Enter do). A press on the
// layer is its own, never the village's beneath it.
import { onTourFrame, captionAt, playTourVoice, tourNeedsPlay, tourPlaying, skipTour, tourOn, tourTime } from '../../../game/tour';
import { sfx } from '../../../core/audio';
import { screen } from '../../screenKit';
import { TOUR, TOUR_LENGTH } from '../../../data/tour';
import { svgArt } from '../../kit/svgArt';
import { logoWindOff, titleWind } from '../../logoWind';
import { drawTour, titleBox } from './tourSheet';

let box: HTMLElement | null = null;
let caption: HTMLElement | null = null;
let title: HTMLElement | null = null;
let wind: ReturnType<typeof titleWind> | undefined;
let play: HTMLButtonElement | null = null;
let shown = false;

screen({
  init() {
    box = document.getElementById('tour');
    if (!box) return;
    caption = box.querySelector('.tour-caption');
    title = box.querySelector('.tour-title');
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
    if (!on) {
      caption.textContent = '';
      title.style.opacity = '0';
      title.style.removeProperty('--remaining');
      wind?.dispose();
      wind = undefined;
    }
  }
  if (!on) return;
  play?.classList.toggle('hidden', !tourNeedsPlay());
  const now = tourPlaying() ? captionAt(tourTime()) : { text: '', title: 0 };
  caption.classList.toggle('hidden', !now.text);
  if (caption.textContent !== now.text) caption.textContent = now.text;
  // Prepare under the intact title, well before the final word. No separate animation clock to outlive Skip.
  if (now.title && wind === undefined) {
    if (logoWindOff() || matchMedia('(prefers-reduced-motion: reduce)').matches) wind = null;
    else {
      const { image } = svgArt(title.querySelector('svg')!);
      if (image) wind = titleWind(image, titleBox());
    }
  }
  const progress = (tourTime() - TOUR_LENGTH - TOUR.windAfter) / (TOUR.endHold - TOUR.windAfter);
  const remaining = wind ? wind.frame(progress, titleBox()) : 1;
  title.style.setProperty('--remaining', String(remaining));
  // With reduced motion the lettering simply dims in place.
  const opacity = wind ? Number(remaining > 0) : 1 - Math.min(1, Math.max(0, progress * 3));
  title.style.opacity = String(now.title * opacity);
}
