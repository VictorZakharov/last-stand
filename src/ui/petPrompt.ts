// A single invitation over the animal. Once opened the choices stay in reach while the camera moves.
import { input } from '../core/input';
import { Panel } from './kit/panel';
import { pressable } from './kit/press';
import { project } from './floaters';
import { uiScales } from './scale';

export type PetChoice = 'meet' | 'pet' | 'fetch' | 'treat' | 'leave';
type Choices = Partial<Record<PetChoice, string>>;
const keys = { meet: 'E', pet: '1', fetch: '2', treat: '3', leave: 'Esc' };

const actions = ['meet', 'pet', 'fetch', 'treat', 'leave'] as const;

// Single-ink sign painting. Each stamp is cached with the UI atlas at the HUD scale.
function stamp(key: PetChoice, c: CanvasRenderingContext2D) {
  c.strokeStyle = c.fillStyle = key === 'leave' ? '#bcae97' : '#efc883';
  c.lineWidth = 1.75;
  c.lineJoin = c.lineCap = 'round';
  const path = (d: string) => c.stroke(new Path2D(d));
  if (key === 'fetch') {
    path('M22 12a10 10 0 1 1-20 0a10 10 0 0 1 20 0 M5 5Q15 9 9 21 M15 3Q10 14 20 18');
  } else if (key === 'treat') {
    path('M3 6Q6 2 10 5H14Q18 2 21 6Q24 9 21 12Q24 16 20 19Q16 22 14 19H10Q6 22 3 18Q0 15 3 12Q0 9 3 6Z');
    c.fill(new Path2D('M12 16C1 8 11 7 12 10C14 7 23 8 12 16Z'));
  } else if (key === 'leave') {
    path('M8 5L2 11L8 17 M2 11H15Q21 11 21 17V19');
  } else {
    c.fill(new Path2D('M12 11C7 11 1 21 7 21Q12 19 17 21C23 21 17 11 12 11'));
    for (const x of [4, 9, 15, 20]) {
      c.beginPath();
      c.ellipse(x, x === 4 || x === 20 ? 10 : 5, 2.1, 3.2, (x - 12) / 17, 0, Math.PI * 2);
      c.fill();
    }
  }
}

function make(choose: (action: PetChoice) => void) {
  const root = new Panel(null, { position: 'absolute', direction: 'column', alignItems: 'center',
    gap: 5, padding: 7, border: 1 }, { radius: 7, fill: ['#28221bf7', '#120f0bf9'], border: '#937449' });
  const heading = new Panel(root, { alignItems: 'center', justify: 'center', direction: 'row', gap: 10 });
  const title = new Panel(heading);
  const bond = new Panel(heading, { padding: [2, 7], border: 1 },
    { radius: 10, border: '#778562', fill: '#23372e' });
  const friend = new Panel(bond);
  const rule = new Panel(root, { height: 1 }, { fill: '#9c7948' });
  const rows = [0, 1].map(() => new Panel(root, { justify: 'center', gap: 4 }));
  const buttons = actions.map(key => {
    const secondary = key === 'leave';
    const panel = new Panel(rows[key === 'leave' || key === 'treat' ? 1 : 0],
      { alignItems: 'center', justify: 'center', direction: 'row', border: 1 },
      { radius: 4, border: secondary ? '#503f30' : '#795c38' });
    const icon = new Panel(panel);
    icon.picture('pet-stamp-' + key, 24, 24, c => stamp(key, c), true);
    // Grow the text's container, never the glyph atlas quad.
    const wordBox = new Panel(panel, { direction: 'row', alignItems: 'center' });
    const label = new Panel(wordBox);
    const cap = new Panel(panel, { alignItems: 'center', justify: 'center', border: 1 },
      { radius: 4, border: '#99794b', fill: '#18140f' });
    const shortcut = new Panel(cap);
    const mirror = document.createElement('button');
    pressable({ panel, mirror, press: () => choose(key), shows: state => {
      panel.look({ fill: state === 'down' ? '#855a27' : state === 'hover' ? '#634527'
        : secondary ? '#201a14' : ['#403223', '#302318'] });
    } });
    return { key, panel, cap, shortcut, label, mirror, wordBox, icon };
  });
  return { root, rows, heading, rule, title, bond, friend, buttons };
}

