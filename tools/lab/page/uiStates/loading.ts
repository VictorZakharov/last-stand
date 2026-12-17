// `lab ui`'s `loading` state (`../uiKit.ts` `Steps`): the loading screen, put back over the lobby as the page served
// it (the boot removes it once the lobby shows), its bar part way and a tip shown, and its GitHub link checked.
import { caught } from '../uiKit';
import type { Lab, Pictured } from '../lab';
import type { Found, Steps } from '../uiKit';
import { GITHUB_CANARY, githubFits } from '../uiGithub';

/** how far along its bar is pictured */
const LOADING_SHARE = '0.4';
/** a tip of the longest kind, so the link is checked clear of two lines of it */
const TIP = '<b>TIP</b>Bank after a hard wave: everything you carry is lost if you fall before you leave the arena.';

/** the loading screen put back, or null where this tree's page has none */
let shown: HTMLElement | null = null;
const pictures: Pictured[] = [];
const layouts = [[1024, 700], [1920, 1080], [844, 390], [384, 832], [360, 740], [1180, 820], [820, 1180]];

/** The loading screen as the page was served with it: its markup read again from the page's own address. */
async function servedLoading(): Promise<HTMLElement | null> {
  const page = await fetch(location.href).then((response) => response.text());
  const served = new DOMParser().parseFromString(page, 'text/html').getElementById('loading');
  return served ? document.importNode(served, true) : null;
}

async function openLoading(): Promise<void> {
  pictures.length = 0;
  shown = await servedLoading();
  if (!shown) return;
  shown.querySelector<HTMLElement>('.ld-bar')?.style.setProperty('--p', LOADING_SHARE);
  const tip = shown.querySelector<HTMLElement>('.ld-tip');
  if (tip) {
    tip.innerHTML = TIP;
    tip.classList.add('on');
  }
  document.body.appendChild(shown);
  const paint = (window as Window & { ldSmoke?: (root: HTMLElement) => void | Promise<void> }).ldSmoke;
  await paint?.(shown);
  // (as the boot has it while the screen is up: the turn notice's styles read it, src/ui/loading.ts)
  document.body.classList.remove('loaded');
  document.documentElement.classList.add('fonts-ready');
}

function closeLoading(): void {
  shown?.remove();
  document.body.classList.add('loaded');
  shown = null;
}

async function loadingShown(canary: boolean, lab: Lab): Promise<Found> {
  if (!shown) return { lines: ['  no loading screen in this tree'], problems: [] };
  const found = await githubFits('loading', canary, lab);
  const line = shown.querySelector('.ld-window canvas');
  if (!line || canary) return found;
  if (!shown.classList.contains('painted')) found.problems.push('The loading art did not decode');
  const original = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  try {
    for (const [width, height] of layouts) {
      await lab.showOn({ width, height, ratio: 1 });
      await lab.step(2);
      const bar = shown.querySelector('.ld-bar')!.getBoundingClientRect();
      const windowBox = line.parentElement!.getBoundingClientRect();
      const art = line.getBoundingClientRect();
      const share = (windowBox.right - bar.left) / bar.width;
      if (!bar.width || bar.left < 0 || bar.right > width || Math.abs(share - Number(LOADING_SHARE)) > .01
        || Math.abs(art.left - bar.left) > 1 || Math.abs(art.width - bar.width) > 1) {
        found.problems.push(`${width}x${height}: underline moved or progress at ${share}`);
      }
      const tip = shown.querySelector('.ld-tip')!.getBoundingClientRect();
      const stage = shown.querySelector('.ld-sub')!.getBoundingClientRect();
      if (tip.top < stage.bottom || tip.bottom > height) found.problems.push(`${width}x${height}: tip does not fit`);
      const link = await githubFits('loading', false, lab);
      found.problems.push(...link.problems);
      if (width === 844 || width === 384 || width === 820) pictures.push(await lab.screenNow('loading-' + width));
    }
  } finally {
    await lab.showOn(original);
    await lab.step(2);
  }
  found.lines.push(`  Underline at ${LOADING_SHARE}, labels and link checked at ${layouts.length} sizes`);
  return found;
}

const STATE: Steps = {
  order: 15,
  open: openLoading,
  close: closeLoading,
  check: loadingShown,
  pictures: async () => pictures,
  canary: caught(GITHUB_CANARY),
};
export default STATE;
