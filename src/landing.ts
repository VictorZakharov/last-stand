// The public home page. Keep the engine, player storage, and heartbeat out of this entry.
import { installMagic } from './landingMagic';

declare const __DEV_TOOLS__: boolean;
const get = <T extends HTMLElement = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
const online = get('#online');
const value = get('#online strong');
const host = (import.meta.env.VITE_COOP_SERVER ?? 'wss://ls.wellscoped.dev').replace(/^ws/, 'http').replace(/\/+$/, '');
const endpoint = __DEV_TOOLS__ ? './traces/online' : host + '/traces/online';
if (__DEV_TOOLS__) get('#online small').textContent = 'This preview';
online.title = 'Players sharing anonymous stats in the last two minutes';
let refreshing = false;

async function refreshPlayers(): Promise<void> {
  if (document.hidden || refreshing) return;
  refreshing = true;
  try {
    const response = await fetch(endpoint, { credentials: 'omit', signal: AbortSignal.timeout(7000) });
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
  }
}
void refreshPlayers();
setInterval(refreshPlayers, 60_000);
document.addEventListener('visibilitychange', refreshPlayers);

// Skill choices belong to their own hero. Keep the explanation visible after a tap or key press.
for (const card of document.querySelectorAll('.classes article')) {
  const skills = [...card.querySelectorAll('button')];
  const effect = card.querySelector('.effect')!;
  function select(skill: HTMLButtonElement): void {
    for (const button of skills) button.setAttribute('aria-pressed', String(button === skill));
    const name = document.createElement('strong');
    name.textContent = skill.ariaLabel;
    effect.replaceChildren(name, skill.dataset.effect!);
  }
  select(skills[0]);
  for (const skill of skills) {
    skill.onclick = () => select(skill);
    skill.onpointerenter = (event) => { if (event.pointerType === 'mouse') select(skill); };
  }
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

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('button.close')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right
      || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
}
get('#guide').onclick = () => get<HTMLDialogElement>('#instructions').showModal();

const gallery = get<HTMLDialogElement>('#gallery');
const shots = [...document.querySelectorAll<HTMLButtonElement>('.shots button')];
let active = 0;
function showShot(index: number): void {
  active = (index + shots.length) % shots.length;
  const shot = shots[active].querySelector('img')!;
  const enlarged = gallery.querySelector('img')!;
  enlarged.src = shot.dataset.full ?? shot.src;
  enlarged.alt = shot.alt;
  get('#gallery .paging').textContent = `${active + 1} / ${shots.length}`;
  get('#gallery p').textContent = shot.alt;
}
shots.forEach((shot, i) => {
  shot.onclick = () => {
    showShot(i);
    gallery.showModal();
  };
});
get('.previous').onclick = () => showShot(active - 1);
get('.next').onclick = () => showShot(active + 1);
gallery.onkeydown = (event) => {
  if (event.key === 'ArrowLeft') showShot(active - 1);
  if (event.key === 'ArrowRight') showShot(active + 1);
};
gallery.onclick = (event) => { if (event.target === gallery) gallery.close(); };
let swipe: PointerEvent | undefined;
gallery.onpointerdown = (event) => {
  if (event.target === gallery.querySelector('img')) {
    swipe = event;
    (event.target as Element).setPointerCapture(event.pointerId);
  }
};
gallery.onpointercancel = () => { swipe = undefined; };
gallery.onpointerup = (event) => {
  if (event.pointerId !== swipe?.pointerId) return;
  const dx = event.clientX - swipe.clientX;
  const dy = event.clientY - swipe.clientY;
  if (Math.abs(dx) > Math.max(38, Math.abs(dy))) showShot(active - Math.sign(dx));
  swipe = undefined;
};

// A modal dialog is already in the top layer. Fullscreen its containing document.
const fullscreen = get<HTMLButtonElement>('.fullscreen');
let ownsFullscreen = false;
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen();
      ownsFullscreen = true;
    }
  } catch {
    fullscreen.hidden = true;
  }
};
document.addEventListener('fullscreenchange', () => {
  const full = !!document.fullscreenElement;
  if (!full) ownsFullscreen = false;
  fullscreen.ariaLabel = full ? 'Exit fullscreen' : 'Enter fullscreen';
  fullscreen.querySelector('use')!.setAttribute('href', full ? '#restore' : '#expand');
});
gallery.onclose = () => {
  if (ownsFullscreen && document.fullscreenElement) void document.exitFullscreen();
};

installMagic(get('.hero'), get('.company'));

// Finish at the loader's exact size and position. Keep a real link for new tabs and reduced motion.
const logo = get<HTMLImageElement>('h1 img');
for (const play of document.querySelectorAll<HTMLAnchorElement>('a.play')) {
  play.onclick = (event) => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
      || matchMedia('(prefers-reduced-motion: reduce)').matches || !logo.naturalWidth) return;
    const origin = logo.getBoundingClientRect();
    const visible = origin.top + origin.height / 2 > 70 && origin.top + origin.height / 2 < innerHeight;
    const from = visible ? origin : get('header .brand').getBoundingClientRect();
    const curtain = document.createElement('div');
    curtain.className = 'entering';
    const crest = logo.cloneNode() as HTMLImageElement;
    curtain.append(crest);
    get<HTMLDialogElement>('#instructions').close();
    document.body.append(curtain);
    const source = visible ? logo : get('header .brand');
    source.style.visibility = 'hidden';
    const x = from.left + from.width / 2 - innerWidth / 2;
    const y = from.top + from.height / 2 - innerHeight / 2;
    const scale = from.width / crest.getBoundingClientRect().width;
    const zoom = crest.animate([
      { transform: `translate(${x}px, ${y}px) scale(${scale})` },
      { transform: 'none' },
    ], { duration: 560, easing: 'cubic-bezier(.35, 0, .15, 1)' });
    event.preventDefault();
    window.addEventListener('pagehide', () => {
      curtain.remove();
      source.style.removeProperty('visibility');
    }, { once: true });
    zoom.onfinish = () => location.assign(play.href);
  };
}
