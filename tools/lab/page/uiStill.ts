// Every state of `lab ui`: the screen shown draws nothing afresh for markup written as it was (from play: "bug when
// creating the room, it flickers a few times", "also when restoring the tab, it flickers too", then "lets check all
// other pages for similar issues... we should have guardrails to prevent this issue by design").
// A screen renders by writing its markup again, and the kit made every panel again for new elements, drawn a frame or
// more later: a flicker. The kit now keeps the panels of elements written the same (`src/ui/kit/sheetAdopt.ts`), and
// this holds every state to it. Three moments are watched, each counting the panels the kit took away and reading
// every element whose children were written meanwhile, as written the same or changed:
// - the state standing still, its frames stepped with nothing done;
// - the tab looked at again (`visibilitychange` and the window's `focus`, as the browser sends them on a return);
// - a part of each screen shown written again the same: three lines planted in its element, their markup written
//   again as it was.
// Panels taken away where something was written the same are a problem: a flicker the kit's take missed (a field or
// a control in it, a count of children it couldn't match). A change of what's shown (a heal let go, its icon gone)
// is said, never judged: it draws what's new, as it should.
// `--canary` turns `KIT_ADOPT` off: the planted part written again must be caught in every screen.
import { drawnAt } from '../../../src/ui/kit/press';
import { panelsRemoved } from '../../../src/ui/kit/kitCounts';
import type { Lab } from './lab';
import type { Found, Planted } from './uiKit';
import { realWait } from './lab';

/** The kit's take of elements written the same, where this commit has it (main hasn't the module: a static
 *  import would stop the page loading on an A/B's other side, which then makes every rewrite afresh). */
const ADOPT = Object.values(import.meta.glob('../../../src/ui/kit/sheetAdopt.ts', { eager: true }))[0] as
  { KIT_ADOPT?: { on: boolean } } | undefined;

/** the canary's plant, as a state's canary looks for it (`plantsCaught` in uiKit.ts) */
export const STILL_KIT_CANARY: Planted = {
  name: 'written again the same',
  what: 'the kit making panels afresh for elements written the same (KIT_ADOPT off)',
};

/** frames stepped with nothing done */
const STILL_FRAMES = 30;
/** frames stepped after each moment, for the kit to follow what it brought */
const SETTLE_FRAMES = 4;
/** the browser's own time given after the tab comes back (a fetch it starts, a timer it sets) */
const RETURN_MS = 150;
/** the planted part: lines enough that a part written afresh takes several panels away */
const PLANT = '<div>still one</div><div>still two</div><div>still three</div>';
/** the elements named in a line at most */
const NAMED_MOST = 4;

/** The take turned on or off where there is one. */
function adopting(on: boolean): void {
  if (ADOPT?.KIT_ADOPT) ADOPT.KIT_ADOPT.on = on;
}

/** An element said shortly: its tag, its id and its first class. */
function named(element: Element): string {
  const id = element.id ? `#${element.id}` : '';
  const first = element.classList[0];
  return `${element.tagName.toLowerCase()}${id}${first ? `.${first}` : ''}`;
}

/** The screens the kit draws that show now: each outermost element of the page's kept out of sight with a box. */
function screensShown(): Element[] {
  const mirrors = [...document.querySelectorAll('.kit-mirror')];
  const shown = mirrors.filter((element) => drawnAt(element) !== null);
  return shown.filter((element) => !shown.some((other) => other !== element && other.contains(element)));
}

/** The markup of a mutation's nodes, together. */
function markupOf(nodes: NodeList): string {
  return [...nodes].map((node) => (node instanceof Element ? node.outerHTML : node.textContent ?? '')).join('');
}

/** The elements whose children were written in a moment: those written as they were, and those changed. */
interface Writes { same: Set<string>; changed: Set<string> }

