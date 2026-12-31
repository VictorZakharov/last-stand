import { hoverPortrait } from './landingPortrait';
import { installSmoke } from './landingSmoke';

const pages = [...document.querySelectorAll<HTMLElement>('[data-hero]')];
const stopPortrait = pages.map(p => hoverPortrait(p.querySelector<HTMLElement>('.painting')!));
const tabs = document.querySelectorAll<HTMLAnchorElement>('[data-tab]');
const book = document.body;

// Desktop opens the same notes in a wider reading panel. Keep the inline disclosure on small screens.
for (const page of pages) {
  const details = page.querySelector('details')!;
  const notes = details.querySelector('.advice')!;
  const panel = page.querySelector('dialog')!;
  page.querySelector<HTMLButtonElement>('.read-advice')!.onclick = () => {
    panel.append(notes);
    panel.showModal();
    notes.scrollTop = 0;
  };
  panel.onclose = () => details.append(notes);
}

function showSkill(): void {
  const [hero, skill] = location.hash.slice(1).split('/');
  const page = pages.find(p => p.dataset.hero === hero) ?? pages[0];
  const cards = [...page.querySelectorAll<HTMLElement>('[data-skill]')];
  const card = cards.find(c => c.dataset.skill === skill) ?? cards[0];
  pages.forEach((p, i) => {
    if (!p.hidden && p !== page) {
      p.querySelector('dialog')!.close();
      stopPortrait[i]();
    }
    p.hidden = p !== page;
  });
  book.dataset.theme = page.dataset.hero;
  for (const tab of tabs) {
    if (tab.dataset.tab === page.dataset.hero) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  for (const a of page.querySelectorAll<HTMLAnchorElement>('[data-pick]')) {
    if (a.dataset.pick === card.dataset.skill) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  }
  for (const c of cards) c.hidden = c !== card;
  document.title = card.querySelector('h3')!.textContent + ' · ' + page.querySelector('h1')!.textContent + ' · Last Stand';
  // Combo links can start below the fold. Bring the selected skill's heading back to the reader.
  if (card.getBoundingClientRect().top < document.querySelector('header')!.offsetHeight) {
    card.scrollIntoView({ block: 'start' });
  }
}

showSkill();
window.addEventListener('hashchange', showSkill);
installSmoke();
