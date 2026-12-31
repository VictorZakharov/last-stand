import type { jobs } from './neighbourJobs.ts';

// All four merchants can use the same watch and receiving stories. When
// the visitor asks about their own work, each answers for their own load.
export const driverReplies: Record<string, Omit<typeof jobs[string], 'title'>> = {
  'castle:rowan:athol': {
    work: [
      'Ironbridge. You can tell which end of town I come from by the sound of the cart.',
      'I pack wool between the pieces. Half a day of iron on iron will spoil a finish.',
      'We weigh the chest empty first. The hinges alone weigh as much as a small loaf.',
      'I put the heaviest work over the axle. Try lifting the shafts and you’ll see why.',
      'I know every smith’s mark back home. Here I’m still learning the hands.',
    ],
    advice: [
      'Run a little oil round the rivets. That’s where the first red spot comes up.',
      'Look at the back of a buckle before you pay for the front.',
      'If a strap’s cracked round the hole, change it while you’ve got two hands free.',
      'Hang wet gear where the air can reach both sides.',
      'A fine edge travels in a plain wooden case. Less to tempt a thief.',
    ],
    reply: [
      'If you hear a clink as the chest comes up, tell me which end.',
      'I could use a word with the armourer once the weight’s agreed.',
      'Have a look at that seal from your side. Is the rim still whole?',
      'Let them have the full width of the path. A chest that size hides your boots.',
      'A dry scrap of wool comes in handy. I get through a fair bit.',
    ],
    thanks: [
      'I’ll carry that back to Ironbridge. They like to hear how the work holds up.',
      'You noticed the packing? I did that myself.',
      'I’m glad of that. A quiet delivery takes some doing.',
      'Kind of you. Most folk remember the smith and forget the road.',
      'My father taught me to count twice. He’d have liked hearing you say that.',
    ],
  },
  'castle:rowan:berel': {
    work: [
      'The road down Green Hill is all elbows. She takes the bends better than I do.',
      'I stop halfway down to feel the hubs. Warm’s fine. Hot means a long morning.',
      'I’m always watching her ears. She hears the second cart long before I do.',
      'The uphill load is usually lighter. She still gets her rest at the oak.',
      'I put a twist in the loose ends of the rope. Saves her swatting at them.',
    ],
    advice: [
      'On a wet slope, look for the little ridges of grass. Your heels will thank you.',
      'Watch the inside of a bend. The wheel cuts in behind her.',
      'A donkey that stops on a bridge may be listening to something under it.',
      'Try that path at dawn. The mist stays down in the low fields.',
      'Talk as you come up to her. She likes to put a voice to a face.',
    ],
    reply: [
      'Give her a word for getting us here. She knows a compliment.',
      'Tell me if the flies are bad on your side. They love that left ear.',
      'If a strap’s hanging loose, point it out before we go.',
      'You can keep me company while they count. I’ve had a hill full of my own thoughts.',
      'A bit of news from the road would be welcome. Any trees down?',
    ],
    thanks: [
      'I’ll tell her you said that. She’s put in the longer shift.',
      'I’m pleased. My old knees were beginning to wonder.',
      'That’ll put a spring in my step halfway home.',
      'I knew I liked you. She did too, of course.',
      'We’ll have to save a seat for you one day.',
    ],
  },
  'castle:rowan:cedric': {
    work: [
      'West Mill. I bring the flour and take half of it home in my beard.',
      'I can tell how fine a sack is by the dust it leaves on my sleeve.',
      'We let the flour cool before we tie the necks. Warm meal sweats in the sack.',
      'The stones sing sharp when the grain runs low. My apprentice hears it in his sleep.',
      'I tie the first sack with red thread. That one’s for the cook to try.',
    ],
    advice: [
      'Keep the flour off a cold floor. A spare plank costs less than a sack of meal.',
      'Turn the oldest sack to the front. Weevils are patient little fellows.',
      'Dust your hands before you shape a loaf. Leave the dough as soft as you dare.',
      'A thumbprint that comes back slowly means the dough’s ready.',
      'Try the heel of a loaf while the butter’s cold. Cook’s privilege.',
    ],
    reply: [
      'See any white dust on the boards? That’s a seam I ought to mend.',
      'You might tell the cook I’m still waiting for an opinion on the last batch.',
      'Keep an ear out for the tally. I lose count every time that donkey sneezes.',
      'I’d take a recommendation for a good supper about now.',
      'If you know a way to get flour out of black wool, I’m listening.',
    ],
    thanks: [
      'I’ll put that down as a good review of the mill.',
      'You’re kind. Say it again when the cook comes by.',
      'That’s worth getting up before the rooster for.',
      'I owe most of it to the river. Turns the wheel and never asks for wages.',
      'My apprentice will be delighted. I’ll say you asked for him by name.',
    ],
  },
};
