// The contributors' window (`#contributors`): the village's contributors' board inspected (its place
// data/places/contributors.ts, by E, a click or a tap on it; from the owner: "people can read more details and nav to
// their socials via (E) Inspect"). A card a contributor (data/contributors.ts): their GitHub picture, their login and
// name, what they work on and since when, what they built, and their links, each opened in a new tab. The pictures
// are fetched from GitHub as the window first opens, never before and never kept by the game; till one comes, or
// where it can't (offline, blocked), their shield shows, drawn from their initials in their colour. Close, Esc, E
// again or walking off put it away; it's a dialog (ui/dialogs.ts), so mouse look lets go while it's up. The list
// scrolls within the box where a screen is short.
import { screen } from '../../screenKit';
import { scrollToTop } from '../../kit/drawn';
import { dialog } from '../../dialogs';
import { villageUse } from '../../../game/villageUses';
import { showVillageCard } from '../../villageCard';
import { openPanels } from '../../menus';
import { sfx } from '../../../core/audio';
import { idOpen, showId } from '../../domCache';
import { CONTRIBUTORS, initialsOf, type Contributor } from '../../../data/contributors';
import { patchBuild } from '../../../platform';
import { drawContributors } from './contributorsSheet';

declare module '../../../data/village' {
  interface VillageUses { contributors: true }
}

const box = (): HTMLElement | null => document.getElementById('contributors');

/** Whether the window is up (a harness reads it). */
export const contributorsOpen = (): boolean => idOpen('contributors');

/** `who`'s badge: a shield in their colour, their initials on it (an inline SVG, drawn). */
export function badgeSVG(who: Contributor): string {
  const fill = `hsl(${who.hue} 45% 34%)`, rim = `hsl(${who.hue} 55% 62%)`;
  return '<svg class="cb-badge" viewBox="0 0 64 72" aria-hidden="true">'
    + `<path d="M6 6 H58 V30 Q58 56 32 68 Q6 56 6 30 Z" fill="${fill}" stroke="${rim}" stroke-width="3"/>`
    + `<path d="M12 12 H52 V30 Q52 51 32 61 Q12 51 12 30 Z" fill="none" stroke="rgba(255,240,200,.25)" stroke-width="1.5"/>`
    + `<text x="32" y="36" text-anchor="middle" dominant-baseline="middle">${initialsOf(who)}</text></svg>`;
}

/** The marks of the platforms a link may go to, by host (each a path in a 16 by 16 box, drawn in the button's
 *  colour); a link anywhere else says its label. */
const MARKS: Record<string, string> = {
  'github.com': 'M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 '
    + '0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82'
    + '-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 '
    + '2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38'
    + '.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0'
    + '-4.42 3.58-8 8-8Z',
  'linkedin.com': 'M0 1.15C0 .51.53 0 1.18 0h13.65C15.47 0 16 .51 16 1.15v13.7c0 .64-.53 1.15-1.17 1.15H1.18C.53 16 '
    + '0 15.49 0 14.85Zm4.94 12.25V6.17h-2.4v7.23Zm-1.2-8.21c.84 0 1.36-.56 1.36-1.25-.02-.71-.52-1.25-1.34-1.25S2.4 3.23 '
    + '2.4 3.93c0 .7.52 1.25 1.33 1.25Zm4.91 8.21V9.36c0-.22.02-.43.08-.59.17-.43.57-.88 1.23-.88.87 0 1.22.66 1.22 1.63v3.87'
    + 'h2.4V9.25c0-2.22-1.18-3.25-2.76-3.25-1.28 0-1.85.7-2.17 1.19V6.17h-2.4c.03.68 0 7.23 0 7.23Z',
  'x.com': 'M12.17 1.5h2.2L9.56 7.01l5.67 7.49h-4.43L7.33 9.96 3.33 14.5H1.12l5.15-5.89L.84 1.5h4.55l3.14 4.15Zm-.77 '
    + '11.68h1.22L4.74 2.75H3.43Z',
};

