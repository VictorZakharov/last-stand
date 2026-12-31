// The public home page. Keep the engine, player storage, and heartbeat out of this entry.
import { installParallax } from './landingParallax';
import { installSmoke } from './landingSmoke';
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

// Only pulse the arrows a visitor can see.
const skillRows = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.classList.toggle('in-view', entry.isIntersecting);
});

// Keep the still behind the film. On leave, hold the last frame until it has faded away.
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
function hoverPortrait(card: HTMLElement): void {
  const film = card.querySelector('video')!;
  const stop = () => {
    if (!film.paused) film.pause();
    film.classList.remove('playing');
  };
  card.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse' || !motion.matches || document.hidden) return;
    // A quick exit can interrupt play before the first frame, or the codec may be unavailable.
    void film.play().then(() => {
      if (!film.paused) film.classList.add('playing');
    }).catch(() => {});
  });
  card.addEventListener('pointerleave', stop);
  card.addEventListener('pointercancel', stop);
  film.addEventListener('transitionend', () => {
    if (film.paused) film.currentTime = 0;
  });
  film.addEventListener('error', stop);
  motion.addEventListener('change', stop);
  document.addEventListener('visibilitychange', stop);
}

// Let the browser handle touch momentum and trackpad scrolling. Mouse drags use the same
// scroll position, with a short projection of release velocity before snapping to a skill.
for (const card of document.querySelectorAll<HTMLElement>('.classes article')) {
  hoverPortrait(card);
  const row = card.querySelector<HTMLElement>('.skills')!;
  skillRows.observe(row);
  const strip = row.querySelector<HTMLElement>('.skill-strip')!;
  const skills = [...strip.querySelectorAll('a')];
  const back = row.querySelector<HTMLButtonElement>('.back')!;
  const forward = row.querySelector<HTMLButtonElement>('.forward')!;
  const effect = card.querySelector('.effect')!;
  const last = skills.length - 3;
  const pitch = () => strip.getBoundingClientRect().width / 3;
  const clamp = (index: number) => Math.max(0, Math.min(last, index));
  let first = 0;
  let selected: HTMLAnchorElement;
  let drag: { x: number; left: number; t: number; lastX: number; speed: number } | undefined;

  function select(skill: HTMLAnchorElement): void {
    if (selected === skill) return;
    if (selected) selected.dataset.active = 'false';
    selected = skill;
    selected.dataset.active = 'true';
    const name = document.createElement('strong');
    name.textContent = skill.ariaLabel;
    effect.replaceChildren(name, skill.dataset.effect!);
  }
  function visible(start: number): void {
    const old = first;
    first = start;
    skills.forEach((button, i) => { button.inert = i < first || i >= first + 3; });
    back.ariaDisabled = String(first === 0);
    forward.ariaDisabled = String(first === last);
    if (!selected || first !== old) select(skills[first > old ? Math.max(first, old + 3) : first]);
  }
  function scrollToSkill(index: number): void {
    visible(clamp(index));
    strip.scrollTo({ left: first * pitch(), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  visible(0);
  for (const skill of skills) {
    skill.onfocus = () => select(skill);
    skill.onpointermove = event => {
      if (event.pointerType === 'mouse' && !drag && Math.abs(strip.scrollLeft - first * pitch()) < 1) select(skill);
    };
  }
  back.onclick = () => scrollToSkill(first - 3);
  forward.onclick = () => scrollToSkill(first + 3);
  row.onkeydown = event => {
    const target = { ArrowLeft: first - 3, ArrowRight: first + 3, Home: 0, End: last };
    if (!Object.hasOwn(target, event.key)) return;
    event.preventDefault();
    scrollToSkill(target[event.key as keyof typeof target]);
    selected.focus({ preventScroll: true });
  };
  const finishScroll = () => {
    if (!drag) visible(clamp(Math.round(strip.scrollLeft / pitch())));
  };
  strip.addEventListener('scrollend', finishScroll);
  if (!('onscrollend' in window)) {
    let settle: number;
    strip.onscroll = () => {
      clearTimeout(settle);
      settle = window.setTimeout(finishScroll, 100);
    };
  }
  let dragged = false;
  strip.onclick = event => {
    if (dragged && event.detail) event.preventDefault();
  };
  strip.onpointerdown = event => {
    dragged = false;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag = { x: event.clientX, lastX: event.clientX, t: event.timeStamp, left: strip.scrollLeft, speed: 0 };
    (event.target as Element).setPointerCapture(event.pointerId);
  };
  strip.onpointermove = event => {
    if (!drag || event.pointerType !== 'mouse') return;
    if (Math.abs(drag.x - event.clientX) < 5 && !strip.classList.contains('dragging')) return;
    strip.setPointerCapture(event.pointerId);
    dragged = true;
    strip.classList.add('dragging');
    strip.scrollLeft = drag.left + drag.x - event.clientX;
    const dt = event.timeStamp - drag.t;
    if (dt > 0) drag.speed = (drag.lastX - event.clientX) / dt;
    drag.lastX = event.clientX;
    drag.t = event.timeStamp;
  };
  strip.onpointerup = strip.onpointercancel = event => {
    if (!drag || event.pointerType !== 'mouse') return;
    const speed = event.timeStamp - drag.t < 80 ? drag.speed : 0;
    drag = undefined;
    if (!strip.classList.contains('dragging')) return;
    const target = Math.round((strip.scrollLeft + 130 * Math.max(-2, Math.min(2, speed))) / pitch());
    strip.classList.remove('dragging');
    scrollToSkill(target);
  };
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
// The markup starts on Overview. Read positions after the browser lays out the text,
// including the first layout and any reflow when the window is resized.
new ResizeObserver(markSection).observe(document.body);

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
installParallax(get('.hero'), get('.company'));
installSmoke();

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
