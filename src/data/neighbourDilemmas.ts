export interface Dilemma {
  ask: string;
  answers: [Suggestion, Suggestion];
}

export interface Suggestion {
  label: string;
  reply: string;
  recall: string;
}

const archer: Dilemma = {
  ask: 'My relief loses the bend in the road at dusk. What would you tell him to watch?',
  answers: [
    {
      label: 'The pale tree trunks',
      reply: 'Aye. A rider going by would blot out one pale stripe after another.',
      recall: 'You’d watch the pale trunks at dusk. I like that. Even a dark cloak would give itself away.',
    },
    {
      label: 'The birds settling',
      reply: 'One crow stirring means little. A whole roost taking wing, though…',
      recall: 'You had the right of it about roosting birds. A whole watch up there with me, come dusk.',
    },
  ],
};

const carrier: Dilemma = {
  ask: 'The little ones want to race me up the slope. How do I keep them clear of the pails?',
  answers: [
    {
      label: 'Set a finish line',
      reply: 'The trough, then. They can wait there and tell me how badly I lost.',
      recall: 'I like your finish line. A man could come last at the trough and still get a cheer.',
    },
    {
      label: 'Let them count steps',
      reply: 'From the side, where I can see them. Perhaps they’ll settle whether I take longer strides downhill.',
      recall: 'That counting game of yours has me wondering how many steps I take in a day. Best leave it to them.',
    },
  ],
};

const castellan: Dilemma = {
  ask: 'Two guards want the same evening free. Both have a good claim. How would you decide?',
  answers: [
    {
      label: 'Read the watch roll',
      reply: 'Whoever gave up the last feast has first claim on this one. I can defend that.',
      recall: 'I dug out the roll. One of them had worked the last three feasts. His mate read it and took the watch.',
    },
    {
      label: 'Draw lots openly',
      reply: 'Two straws, both guards present. Even I ought to be kept guessing until the draw.',
      recall: 'The loser took his short straw and stuck it in his helmet. Says it’s a receipt for the next night off.',
    },
  ],
};

const chronicler: Dilemma = {
  ask: 'Three spellings of Ashdown in one roll. Which would you have me put in the margin?',
  answers: [
    {
      label: 'Use the oldest one',
      reply: 'The first hand on the roll is a fine one. I’d be glad to take it for my example.',
      recall: 'I copied the oldest spelling, right down to the curl on the last letter. Then I found it on the seal.',
    },
    {
      label: 'Ask a local',
      reply: 'Good. Somebody who has to say the name every morning ought to have a voice in it.',
      recall: 'I asked a woman from Ashdown. She wrote it on my cuff. Four spellings now, and hers is the one I kept.',
    },
  ],
};

const cook: Dilemma = {
  ask: 'Suppose you came in cold from the wall. How would you want the last heel of bread with your broth?',
  answers: [
    {
      label: 'Toast it dark',
      reply: 'A little smoke on the crust. Give it one quick dip and you’d still get a crunch.',
      recall: 'Dark toast for you, I remember. You’d have to be quick with it round the recruits.',
    },
    {
      label: 'Soak it in the bowl',
      reply: 'Bread on the bottom, hot broth over it. That’s how my mother got another bowl out of the pot.',
      recall: 'You like the heel soaked through. I can almost taste that last spoonful.',
    },
  ],
};

const elder: Dilemma = {
  ask: 'Folk ask how far it is from my door to the castle. I’ve never counted the miles. What should I say?',
  answers: [
    {
      label: 'Name the landmarks',
      reply: 'The bend, the first glimpse of water, then the bridge. I can count that high.',
      recall: 'You said to give them landmarks. I’d start with the river. On a still day you hear it first.',
    },
    {
      label: 'Give a walking time',
      reply: 'At my pace or theirs? Ah, I suppose they’d be glad to get there sooner than I said.',
      recall: 'Your walking time wants one small allowance. I sit a spell wherever the sun finds me.',
    },
  ],
};

