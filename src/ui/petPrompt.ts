// A single invitation over the animal. Once opened the choices stay in reach while the camera moves.
import { input } from '../core/input';
import { Panel } from './kit/panel';
import { pressable } from './kit/press';
import { project } from './floaters';
import { uiScales } from './scale';

export type PetChoice = 'meet' | 'pet' | 'fetch' | 'treat' | 'leave';
type Choices = Partial<Record<PetChoice, string>>;
const keys = { meet: 'E', pet: '1', fetch: '2', treat: '3', leave: 'Esc' };

function make(choose: (action: PetChoice) => void, compact: boolean) {
  const root = new Panel(null, { position: 'absolute', direction: 'column', alignItems: 'center', gap: 6, padding: 6, border: 1 },
    { radius: 10, fill: ['#30261e', '#130f0d'], border: '#c49e5c' });
  const title = new Panel(root);
  const rows = [0, 1].map(() => new Panel(root, { direction: 'row', justify: 'center', gap: 6 }));
  const buttons = (['meet', 'pet', 'fetch', 'treat', 'leave'] as const).map(key => {
    const secondary = key === 'leave';
    const panel = new Panel(rows[compact && (key === 'leave' || key === 'treat') ? 1 : 0], { alignItems: 'center', justify: 'center', direction: 'row', gap: 7, border: 1 },
      { radius: 6, border: secondary ? '#665241' : '#947044' });
    const cap = new Panel(panel, { alignItems: 'center', justify: 'center' },
      { radius: 4, fill: secondary ? '#c6b8a2' : '#e9c780' });
    const shortcut = new Panel(cap);
    const label = new Panel(panel);
    const mirror = document.createElement('button');
    pressable({ panel, mirror, press: () => choose(key), shows: state => {
      panel.look({ fill: state === 'down' ? '#79502c' : state === 'hover' ? '#644528' : secondary ? '#211a16' : '#402e21' });
    } });
    return { key, panel, cap, shortcut, label, mirror };
  });
  return { root, rows, title, buttons };
}

const layouts = new Map<boolean, ReturnType<typeof make>>();
let drawn: ReturnType<typeof make> | undefined;

/** The same next-frame rectangle used by the engine's pointer hit test. */
export function petButton(key: PetChoice) {
  return drawn?.buttons.find(b => b.key === key)?.panel.rect();
}

/** Both touch and mouse go through the engine's own hit testing. */
export function petPrompt(options: Choices | null, choose: (action: PetChoice) => void,
    point?: { x: number; y: number; z: number }, title?: string): void {
  if (!options) { drawn?.root.show(false); return; }
  const k = uiScales.hud, touch = input.touchMode;
  const w = innerWidth / k, h = innerHeight / k;
  const at = point && project(point.x, point.y, point.z);
  const anchor = at && !at.behind && at.x >= 0 && at.x <= innerWidth && at.y >= 0 && at.y <= innerHeight;
  const size = Math.max(17, 14 / k), height = Math.max(38, (touch ? 46 : 34) / k);
  const count = Object.keys(options).length;
  const unit = size * (options.meet ? 9.6 : touch ? 6.6 : 8.25);
  const split = count > 2 && w < count * unit + 32;
  if (!layouts.has(split)) layouts.set(split, make(choose, split));
  const layout = layouts.get(split)!;
  if (layout !== drawn) drawn?.root.show(false);
  drawn = layout;
  const columns = split ? 2 : count;
  const width = Math.min(w - 16, Math.max(title ? title.length * size * 0.57 + 22 : 0, columns * unit + 14 + 6 * (columns - 1)));
  const tall = height * (split ? 2 : 1) + (split ? 6 : 0) + 14 + (title ? size * 1.5 + 6 : 0);
  const x = anchor ? at.x / k : w / 2;
  const y = anchor ? at.y / k - tall - 8 : h * (options.meet ? 0.34 : 0.85) - tall;
  drawn.root.show(true).style({ width, inset: [Math.max(8, Math.min(h - tall - 8, y)),
    'auto', 'auto', Math.max(8, Math.min(w - width - 8, x - width / 2))] });
  drawn.title.show(!!title);
  if (title) drawn.title.say(title, { face: 'body', size, weight: 700, color: '#edce91' });
  drawn.rows[1].show(split);
  for (const { key, label, cap, shortcut, panel, mirror } of drawn.buttons) {
    const word = options[key];
    panel.show(!!word);
    if (!word) continue;
    const row = split && (key === 'leave' || key === 'treat');
    const n = split && !row ? count - 2 : columns;
    panel.style({ width: (width - 14 - 6 * (n - 1)) / n, height });
    const hot = key === 'treat' && !options.fetch ? '2' : keys[key];
    cap.show(!touch).style({ width: size * (hot === 'Esc' ? 2 : 1.28), height: size * 1.28 });
    if (!touch) shortcut.say(hot, { face: 'body', size: size * 0.84, weight: 700, color: '#24190e' });
    if (mirror.textContent !== word) mirror.textContent = word;
    label.say(word, { face: 'body', size, weight: 700, color: key === 'leave' ? '#cec1ab' : '#fff0ce' });
  }
}
