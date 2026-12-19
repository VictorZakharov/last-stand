// The public home page. Keep the engine, player storage, and heartbeat out of this entry.
import { WHATS_NEW } from './data/whatsNew';

const get = <T extends HTMLElement = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
const online = get('#online');
const host = (import.meta.env.VITE_COOP_SERVER ?? 'wss://ls.wellscoped.dev').replace(/^ws/, 'http').replace(/\/+$/, '');
let refreshing = false;

async function refreshPlayers(): Promise<void> {
  if (document.hidden || refreshing) return;
  refreshing = true;
  try {
    const response = await fetch(host + '/traces/online', { credentials: 'omit', signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw new Error();
    const count = (await response.json()).online;
    if (!Number.isSafeInteger(count) || count < 0) throw new Error();
    online.textContent = `${count.toLocaleString()} ${count === 1 ? 'player' : 'players'} online`;
    online.classList.add('live');
  } catch {
    online.textContent = 'Online count unavailable';
    online.classList.remove('live');
  } finally {
    refreshing = false;
  }
}
void refreshPlayers();
setInterval(refreshPlayers, 60_000);
document.addEventListener('visibilitychange', refreshPlayers);

const date = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
for (const line of WHATS_NEW.slice(-5).reverse()) {
  const [day, , ...words] = line.split(' ');
  const item = document.createElement('li');
  const time = document.createElement('time');
  time.dateTime = day;
  time.textContent = date.format(new Date(day));
  item.append(time, words.join(' '));
  get('#news').append(item);
}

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
  enlarged.src = shot.src;
  enlarged.alt = shot.alt;
  gallery.querySelector('span')!.textContent = `${active + 1} / ${shots.length} · ${shots[active].innerText}`;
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
