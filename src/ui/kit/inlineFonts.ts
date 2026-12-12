// The page's web fonts written into an SVG drawn alone as an image (#973): an image can't reach the page's fonts, so
// its text falls back to the system's serif (the village's crest, the pause menu's and the save slots' titles, the
// hero selection's names were drawn in it: an adversarial review read the crest as "a different font"). Each face an
// SVG's text names is fetched once from the page's Google Fonts stylesheet and inlined as a data URL.

/** A family and weight's `@font-face` rule with its file inlined, as it loads: '' where the page has none. */
const rules = new Map<string, Promise<string>>();
/** the rules loaded, by `family weight` */
const ready = new Map<string, string>();

/** An @font-face rule with the font file inlined, from the page's Google Fonts stylesheet ('' where it has none). */
async function fetchRule(family: string, weight: number): Promise<string> {
  const link = document.querySelector<HTMLLinkElement>('link[href*="fonts.googleapis.com/css"]');
  if (!link) return '';
  const css = await (await fetch(link.href)).text();
  const block = css.split('@font-face').find((rule) => rule.includes(`'${family}'`)
    && rule.includes(`font-weight: ${weight}`) && /U\+0000-00FF/.test(rule));
  const src = block?.match(/url\((https:[^)]+)\)/)?.[1];
  if (!src) return '';
  const bytes = new Uint8Array(await (await fetch(src)).arrayBuffer());
  let binary = '';
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return `@font-face{font-family:'${family}';font-weight:${weight};`
    + `src:url(data:font/woff2;base64,${btoa(binary)}) format('woff2');}`;
}

/** `family` at `weight` as an inlined `@font-face` rule, fetched once ('' where the page has none or it fails). */
export function fontRule(family: string, weight: number): Promise<string> {
  const key = `${family} ${weight}`;
  let rule = rules.get(key);
  if (!rule) {
    rule = fetchRule(family, weight).catch(() => '').then((text) => {
      ready.set(key, text);
      return text;
    });
    rules.set(key, rule);
  }
  return rule;
}

/** Once every font asked for has loaded; whether any was still loading (the lab's wait, `picturesLoaded`). */
export async function fontsLoaded(): Promise<boolean> {
  const pending = [...rules.entries()].filter(([key]) => !ready.has(key)).map(([, rule]) => rule);
  if (!pending.length) return false;
  await Promise.all(pending);
  return true;
}

/** The faces asked for and still loading, by `family weight` (`stillLoading` in svgArt.ts). */
export function fontsLoading(): string[] {
  return [...rules.keys()].filter((key) => !ready.has(key));
}

/** the faces a markup's text names: its `font-family`'s first family and its `font-weight`, each text's own */
function facesOf(markup: string): Array<[string, number]> {
  const faces = new Map<string, [string, number]>();
  for (const text of markup.matchAll(/<text\b[^>]*>/g)) {
    // (the first family, its quotes as written, or as a computed style serializes them: `&quot;Cinzel&quot;`)
    const first = /font-family="([^",]+)/.exec(text[0])?.[1];
    const family = first?.replace(/&quot;|'/g, '').trim();
    if (!family) continue;
    const weight = Number(/font-weight="(\d+)"/.exec(text[0])?.[1] ?? 400);
    faces.set(`${family} ${weight}`, [family, weight]);
  }
  return [...faces.values()];
}

/** `markup` (an `<svg>`) with the web fonts its text names inlined in a `<style>` at its head; null while one is still
 *  loading (`whenLoaded` is called once it has). A markup with no text is given back as it is. */
export function withFonts(markup: string, whenLoaded: () => void): string | null {
  const faces = facesOf(markup);
  if (!faces.length) return markup;
  const loaded: string[] = [];
  let waiting = false;
  for (const [family, weight] of faces) {
    const key = `${family} ${weight}`;
    const rule = ready.get(key);
    if (rule === undefined) {
      waiting = true;
      void fontRule(family, weight).then(whenLoaded);
    } else if (rule) {
      loaded.push(rule);
    }
  }
  if (waiting) return null;
  if (!loaded.length) return markup;
  return markup.replace(/<svg\b[^>]*>/, (head) => `${head}<style>${loaded.join('')}</style>`);
}
