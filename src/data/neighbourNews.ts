import type { StreetStory } from './streetStories.ts';

// An answer becomes news only if the person who heard it is there to
// tell the other one. A relief can be any other member of the watch.
interface News {
  to: readonly string[];
  options: [StreetStory, StreetStory];
}

const watch = ['archer', 'guard', 'gateSergeant'];
function scene(id: string, ask: string, answer: string, last: string, ...follow: StreetStory['follow']): StreetStory {
  return { id, ask, answers: [[answer, last]], follow };
}

export const news: Record<string, News> = {
  archer: {
    to: watch,
    options: [
      scene('paleTrunks', 'Those pale trunks on the bend. Count them when you come on.',
        'And if I lose one?', 'Someone’s coming. They’ll cut across the white.',
        'Which trees?', 'Look low, just above the brush.', 'I used to watch the gaps. Lost a whole rider that way.'),
      scene('roost', 'Keep an eye on the roost at dusk.',
        'Those crows go up for a fox.', 'A few do. I’d call you if the whole tree emptied.',
        'The crows?', 'Listen for the rush of wings before the calls.', 'We’ll have a look together, come dusk.'),
    ],
  },
  'castle:recruit:0': {
    to: ['castle:recruit:1'],
    options: [
      scene('chin', 'Rafe, next time I drop my guard, just say “chin.”',
        'Before I hit you or after?', 'Before would be a help.',
        'Chin?', 'A little warning when my arm gets tired.', 'It’s the one thing he can hear through that helm.'),
      scene('watchEyes', 'You always look at the gap above my shield.',
        'And you always leave it there.', 'I’ve had a tip about that.',
        'The gap?', 'I watch his eyes now. They go up just before he strikes.', 'He caught me looking, didn’t he?'),
    ],
  },
  'castle:recruit:1': {
    to: ['castle:recruit:0'],
    options: [
      scene('stillEyes', 'Kit, where was I looking on that last pass?',
        'Straight at my chest. Unnerving, that.', 'Good. It worked then.',
        'Your eyes?', 'I used to look where I meant to strike.', 'I was waiting for him to look at my shield.'),
      scene('toeTurn', 'You’ve been watching my boots all round.',
        'Your foot used to turn out before every cut.', 'I had a little help with that.',
        'Boots?', 'I start both cuts the same way now.', 'No point watching his toes any more.'),
    ],
  },
  guard: {
    to: watch,
    options: [
      scene('straySounds', 'When I come off, remind me to tell you the odd little noises.',
        'Like a latch tapping in the wind?', 'Aye. Saves you hunting ghosts all night.',
        'Strange noises?', 'The ironwork sings when it cools.', 'A word at the change saves a long walk later.'),
      scene('lateComers', 'I’ll give you the names still due in when we change.',
        'And the door they’ll be coming to?', 'That too. No sense keeping you guessing.',
        'Late arrivals?', 'I like to hand over a short list.', 'I’d sooner know who’s out before I bar up.'),
    ],
  },
  'village:alys': {
    to: ['village:edwin'],
    options: [
      scene('wildEnds', 'Edwin, how about I let the flowers spill over at the ends?',
        'Can you keep the middle clear?', 'Straight as a string. The bees can have the corners.',
        'The flowers?', 'I think that was a yes.', 'My father liked a little colour against the stone.'),
      scene('coping', 'I could follow the edge of the stone with the shears.',
        'Even round that crooked bit?', 'Especially there. Your father had a good eye.',
        'Crooked stone?', 'There’s a lovely little curve in it.', 'He cut it to fit. Alys noticed.'),
    ],
  },
  'village:east': {
    to: ['village:west'],
    options: [
      scene('quietHall', 'Piers, next time I’ve news for you, shall we meet under the Hall roof?',
        'Did you say you’ve shoes for me?', 'News. You see why I asked.',
        'New shoes?', 'He heard me well enough. He’s having me on.', 'I’d have taken a pair.'),
      scene('bench', 'What about a seat next time we talk, Piers?',
        'Can we face the square?', 'Of course. You’d twist your neck clean off otherwise.',
        'A seat?', 'I’m tired of shouting over water.', 'I like to see who’s coming through the gate.'),
    ],
  },
  'village:edwin': {
    to: ['village:alys'],
    options: [
      scene('sideView', 'Alys, can you see Father’s mark from the side?',
        'That deep stroke at the end?', 'That’s the one. I can show folk from here.',
        'Whose mark?', 'My father cut that stone.', 'Edwin can find it without even looking.'),
      scene('rubbing', 'I’m thinking of taking a rubbing of Father’s mark.',
        'I’ve paper. Will willow charcoal do?', 'Lovely. I can take a copy home to Mother.',
        'A rubbing?', 'Mother hasn’t been up these steps in years.', 'A soft stick picks up every nick.'),
    ],
  },
  'village:west': {
    to: ['village:east'],
    options: [
      scene('firstLamp', 'Giles, shall we say when the lamps come on next time?',
        'The first lamp, Piers.', 'I was afraid you’d say that.',
        'The first lamp?', 'I can see the one by the steps from miles off.', 'He’d wait for the last if I let him.'),
      scene('shortShadow', 'Let’s meet when our shadows are shortest, Giles.',
        'And if it clouds over?', 'Well, you can hardly say I’m late then.',
        'Noon, then?', 'It seemed a fair way to tell the hour.', 'I’ll be watching that sky.'),
    ],
  },
};
