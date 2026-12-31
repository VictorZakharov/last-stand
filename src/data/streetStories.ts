/** Nearby conversations. A lead has answers of its own. A question about
 * a wet bowstring must not draw a random remark about the mill. */
export interface Neighbourhood {
  hour: number;
  showers: boolean;
  wet: boolean;
  delivered: boolean;
  rescued: boolean;
  hunted: boolean;
  room: string;
}
export interface StreetStory {
  id: string;
  /** A question the player can ask after listening, then each participant's own reply. */
  follow: [string, string, string];
  when?: (place: Neighbourhood) => boolean;
  speaker?: readonly string[];
  listener?: readonly string[];
  absent?: readonly string[];
  ask: string;
  answers: [string, string?][];
}
const watch = ['guard', 'gateSergeant', 'archer'];
const kitchens = ['cook', 'housekeeper', 'carrier', 'gardener'];
const stores = ['porter', 'inspector', 'quartermaster', 'chronicler'];
const village = (p: Neighbourhood) => p.room === 'village';
const outdoors = (p: Neighbourhood) => village(p) || p.room === 'castle';

export const streetStories: StreetStory[] = [
  { id: 'cuttings', follow: ['Willow?',
    'Strip the bottom leaves off before you put a cutting in water. They rot.',
    'I keep checking the jar every morning. First thing I’ve tried growing.'],
    speaker: ['planter'], listener: ['hallKeeper'], ask: 'Did you keep that bit of willow?', answers: [
    ['By the door. You said to leave it in water.', 'Good. Give it a week and it’ll have roots.'],
    ['The one you gave me? It’s sprouted.', 'And you said you couldn’t grow a thing.'],
    ['I did. Is it meant to be going brown?', 'Just the cut end, I hope.'],
  ] },
  { id: 'stones', follow: ['The tub?',
    'Anything round rolls straight out from under it. I need a bit of slate.',
    'There’s a hollow under one side. You can feel it when you press the rim.'],
    speaker: ['hallKeeper'], listener: ['planter'], ask: 'Is that tub rocking again?', answers: [
    ['Only when it’s windy.', 'I’ll find you a flatter stone.'],
    ['No. That little wedge has done the trick.', 'Good. One less thing to mend.'],
    ['The one at the end is. I’ll shift it when it’s empty.', 'Wait for me. We can lift it together.'],
  ] },
  { id: 'arrows', follow: ['Far bank?',
    'I lost sight of a rider there once. Picked him up by the sound of his tack.',
    'See where the water goes dark? That’s the deep side of the bend.'],
    listener: ['archer'], ask: 'Can you see the far bank from here?', answers: [
    ['Only as far as the bend. The trees hide the rest.', 'A good place to keep an eye on, then.'],
    ['Yes. There was a doe there at first light.', 'Better company than most.'],
    ['The bank, yes. Anyone under the bridge is yours to spot.'],
  ] },
  { id: 'string', follow: ['Bow wax?',
    'Beeswax keeps the damp out. Rub it in until you feel a little heat.',
    'A bowstring goes slack in this weather. I’d keep a spare under my coat.'],
    speaker: ['archer'], when: p => p.showers || p.wet,
    ask: 'Have you any wax left? My spare string is soaked.', answers: [
      ['A little. Keep it well away from the hearth.', 'I learnt that lesson last winter.'],
      ['Ask at the stores. They keep a block with the thread.'],
    ] },
  { id: 'ring', follow: ['The ringing?',
    'The sword rapped against the side of my helm. It’s like standing inside a bell.',
    'I was trying to get the tip round the rim of the shield. Went a bit high.'],
    speaker: ['recruit'], listener: ['recruit'], ask: 'Did you hear what the sergeant said?', answers: [
    ['Something about a bucket.', 'Footwork. I’m almost sure he said footwork.'],
    ['I thought he was talking to you.', 'I can’t hear a thing with this ringing in my ears.'],
    ['Lift the point. He said it twice.', 'I thought that was the echo.'],
  ] },
  { id: 'wager', follow: ['The wager?',
    'We trade plumes at the end of the week. At least, that was the agreement.',
    'The blue one was mine. It’ll be mine again if I can just keep my nerve.'],
    speaker: ['castle:recruit:0'], listener: ['castle:recruit:1'],
    ask: 'Red rather suits you, Rafe.', answers: [
    ['Enjoy that blue plume while you can.', 'I’ve grown quite fond of it.'],
    ['Double or nothing?', 'What would I do with two plumes?'],
  ] },
  { id: 'sand', follow: ['Footwork?',
    'Look down halfway through a turn and you’re sure to lose sight of the sword.',
    'Two short steps when the shield comes up. Then there’s room to turn.'],
    speaker: ['recruit'], listener: ['recruit'], ask: 'How do you turn without crossing your feet?', answers: [
    ['Two little steps. Watch me on the next pass.'],
    ['I don’t. That’s how I ended up on my back yesterday.', 'I thought you’d tripped over the rail.'],
  ] },
  { id: 'watch', follow: ['Relief?',
    'The last few minutes feel twice as long when your feet are cold.',
    'We trade places at the bell. One pair of eyes on the road the whole time.'],
    speaker: watch, listener: watch, ask: 'Did your relief come on time?', answers: [
    ['Early, for once. I almost missed the bell.', 'Keep that quiet or they’ll move the bell.'],
    ['Two breaths before I went looking.', 'That sounds about right.'],
    ['Right on the stroke. Have you eaten yet?', 'I’ve bread in my pocket.'],
  ] },
  { id: 'boots', follow: ['Boots?',
    'Mine pinch my little toe. By the end of a shift I’m limping.',
    'You can tell who’s new by the shine on the heels.'],
    listener: watch, ask: 'How do you stand all day in those boots?', answers: [
    ['A second pair of stockings. Makes all the difference.'],
    ['I don’t. I change feet when the captain looks away.', 'Your secret’s safe.'],
  ] },
  { id: 'view', follow: ['The trees?',
    'Look for a bird taking off. That’s often the first sign.',
    'If it were a horse we’d hear it at the bridge.'],
    speaker: watch, when: p => !p.showers && outdoors(p),
    ask: 'See that movement in the trees?', answers: [
      ['Just a branch. The wind’s turning.', 'So it is.'],
      ['There, by the water? Something went in.', 'I’ll watch for it.'],
    ] },
  { id: 'herbs', follow: ['Beans?',
    'I soak them overnight. Half the work’s done by morning.',
    'I’d take a bit of crust with mine. Something to mop up the bowl.'],
    speaker: kitchens, ask: 'What would you put in a pot of beans?', answers: [
    ['Savory, if there’s any left.', 'I’ll look in the garden.'],
    ['A decent piece of bacon.', 'You and half the ward.'],
    ['Whatever I could find. Why, are we out of onions?', 'Down to the small ones.'],
  ] },
  { id: 'water', follow: ['First job?',
    'I’m curious how they feed so many mouths before the sun’s up.',
    'You learn to do the noisy jobs last. Everyone else is still asleep.'],
    listener: kitchens, ask: 'What’s the first job of the morning?', answers: [
    ['Water. Before anything else, water.'],
    ['Count the mouths we’ve got to feed.', 'Put me down for two.'],
  ] },
  { id: 'rope', follow: ['The rope?',
    'Run a rag down the length. A broken strand will catch on it.',
    'I keep my feet well clear when they lift a chest.'],
    speaker: stores, ask: 'You know the sound a bad rope makes?', answers: [
    ['No. And I’d rather not find out with a chest on it.', 'Quite right.'],
    ['A little crackle, like a log catching.', 'That’s it. Listen before you lift.'],
  ] },
  { id: 'weight', follow: ['Weighing?',
    'It takes longer than I thought. The pan swings if you so much as breathe.',
    'Leave the weights where you can see them. Saves an argument later.'],
    listener: stores, ask: 'Why weigh a sack twice?', answers: [
    ['We weigh the empty sack too. We pay for grain, not cloth.'],
    ['A damp sack can make a very light load look good.', 'Clever. I’d never have thought of that.'],
  ] },
  { id: 'rowan', follow: ['Rowan?',
    'You were with him? Then it’s you I ought to be thanking.',
    'Tell me, did he talk the whole way? He can talk the ears off that donkey.'],
    when: p => p.delivered, absent: ['castle:rowan:rowan'], ask: 'Did you hear how Rowan got through?', answers: [
    ['With an escort. Good thing, too. The road’s been bad.'],
    ['I heard the wagon made it over the bridge in one piece.', 'Odo will sleep easier.'],
    ['Yes. Odo ought to buy that escort supper.', 'He’s already knocked something off his prices.'],
  ] },
  { id: 'traveller', follow: ['Injured?',
    'That was you who stopped? I’m glad someone did.',
    'I heard you helped him. I’ll put a good word in for you.'],
    when: p => p.rescued, ask: 'Any word of the man hurt on the road?', answers: [
    ['Someone stopped to help. He’ll manage now.', 'Thank the stars for that.'],
    ['He’s safe. Left a trail a child could follow.', 'Lucky for him, then.'],
  ] },
  { id: 'wolf', follow: ['The wolf?',
    'Word is you tracked it down. Were you frightened?',
    'The road’s safer for what you did. I’ll still go by daylight.'],
    when: p => p.hunted, ask: 'They got the grey wolf, did they?', answers: [
    ['Aye. I’d still keep the little ones out of the wood.'],
    ['They did. There’ll be another along in time.', 'There always is.'],
  ] },
  { id: 'storm', follow: ['Shelter?',
    'I’d forgotten how heavy a wet cloak gets.',
    'Listen for the gutters. Get under one of those and you’ll be soaked in a breath.'],
    when: p => p.showers && outdoors(p), ask: 'Room for one more under there?', answers: [
    ['Mind that drip. It goes straight down your neck.'],
    ['Come closer. The wind keeps changing.', 'Much obliged.'],
    ['Plenty, if you don’t mind wet feet.', 'Too late to worry about that.'],
  ] },
  { id: 'thunder', follow: ['Thunder?',
    'I counted one heartbeat that time. That was close.',
    'My old dog used to crawl under my bed before I heard a thing.'],
    when: p => p.showers, ask: 'Did you hear that?', answers: [
    ['Felt it right through the soles of my boots.'],
    ['Let’s hope the horses stay calm.', 'They know this weather better than we do.'],
    ['That roof had better hold.'],
  ] },
  { id: 'damp', follow: ['More rain?',
    'My knee usually knows before I do. It’s been quiet for a while.',
    'It’s the wind I’m watching. A change there and we’ll get another soaking.'],
    when: p => p.wet && !p.showers, ask: 'Think that’s the last of it?', answers: [
    ['I’m keeping my cloak on, just in case.'],
    ['Give it a little longer. The gutters are still running.'],
    ['I hope so. I’ve only just dried out.', 'You and me both.'],
  ] },
  { id: 'hall', follow: ['The Hall?',
    'I want to see the heroes up close. I’m told the eyes follow you.',
    'Take your time going up. Turn around at the top and look down over the roofs.'],
    when: village, ask: 'Have you ever been up to the Hall?', answers: [
    ['Once. The place is quiet enough to hear your heart beat.'],
    ['Only as far as the steps. I like the view back down.', 'You can see the whole square from there.'],
  ] },
  { id: 'odo', follow: ['Odo?',
    'He could sell a man his own hat. I still go there.',
    'He remembers what you bought last time. Even when you wish he didn’t.'],
    when: village, ask: 'Did Odo have what you needed?', answers: [
    ['Yes, and six things I didn’t know I wanted.', 'That’s how he makes his living.'],
    ['I’m waiting on the smith. A new blade takes time.'],
  ] },
  { id: 'late', follow: ['Awake?',
    'I can’t settle when it’s this quiet. I keep listening for the bell.',
    'Another hour and I’ll be yawning through every word.'],
    when: p => p.hour >= 21 || p.hour < 5, ask: 'Still awake?', answers: [
    ['Just. Don’t start telling me a long story.'],
    ['I was about to ask you the same thing.', 'Fair enough.'],
    ['I’m counting the hours till daylight.'],
  ] },
  { id: 'breakfast', follow: ['Hungry?',
    'I like to eat early. Nothing gets done when my stomach starts up.',
    'I could eat again now, if you’re offering.'],
    when: p => p.hour >= 5 && p.hour < 10, ask: 'Did you get any breakfast?', answers: [
    ['A heel of bread and half an apple.', 'That won’t last till noon.'],
    ['No. I overslept.', 'You’ll have to be quicker tomorrow.'],
  ] },
  { id: 'supper', follow: ['Supper?',
    'I like the end of the bench. Easier to get up for seconds.',
    'Get there early for the bread. Nobody ever leaves the crusty end.'],
    when: p => p.hour >= 16 && p.hour < 21, ask: 'Saving a place for me at supper?', answers: [
    ['Of course. Try to get there before the bread goes.'],
    ['Only if you tell me how that story ended.', 'All right. But keep it to yourself.'],
  ] },
  { id: 'quiet', follow: ['Your day?',
    'You caught me taking a breath. It’s good to have a minute to talk.',
    'There’s a small pleasure in getting one thing finished before starting the next.'],
    ask: 'How’s your day been?', answers: [
    ['Better since I found my other glove.', 'I knew you would.'],
    ['A little peace and quiet wouldn’t hurt.', 'I’ll leave you to it, then.'],
    ['Busy enough. How’s yours?', 'Much the same.'],
  ] },
  { id: 'needle', follow: ['Sewing?',
    'My stitches go crooked. They hold, though.',
    'A dark bit of thread will hide a lot of bad sewing.'],
    ask: 'Know anyone with a needle?', answers: [
    ['Another loose button?', 'Same one, I’m afraid.'],
    ['Try the little pouch in a travelling kit.'],
  ] },
  { id: 'favour', follow: ['Favour?',
    'I should learn to do these little jobs as soon as I think of them.',
    'Ask what the favour is before you agree. I learnt that the hard way.'],
    ask: 'Would you do me a small favour?', answers: [
    ['If it’s quick.', 'Remind me to mend this cuff before supper.'],
    ['Last time you said that I spent a day chasing a goose.', 'I’ll ask someone else.'],
  ] },
  { id: 'road', follow: ['The road?',
    'I’d rather be halfway home by the time the light goes.',
    'Keep the sound of the river ahead of you on the way to Highwarden.'],
    ask: 'Would you take the forest road alone?', answers: [
    ['At noon, perhaps. Never at dusk.'],
    ['I’d wait for a cart and walk alongside.', 'Better to have company.'],
    ['Depends who’s asking.', 'Only me. I’m in no hurry.'],
  ] },
];
