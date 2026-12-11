// The guide's tip on the war table's custom battles (#995; data/warTable.ts its steps, ui/warTable.ts its card), read
// into the guide's tips (ui/guide/tips.ts) after the duels'.
import { WAR_TABLE } from '../../data/warTable';
import { num, para, points } from './parts';
import type { Tip } from './tips';

/** A knob's steps as the tip lists them: each one's name and what it multiplies. */
const steps = (list: readonly { name: string; mult: number }[]): string =>
  list.map((s) => `${s.name} (${num(s.mult, 2)}×)`).join(', ');

export const WAR_TABLE_TIP: Tip = {
  id: 'warTable', title: 'Custom battles',
  html: () => para('The <b>war table</b> by the training yard, east of the weapons rack, sets up a battle as you want it: any battleground, any wave, and its foes your way. Like the training grounds, it stakes nothing: no loot, score, records or progress.')
    + points('On its card', [
      `<b>Foes</b>: how many the wave sends, ${steps(WAR_TABLE.foes)}. More come in more groups; no more stand at once than the wave allows.`,
      `<b>Might</b>: their Health and their blows, ${WAR_TABLE.might.map((m) => `${m.name} (${num(m.life, 2)}× Health, ${num(m.damage, 2)}× damage)`).join(', ')}. Their blows land only with Foe damage on.`,
      `<b>Champions</b>: how often a foe comes as an elite, ${steps(WAR_TABLE.champions)} the wave's chance.`,
      '<b>Boss</b>: on a boss wave, its boss or none.',
      '<b>The foes</b>: the battleground\'s kinds of foe, each one in or out, at least one in. A kind that joins later waves can come from the first.',
      'The training grounds\' rules stand beside them: foe damage, no cooldowns, infinite energy, ghostly foes.',
    ])
    + para('In a party the host sets the battle up, and everyone\'s card shows it.'),
};
