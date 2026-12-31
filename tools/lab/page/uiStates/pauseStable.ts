// Hold the layout to the actual rectangles the player can click. Run the
// narrowest and widest live readings without requiring an HDR monitor.
import { drawnFor, wordsCut } from '../../../../src/ui/kit/press';
import { pauseTab } from '../../../../src/ui/menus';
import { plantInPause } from '../../../../src/ui/pauseSheet';
import { boxOf } from '../lab';
import { closePause, openPause } from '../uiPause';
import { caught, type Steps } from '../uiKit';

const shift = { name: 'control moved', what: 'the Auto button growing with its reading' };
function geometry(el: Element) {
  const { x, y, width, height } = boxOf(el);
  const label = el.querySelector(':scope > span');
  const words = label ? boxOf(label) : el.matches('.seg button') && drawnFor(el)?.inside.find(
    p => p.said && !p.said.startsWith('painted ') && !p.said.startsWith('mark '))?.rect();
  return { x, y, width, height, label: words ? words.x : x };
}
const STATE: Steps = {
  order: 38,
  open: () => openPause('performance', false),
  close: closePause,
  async check(canary, lab) {
    const problems: string[] = [];
    const lines: string[] = [];
    for (const page of ['performance', 'settings'] as const) {
      pauseTab(page);
      await lab.step(5);
      const root = document.querySelector('#pause [data-pause-page="' + page + '"]')!;
      const advanced = root.querySelector('details');
      const open = advanced?.open;
      if (advanced) advanced.open = true;
      await lab.step(10);
      const labels = Array.from(root.querySelectorAll('.seg small, .opt-level output'));
      const initial = labels.map(el => el.textContent);
      const buttons = Array.from(root.querySelectorAll('.seg button'));
      const active = buttons.filter(el => el.classList.contains('active'));
      const controls = Array.from(root.querySelectorAll('.seg, .seg button, input, output, .btn, .cc-swatch'))
        .filter(el => boxOf(el).width > 0);
      const boxes = controls.map(geometry);
      if (!controls.length || !labels.length) problems.push(page + ' not exercised');
      let worst = 0, offender = '';
      let restore: (() => void) | null = null;
      try {
        for (const wide of [true, false]) {
          if (canary && wide && page === 'performance') {
            restore = plantInPause([{ at: '#opt-resolution button:first-child', box: { width: 160 } }]);
          }
          for (const el of labels) {
            el.textContent = el.matches('output')
              ? (el.id === 'opt-hour-value' ? wide ? 'Auto 22:00' : '1:00' : wide ? '100%' : '0%')
              : !wide ? '' : el.closest('#opt-hdr') ? ' (not in this browser)'
                : el.closest('#opt-quality') ? ' (Very low)' : ' (100%)';
          }
          for (const el of buttons)
            el.classList.toggle('active', wide ? !el.previousElementSibling : !el.nextElementSibling);
          for (let frame = 0; frame < 4; frame++) {
            await lab.step(1);
            if (wide && frame === 3) {
              for (const label of labels) if (wordsCut(label)) problems.push('clipped reading ' + label.textContent);
            }
            controls.forEach((el, i) => {
              const r = geometry(el), start = boxes[i];
              for (const k of ['x', 'y', 'width', 'height', 'label'] as const) {
                const d = Math.abs(r[k] - start[k]);
                if (d <= worst) continue;
                worst = d;
                offender = (el.id || el.closest('[id]')?.id || el.tagName) + ' ' + k + ' ' + start[k] + ' to ' + r[k];
              }
            });
          }
        }
      } finally {
        restore?.();
        labels.forEach((el, i) => { el.textContent = initial[i]; });
        for (const el of buttons) el.classList.toggle('active', active.includes(el));
        if (advanced) advanced.open = !!open;
      }
      lines.push(
        '  ' + page + ' control layout, ' + controls.length + ' measured, max change ' + worst + ' px ' + offender
      );
      if (worst > 0.1) problems.push(shift.name + ' ' + offender + ' by ' + worst + ' px');
    }
    pauseTab('performance');
    await lab.step(4);
    return { lines, problems };
  },
  canary: caught(shift),
};
export default STATE;
