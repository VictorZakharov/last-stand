import { Panel } from './kit/panel';
import { pressable, type PressState } from './kit/press';
import { ACCENT, FRAME } from './kit/theme';
import type { Dilemma } from '../data/neighbourDilemmas';
import type { Question } from '../game/neighbourMemory';
import { G } from '../state';
import { engraving, flourish } from './neighbourArt';

const topics: (Question | 'leave')[] = ['follow', 'first', 'second', 'work', 'advice', 'reply', 'thanks', 'leave'];
let answer: ((choice: Question | 'leave') => void) | undefined;
let card: ReturnType<typeof build> | undefined;

function build() {
  const root = new Panel(null, {
    position: 'absolute', inset: ['auto', 0, '12%', 0], alignItems: 'center', justify: 'center',
  });
  const box = new Panel(root, {
    width: '94%', maxWidth: 680, direction: 'column', alignItems: 'center', border: 1,
  }, {
    fill: ['rgba(28,30,36,.96)', 'rgba(13,15,20,.98)'], radius: 5, border: FRAME, hits: false,
    shadow: { blur: 12, y: 5, color: 'rgba(0,0,0,.52)' },
  });
  const heading = new Panel(box, {
    width: '100%', direction: 'row', alignItems: 'center', justify: 'center', gap: 12, padding: [11, 14, 0, 14],
  });
  flourish(heading, false);
  const who = new Panel(heading, { shrink: 0 });
  flourish(heading, true);
  const words = new Panel(box, { width: '100%', padding: [5, 19, 14, 19] });
  const strip = new Panel(box, { width: '100%', direction: 'column', border: [1, 0, 0, 0],
    gap: 5, padding: 6 }, { border: '#775d39', fill: '#0e1015' });
  const choices = document.getElementById('neighbour-choices')!;
  const caption = choices.querySelector('span')!;
  const follow = new Panel(strip, { width: '100%', direction: 'row' });
  const row = new Panel(strip, { width: '100%', direction: 'row', gap: 5 });
  const buttons = topics.map(key => {
    const mirror = choices.querySelector<HTMLButtonElement>('#neighbour-' + key)!;
    const longer = key === 'first' || key === 'second' || key === 'follow';
    const leave = key === 'leave';
    const panel = new Panel(key === 'follow' ? follow : row, {
      grow: 1, basis: 0, minWidth: 0, minHeight: key === 'follow' ? 60 : 70,
      direction: longer ? 'row' : 'column', justify: 'center', alignItems: 'center',
      gap: longer ? 7 : 3, padding: longer ? [8, 10] : [6, 2], border: 1,
    }, { radius: 3 });
    engraving(panel, key, longer ? 18 : 25);
    const label = new Panel(panel, longer ? { grow: 1, basis: 0, minWidth: 0 } : { width: '100%' });
    function write() {
      label.say(mirror.textContent ?? '', {
        face: 'body', size: 20, line: 1.08, weight: 600, color: leave ? '#d6c9b4' : '#fff1d2',
      }, longer ? 'left' : 'center');
    }
    function showPress(state: PressState) {
      const pressed = state === 'down';
      panel.look({
        fill: pressed ? ['#553414', '#825422'] : state === 'hover' ? ['#76562e', '#402b17'] :
          leave ? ['#23232a', '#18181d'] : ['#333849', '#1c202b'],
        border: state === 'none' ? (leave ? '#4e4540' : '#796142') : '#ffcf79',
      });
    }
    write();
    showPress('none');
    mirror.onclick = () => answer?.(key);
    pressable({ panel, mirror, shows: showPress });
    return { mirror, panel, key, write };
  });
  return { root, who, words, strip, follow, buttons, choices, caption };
}

/** Only an addressed speaker gets reply buttons. Overheard lines let
 * movement presses through to the ground below the caption. */
export function streetCaption(name = '', text = '', choose?: typeof answer, question?: string, asking?: Dilemma) {
  answer = choose;
  if (!name && !card) return;
  const c = card ??= build();
  // Leave room for the combat belt on the road.
  if (name) c.root.style({ inset: ['auto', 0, G.arena?.room === 'wagon' ? '19%' : '12%', 0] });
  c.choices.hidden = !name;
  c.caption.textContent = name ? name + ' — ' + text : '';
  c.root.show(!!name);
  c.strip.show(!!choose);
  c.follow.show(!!choose && !!question && !asking);
  for (const { mirror, panel, key, write } of c.buttons) {
    const suggestion = key === 'first' || key === 'second';
    const enabled = !!choose && (key === 'leave' || (asking ? suggestion :
      !suggestion && (key !== 'follow' || !!question)));
    mirror.hidden = mirror.disabled = !enabled;
    panel.show(enabled);
    if (key === 'leave') panel.style({ grow: asking ? 0 : 1, basis: asking ? 93 : 0 });
    if (enabled && (suggestion || key === 'follow')) {
      mirror.textContent = suggestion ? asking!.answers[key === 'first' ? 0 : 1].label : question!;
      write();
    }
  }
  if (!name) return;
  c.who.say(name, { face: 'display', size: 19, weight: 700, color: ACCENT, upper: true, spacing: 1.2 });
  c.words.say(text, { face: 'body', size: 22, line: 1.19, color: '#fff4de' }, 'center');
}