const falconer: Dilemma = {
  ask: 'Everyone wants to watch Needle come to the glove. How do I get them to keep quiet for the whistle?',
  answers: [
    {
      label: 'Give them a sign',
      reply: 'A finger to my lips while she’s still high. Saves shouting for silence, which I’ve always hated.',
      recall: 'I raised one finger. A little lad in front turned round and did the same. Quiet as snow, the lot of them.',
    },
    {
      label: 'Ask who hears wings',
      reply: 'Oh, that’s good. There’s a little rush of air just before her feet come forward.',
      recall: 'The smallest girl heard Needle first. Knew just when she’d land, even with her eyes shut.',
    },
  ],
};

const gardener: Dilemma = {
  ask: 'A rose cane wants to grow straight across the arch. It’s full of buds. What would you do?',
  answers: [
    {
      label: 'Train it up the side',
      reply: 'A loose turn of soft twine, then. Give it room to thicken and keep every bud.',
      recall: 'I tied the cane up with wool. Every bud held, and I walked under it without losing my hat.',
    },
    {
      label: 'Cut above a bud',
      reply: 'One facing out towards the garden. A little less colour now for a better shape next spring.',
      recall: 'One clean cut above that bud. I took the spare stem down to the kitchen. They’ve put it in a milk jug.',
    },
  ],
};

const gateSergeant: Dilemma = {
  ask: 'A stranger gets tongue-tied at the gate. What’s a good first question to put them at ease?',
  answers: [
    {
      label: 'How was the road?',
      reply: 'Everybody’s got a word to say about that last bend. Gives them a moment to find their voice.',
      recall: 'I asked about the road. By the time we got to his name, I knew every rut between here and the mill.',
    },
    {
      label: 'Who’s expecting you?',
      reply: 'A familiar name. Aye, I’d sooner hear that than a hurried account of their whole family.',
      recall: 'He said Maud was expecting him. Turns out he’s her nephew. Same grin, once he got it out.',
    },
  ],
};

const guard: Dilemma = {
  ask: 'My relief always asks if it’s been quiet. How much do you tell someone starting a long watch?',
  answers: [
    {
      label: 'What caught your eye',
      reply: 'Even the little things, then. A loose shutter can sound a good deal like a boot on a stair.',
      recall: 'You said to mention what caught my eye. It’s the small noises I’d want explained when I take over.',
    },
    {
      label: 'What’s still to come',
      reply: 'Who’s due back and which door they’ll want. Half the waiting is easier if you know what it’s for.',
      recall: 'I remember your advice for my relief. Knowing who’s still out makes for a better watch.',
    },
  ],
};

const hallKeeper: Dilemma = {
  ask: 'My father left his mark on the end stone. How do I show folk without holding up the stair?',
  answers: [
    {
      label: 'Point from the side',
      reply: 'From the terrace, yes. You can see how deep he cut the first stroke from there.',
      recall: 'You picked the side view of Father’s mark. He liked to stand there too, thumb along the edge.',
    },
    {
      label: 'Take a rubbing',
      reply: 'Paper and the flat of a charcoal stick. I could show his hand to folk who can’t climb.',
      recall: 'I keep thinking of that rubbing you suggested. Father’s mark would fit in the palm of my hand.',
    },
  ],
};

const housekeeper: Dilemma = {
  ask: 'A guest wants to help fold the linen. How do I put willing hands to use on a draughty landing?',
  answers: [
    {
      label: 'Take an end each',
      reply: 'Corners together on my nod. It’s a fine feeling when a big sheet comes square the first time.',
      recall: 'We took an end each. The wind got the first sheet round my head. After that we had the timing of it.',
    },
    {
      label: 'Start with napkins',
      reply: 'A neat little stack is a pleasure to look at. And a napkin’s easier to catch if it flies.',
      recall: 'The napkins came out lovely. My guest tucked a sprig of mint into every fold.',
    },
  ],
};

const inspector: Dilemma = {
  ask: 'My figures are plain enough to me. How would you tell the weight of the cask from the oil at a glance?',
  answers: [
    {
      label: 'Give each a column',
      reply: 'Wood on the left, oil on the right. I could read a whole day’s oil straight down the page.',
      recall: 'Your two columns would please the cook. One quick glance down the oil side and we’re done.',
    },
    {
      label: 'Circle the oil',
      reply: 'A single ring round the weight that counts. Even a man peering over my shoulder could follow that.',
      recall: 'You went for the ring round the oil weight. I like how little ink that takes.',
    },
  ],
};

