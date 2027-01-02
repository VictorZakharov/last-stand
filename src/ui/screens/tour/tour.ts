// The tour's caption and title follow the camera. game/tour.ts owns the hold prompt.
import { onTourFrame, captionAt, playTourVoice, tourNeedsPlay, tourPlaying, tourOn, tourTime } from '../../../game/tour';
import { screen } from '../../screenKit';
import { TOUR, TOUR_LENGTH } from '../../../data/tour';
import { svgArt } from '../../kit/svgArt';
import { logoWindOff, titleWind } from '../../logoWind';
import { drawTour, titleBox } from './tourSheet';
import { CampfireInset } from './campfireInset';

let box: HTMLElement | null = null;
let caption: HTMLElement | null = null;
let title: HTMLElement | null = null;
let wind: ReturnType<typeof titleWind> | undefined;
let play: HTMLButtonElement | null = null;
let shown = false;
/** the closing title's opacity before its turn: drawn, and nothing of it seen */
const UNSEEN = 0.002;
let party: CampfireInset | undefined;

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
    onTourFrame(update, () => wind !== undefined);
    box.addEventListener('pointerdown', (e) => e.stopPropagation());
  },
});

function update(manual: boolean): void {
  if (!box || !caption || !title) return;
  const on = tourOn();
  if (on !== shown) {
    shown = on;
    box.classList.toggle('hidden', !on);
    if (!on) {
      party?.dispose();
      party = undefined;
      caption.textContent = '';
      title.style.opacity = '0';
      title.style.removeProperty('--remaining');
      wind?.dispose();
      wind = undefined;
    }
  }
  if (!on) return;
  party ??= new CampfireInset(manual);
  party.update(tourTime(), tourPlaying());
  play?.classList.toggle('hidden', !tourNeedsPlay());
  const now = tourPlaying() ? captionAt(tourTime()) : { text: '', title: 0 };
  caption.classList.toggle('hidden', !now.text);
  if (caption.textContent !== now.text) caption.textContent = now.text;
  // Made from the title's picture over the still first view (its filters take 100 to 280 ms to draw), or where that
  // was missed, under the intact title. No separate animation clock to outlive Skip.
  if ((now.title || !tourPlaying()) && wind === undefined) {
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
  // (drawn unseen from the first view on: the engine's UI draws the lettering's filtered picture as it first shows,
  // which held the closing frame 110 ms)
  title.style.opacity = String(now.title ? now.title * opacity : UNSEEN);
}
