// What Highwarden's folk say when they're talked to (data/castle.ts: who they are), each a `Speaker` data/talk.ts lists
// with the village's: a greeting, then what can be asked, everything within the length an answer is held to
// (`lab folktalk`: 240 characters). What they know agrees: the Marshal rode out by the north road the autumn before
// last, the slide took the pass road this spring, and the watch-fire was lit the night she left.
import type { Speaker, TalkReply } from './talk';
import { CASTLE_FOLK, type CastleSpeaker } from './castle';
import { GARDEN_FOLK } from './castleGarden';
import { KEEP_FOLK } from './castleKeep';

/** What one of them says: at first meeting, on coming back, and what can be asked, each question with its answer. */
interface Lines { first: string; again: string; asked: readonly (readonly [question: string, answer: string])[] }

const LINES: Record<CastleSpeaker, Lines> = {
  castellan: {
    first: "So the arch holds. Good. I am Isolde Marrin; I keep Highwarden's keys, its ledgers and its temper. You come from the Hollow, by your boots. Be welcome, and wipe them.",
    again: 'Back again. The keys are where they were, and so am I.',
    asked: [
      ['What is this place?', "Highwarden. Older than your village: Wardenhollow is only the hollow our wardens watched over. When the watch thinned, folk went down to live by the well and forgot to look up."],
      ['Where is the Marshal?', "She rode out by the north road the autumn before last, with nine riders and a pebble in her pocket. No word since. Her seat in the hall is as she left it, and I will thank you not to call her late."],
      ['Why keep the fire?', 'It was lit the night she left, so she could find the gate in the dark. It has not gone out. I carry the last log over myself; it is the only order she gave me that I enjoy.'],
      ['What happened to the road?', 'The hill came down on it in the spring. Joss has men digging. Until they are through we have the arch, which I dislike, because no one can bar it.'],
      ['How do you hold it with so few?', "By counting. Fourteen spears, three horses, one bird, and flour until the thaw. A wall does half a soldier's work if you feed the other half."],
    ],
  },
  chronicler: {
    first: "Mind the third shelf, it bites. Perrin Ashdown, keeper of the rolls. Every warden of this castle is written down in here, and most of them spelled wrongly.",
    again: "Ah, you. I've left you a line. Try to do something that fits on it.",
    asked: [
      ['Who were the wardens?', "Farmers, mostly. When the dead first walked they took it in turns to stand on this hill and shout. Somebody built a wall round the shouting, and here we are."],
      ['What do the rolls say of the Crypt?', "That it was a chapel, and the bell in it was ours. Then four pages cut out, neatly, with a good knife. I'd like the pages. I'd like the knife more."],
      ['Do you write about the Marshal?', "One line a day. 'Not yet.' I tried 'no news' for a week and Nell stopped bringing my supper."],
      ['Do you know Brother Hollis?', 'We exchange letters. He has borrowed eleven books and returned a pressed leaf. He says the leaf is very old. So, now, are the letters.'],
    ],
  },
  falconer: {
    first: 'Slowly, please. She minds hats, dogs and heroes, and I have only cured her of dogs. Wren Tallis. The one with the manners is Needle.',
    again: 'Needle remembers you. She has not decided how.',
    asked: [
      ['Tell me about Needle.', 'A peregrine, four winters old. She came down on our wall in a storm with a broken feather and an opinion of herself. I mended the feather.'],
      ['What does she hunt?', "Rooks, by choice. Lately she brings back things that aren't birds: a scrap of grave-cloth, a finger of thorn. I write down where she comes in from. It is nearer each month."],
      ['Do you send her for the Marshal?', 'Every clear morning, north. A falcon can see a rider three valleys off. She comes back hungry, and I tell Isolde it was cloudy.'],
      ['Whose ravens are those?', "Nobody's. They were here before the stones, and they know it. If they ever leave, I am leaving with them."],
    ],
  },
  gardener: {
    first: "Ah. Keep to the gravel and we'll be friends. Alder Quince, royal gardener, though the only crowned head I see these days is a cauliflower.",
    again: "Back to look at the roses? Good. They've been asking after you. Well, leaning.",
    asked: [
      ['Who laid out this garden?', "The Marshal's mother, on the back of a siege map. Four beds, four seasons, a fountain where the gun was to go. She said any fool can hold a hill, and she wanted something on it."],
      ['What are the roses for?', "One for each season the Marshal's been gone. Red, for her temper. I'd hoped to stop at two. I've turned over the ground for the next, and I haven't dug it. That's my line, and I'm holding it."],
      ['Why so many butterflies?', "They came up from the Hollow when the thorn got into the wood. Nowhere else left with a flower on it. I don't chase them off. Everyone in this castle came here from somewhere worse."],
      ['Is the Thornwood near?', "It tries. A runner came under the north hedge in the spring, black as a boot. I cut it, burned it and salted it, and slept on the bench for a week with the big shears."],
      ['Any advice for a hero?', "Cut early, cut clean, and never turn your back on ivy. The rest is weather."],
    ],
  },
  gateSergeant: {
    first: "Halt, who... ah, you're through already. That's the trouble with that arch. Joss Carrow, sergeant of a gate that nobody uses.",
    again: "In you come. I'd ask for the password, but we've stopped having one.",
    asked: [
      ['What are you guarding?', "The gate. Never mind that there's half a hill leaning on the other side of it. The day I stop is the day something knocks."],
      ['Who made the arch?', "A tinker with no name and a cart of blue glass. Said it would stand until the road's dug, and took a cheese for it. It hums when it rains."],
      ['How goes the digging?', "Forty paces cleared, thirty slid back in. We'll have a proper road by and by. Then that arch comes down, and I get to say halt and mean it."],
      ['Is the garrison any good?', "The old ones are. The two on the sand couldn't frighten a goose. But they get up every time they're knocked down, and I can't teach that."],
      ['Have you fought what we fight?', 'Bones out of the Crypt, aye, when they still came up in ones and twos. You face them by the wave now. I sleep better knowing it, and worse.'],
    ],
  },
  housekeeper: {
    first: "Boots! Oh, never mind, you're in now. Nell Harrow. I keep the house, and the house keeps me running. Everything on this landing's folded, so look with your eyes.",
    again: "There you are. Eaten? You haven't. There's bread in the hall.",
    asked: [
      ["Is the Marshal's room kept?", "Over our heads. Bed turned down every night, water in the jug, her other boots by the fire. People say it's a shame. It'd be a shame if she came home to a cold bed."],
      ['Whose is the hound?', "Barley's the Marshal's. Too old for the road, so she told him to mind her seat. He's minded it. Two winters, and he only leaves it for supper."],
      ['What was she like?', "She's like, not was. Loud on the stairs. Forgets her gloves. Learned the scullions' names before the captains'. You'd follow her into a bog, and I have."],
      ['How many do you feed?', "Thirty on a good day, and nine more plates laid for the riders. The page thinks I can't count. I can count, thank you."],
    ],
  },
  quartermaster: {
    first: "Don't touch. No, not even that one. Bram Oakes, quartermaster. If it's sharp, it's mine; if it's blunt, it's mine and I'm ashamed of it.",
    again: 'Hands where I can count them. Good. What is it?',
    asked: [
      ['Why are nine pegs empty?', "The riders took nine shields north. I dust the pegs. One came back in the thaw, down the river, no arm in it. I've not hung it. It isn't due yet."],
      ['May I take a sword?', "You carry better than I've got, and you didn't sign for it either. No. You may take advice: oil it before you're tired, not after."],
      ['How is the garrison armed?', "Fourteen spears, sixty points, one good crossbow and a bad one. Maud mends what I can't bear to throw out. We'd hold a week. We've held longer on less."],
      ['What is that hum in the yard?', "The tinker's arch. My swords ring when it's lit, very faint, every one on the same note. I've asked Joss to have it down by harvest. He says ask the hill."],
    ],
  },
  smith: {
    first: "Mind the sparks. Maud Ferrier: swords, shoes and hinges, and it's hinges that keep a castle standing. Talk while I work; iron won't wait for manners.",
    again: "You're back. Nothing broken? Then you're only here for the warm.",
    asked: [
      ['What are you making?', "Horseshoes. Always horseshoes. Three horses, twelve feet, and Old Pepper throws one a week out of spite."],
      ["Did you arm the Marshal?", "I made her spurs. She asked for plain ones, so I put a wren inside the left where only the horse would know. If you ever find them, that's how you'll tell."],
      ['Could you mend my gear?', "I could, and I'd want a month. What comes out of those waves is forged by nobody I'd shake hands with. Bank it, wear it, and don't ask it questions."],
      ['Do you know the merchant below?', "Odo? He sold me my own tongs, once. I bought them, too. He threw in a hat."],
    ],
  },
  stablehand: {
    first: "Oh! Hello. I'm Tobin. Tobin Reed. I do the horses. Well, they mostly do themselves, and I do after them.",
    again: "Hello again! Bramble's been good. The others have been horses.",
    asked: [
      ['Who are these three?', "Bramble's the bay, she bites. Old Pepper's the grey, he remembers biting. And Sorrel's never done a thing wrong in her life, so I watch her closest."],
      ['Why is the end stall empty?', "That's Lantern's, the Marshal's mare. I put fresh straw down every morning. Castellan Marrin says it's a waste of straw, and then she sends more straw."],
      ['Do you want to be a knight?', "I did. Then I saw what comes home on the horses. Now I want to be the one who's here when they get back. Somebody has to know where the oats are."],
      ['Can I ride one?', "Through that arch? Pepper put one hoof in it and wouldn't talk to me for two days. When the road's open, ask me again. Ask Pepper first."],
    ],
  },
};

