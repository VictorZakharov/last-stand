// The ale's buttons (game/drinkChoice.ts): Drink and Put down at the screen's foot while the hero holds a mug of the
// tavern's ale he hasn't drunk yet, shown and hidden each frame as the tavern offers the choice; a click or a tap picks
// (E and F are the tavern's own to hear). From Kenneth's round 3. And while the ale's boost waits for his next run, a
// line at the screen's top saying so (Kenneth's round 4: he hadn't noticed it), naming the beer.
import { drinkChoice, type DrinkPick } from '../../../game/drinkChoice';
import { aleBoost } from '../../../game/aleBoost';
import { BREWS } from '../../../data/tavern';
import { G } from '../../../state';
import { screen } from '../../screenKit';

let box: HTMLElement | null = null, shown = false, fortified: HTMLElement | null = null, told = '';
/** each button's offer as last shown (E drinks, F puts it down): a button not on offer is greyed, its key hidden, so
 *  the screen never shows a second E beside a seat's or a villager's */
let drinkOn = true, downOn = true, holdingCup = false;

/** what waits for his next run, in its parts (the beer, what it gives, when), null with nothing */
function boostTold(): { name: string; gives: string; when: string } | null {
  if (!aleBoost.waiting) return null;
  const { def, gives, waves } = BREWS[aleBoost.brew];
  return { name: def.name, gives, when: `next run, ${waves} waves` };
}

screen({
  init() {
    box = document.getElementById('drink-choice');
    fortified = document.getElementById('ale-fortified');
    if (!box) return;
    for (const button of box.querySelectorAll<HTMLButtonElement>('.dc-btn')) {
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        if (drinkChoice.cup) drinkChoice.cup();
        else drinkChoice.choose(button.dataset.pick as DrinkPick);
        button.blur();
      });
      // (a press on a button is the button's, never the game's beneath it)
      button.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
  },
  frame() {
    // (his boost told while it waits for his run, in the village: the run's HUD says it from the run's start)
    const boost = G.mode === 'menu' ? boostTold() : null;
    const line = boost ? `${boost.name}|${boost.gives}|${boost.when}` : '';
    if (fortified && line !== told) {
      told = line;
      if (boost) {
        for (const [part, words] of Object.entries(boost)) fortified.querySelector(`.af-${part}`)!.textContent = words;
      }
      fortified.classList.toggle('hidden', !line);
    }
    if (!box) return;
    const cup = !!drinkChoice.cup;
    if (holdingCup !== cup) {
      holdingCup = cup;
      box.setAttribute('aria-label', cup ? 'Your cup' : 'Your ale');
      box.querySelector('[data-pick="drink"] .k')!.textContent = cup ? 'F' : 'E';
      box.querySelector('[data-pick="down"]')!.classList.toggle('hidden', cup);
    }
    if (drinkOn !== (cup || drinkChoice.eDrinks)) {
      drinkOn = cup || drinkChoice.eDrinks;
      box.querySelector('[data-pick="drink"]')?.classList.toggle('off', !drinkOn);
    }
    if (downOn !== drinkChoice.downable) {
      downOn = drinkChoice.downable;
      box.querySelector('[data-pick="down"]')?.classList.toggle('off', !downOn);
    }
    if (shown === (cup || drinkChoice.shown)) return;
    shown = cup || drinkChoice.shown;
    box.classList.toggle('hidden', !shown);
  },
});
