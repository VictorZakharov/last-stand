// The guide's tip on the war table (#995, #981): its timed trials (data/trials.ts), its challenges (data/challenges.ts) and its custom battles
// (data/warTable.ts its steps), ui/warTable.ts its card. Read into the guide's tips (ui/guide/tips.ts) after the duels'.
import { WAR_TABLE } from '../../data/warTable';
import { TRIAL } from '../../data/trials';
import { CHALLENGES, CHALLENGE_IDS } from '../../data/challenges';
import { CHALLENGE_REWARD } from '../../data/quests/challenges';
import { num, para, points } from './parts';
import type { Tip } from './tips';

/** A knob's steps as the tip lists them: each one's name and what it multiplies. */
const steps = (list: readonly { name: string; mult: number }[]): string =>
  list.map((s) => `${s.name} (${num(s.mult, 2)}×)`).join(', ');

export const WAR_TABLE_TIP: Tip = {
  id: 'warTable', title: 'The War Table',
  html: () => para('The <b>war table</b> stands in the middle of your Homestead. Pick a battleground and a mode, alone or with your party. No mode stakes loot or score.')
    + points('Its modes', [
      `<b>Survival</b>: foes never stop coming and grow stronger every ${TRIAL.survival.every} seconds. Your record is the longest you hold out.`,
      `<b>Gauntlet</b>: the battleground's first ${TRIAL.gauntlet.waves} waves back to back, bosses and all. Your record is the fastest clear.`,
      `<b>Challenges</b>: the Gauntlet under one rule that makes it harder, each with its own board of fastest clears.`,
      '<b>Custom Battle</b>: any wave, its foes your way. No clock and no records.',
    ])
    + points('The challenges', CHALLENGE_IDS.map((id) => `<b>${CHALLENGES[id].name}</b>: ${CHALLENGES[id].how[0]}`))
    + para(`Clear every one of the ${CHALLENGE_IDS.length} challenges once, on either battleground and with any hero of your save slot, and <b class="gold">Brother Hollis</b> has a reward for you: ${CHALLENGE_REWARD.rewardNamed}, ${CHALLENGE_REWARD.rewardShort}. The card under the Challenges' board counts how many are cleared and how many are left; once all are, the markers lead you to him in the library, and he hands it over. It hangs with the trophies in the Hall of Records, or set it out in your house as a curio.`)
    + para(`Survival, the Gauntlet and every challenge keep each battleground's top ${TRIAL.kept} times, with who fought beside you. A fallen hero stays down until the run ends, and when the whole party falls it's over. The host begins a run for the party, and can begin it again or lead everyone back to the table.`)
    + points('A custom battle\'s card', [
      `<b>Foes</b>: how many the wave sends, ${steps(WAR_TABLE.foes)}. More come in more groups; no more stand at once than the wave allows.`,
      `<b>Might</b>: their Health and their blows, ${WAR_TABLE.might.map((m) => `${m.name} (${num(m.life, 2)}× Health, ${num(m.damage, 2)}× damage)`).join(', ')}. Their blows land only with Foe damage on.`,
      `<b>Champions</b>: how often a foe comes as an elite, ${steps(WAR_TABLE.champions)} the wave's chance.`,
      '<b>Boss</b>: on a boss wave, its boss or none.',
      '<b>The foes</b>: the battleground\'s kinds of foe, each one in or out, at least one in. A kind that joins later waves can come from the first.',
      'The training grounds\' rules stand beside them: foe damage, no cooldowns, infinite energy, ghostly foes.',
    ])
    + para('In a party the host sets the battle up, and everyone\'s card shows it. A custom battle, like the training grounds, keeps no records or progress.'),
};