/** One of them as a speaker: the greeting's card, and a card an answer with every question still on it. */
function speakerOf(id: CastleSpeaker): Speaker {
  const { first, again, asked } = LINES[id];
  const { name, title } = [...CASTLE_FOLK, ...GARDEN_FOLK, ...KEEP_FOLK].find((folk) => folk.id === id)!;
  const replies = asked.map(([text], k): TalkReply => ({ text, to: `a${k}`, chat: true }));
  const answers = asked.map(([, answer], k) => [`a${k}`, { says: [answer], replies }] as const);
  return {
    id, name, title, askLabel: `Ask ${name.split(' ')[0]}`,
    start: () => 'hello',
    nodes: { hello: { says: [first], again: [again], replies }, ...Object.fromEntries(answers) },
  };
}

/** Highwarden's speakers, by their ids. */
export const CASTLE_SPEAKERS: Readonly<Record<CastleSpeaker, Speaker>> = {
  castellan: speakerOf('castellan'),
  chronicler: speakerOf('chronicler'),
  falconer: speakerOf('falconer'),
  gardener: speakerOf('gardener'),
  gateSergeant: speakerOf('gateSergeant'),
  housekeeper: speakerOf('housekeeper'),
  quartermaster: speakerOf('quartermaster'),
  smith: speakerOf('smith'),
  stablehand: speakerOf('stablehand'),
};