/** The mark of the platform `url` goes to, if it's a known one. */
function markOf(url: string): string | undefined {
  const host = new URL(url).hostname.replace(/^www\./, '');
  return MARKS[host === 'twitter.com' ? 'x.com' : host];
}

/** Where `who`'s GitHub picture is fetched from: their profile's, as it is now, from GitHub's avatars' host, which
 *  lets any page draw it (`github.com/<login>.png` redirects there, and its redirect says nothing of that, so a
 *  picture asked for anyone through it never came, and one asked without could never reach the engine's canvas). */
export const avatarUrl = (who: Contributor): string =>
  `https://avatars.githubusercontent.com/${encodeURIComponent(who.login)}?size=144`;

/** `who`'s face: their shield, and their GitHub picture over it once it has come (`fetchAvatars` asks for it). */
function face(who: Contributor): HTMLElement {
  const f = el('div', 'cb-face');
  f.insertAdjacentHTML('afterbegin', badgeSVG(who));
  if (patchBuild) return f; // (Patch lets a game ask no other host)
  const img = el('img', 'cb-avatar');
  img.alt = '';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.crossOrigin = 'anonymous';
  img.dataset.src = avatarUrl(who);
  img.addEventListener('load', () => f.classList.add('pictured'), { once: true });
  img.addEventListener('error', () => img.remove(), { once: true });
  f.append(img);
  return f;
}

/** The pictures asked for, the first time the window opens. */
function fetchAvatars(b: HTMLElement): void {
  for (const img of b.querySelectorAll<HTMLImageElement>('img.cb-avatar[data-src]')) {
    img.src = img.dataset.src!;
    delete img.dataset.src;
  }
}

/** An element of `tag` with `cls`, its text `text`. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

/** `who`'s card: badge, names, role, blurb, what they built, links. */
function card(who: Contributor): HTMLElement {
  const c = el('article', 'cb-card');
  c.style.setProperty('--hue', String(who.hue));
  const head = el('header', 'cb-head');
  head.append(face(who));
  const names = el('div', 'cb-names');
  names.append(el('div', 'cb-login', who.login));
  if (who.name) names.append(el('div', 'cb-name', who.name));
  names.append(el('div', 'cb-role', who.role), el('div', 'cb-role', `Since ${who.since}`));
  head.append(names);
  const built = el('ul', 'cb-built');
  for (const line of who.built) built.append(el('li', '', line));
  const links = el('div', 'cb-links');
  for (const link of who.links) {
    const mark = markOf(link.url);
    const a = el('a', mark ? 'btn cb-link cb-mark' : 'btn cb-link', mark ? '' : link.label);
    if (mark) {
      a.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${mark}"/></svg>`;
      a.title = link.label;
    }
    a.href = link.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('aria-label', `${who.login} on ${link.label} (opens in a new tab)`);
    links.append(a);
  }
  c.append(head, el('p', 'cb-blurb', who.blurb), built, links);
  return c;
}

/** The window shown, or put away. */
export function showContributors(on: boolean): void {
  const b = box();
  if (!b || contributorsOpen() === on) return;
  showId('contributors', on);
  if (on) {
    scrollToTop(b.querySelector('.cb-list')!);
    fetchAvatars(b);
  }
  sfx.click();
}

screen({
  init() {
    const b = box();
    if (!b) return;
    drawContributors();
    b.querySelector('.cb-list')!.replaceChildren(...CONTRIBUTORS.map(card));
    b.querySelector<HTMLButtonElement>('.cb-close')!.addEventListener('click', (e) => {
      e.stopPropagation();
      showContributors(false);
    });
  },
});
dialog({ open: contributorsOpen, close: () => showContributors(false) });
// (the board used in the village: game/villageUses.ts)
villageUse('contributors', {
  use() { showVillageCard(null); openPanels(null); showContributors(true); },
  leave() { showContributors(false); },
  shows: contributorsOpen,
});
