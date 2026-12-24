// The card a village object opens (`#vcard`, game/village.ts uses the objects): a portal's, its battleground's name, its
// starting wave and its way in (Enter, `#btn-start`); the War Table's modes and rules; the chronicle's, the save slots and the profile's reset. It stands
// at the foot of the screen over the village, and goes as the hero walks off (or Leave, Esc).
import { G } from '../state';
import { BIOMES } from '../data/biomes';
import { CLASSES } from '../data/classes/index';
import { saveSlot } from '../loot/saveSlots';
import { onLobbyRender, renderLobbyOptions } from './menus';
import { versusCardLine } from './versusCard';
import { sfx } from '../core/audio';
import { on } from '../events';
import { skipTraining } from '../game/training';
import { recordsShown } from '../game/rooms';
import type { VillageObject } from '../data/village';
import type { BiomeId } from '../data/biomes';
import { renderPvp } from './pvpMenu';
import { showWarTable } from './warTable';
import { BANNER_ICONS, TABLE_BIOMES } from './warTableIcons';
import { frameTable } from './warTableMotion';
import { steelTitle } from './coopArt';
import { visitedHome } from '../game/home';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

let shown: VillageObject | null = null;
let closed: (o: VillageObject) => void = () => undefined;

/** `onClose` told when a card is put away by its own Leave (the village forgets what it opened); `pickBiome` when the
 *  War Table picks a battleground. */
export function initVillageCard(onClose: (o: VillageObject) => void, pickBiome: (id: BiomeId) => void): void {
  closed = onClose;
  const biomes = $('#opt-biome');
  biomes.innerHTML = TABLE_BIOMES.map((id) => `<button data-b="${id}" aria-label="${BIOMES[id].title}">
    <span class="war-standard">${BANNER_ICONS[id]}<span>${BIOMES[id].title}</span></span></button>`).join('');
  biomes.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    b.onclick = () => {
      sfx.click();
      pickBiome(b.dataset.b as BiomeId);
      renderLobbyOptions();
    };
  });
  $('#vcard .vc-skip').onclick = () => { sfx.click(); skipTraining(); };
  on('trainingChanged', () => { if (shown?.use === 'portal' || shown?.use === 'warTable') renderLobbyOptions(); });
  $('#vcard .vc-close').onclick = () => { sfx.click(); const o = shown; showVillageCard(null); if (o) closed(o); };
}

/** The card `o` opens (a portal's, the chronicle's) shown, or none. */
export function showVillageCard(o: VillageObject | null): void {
  if (shown?.use === 'warTable' || o?.use === 'warTable') frameTable(o?.use === 'warTable' ? o : null);
  shown = o;
  $('.menu-crest').classList.toggle('hidden', o?.use === 'warTable');
  const card = $('#vcard');
  card.classList.remove('war-inspecting', 'war-west', 'war-east', 'war-gift');
  card.classList.toggle('hidden', !o);
  // (closed, the duel's menu gives back an ask's prompt it held to the screen's top)
  if (!o) { card.dataset.war = 'off'; delete card.dataset.mode; renderPvp(); return; }
  const page = o.use === 'portal' || o.use === 'warTable' ? 'portal' : o.use === 'pvp' ? 'pvp' : o.use === 'records' ? 'records' : 'chronicle';
  card.querySelectorAll<HTMLElement>('.vc-grounds, .vc-war').forEach((row) => row.classList.toggle('hidden', o.use !== 'warTable'));
  // (the starting wave, which a timed mode of the war table's hides: shown again for any card, the table's sets its own)
  card.querySelectorAll<HTMLElement>('.vc-wave').forEach((row) => row.classList.remove('hidden'));
  card.dataset.war = o.use === 'warTable' ? 'on' : 'off';
  const close = $('.vc-close', card);
  close.textContent = o.use === 'warTable' ? '×' : 'Leave';
  close.setAttribute('aria-label', o.use === 'warTable' ? 'Close War Table' : 'Leave');
  if (o.use !== 'warTable') delete card.dataset.mode;
  card.dataset.page = page;
  const title = $('.vc-title', card);
  title.removeAttribute('aria-label');
  card.querySelectorAll<HTMLElement>('.vc-page').forEach((p) => p.classList.toggle('hidden', p.dataset.page !== page));
  if (o.use === 'portal' && o.biome) {
    title.textContent = BIOMES[o.biome].title;
    portalSub();
    renderLobbyOptions();
  } else if (o.use === 'warTable') {
    title.textContent = 'War Table';
    $('.vc-sub', card).textContent = 'Race the clock for a record, or set up a battle of your own.';
    showWarTable();
    renderLobbyOptions();
  } else if (o.use === 'pvp') {
    title.textContent = 'A Duel';
    $('.vc-sub', card).textContent = 'Hero against hero, no foes between them.';
    renderPvp();
  } else if (o.use === 'records') {
    title.setAttribute('aria-label', o.name);
    title.innerHTML = steelTitle('Great Ledger');
    const owner = visitedHome();
    $('.vc-sub', card).textContent = owner ? `${owner.name}’s Homestead` : `The deeds of save slot ${saveSlot()}`;
    renderBook($('.rec-book', card));
  } else {
    title.setAttribute('aria-label', o.name);
    title.innerHTML = steelTitle('Chronicle');
    $('.vc-sub', card).textContent = `${CLASSES[G.profile.classId].name} · Save slot ${saveSlot()}`;
  }
}

/** a lab canary's switch: off, a portal's card says the run's rule in a Versus room too, as it did */
export const PORTAL_SIDES = { said: true };

/** A portal's line under its name: a Versus room's sides in numbers, else the run's rule (`versusCard.ts`). */
function portalSub(): void {
  if (shown?.use !== 'portal') return;
  const sides = PORTAL_SIDES.said ? versusCardLine() : null;
  $('.vc-sub', $('#vcard')).textContent = sides ?? 'Every wave, bank what you found or fight on for more.';
}
// (said again as the room's sides or its AI heroes change, which render the lobby's options)
onLobbyRender(portalSub);

/** The great ledger's pages as the house of records shows them (game/rooms.ts `recordsShown`), each a board of rows. */
function renderBook(book: HTMLElement): void {
  const shown = recordsShown();
  const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
  book.innerHTML = [[shown.feats, shown.bests], [shown.left], [shown.right]].map(boards =>
    '<section>' + boards.map(b => `<h3>${esc(b.title)}</h3><div class="rec-line"></div><dl>${
      b.rows.map(([words, figure]) => `<dt>${esc(words)}</dt><dd>${esc(figure)}</dd>`).join('')}</dl>`).join('') + '</section>',
  ).join('');
}

/** The object whose card is shown, if any. */
export const villageCardOf = (): VillageObject | null => shown;
