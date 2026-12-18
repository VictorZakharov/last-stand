// The guide's tip on the war table (#995, #981): its timed trials (data/trials.ts), its challenges (data/challenges.ts) and its custom battles
// (data/warTable.ts its steps), ui/warTable.ts its card. Read into the guide's tips (ui/guide/tips.ts) after the duels'.
import { WAR_TABLE } from '../../data/warTable';
import { TRIAL, WAVE_CHANGES } from '../../data/trials';
import { CHALLENGES, CHALLENGE_IDS } from '../../data/challenges';
import { CHALLENGE_REWARD } from '../../data/quests/challenges';
import { num, para, points } from './parts';
import type { Tip } from './tips';

/** A knob's steps as the tip lists them: each one's name and what it multiplies. */
const steps = (list: readonly { name: string; mult: number }[]): string =>
  list.map((s) => `${s.name} (${num(s.mult, 2)}×)`).join(', ');

export const WAR_TABLE_TIP: Tip = {
  id: 'warTable', title: 'The War Table',
  html: () => para('The <b>war table</b> starts in the middle of your Homestead. Move it with <b>Furniture</b> at the Homestead lectern. Click or tap the <b>Crypt</b> or <b>Thornwood</b> banner on the map to choose a battleground. Pick a mode along the top. In a party, choose <b>Start solo</b> to play on your own and stay in the room. Only the host can choose <b>Start party</b> to bring everyone along. No mode stakes loot or score.')
    + para('Click or tap the brass hourglass, or look at it from beside the table and press <b>E</b> at <b>Flip hourglass</b>. Your hero walks around to pick it up. You can flip it while the sand is falling. This timer is separate from battle records.')
    + para('Double-click or double-tap the map to zoom in at that spot. Repeat to return to the overview. Use the mouse wheel or pinch for finer control. Right-drag to rotate and tilt. While zoomed in, pan with <b>WASD</b>, the left mouse button or a one-finger drag.')
    + para('Hover over the Challenges badge to browse, your best time for records or the medallion for its charge and bonus. Click or tap to keep details open. Use <b>View map</b> to put the controls away and <b>Show controls</b> to bring them back.')
    + points('Its modes', [
      `<b>Survival</b>: foes never stop coming and grow stronger every ${TRIAL.survival.every} seconds. Your record is the longest you hold out.`,
      `<b>Gauntlet</b>: the battleground's first ${TRIAL.gauntlet.waves} waves back to back, bosses and all. Your record is the fastest clear.`,
      '<b>Challenges</b>: open the left badge and choose a rule to enable <b>Begin the Challenge</b>. Each rule makes the Gauntlet harder and has its own board of fastest clears.',
      '<b>Custom Battle</b>: practice any wave against foes you choose. No clock and no records.',
    ])
    + para(`<b>Wave changes</b> apply to Survival, Gauntlet and Challenges only. ${WAVE_CHANGES.join(' ')} Enemy Health stays the same unless a challenge changes it. Regular runs and Custom Battle keep their usual pace.`)
    + points('The challenges', CHALLENGE_IDS.map((id) => `<b>${CHALLENGES[id].name}</b>: ${CHALLENGES[id].how[0]}`))
    + para(`After your first challenge win, follow the markers to <b class="gold">Brother Hollis</b> in the library to receive ${CHALLENGE_REWARD.rewardNamed}. It grants ${CHALLENGE_REWARD.rewardShort}. Each of the ${CHALLENGE_IDS.length} challenges lights one stone, whichever hero or battleground you choose. Wins before collection count too. Repeating a challenge only improves its record.`)
    + para(`Survival, the Gauntlet and every challenge keep each battleground's top ${TRIAL.kept} times, with who fought beside you. Raise fallen partners during a fight or finish the wave to bring them back. If the whole party falls, the run ends. Playing solo, you can try again or return to the table. In a shared run, the host chooses for everyone.`)
    + points('A custom battle\'s card', [
      `<b>Foes</b>: how many the wave sends, ${steps(WAR_TABLE.foes)}. More come in more groups; no more stand at once than the wave allows.`,
      `<b>Might</b>: their Health and their blows, ${WAR_TABLE.might.map((m) => `${m.name} (${num(m.life, 2)}× Health, ${num(m.damage, 2)}× damage)`).join(', ')}. Their blows land only with Foe damage on.`,
      `<b>Champions</b>: how often a foe comes as an elite, ${steps(WAR_TABLE.champions)} the wave's chance.`,
      '<b>Boss</b>: on a boss wave, its boss or none.',
      '<b>The foes</b>: the battleground\'s kinds of foe, each one in or out, at least one in. A kind that joins later waves can come from the first.',
      'Turn foe damage, cooldowns, infinite energy and ghostly foes on or off.',
    ])
    + para('A solo battle uses your settings. A party battle uses the host’s settings. A custom battle keeps no records or progress.'),
};
