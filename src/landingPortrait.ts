// Keep the still behind the film. On leave, hold the last frame until it has faded away.
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
export function hoverPortrait(card: HTMLElement): () => void {
  const film = card.querySelector('video')!;
  const stop = () => {
    if (!film.paused) film.pause();
    film.classList.remove('playing');
  };
  card.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse' || !motion.matches || document.hidden) return;
    // A quick exit can interrupt play before the first frame, or the codec may be unavailable.
    void film.play().then(() => {
      if (!film.paused) film.classList.add('playing');
    }).catch(() => {});
  });
  card.addEventListener('pointerleave', stop);
  card.addEventListener('pointercancel', stop);
  film.addEventListener('transitionend', () => {
    if (film.paused) film.currentTime = 0;
  });
  film.addEventListener('error', stop);
  motion.addEventListener('change', stop);
  document.addEventListener('visibilitychange', stop);
  // A keyboard or history change can hide a hero without a pointer exit or a fade.
  return () => {
    stop();
    if (film.currentTime) film.currentTime = 0;
  };
}