const page: Dilemma = {
  ask: 'Somebody always asks me a question just as I start pouring. How do I answer without spilling a drop?',
  answers: [
    {
      label: 'Nod and finish first',
      reply: 'A little nod so they know I heard. I could keep my eyes on the rim the whole time.',
      recall: 'That little nod of yours would save me a lot of trouble with a full jug.',
    },
    {
      label: 'Pause between cups',
      reply: 'A word after each cup. I’d best hope nobody asks me for the tale of the old kings.',
      recall: 'You’d leave a breath between cups. It does give the quiet ones a chance to speak.',
    },
  ],
};

const planter: Dilemma = {
  ask: 'Edwin likes a tidy row. I like a few stems spilling over the stone. How would you trim these tubs?',
  answers: [
    {
      label: 'Keep the ends wild',
      reply: 'Oh, I can see it. A nice even line along the middle and a tumble of flowers at each end.',
      recall: 'I’m still fond of your wild ends. They’d soften those sharp corners on the terrace.',
    },
    {
      label: 'Follow the stonework',
      reply: 'Even with the edge of the coping? That would show off the work of Edwin’s father.',
      recall: 'You’d follow the line of the stone. You and Edwin would get on beautifully.',
    },
  ],
};

const porter: Dilemma = {
  ask: 'My mate’s a head taller. When we take a chest round a corner, who should call the pace?',
  answers: [
    {
      label: 'The one facing back',
      reply: 'Fair. A man who can’t see where his heel’s going ought to say when it’s ready to move.',
      recall: 'I remember your rule about walking backwards. My mate’s got long legs. I’ve got the louder voice.',
    },
    {
      label: 'The inside man',
      reply: 'Short steps on the inside, long ones round the outside. Might even get us dancing.',
      recall: 'Your inside man sets the pace, then. I like a rule that works whichever end I get.',
    },
  ],
};

const quartermaster: Dilemma = {
  ask: 'A guard swears he handed back both bracers. I’ve only one to his name. Where would you look first?',
  answers: [
    {
      label: 'The repair list',
      reply: 'Maud keeps a tally of buckles. A torn strap could account for the missing half.',
      recall: 'Maud had it down for a new buckle. I crossed the debt off his name and went to tell him myself.',
    },
    {
      label: 'The next name down',
      reply: 'Ah. One stray stroke of my pen and the next fellow’s handed in three.',
      recall: 'There it was, one line down. Unless the fellow on the next watch has three arms, I owe a man an apology.',
    },
  ],
};

const recruit: Dilemma = {
  ask: 'My shield starts to droop before I feel it. How do I ask my partner to warn me without stopping the bout?',
  answers: [
    {
      label: 'Agree on one word',
      reply: '“Chin!” I’d hear that through my helm. And I’d remember what I’m meant to be covering.',
      recall: 'One word for the shield, you said. I reckon even my partner could keep it that short.',
    },
    {
      label: 'Watch their eyes',
      reply: 'They do look at the gap before they go for it. You’ve got a good eye yourself.',
      recall: 'I keep thinking about watching my partner’s eyes. A glance is a fair bit quicker than a shout.',
    },
  ],
};

const rowan: Dilemma = {
  ask: 'I talk to my girl all the way through the wood. What would you say to a donkey who’s heard every story?',
  answers: [
    {
      label: 'Tell her Odo’s jokes',
      reply: 'She knows the one about the missing penny. I suspect she’d like the one about the hat.',
      recall: 'You wanted Odo’s jokes for my girl. If you hear a bray halfway through, she knows the ending.',
    },
    {
      label: 'Sing to her',
      reply: 'I know a tune that goes very well with four hooves. You’ll forgive me if I spare you the high part.',
      recall: 'You’re the one who’d have me sing on the road. She’s always been kind about my voice.',
    },
  ],
};

