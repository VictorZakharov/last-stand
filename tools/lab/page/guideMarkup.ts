// tools/lab guidewalk's markup: each of the guide's pages made as its click makes it (its words as markup, then
// parsed into elements), each step timed by the browser's clock apart from the page: a hero's page's click was 20 to
// 70 ms, and which of the two it was decides what to cut.
import { CLASSES, CLASS_IDS } from '../../../src/data/classes/index';
import { foePage, foes } from '../../../src/ui/guide/foes';
import { heroPage } from '../../../src/ui/guide/heroes';
import { inGuide } from './guideShown';

/** the times each page is made, its least kept (the first warms the browser's caches) */
const ROUNDS = 3;

/** One page's markup and what it cost (ms, the browser's clock). */
export interface PageMarkup {
  name: string;
  /** its markup made, as characters */
  made: number;
  chars: number;
  /** parsed into elements apart from the page, and how many */
  parsed: number;
  elements: number;
  /** put into the guide's own page as its click puts it (the page's last content put back after), ms */
  inserted: number;
}

/** `html` put into the guide's page as its click puts it, timed (ms), the page as it was put back after. */
function insertedInPage(html: string): number {
  const page = inGuide('.gd-page');
  if (!page) return NaN;
  const was = [...page.childNodes];
  const began = realNow();
  page.innerHTML = html;
  const took = realNow() - began;
  page.replaceChildren(...was);
  return took;
}

/** The browser's own clock (ms): the page's `performance.now` is the lab's. */
const realNow = (): number => window.__labClock.realNow();

/** `make`'s page made and parsed `ROUNDS` times, its least of each. */
function timed(name: string, make: () => string): PageMarkup {
  let made = Infinity;
  let parsed = Infinity;
  let html = '';
  let elements = 0;
  let inserted = Infinity;
  for (let round = 0; round < ROUNDS; round++) {
    const began = realNow();
    html = make();
    const between = realNow();
    const into = document.createElement('template');
    into.innerHTML = html;
    parsed = Math.min(parsed, realNow() - between);
    made = Math.min(made, between - began);
    elements = into.content.querySelectorAll('*').length;
    inserted = Math.min(inserted, insertedInPage(html));
  }
  return { name, made, chars: html.length, parsed, elements, inserted };
}

/** Every hero's page and every foe's, made and parsed. */
export function pagesMarkup(): PageMarkup[] {
  const heroes = CLASS_IDS.map((id) => timed(`hero ${id}`, () => heroPage(CLASSES[id])));
  const { common, bosses } = foes();
  const foesMade = [...common, ...bosses].map((foe) => timed(`foe ${foe.id}`, () => foePage(foe)));
  return [...heroes, ...foesMade];
}

/** The pages' markup as a line, the costliest few named. */
export function markupLine(pages: PageMarkup[], listed: number): string {
  const costliest = [...pages].sort((a, b) => b.made + b.inserted - (a.made + a.inserted)).slice(0, listed);
  const said = costliest.map(
    page =>
      `${page.name} made ${page.made.toFixed(1)} ms, parsed ${page.parsed.toFixed(1)}` +
      ` ms, put in the page ${page.inserted.toFixed(1)} ms (${page.elements} elements, ` +
      `${Math.round(page.chars / 1000)}k characters)`
  );
  return `the pages' markup, the costliest: ${said.join('; ')}`;
}
