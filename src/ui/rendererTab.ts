// The pause menu's Renderer toggle (Performance tab): lets players and testers switch between WebGPU (default)
// and WebGL2 on devices that support both, persisting the choice in a cookie and offering a one-click Reload
// button when the selected backend differs from the active one. Hidden on devices that cannot use both backends.
import { sfx } from '../core/audio';
import { resetAutoQualityCookies } from '../core/quality';
import {
  hasWebGpu, keptRendererChoice, queryRendererChoice, setRendererChoice, type RendererBackend,
} from '../core/rendererChoice';
import { RUST } from '../engine';

const $ = <T extends HTMLElement = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;

let selected: RendererBackend = 'webgpu';

function render(): void {
  document.querySelectorAll<HTMLElement>('#opt-renderer button').forEach((button) => {
    button.classList.toggle('active', button.dataset.renderer === selected);
  });
  const pending = selected !== RUST.backend;
  $('#btn-renderer-reload').classList.toggle('hidden', !pending);
}

/** Reloads onto the newly chosen renderer, dropping any conflicting `?renderer=` query override first. */
function reloadForRenderer(): void {
  if (queryRendererChoice() !== null) {
    const url = new URL(location.href);
    url.searchParams.delete('renderer');
    location.href = url.toString();
    return;
  }
  location.reload();
}

/** Wires the Performance tab's WebGPU / WebGL2 toggle when this device supports both backends. */
export function initRendererTab(): void {
  const row = document.getElementById('row-renderer');
  if (!row) return;
  // Avoid spinning up a throwaway WebGL2 context (~170 ms) during WebGPU boot just to populate a hidden tab.
  const both = hasWebGpu() && !RUST.webgpuUnavailable && typeof WebGL2RenderingContext !== 'undefined';
  row.classList.toggle('hidden', !both);
  if (!both) return;
  selected = keptRendererChoice();
  document.querySelectorAll<HTMLElement>('#opt-renderer button').forEach((button) => {
    button.onclick = () => {
      const choice = button.dataset.renderer as RendererBackend;
      if (choice !== 'webgpu' && choice !== 'webgl2') return;
      sfx.click();
      selected = choice;
      setRendererChoice(choice);
      render();
    };
  });
  $('#btn-renderer-reload').onclick = () => {
    sfx.click();
    resetAutoQualityCookies();
    reloadForRenderer();
  };
  render();
}