const smith: Dilemma = {
  ask: 'A lad wants to learn the forge. What’s the first thing you’d be proud to make with your own hands?',
  answers: [
    {
      label: 'A good square nail',
      reply: 'I like that. Four even faces and a head in the middle. Harder than it looks.',
      recall: 'His first nail bent. The next went straight in. He tapped it twice more just to hear the sound.',
    },
    {
      label: 'A hook for the wall',
      reply: 'A nice round bend with the point turned in. He’d see his work every time he hung up his coat.',
      recall: 'He made the hook and hung his coat on it. Went back twice to see if it was still up.',
    },
  ],
};

const stablehand: Dilemma = {
  ask: 'A little girl wants to meet Bramble. I’d like her to feel at home here. Where would you start?',
  answers: [
    {
      label: 'Show her the brushes',
      reply: 'Soft one, stiff one. She could tell them apart with her eyes shut.',
      recall: 'She picked the soft brush. Bramble leaned into it and near pushed her off the stool.',
    },
    {
      label: 'Teach her ear signs',
      reply: 'Bramble’s got a marvellous pair. One on me, one on the oats, most days.',
      recall: 'She spotted an ear turn to the feed bin. Said, “He hears his dinner.” I couldn’t have put it better.'
    },
  ],
};

const traveller: Dilemma = {
  ask: 'When I tell my brother about the wheel and my arm, which part ought I to lead with?',
  answers: [
    {
      label: 'You’re still here',
      reply: 'Aye. He’d hear “broken” and be halfway out the door before I got to “spoke”.',
      recall: 'I remember your first words for my brother. “I’m still here.” That’s a comfort to say out loud.',
    },
    {
      label: 'Start with the wheel',
      reply: 'He’s a wheelwright. Give him a split spoke to puzzle over and I might get a word in about the rest.',
      recall: 'You’d tell him about the wheel first. I can hear him asking how much weight was on that axle.',
    },
  ],
};

const giles: Dilemma = {
  ask: 'Piers and I can scarcely hear each other over the fountain. Where would you meet a friend for a quiet word?',
  answers: [
    {
      label: 'Under the Hall roof',
      reply: 'Between the pillars? Yes, and we’d have a dry spot if it came on to rain.',
      recall: 'You chose the Hall for a quiet word. I like how the fountain fades as you go up the steps.',
    },
    {
      label: 'On a bench',
      reply: 'Shoulder to shoulder, both facing the square. Some things come out easier that way.',
      recall: 'That bench you suggested would suit Piers. He likes to watch the whole village go by.',
    },
  ],
};

const piers: Dilemma = {
  ask: 'Giles says I’m always late. If we’re meeting in the square, what’s a time we can both agree on?',
  answers: [
    {
      label: 'When the lamps glow',
      reply: 'The first lamp by the steps, then. Even I can see that from across the square.',
      recall: 'You picked lamplight for my meeting with Giles. I was rather hoping you’d say the second lamp.',
    },
    {
      label: 'Noon by the shadows',
      reply: 'When the shadows are shortest. That gives me a little grace on a cloudy day.',
      recall: 'Your noon shadows would suit Giles. He’d be down on one knee measuring mine.',
    },
  ],
};

const villager: Dilemma = {
  ask: 'By the time I’ve crossed the square I’ve forgotten half my errands. How do you keep yours straight?',
  answers: [
    {
      label: 'A knot for each one',
      reply: 'In the end of my belt cord. I could feel how many were left without even looking.',
      recall: 'I like your knots for errands. I’d keep the last one for whatever it was I went out for.',
    },
    {
      label: 'Make a little rhyme',
      reply: 'Bread for the table, oats for the stable… Oh, I see how that goes.',
      recall: 'You put me in mind of rhyming my errands. What in the world rhymes with onions?',
    },
  ],
};