/** Watches the page for elements whose children are written inside the shown screens, till its call says them. */
function watchWrites(screens: Element[]): () => Writes {
  const writes: Writes = { same: new Set(), changed: new Set() };
  const watch = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type !== 'childList' || !(record.target instanceof Element)) continue;
      const lost = [...record.removedNodes].some((node) => node instanceof Element);
      if (!lost || !screens.some((screen) => screen.contains(record.target))) continue;
      const same = markupOf(record.removedNodes) === markupOf(record.addedNodes);
      (same ? writes.same : writes.changed).add(named(record.target));
    }
  });
  watch.observe(document.body, { childList: true, subtree: true });
  return () => {
    watch.disconnect();
    return writes;
  };
}

/** What a moment did: the panels taken away and the elements written meanwhile. */
interface Moment { removed: number; writes: Writes }

/** `act` done and its frames stepped, counting the panels the kit took away meanwhile. */
async function moment(lab: Lab, screens: Element[], act: () => Promise<void>): Promise<Moment> {
  const before = panelsRemoved();
  const stop = watchWrites(screens);
  await act();
  await lab.step(SETTLE_FRAMES);
  const writes = stop();
  return { removed: panelsRemoved() - before, writes };
}

/** The tab looked at again, as the browser says it: the page shown again and the window focused. */
async function tabBack(): Promise<void> {
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new FocusEvent('focus'));
  await realWait(RETURN_MS);
}

/** A part planted in each of `screens`, settled; it's taken out by the call returned. */
async function plantParts(lab: Lab, screens: Element[]): Promise<{ parts: HTMLElement[]; unplant: () => void }> {
  const parts = screens.map((screen) => {
    const part = document.createElement('div');
    part.dataset.labStill = '';
    part.innerHTML = PLANT;
    screen.append(part);
    return part;
  });
  await lab.madeWhole();
  await lab.step(SETTLE_FRAMES);
  return { parts, unplant: () => parts.forEach((part) => part.remove()) };
}

/** Some of `names`, said shortly. */
function some(names: Set<string>): string {
  const listed = [...names].slice(0, NAMED_MOST).join(', ');
  return names.size > NAMED_MOST ? `${listed} and ${names.size - NAMED_MOST} more` : listed;
}

/** A moment's line, and its problem where it took panels away for something written the same. */
function said(state: string, what: string, seen: Moment, problems: string[]): string {
  const { same, changed } = seen.writes;
  const sameSaid = same.size ? `; written the same: ${some(same)}` : '';
  const changedSaid = changed.size ? `; changed: ${some(changed)}` : '';
  if (seen.removed > 0 && same.size) {
    problems.push(`${state}: ${what} drew ${seen.removed} panels afresh, ${some(same)} ${STILL_KIT_CANARY.name}`);
  }
  return `  ${what}: ${seen.removed} panels drawn afresh${sameSaid}${changedSaid}`;
}

/**
 * `state` as it shows held still, brought back from another tab and with a part of each screen written again the
 * same: no panel taken away for anything written the same. With `canary` the kit makes elements written the same
 * afresh.
 */
export async function standsStill(lab: Lab, state: string, canary: boolean): Promise<Found> {
  const screens = screensShown();
  const problems: string[] = [];
  const lines = [`  screens drawn: ${screens.map(named).join(', ') || 'none'}`];
  const still = await moment(lab, screens, async () => {
    await lab.step(STILL_FRAMES);
  });
  lines.push(said(state, 'standing still', still, problems));
  const back = await moment(lab, screens, tabBack);
  lines.push(said(state, 'the tab looked at again', back, problems));
  const { parts, unplant } = await plantParts(lab, screens);
  adopting(!canary);
  try {
    const same = await moment(lab, screens, async () => {
      for (const part of parts) part.innerHTML = PLANT;
    });
    lines.push(said(state, 'a part written again the same', same, problems));
  } finally {
    adopting(true);
    unplant();
    await lab.madeWhole();
    await lab.step(SETTLE_FRAMES);
    for (const [i, part] of parts.entries()) {
      if (drawnAt(part)) problems.push(`${state}: removed lines still drawn in ${named(screens[i])}`);
    }
  }
  return { lines, problems };
}
