// Why a page went away under a command. Playwright says only "Execution context was destroyed": a run of seven minutes
// ended so on a lent PC with no error and no word of who had asked for it. The browser tells what the page itself asks
// for (its code's reload, a link) before it goes, and a renderer that dies as it dies; a page gone with neither was
// taken away by the browser.

/** how long the browser's word of a page gone may come after the command's error (ms) */
const HEARD_WITHIN_MS = 1500;

/** What is known of a page gone, in words. */
export function whyGone({ crashed, asked }) {
  if (crashed) return 'its renderer process died';
  if (asked.length > 0) return `the page asked for it (${asked.join(', ')})`;
  return 'nothing in the page asked for it, nor did its renderer say it died: the browser took it away, '
    + 'or the answer was too big to send (some 500 MB of pictures: ask for fewer at once)';
}

/** A page's going away watched from now on, by its DevTools session. */
export class PageGone {
  crashed = false;
  /** each navigation the page asked for since the last `forget`: the browser's reason, and where to */
  asked = [];

  async watch(page, devtools) {
    page.on('crash', () => {
      this.crashed = true;
    });
    devtools.on('Page.frameRequestedNavigation', ({ reason, url }) => {
      this.asked.push(`${reason} to ${url}`);
    });
    await devtools.send('Page.enable');
  }

  /** The navigations asked for up to here (the boot's own) are no reason for one to come. */
  forget() {
    this.asked = [];
  }

  /** Why the page went, once the browser has had time to say. */
  async why() {
    await new Promise((resolve) => setTimeout(resolve, HEARD_WITHIN_MS));
    return whyGone(this);
  }
}
