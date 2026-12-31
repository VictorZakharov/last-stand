// Ease the banner layers toward the mouse while it is over the artwork.
const LEAN_MS = 110;

/** Move the layers on fine pointers only, returning them to rest on leave or reduced motion. */
export function installParallax(hero: HTMLElement, company: HTMLElement): void {
  const enabled = matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  let x = 0, y = 0, frame = 0, last = 0;
  let overHero = false, leaned = '', leanX = 0, leanY = 0;

  // The paintings lean after the mouse, eased here rather than by a CSS transition: that would start again on every
  // painting for each move. Read before anything's written, once a frame, so no move lays the page out.
  // Returns whether they still move.
  function lean(ms: number): boolean {
    let toX = 0, toY = 0;
    if (overHero) {
      const rect = hero.getBoundingClientRect();
      toX = (x / rect.width - .5) * 32;
      toY = ((y - rect.top) / rect.height - .5) * 22;
    }
    const left = Math.exp(-ms / LEAN_MS);
    leanX = toX + (leanX - toX) * left;
    leanY = toY + (leanY - toY) * left;
    const arrived = Math.abs(leanX - toX) + Math.abs(leanY - toY) < .02;
    if (arrived) [leanX, leanY] = [toX, toY];
    const lean = leanX || leanY ? `--dx:${leanX.toFixed(2)}px;--dy:${leanY.toFixed(2)}px` : '';
    if (lean !== leaned) {
      if (lean) company.setAttribute('style', lean);
      else company.removeAttribute('style');
      leaned = lean;
    }
    return !arrived;
  }

  function draw(now: number): void {
    const ms = Math.min(34, Math.max(4, now - last));
    last = now;
    frame = lean(ms) ? requestAnimationFrame(draw) : 0;
  }

  function wakeUp(): void {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
  function reset(): void {
    overHero = false;
    wakeUp();
  }
  hero.addEventListener('pointermove', event => {
    if (!enabled.matches || event.pointerType !== 'mouse') return;
    x = event.clientX;
    y = event.clientY;
    overHero = true;
    wakeUp();
  });
  hero.addEventListener('pointerleave', reset);
  enabled.addEventListener('change', reset);
  document.addEventListener('visibilitychange', reset);
  window.addEventListener('blur', reset);
  window.addEventListener('resize', reset);
}