export const lostButton: Dilemma = {
  ask: 'Found a little brass button by the fountain. Where would you leave it so its owner might find it?',
  answers: [
    {
      label: 'With Odo',
      reply: 'He sold half the coats in this village. He might even know the one it came off.',
      recall: 'Odo took one look at that button and pointed to my sleeve. I hadn’t even noticed.',
    },
    {
      label: 'At the tavern',
      reply: 'I’ll leave it with Bertram. No one goes through that door without him getting a look at them.',
      recall: 'Bertram asked me to count my own buttons first. Would you believe I was one short?',
    },
  ],
};

const woodcutter: Dilemma = {
  ask: 'There’s a lovely twist in a piece of ash I’ve been saving. What would you make of it?',
  answers: [
    {
      label: 'A walking stick',
      reply: 'That crook would sit snug against a palm. My old knees rather like your thinking.',
      recall: 'You saw a walking stick in that ash. I can picture my thumb in the hollow of the bend.',
    },
    {
      label: 'A ladle',
      reply: 'There’s a bowl hiding in the thick end, sure enough. And the bend would catch on the pot rim.',
      recall: 'A ladle from my bit of ash, you said. I’d leave a long handle for the cook’s sake.',
    },
  ],
};

const rafe: Dilemma = {
  ask: 'Kit can tell where I’ll strike before I’ve raised my sword. What’s giving me away?',
  answers: [
    {
      label: 'Your eyes',
      reply: 'Right. Eyes on his chest this time, even when I’m going for the shield rim.',
      recall: 'I kept my eyes still and caught Kit peeking down at his own shield. He does it too!',
    },
    {
      label: 'Your leading foot',
      reply: 'I do turn my toe out before I swing. I’ll try starting both cuts with the same step.',
      recall: 'Kit stopped watching my boots halfway through the round. You were right about that step.',
    },
  ],
};

const athol: Dilemma = {
  ask: 'Two lads at the forge have made the same mark. How do I tell whose work I’m carrying?',
  answers: [
    {
      label: 'Stamp a dot beside it',
      reply: 'A dot under the younger lad’s mark. Both can keep the sign their father used.',
      recall: 'The younger lad added a dot. First thing I could pick out, even in the dark by touch.',
    },
    {
      label: 'Tie coloured cord',
      reply: 'Grey cord for one, red for the other. We’ve plenty of both in the packing shed.',
      recall: 'The lads braided the cords together on a piece they made between them. I liked that.',
    },
  ],
};

const berel: Dilemma = {
  ask: 'She slows down halfway up Green Hill. Where would you let her rest?',
  answers: [
    {
      label: 'Under the oak',
      reply: 'I know a level patch under the branches. She can get the weight off her shoulders there.',
      recall: 'We stopped in the shade. I woke up with a nose in my ear. She was ready long before I was.',
    },
    {
      label: 'Beside the spring',
      reply: 'There’s room to turn out by the spring if another team comes by. Good thinking.',
      recall: 'She took a long drink at the spring. Then she put a hoof in my bucket. So much for my turn.',
    },
  ],
};

const cedric: Dilemma = {
  ask: 'My apprentice keeps losing count when we load the sacks. What would you give him to keep tally?',
  answers: [
    {
      label: 'A stick to notch',
      reply: 'I can spare a bit of hazel. One good nick with a knife for every sack.',
      recall: 'He cut five notches, then turned the stick. Says his fingers remember which side he’s on.',
    },
    {
      label: 'A pocket of beans',
      reply: 'One bean across to the other pocket with each sack. I’d best check his seams.',
      recall: 'The beans came up one short. Found a hole in his pocket and a very pleased hen.',
    },
  ],
};

// sorted
export const dilemmas: Record<string, Dilemma> = {
  archer,
  carrier,
  castellan,
  'castle:recruit:1': rafe,
  'castle:rowan:athol': athol,
  'castle:rowan:berel': berel,
  'castle:rowan:cedric': cedric,
  chronicler,
  cook,
  elder,
  falconer,
  gardener,
  gateSergeant,
  guard,
  hallKeeper,
  housekeeper,
  inspector,
  page,
  planter,
  porter,
  quartermaster,
  recruit,
  rowan,
  smith,
  stablehand,
  traveller,
  'village:east': giles,
  'village:west': piers,
  villager,
  woodcutter,
};
