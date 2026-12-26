// `lab ui`'s `loading` state (`../uiKit.ts` `Steps`): the loading screen, put back over the lobby as the page served
// it (the boot removes it once the lobby shows), its bar part way and a tip shown, and its GitHub link checked.
import { caught } from '../uiKit';
import type { Lab, Pictured } from '../lab';
import type { Found, Steps } from '../uiKit';
import { GITHUB_CANARY, githubFits } from '../uiGithub';
import { waitForCrest } from '../uiCrest';

/** how far along its bar is pictured */
const LOADING_SHARE = '0.4';
const GAP_CANARY = { name: 'progress over the sword', what: 'the sword gap removed from the staff' };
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

export async function openLoading(): Promise<void> {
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

export function closeLoading(): void {
  shown?.remove();
  document.body.classList.add('loaded');
  shown = null;
}

// Positions in the 1088 px strip. Both moving edges must reach their respective tips
// at the very same progress, while the sword is outside both painted clips.
function checkStaff(track: HTMLElement, found: Found): void {
  const bar = track.getBoundingClientRect();
  const sides = track.querySelectorAll<HTMLElement>('.ld-side');
  const size = `${innerWidth}x${innerHeight}`;
  if (sides.length !== 2 || !bar.width || bar.left < 0 || bar.right > innerWidth) {
    found.problems.push(`${size}: missing or clipped staff`);
    return;
  }
  const sword = document.elementsFromPoint(bar.left + bar.width * (835 - 295) / 1088, bar.top + bar.height / 2);
  if (sword.some(element => element.matches('.ld-side'))) found.problems.push(`${size}: ${GAP_CANARY.name}`);
  const crystal = shown!.querySelector<HTMLCanvasElement>('.ld-crystal')!;
  const stone = crystal.getBoundingClientRect();
  if (Math.abs(stone.left - bar.right) > 1 || stone.right > innerWidth || getComputedStyle(crystal).opacity !== '0') {
    found.problems.push(`${size}: crystal misplaced or already lit`);
  }
  for (const share of [.4, 523 / 1054, .53, 1]) {
    track.style.setProperty('--p', String(share));
    for (const [index, side] of sides.entries()) {
      const expected = bar.left + (share * 1054 + index * 34) / 1088 * bar.width;
      const edge = side.querySelector('.ld-window')!.getBoundingClientRect().right;
      const glow = side.querySelector('.ld-fill')!.getBoundingClientRect().right;
      const art = side.querySelector('canvas')!.getBoundingClientRect();
      if (Math.abs(edge - expected) > 1 || Math.abs(glow - expected) > 1
        || Math.abs(art.left - bar.left) > 1 || Math.abs(art.width - bar.width) > 1) {
        found.problems.push(`${size}: staff side ${index} lost its place at ${share}`);
      }
    }
  }
  shown!.classList.add('charged');
  if (getComputedStyle(crystal).opacity !== '1') found.problems.push(`${size}: crystal stayed dark at completion`);
  shown!.classList.remove('charged');
  track.style.setProperty('--p', LOADING_SHARE);
}

async function loadingShown(canary: boolean, lab: Lab): Promise<Found> {
  if (!shown) return { lines: ['  no loading screen in this tree'], problems: [] };
  const found = await githubFits('loading', canary, lab);
  const track = shown.querySelector<HTMLElement>('.ld-bar')!;
  if (!track.querySelector('.ld-window canvas')) return found;
  for (const layer of track.querySelectorAll<HTMLElement>('.ld-window, canvas, .ld-fill')) {
    layer.style.transition = 'none';
  }
  if (canary) {
    track.style.setProperty('--gap', '0%');
    checkStaff(track, found);
    track.style.removeProperty('--gap');
    return found;
  }
  if (!shown.classList.contains('painted')) found.problems.push('The loading art did not decode');
  const original = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  try {
    for (const [width, height] of layouts) {
      await lab.showOn({ width, height, ratio: 1 });
      await lab.step(2);
      checkStaff(track, found);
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
  found.lines.push(`  Staff handoff, crystal, labels and link checked at ${layouts.length} sizes`);
  return found;
}

const STATE: Steps = {
  order: 15,
  async open(lab) {
    await waitForCrest(lab);
    await openLoading();
  },
  close: closeLoading,
  check: loadingShown,
  pictures: async () => pictures,
  canary: caught(GITHUB_CANARY, GAP_CANARY),
};
export default STATE;
