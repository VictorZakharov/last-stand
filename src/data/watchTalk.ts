// What the watchtowers' archers say (data/watchtowers.ts; ui/screens/talk shows it): each has a view of his own over
// the palisade and a few things to ask about, answered in a line or two with every choice still up.
import type { Speaker, TalkNode, TalkReply } from './talk';
import type { TowerId } from './watchtowers';
import { FARM } from './farmLife';

import { WATCH, type Watch } from './watchLines';

/** Shared by the four tower figures and the guide portrait builders. */
export const WATCH_FACES = {
  southWatch: { preset: 'elder', hair: 'white' },
  northWatch: { preset: 'tracker', hair: 'auburn' },
  eastWatch: { preset: 'woodsman', hair: 'black' },
  westWatch: { preset: 'tracker', hair: 'blond' },
} as const satisfies Record<TowerId, { preset: string; hair: string }>;

/** `w` as the talk's screen has it: a greeting, then each answer with the same things still to ask. */
function speakerOf(id: string, w: Watch): Speaker {
  const replies: TalkReply[] = w.asks.map(([text], k) => ({ text, to: `ask${k}`, chat: true }));
  const nodes: Record<string, TalkNode> = {
    hello: { says: [w.hello], replies }, again: { says: [w.again], replies },
  };
  w.asks.forEach(([, line], k) => { nodes[`ask${k}`] = { says: [line], replies }; });
  return { id, name: w.name, title: w.title, askLabel: `Ask ${w.calls}`, start: (c) => (c.first ? 'hello' : 'again'), nodes };
}

export const WATCHMEN = Object.fromEntries((Object.keys(WATCH) as TowerId[])
  .map((id) => [id, speakerOf(id, WATCH[id])])) as Record<TowerId, Speaker>;

export const FARM_TALK = {
  marketGardener: speakerOf('marketGardener', {
    name: FARM.marketGardener.name, calls: 'Linnet', title: 'Kitchen gardener',
    hello: 'Mind your heels. Those little green hooks are the first of my beans.',
    again: 'Come to see how tall they are?',
    asks: [
      ['What grows here?', 'Cabbages, beans, roots and a pumpkin that’s making a bid for the other three beds.'],
      ['Where does it all go?', 'Bertram takes a box for the pot. He pays me in supper and brings the box back full of peelings for the heap.'],
      ['How do you keep the goats out?', 'I shut the gate. Then Hob shuts it properly.'],
      ['Where do you live?', 'Cross the footbridge from the farm and look for the barrow by the door. That’s the Gardener’s Cottage. Hob and I live there.'],
    ],
  }),
  stockman: speakerOf('stockman', {
    name: FARM.stockman.name, calls: 'Hob', title: 'Farmer',
    hello: 'Hold still a moment. I’m one hen short and she likes to hide behind boots.',
    again: 'There she is. I counted her twice yesterday.',
    asks: [
      ['What do they eat?', 'A little grain for the hens. The goats get the good green ends from Linnet’s rows. They’d have the whole garden if I let them.'],
      ['Do the roosters get along?', 'Fine, so long as each thinks the other one’s gone.'],
      ['When do you finish?', 'One last round, then supper at the Ember & Oak. I know I’m home when I trip over my barrow in the dark.'],
    ],
  }),
};
