// The hero selection screen's Look page (`.hs-look`, ui/heroSelect.ts): the hero in focus's looks (data/heroLooks.ts),
// a button each with what sets him apart, and the hair colours, a swatch each and his look's own first. A pick is kept
// in his profile in the save slot in play (`pickLook`, game/looks.ts) and shown on him at once: a hair colour
// at once, a head on the live rig once it's grown while its animation continues (`restyleHallHero`). The lobby's own
// hero takes it as the screen closes (main.ts `restyleHero`). Buttons alone, so a tap is a click on touch.
import { CLASSES } from '../data/classes/index';
import { HAIR_COLOURS, lookDef, looksOf, type HeroLook } from '../data/heroLooks';
import { type HallHero, hallSlots, hallFocus, hallHeroRestyling, restyleHallHero } from '../game/hall';
import { lookHead, pickLook, profileLook } from '../game/looks';
import { sfx } from '../core/audio';
import { grownOn } from '../entities/models/person/heroHead';

// Scoped to this opening of the hall. Returning to a hero shows his actual status.
const picked = new WeakSet<HallHero>();

/** the page's root */
const page = (): HTMLElement => document.querySelector<HTMLElement>('#heroes .hs-look')!;

/** A hair colour as a swatch shows it: lifted, as it reads lit. */
const swatchOf = (rgb: readonly number[]): string => `rgb(${rgb.map((c) => Math.round(Math.min(1, c * 2.3) * 255)).join(' ')})`;

/** The page drawn for the hero in focus (his looks, his hair, which are picked, whether his head is on its way). */
export function renderHeroLook(): void {
  const root = page();
  const hero = hallSlots()[hallFocus()]?.hero;
  if (!root || !hero) return;
  const { id, profile } = hero, model = CLASSES[id].model, look = profileLook(profile);
  const own = lookDef(model, look.preset)!.hair;
  const busy = hallHeroRestyling(id);
  // Only a new class needs new controls. Preserve the focused button and the scroll
  // position through both the pick and the worker's reply, even on rapid switches.
  if (root.dataset.hero !== id) {
    const presets = looksOf(model).map((def) =>
      `<button type="button" class="hl-preset" role="radio" data-look="${def.id}">`
      + `<b>${def.name}</b><span>${def.blurb}</span></button>`).join('');
    const swatch = (hair: string, name: string, rgb: readonly number[]) =>
      `<button type="button" class="hl-swatch${hair ? '' : ' hl-own'}" role="radio" data-hair="${hair}"`
      + ` title="${name}" aria-label="${name}" style="--swatch:${swatchOf(rgb)}"></button>`;
    root.innerHTML = '<div class="hs-label hl-status" role="status" aria-live="polite" aria-atomic="true">Look</div>'
      + `<div class="hl-presets" role="radiogroup" aria-label="Look">${presets}</div>`
      + '<div class="hs-label">Hair colour</div>'
      + `<div class="hl-hairs" role="radiogroup" aria-label="Hair colour">${swatch('', 'His own', own)}`
      + HAIR_COLOURS.map((c) => swatch(c.id, c.name, c.rgb)).join('') + '</div><p class="hl-note"></p>';
    root.dataset.hero = id;
  }
  const status = root.querySelector<HTMLElement>('.hl-status')!;
  const head = grownOn(hero.player.model);
  const label = busy ? loadingLabel(hero) : !picked.has(hero) ? 'Look'
    : head?.who === lookHead(id, look) ? 'Look · Loaded' : 'Look · Failed';
  if (status.textContent !== label) status.textContent = label;
  for (const b of root.querySelectorAll<HTMLButtonElement>('.hl-preset')) {
    const on = b.dataset.look === look.preset;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
    b.setAttribute('aria-busy', String(on && busy));
    b.classList.toggle('busy', on && busy);
    b.onclick = () => pick({ ...look, preset: b.dataset.look! });
  }
  for (const b of root.querySelectorAll<HTMLButtonElement>('.hl-swatch')) {
    const hair = b.dataset.hair || null;
    if (!hair) b.style.setProperty('--swatch', swatchOf(own));
    b.setAttribute('aria-checked', String(look.hair === hair));
    b.onclick = () => pick({ ...look, hair });
  }
  root.querySelector('.hl-note')!.textContent = `${hairName(look)} hair, brows and beard`;
}

const loadingLabel = (hero: HallHero): string => {
  const stage = grownOn(hero.player.model)?.stage || 1;
  return `Loading ${stage}/3 · ${['Face', 'Hair and gear', 'Finishing'][stage - 1]}`;
};

/** Update just the live label as the worker, rig and GPU finish their parts. */
export function lookProgress(hero: HallHero): void {
  const status = page().querySelector('.hl-status');
  const label = loadingLabel(hero);
  if (status && status.textContent !== label) status.textContent = label;
}

/** What the hair colour picked is called. */
const hairName = (look: HeroLook): string => (look.hair ? HAIR_COLOURS.find((c) => c.id === look.hair)!.name : 'His own');

/** `look` picked for the hero in focus: kept, shown on him, the page drawn again now and once he stands in it. */
function pick(look: HeroLook): void {
  const hero = hallSlots()[hallFocus()]?.hero;
  if (!hero) return;
  const was = profileLook(hero.profile);
  if (was.preset === look.preset && was.hair === look.hair) return;
  sfx.click();
  if (was.preset !== look.preset) picked.add(hero);
  pickLook(hero.profile, look);
  const done = restyleHallHero(hero.id);
  renderHeroLook();
  void done.then(() => {
    if (hallSlots()[hallFocus()]?.hero === hero) renderHeroLook();
  });
}
