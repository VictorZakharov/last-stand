// Whether the page is laid out in the screen's own pixels, as every player's browser lays it out (`lab wind`). Chrome
// at a desktop's 125% lays a page out in 1/64 of a screen pixel and snaps what it draws to whole ones. The lab's
// browser emulating that ratio (`Emulation.setDeviceMetricsOverride` over a browser at 1) has the same pixels, but lays
// out in 1/64 of a CSS px and snaps to whole CSS px: the page's copy of the loading screen's letters, laid on whole
// pixels of the screen, was drawn half a pixel off there, three of its rows wrong, which no player's screen shows.

/** the finest step of a layout, a share of its unit (Blink's `LayoutUnit`), and a hair more, as a length is held down
 *  to a step */
const STEP = 1.01 / 64;

/** Whether an element a step of the screen's pixels in from the left stands there: in CSS px's steps, at a ratio over
 *  1, it's held down to none. */
export function laidInOwnPixels(): boolean {
  const mark = document.createElement('i');
  Object.assign(mark.style, { position: 'fixed', top: '0', left: `${STEP / devicePixelRatio}px` });
  document.body.append(mark);
  const { left } = mark.getBoundingClientRect();
  mark.remove();
  return left > 0;
}