let drawn: ReturnType<typeof make> | undefined;
export function petButton(key: PetChoice) {
  return drawn?.buttons.find(b => b.key === key)?.panel.rect();
}

/** Dialogue down the free side of the shot. On narrow screens, two short rows at its foot. */
export function petPrompt(options: Choices | null, choose: (action: PetChoice) => void,
    point?: { x: number; y: number; z: number }, title?: string): void {
  if (!options) { drawn?.root.show(false); return; }
  const k = uiScales.hud, touch = input.touchMode;
  const w = innerWidth / k, h = innerHeight / k;
  const at = point && project(point.x, point.y, point.z);
  const anchor = at && !at.behind && at.x >= 0 && at.x <= innerWidth && at.y >= 0 && at.y <= innerHeight;
  const size = Math.max(17, 14 / k), height = Math.max(39, (touch ? 46 : 34) / k);
  const count = Object.keys(options).length, menu = !!options.pet;
  const head = title ? size * 1.65 : 0;
  const side = menu && w > h * 1.12 && w > size * 34 && h > head + height * count + 62;
  const wide = menu && !side;
  const width = Math.min(w - 16, size * (side ? 14.7 : wide ? 21 : title ? 15 : options.meet ? 9.7 : 8.8));
  const tall = 16 + (title ? head + 11 : 0) + (wide ? 2 : count) * (height + 4) - 4 + (menu ? 1 : 0);
  const left = side ? w * 0.967 - width : (anchor ? at.x / k : w / 2) - width / 2;
  const top = side ? (h - tall) / 2 : anchor ? at.y / k - tall - 8 : options.meet ? h * 0.25 : h * 0.956 - tall;
  drawn ??= make(choose);
  drawn.root.show(true).style({ width, inset: [Math.max(8, Math.min(h - tall - 8, top)),
    'auto', 'auto', Math.max(8, Math.min(w - width - 8, left))] });
  drawn.heading.show(!!title).style({ height: head });
  drawn.rule.show(!!title).style({ width: width - 20 });
  if (title) {
    const [who, bond] = title.split('  ·  ');
    drawn.title.say(who, { face: menu ? 'display' : 'body', size: menu ? size * 1.13 : size, weight: 700, color: '#ffe5ae' });
    drawn.bond.show(!!bond);
    if (bond) drawn.friend.say(bond, { face: 'body', size: size * 0.83, weight: 700, color: '#ddecb5' });
  }
  drawn.rows[0].show(menu || !!options.meet);
  drawn.rows[1].show(!options.meet);
  for (const row of drawn.rows) row.style({ direction: wide ? 'row' : 'column' });
  for (const { key, label, cap, shortcut, panel, mirror, wordBox, icon } of drawn.buttons) {
    const word = options[key];
    panel.show(!!word);
    if (!word) continue;
    const two = wide && (!!options.fetch || key !== 'pet');
    const rowWidth = two ? (width - 20) / 2 : width - 16;
    panel.style({ width: rowWidth, height, padding: [0, side ? 13 : 5], gap: side ? 12 : 6 });
    icon.show(rowWidth > size * (touch ? 7.2 : 9.6));
    wordBox.style({ grow: side ? 1 : 0 });
    const hot = key === 'treat' && !options.fetch ? '2' : keys[key];
    cap.show(!touch).style({ width: size * (hot === 'Esc' ? 2 : 1.35), height: size * 1.35 });
    if (!touch) shortcut.say(hot, { face: 'body', size: size * 0.84, weight: 700, color: '#f5d89f' });
    if (mirror.textContent !== word) mirror.textContent = word;
    label.say(word, { face: 'body', size, weight: 700, color: key === 'leave' ? '#cec1ab' : '#fff0ce' });
  }
}
