// The public home page. Keep the engine, player storage, and heartbeat out of this entry.
import { installMagic } from './landingMagic';
import { installGallery } from './landingGallery';

declare const __DEV_TOOLS__: boolean;
const get = <T extends HTMLElement = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
const online = get('#online');
const value = get('#online strong');
const host = (import.meta.env.VITE_COOP_SERVER ?? 'wss://ls.wellscoped.dev').replace(/^ws/, 'http').replace(/\/+$/, '');
const endpoint = __DEV_TOOLS__ ? './traces/online' : host + '/traces/online';
if (__DEV_TOOLS__) get('#online small').textContent = 'This preview';
online.title = 'Players sharing anonymous stats in the last two minutes';
let refreshing = false;
let pending = false;

async function refreshPlayers(): Promise<void> {
  if (document.hidden) return;
  if (refreshing) { pending = true; return; }
  refreshing = true;
  try {
    const response = await fetch(endpoint, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw new Error();
    const count = (await response.json()).online;
    if (!Number.isSafeInteger(count) || count < 0) throw new Error();
    value.textContent = `${count.toLocaleString()} online`;
    online.classList.add('live');
  } catch {
    value.textContent = 'Unavailable';
    online.classList.remove('live');
  } finally {
    refreshing = false;
    if (pending) {
      pending = false;
      void refreshPlayers();
    }
  }
}
void refreshPlayers();
setInterval(refreshPlayers, 10_000);
document.addEventListener('visibilitychange', refreshPlayers);
window.addEventListener('pageshow', event => { if (event.persisted) void refreshPlayers(); });
if (typeof BroadcastChannel !== 'undefined') {
  // A game in another window has checked in. The server remains the only source of the count.
  new BroadcastChannel('last-stand-online').onmessage = refreshPlayers;
}

// Keep a group of three visible per hero. On the last page overlap a skill or two so each
// card stays the same width, but highlight the first new skill.
for (const card of document.querySelectorAll('.classes article')) {
  const row = card.querySelector<HTMLElement>('.skills')!;
  const skills = [...row.querySelectorAll<HTMLButtonElement>('button[data-effect]')];
  const effect = card.querySelector('.effect')!;
  const pages = Math.ceil(skills.length / 3);
  let page = 0;
  function select(skill: HTMLButtonElement): void {
    for (const button of skills) button.setAttribute('aria-pressed', String(button === skill));
    const name = document.createElement('strong');
    name.textContent = skill.ariaLabel;
    effect.replaceChildren(name, skill.dataset.effect!);
  }
  function turn(direction: number): void {
    page = (page + direction + pages) % pages;
    const start = Math.min(page * 3, skills.length - 3);
    skills.forEach((button, i) => { button.hidden = i < start || i >= start + 3; });
    select(skills[page * 3]);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const button of skills.slice(start, start + 3)) {
        button.animate({ translate: [`${direction * 50}% 0`, '0 0'], opacity: [.1, 1] }, { duration: 220, easing: 'ease-out' });
      }
    }
  }
  select(skills[0]);
  for (const skill of skills) {
    skill.onclick = () => select(skill);
    skill.onpointerenter = (event) => { if (event.pointerType === 'mouse') select(skill); };
  }
  row.querySelector<HTMLButtonElement>('.back')!.onclick = () => turn(-1);
  row.querySelector<HTMLButtonElement>('.forward')!.onclick = () => turn(1);
  row.onkeydown = event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    turn(event.key === 'ArrowLeft' ? -1 : 1);
    skills[page * 3].focus({ preventScroll: true });
  };
  let start: PointerEvent | undefined;
  row.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    start = event;
    (event.target as Element).setPointerCapture(event.pointerId);
  };
  row.onpointermove = event => {
    if (!start || event.pointerId !== start.pointerId) return;
    // Capture a drag on the row before release, so the starting icon doesn't also get a tap.
    if (Math.abs(start.clientX - event.clientX) > 12) row.setPointerCapture(event.pointerId);
  };
  row.onpointerup = event => {
    if (!start || event.pointerId !== start.pointerId) return;
    const dx = start.clientX - event.clientX;
    if (Math.abs(dx) > Math.max(30, Math.abs(start.clientY - event.clientY))) {
      turn(Math.sign(dx));
    }
    start = undefined;
  };
  row.onpointercancel = () => { start = undefined; };
}

// The three short answers share a spot above the labels so even the outermost one fits on a phone.
const facts = get('.free');
function showFact(button?: HTMLButtonElement): void {
  for (const label of facts.querySelectorAll('button')) {
    label.setAttribute('aria-expanded', String(label === button));
  }
}
for (const button of facts.querySelectorAll('button')) {
  button.onpointerenter = (event) => { if (event.pointerType === 'mouse') showFact(button); };
  button.onfocus = () => { if (button.matches(':focus-visible')) showFact(button); };
  button.onclick = (event) => {
    const tap = event instanceof PointerEvent && event.pointerType === 'touch';
    showFact(tap && button.ariaExpanded === 'true' ? undefined : button);
  };
}
facts.onpointerleave = (event) => { if (event.pointerType === 'mouse') showFact(); };
facts.addEventListener('focusout', () => showFact());
document.addEventListener('pointerdown', (event) => { if (!facts.contains(event.target as Node)) showFact(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') showFact(); });
showFact();

const menu = get('#menu');
const nav = get('nav');
function toggleMenu(open: boolean): void {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.onclick = () => {
  const open = !nav.classList.contains('open');
  toggleMenu(open);
  if (open) nav.querySelector('a')!.focus();
};
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target as Node)) toggleMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});

const links = [...nav.querySelectorAll('a')];
const sections = links.map((link) => get(link.hash));
function markSection(): void {
  const bottom = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
  const current = bottom ? sections.at(-1) : sections.findLast((section) => section.getBoundingClientRect().top <= 100);
  for (const [i, link] of links.entries()) {
    if (sections[i] === current) {
      if (!link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'location');
    } else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', markSection, { passive: true });
markSection();

const guide = get<HTMLDialogElement>('#instructions');
get('#guide').onclick = () => guide.showModal();
get('#instructions .close').onclick = () => guide.close();
guide.onclick = event => {
  if (event.target !== guide) return;
  const rect = guide.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right
    || event.clientY < rect.top || event.clientY > rect.bottom) guide.close();
};

installGallery(get('#gallery'), [...document.querySelectorAll<HTMLButtonElement>('.shots button')]);
installMagic(get('.hero'), get('.company'));

// Leave navigation to the link. Where supported, the browser moves our crest directly onto
// the real loader in /play, keeping the rest of the page visible while the document arrives.
window.addEventListener('pageswap', event => {
  const transition = event.viewTransition;
  if (!transition) return;
  if (event.activation?.navigationType !== 'push'
    || event.activation.entry.url !== get<HTMLAnchorElement>('.play').href) {
    transition.skipTransition();
    return;
  }
  guide.close();
  const logo = get('h1 img');
  const rect = logo.getBoundingClientRect();
  const center = rect.top + rect.height / 2;
  const source = center > get('header').offsetHeight && center < innerHeight ? logo : get('header .brand');
  source.style.viewTransitionName = 'launch-crest';
  void transition.finished.then(() => source.style.removeProperty('view-transition-name'));
});
