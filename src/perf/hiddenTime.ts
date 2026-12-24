// When the page was out of sight (another tab, a window put away or covered), heard as it happens: a hidden page gets
// no frames, so asked at each frame alone (`document.hidden`) it was never seen hidden. The first frame back then held
// the whole time away as one long frame, a second away read as a freeze, and the player was asked to send a report of
// it, or it was sent (#535, trace ZB0X-HZBS). Of the page it's given, so a test plays one of its own.

/** What it needs of the document. */
export interface HidablePage {
  readonly hidden: boolean;
  addEventListener(type: 'visibilitychange', fn: () => void): void;
}

export interface HiddenTime {
  /** Whether the page was hidden at any moment since the last call: asked once a frame. */
  sinceLastFrame(): boolean;
  /** How long it has been hidden in all, up to now (ms): taken before and after a wait, what of it nobody saw. */
  total(): number;
}

export function watchHidden(page: HidablePage, clock: () => number = () => performance.now()): HiddenTime {
  let was = page.hidden, since = clock(), before = 0;
  let hidden = was;
  page.addEventListener('visibilitychange', () => {
    if (page.hidden === hidden) return;
    hidden = page.hidden;
    if (hidden) { was = true; since = clock(); } else before += clock() - since;
  });
  return {
    sinceLastFrame() {
      const seen = was || page.hidden;
      was = page.hidden;
      return seen;
    },
    total: () => before + (hidden ? clock() - since : 0),
  };
}
