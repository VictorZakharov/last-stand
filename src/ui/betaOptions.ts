// The pause menu's Beta features (Settings): the features still being built that a player may switch on early
// (core/betaFeatures.ts), each a row with On and Off. A choice takes effect as it's made and is saved to the player's
// account. In a party everyone plays by the host's choices, so the rows show those and can't be changed till he
// leaves it.
import { sfx } from '../core/audio';
import {
  BETA_FEATURES, betaEntry, betaOn, betaToldEntry, betasHeld, chooseBeta, onBetaChange, readBetasAgain, type BetaFeature,
} from '../core/betaFeatures';
import { cloudTouched } from '../loot/cloud';
import { isHost } from '../net/role';

const buttonsOf = (feature: BetaFeature): NodeListOf<HTMLButtonElement> =>
  document.querySelectorAll<HTMLButtonElement>(`#opt-beta-${feature} button`);

/** The rows as the features stand now. */
export function renderBetaOptions(): void {
  const held = betasHeld();
  for (const feature of BETA_FEATURES) {
    const now = betaOn(feature) ? 'on' : 'off';
    document.querySelector(`#opt-beta-${feature}`)?.classList.toggle('held', held);
    for (const button of buttonsOf(feature)) {
      button.classList.toggle('active', button.dataset.g === now);
      button.disabled = held;
    }
  }
  const why = document.querySelector('#beta-held');
  why?.classList.toggle('hidden', !held);
  // (told that it's the host's choice, the host himself would take it for one he can make now)
  if (held && why) why.textContent = isHost() ? 'Locked in a party' : 'The host\'s choice';
}

/** The player's choice for `feature`, made here: in effect at once, and sent up with their account. */
export function chooseBetaFor(feature: BetaFeature, on: boolean): void {
  chooseBeta(feature, on);
  cloudTouched();
}

/** Wires each feature's On and Off, kept as the features stand however they change. */
export function initBetaOptions(): void {
  for (const feature of BETA_FEATURES) {
    for (const button of buttonsOf(feature)) {
      button.onclick = () => {
        sfx.click();
        chooseBetaFor(feature, button.dataset.g === 'on');
      };
    }
  }
  onBetaChange(renderBetaOptions);
  // (chosen in another tab of the game, or all its storage cleared there: no key)
  addEventListener('storage', ({ key }) => {
    if (key === null || BETA_FEATURES.some(f => key === betaEntry(f) || key === betaToldEntry(f))) readBetasAgain();
  });
  renderBetaOptions();
}
