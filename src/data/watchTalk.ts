// What the watchtowers' archers say (data/watchtowers.ts; ui/screens/talk shows it): each has a view of his own over
// the palisade and a few things to ask about, answered in a line or two with every choice still up.
import type { Speaker, TalkNode, TalkReply } from './talk';
import type { TowerId } from './watchtowers';
import { FARM } from './farmLife';

/** An archer: his name, what he's called, his post, how he greets the hero the first time and after, and what he's asked with its answer. */
interface Watch { name: string; calls: string; title: string; hello: string; again: string; asks: readonly (readonly [string, string])[] }

const WATCH: Record<TowerId, Watch> = {
  eastWatch: {
    name: 'Oswin Hale', calls: 'Oswin', title: 'Watch over the Crypt road',
    hello: 'Mind the third rung, it turns. You are the one who goes down into that crypt and comes back out? I count you both ways.',
    again: 'Back up for the view? The crypt road is quiet. I like it quiet.',
    asks: [
      ['What comes up the road?', 'Mostly you. Now and then something in old armour wanders up, sees two arrows in its shield and thinks better of it.'],
      ['Any advice for the Crypt?', 'Bank while your legs still want to run. Everyone I have watched go in for one more wave said it in the same cheerful voice.'],
      ['How is your aim?', 'I hit the bell on the ruins from here once. I was aiming at a crow, but nobody asked.'],
    ],
  },
  northWatch: {
    name: 'Joss Reeve', calls: 'Joss', title: 'Watch over the old ruins',
    hello: 'Company! Nobody climbs this one. Stand by the rail, you can see the ruins behind the hall from here.',
    again: 'Good, you again. Tell me something that happened on the ground.',
    asks: [
      ['What do you see in the ruins?', 'Stones that sit a little differently every spring. Brother Hollis says frost. Hollis has never watched them for a whole night.'],
      ['Do you get lonely up here?', 'The jackdaws come and shout at the roof every morning. It is not talk, exactly, but they mean it.'],
      ['Who built the towers?', 'Bertram’s father, with timber left over from the tavern. That is why this one smells of ale when it rains.'],
    ],
  },
  southWatch: {
    name: 'Old Perrin', calls: 'Perrin', title: 'Watch over the south wood',
    hello: 'Up you come. Slowly, slowly. I have been climbing that ladder for forty years and it has never once hurried me.',
    again: 'Ah, young legs. Sit on the rail if you like. No, don’t. I was joking.',
    asks: [
      ['Forty years?', 'Forty-one. They offered me a chair by the tavern fire. I told them the fire can’t see anything.'],
      ['What is out in the south wood?', 'Deer. Fog. Once, a man selling clocks, which is how we got Odo.'],
      ['Teach me something.', 'Loose the arrow between two breaths, never on one. And eat before the watch, not on it. The gulls know.'],
    ],
  },
  westWatch: {
    name: 'Wick Tansley', calls: 'Wick', title: 'Watch over the Thornwood gate',
    hello: 'Oh! Hello. I am meant to shout who goes there, but you were already on the ladder.',
    again: 'Who goes there? See, I remembered this time.',
    asks: [
      ['What is the Thornwood like from here?', 'It leans in. I marked a branch with red thread last month. The thread is closer now.'],
      ['Are you new to the watch?', 'Three weeks! Old Perrin says I have good eyes and too many opinions about the ladder.'],
      ['Seen anything strange?', 'The cat walks along the path at dusk, stops at the gate, and the wolves go quiet. Every time. I leave her a bit of my supper.'],
    ],
  },
};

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
