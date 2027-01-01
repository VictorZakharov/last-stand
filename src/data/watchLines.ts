import type { TowerId } from './watchtowers';

/** An archer: his name, what he's called, his post, how he greets the hero the first time and after, and what he's asked with its answer. */
export interface Watch { name: string; calls: string; title: string; hello: string; again: string; asks: readonly (readonly [string, string])[] }

export const WATCH: Record<TowerId, Watch> = {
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
      ['How close is the Thornwood?', 'It leans in. I marked a branch with red thread last month. The thread is closer now.'],
      ['Are you new to the watch?', 'Three weeks! Old Perrin says I have good eyes and too many opinions about the ladder.'],
      ['Seen anything strange?', 'The cat walks along the path at dusk, stops at the gate, and the wolves go quiet. Every time. I leave her a bit of my supper.'],
    ],
  },
};
