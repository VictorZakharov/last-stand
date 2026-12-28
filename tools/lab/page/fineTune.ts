// The Dev panel's Fine tune (src/dev/tune.ts) through its own page: each group's every slider moved and read back in
// the game's own numbers, and Reset putting them all back.
import { tuned } from '../../../src/core/tuning';

/** The section opened, each group's sliders moved and put back: how many dials there are, and what went wrong. */
export async function fineTuned(settle: () => Promise<void>,
  canary: boolean): Promise<{ dials: number; problems: string[] }> {
  const problems: string[] = [];
  const pick = document.querySelector<HTMLSelectElement>('#dev-panel [data-tune=group]');
  const reset = document.querySelector<HTMLButtonElement>('#dev-panel [data-tune=reset]');
  if (!pick || !reset) return { dials: 0, problems: ['the Fine tune section is missing'] };
  pick.closest('details')!.open = true;
  let dials = 0;
  for (const { value, text } of [...pick.options]) {
    pick.value = value;
    pick.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    const sliders = [...document.querySelectorAll<HTMLInputElement>('#dev-panel [data-dial]')];
    if (!sliders.length) problems.push(`Fine tune has no dials for ${text}`);
    const own = sliders.map((slider) => tuned(slider.dataset.dial!)[0]);
    for (const [k, slider] of sliders.entries()) {
      const path = slider.dataset.dial!;
      const least = Number(slider.min), most = Number(slider.max);
      if (own[k] < least || own[k] > most) problems.push(`${path} is ${own[k]}, off its slider (${least} to ${most})`);
      slider.value = String(own[k] - least > most - own[k] ? least : most);
      if (!canary) slider.dispatchEvent(new Event('input', { bubbles: true }));
      if (tuned(path)[0] !== Number(slider.value)) problems.push(`${path}'s slider did not move it`);
    }
    reset.click();
    await settle();
    const back = sliders.every((slider, k) => tuned(slider.dataset.dial!)[0] === own[k]);
    if (!back) problems.push(`Reset did not put ${text}'s numbers back`);
    dials += sliders.length;
  }
  return { dials, problems };
}
