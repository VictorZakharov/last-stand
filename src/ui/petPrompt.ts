// The invitation floats above the animal. The selection and Leave stay put while the camera moves.
import { input } from '../core/input';
import { Panel } from './kit/panel';
import { pressable } from './kit/press';
import { project } from './floaters';
import { uiScales } from './scale';

export type PetChoice = 'meet' | 'pet' | 'fetch' | 'leave';
type Choices = Partial<Record<PetChoice, string>>;

function make(choose: (action: PetChoice) => void) {
  const root = new Panel(null, { position: 'absolute', alignItems: 'center', gap: 4, padding: 4, border: 1 },
    { radius: 9, fill: ['#302519', '#150f0c'], border: '#b69762' });
  const buttons = (['meet', 'pet', 'fetch', 'leave'] as const).map((key) => {
    const panel = new Panel(root, { alignItems: 'center', justify: 'center' }, { radius: 5 });
    const label = new Panel(panel);
    const mirror = document.createElement('button');
    pressable({ panel, mirror, press: () => choose(key), shows: state => {
      panel.look({ fill: state === 'down' ? '#745433' : state === 'hover' ? '#62472c' : '#37291e' });
    } });
    return { key, panel, label, mirror };
  });
  return { root, buttons };
}

let drawn: ReturnType<typeof make> | undefined;

/** No page overlay. Both touch and mouse go through the engine's own hit testing. */
export function petPrompt(options: Choices | null, choose: (action: PetChoice) => void,
    point?: { x: number; y: number; z: number }): void {
  if (!options) { drawn?.root.show(false); return; }
  drawn ??= make(choose);
  const k = uiScales.hud, touch = input.touchMode;
  const w = innerWidth / k, h = innerHeight / k;
  const at = point && project(point.x, point.y, point.z);
  const anchor = at && !at.behind && at.x >= 0 && at.x <= innerWidth && at.y >= 0 && at.y <= innerHeight;
  const height = Math.max(36, (touch ? 44 : 30) / k);
  const count = Object.keys(options).length;
  const width = Math.min(w - 16, options.meet ? Math.max(108, 82 / k) : count * Math.max(96, 80 / k) + 20);
  const x = anchor ? at.x / k : w / 2;
  const y = anchor ? at.y / k - height - 16 : h * (options.meet ? 0.34 : 0.82);
  drawn.root.show(true).style({ width, inset: [Math.max(8, Math.min(h - height - 24, y)),
    'auto', 'auto', Math.max(8, Math.min(w - width - 8, x - width / 2))] });
  for (const { key, label, panel, mirror } of drawn.buttons) {
    const word = options[key];
    panel.show(!!word);
    if (!word) continue;
    panel.style({ width: (width - 10 - 4 * (count - 1)) / count, height });
    if (mirror.textContent !== word) mirror.textContent = word;
    label.say(word, { face: 'body', size: Math.max(16, 14 / k), weight: 700, color: key === 'leave' ? '#eee0c9' : '#ffe1a0' });
  }
}
