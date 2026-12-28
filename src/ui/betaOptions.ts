// The pause menu's Beta features (Settings): the features still being built that a player may switch on early
// (core/betaFeatures.ts), each a row with On and Off. The choice is saved to the player's account. What a feature adds
// is built as the game loads, so a choice holds from the next load, and Reload shows beside it while it differs from
// what's running: in the lobby alone, as a reload in a run loses all that isn't banked.
import { sfx } from '../core/audio';
import { BETA_FEATURES, betaPending, betaWanted, chooseBeta } from '../core/betaFeatures';
import { cloudTouched } from '../loot/cloud';
import { G } from '../state';

const reloadButton = (): HTMLButtonElement | null => document.querySelector('#btn-beta-reload');

/** The rows as the player's choices stand, and Reload while one waits for it. */
export function renderBetaOptions(): void {
  for (const feature of BETA_FEATURES) {
    const wanted = betaWanted(feature) ? 'on' : 'off';
    for (const button of document.querySelectorAll<HTMLElement>(`#opt-beta-${feature} button`)) {
      button.classList.toggle('active', button.dataset.g === wanted);
    }
  }
  const reload = reloadButton();
  if (!reload) return;
  const inLobby = G.mode === 'menu';
  reload.classList.toggle('hidden', !BETA_FEATURES.some(betaPending));
  reload.disabled = !inLobby;
  reload.textContent = inLobby ? 'Reload to apply' : 'From your next visit';
}

/** Wires each feature's On and Off, and Reload. */
export function initBetaOptions(): void {
  for (const feature of BETA_FEATURES) {
    for (const button of document.querySelectorAll<HTMLElement>(`#opt-beta-${feature} button`)) {
      button.onclick = () => {
        sfx.click();
        chooseBeta(feature, button.dataset.g === 'on');
        cloudTouched();
        renderBetaOptions();
      };
    }
  }
  const reload = reloadButton();
  if (reload) {
    reload.onclick = () => {
      if (G.mode !== 'menu') return;
      sfx.click();
      location.reload();
    };
  }
  renderBetaOptions();
}
