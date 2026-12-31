// Short answers to the four questions a passer-by can ask. Keep each
// answer independent of the hour, weather and progress of a delivery.
interface Answers {
  title: string;
  work: string[];
  advice: string[];
  reply: string[];
  thanks: string[];
}

const archer: Answers = {
  title: 'Wall Archer',
  work: [
    "I can tell the miller's cart by its crooked cover from up here.",
    "I count the gaps between trees. That's where a rider shows.",
    "I dry my spare string inside my coat. Smells like sheep in there.",
    "I keep an eye on the treetops. A flock lifting tells me plenty.",
    "I've worn a hollow in this glove where the string sits.",
  ],
  advice: [
    "I'd look up before crossing a clearing. There's cover in the branches.",
    "I watch the grass halfway to my mark to judge the wind.",
    "I keep my elbow low on a long watch. A tired arm shakes.",
    "I step back from the parapet to count the road below.",
    "I wrap my feathers in oiled cloth when the clouds gather.",
  ],
  reply: [
    "Give me a clear view over the stone. That's help enough.",
    "If you hear a wheel on the bridge, give me a nod.",
    "Keep your blade low beside me. Sun off the edge spoils my sight.",
    "I'd welcome a quiet word. Sound carries up here.",
    "I've got the road. You can enjoy the view.",
  ],
  thanks: [
    "You spotted me all the way up here? That's a good eye.",
    "I'm glad of the company. Even the crows get bored with me.",
    "I'll remember that on the long watch.",
    "We hear plenty of complaints about stray arrows. That's a change.",
    "My bow arm feels lighter hearing that.",
  ],
};

const carrier: Answers = {
  title: 'Water Carrier',
  work: [
    "I'm learning which shoulder complains first. They take turns.",
    "I fill both pails together. Half a bucket either way pulls me sideways.",
    "I can do three trips before I need to put the beam down.",
    "I get the horse trough full and along comes Bramble.",
    "I've carried enough water up that slope to float the keep.",
  ],
  advice: [
    "I take the ramp at a steady pace. A rush sets both pails swinging.",
    "I give the cart the whole bend. That rear wheel cuts in.",
    "I watch the rim of the fuller pail. It shows every stumble coming.",
    "I stand clear of the pump until the last of the stream falls.",
    "I let the water settle before I turn. Saves a soaking.",
  ],
  reply: [
    "A little space for my left pail, if you please.",
    "I'd take the company on the uphill stretch.",
    "Mind the hooks on my rack. I need both clear to set this down.",
    "Let me take the weight. A second hand on one end tips the other.",
    "I can manage. Save your good boots from the splash.",
  ],
  thanks: [
    "I'll take that over a dry pair of socks. Just barely.",
    "You noticed? I thought only the horses did.",
    "My shoulders thank you in turn.",
    "We all like a full cup. Few think about the walk.",
    "That'll see me up the ramp again.",
  ],
};

const castellan: Answers = {
  title: 'Castellan',
  work: [
    "I've matched every key to its door. One door has two opinions.",
    "I keep a clean margin for whatever the road brings us.",
    "I count the flour twice. We can mend a hinge on short notice.",
    "I still trace the old pass on the chart. Habit, I suppose.",
    "I sign the orders for the watch. The last log is my own affair.",
  ],
  advice: [
    "I'd take the forest road. The old pass went with the spring slide.",
    "I keep the watch-fire in sight when I cross the ward at night.",
    "I read a seal before I read the words beneath it.",
    "I'd leave the gate lane clear. Our carters have little room to turn.",
    "I always count the people home before I count the goods.",
  ],
  reply: [
    "Let me finish this thought before you tell me about the road.",
    "I'd be grateful if you kept the mud on the paving.",
    "A moment of quiet would help me more than another clerk.",
    "My keys stay with me, but I'm glad you asked.",
    "Keep a little room by my table for the runners, please.",
  ],
  thanks: [
    "I shall enter that in the margin. A rare occurrence.",
    "We keep the fire for everyone on the road. That includes you.",
    "I had forgotten how pleasant it is to hear that.",
    "I'll take your word over a dozen fine seals.",
    "I do what I can with the hands we have. Good hands, all of them.",
  ],
};

const chronicler: Answers = {
  title: 'Keeper of the Rolls',
  work: [
    "I've found three spellings of Ashdown. All in my own hand.",
    "I keep a line for each day the Marshal is away.",
    "I turn the page by the corner. The ink near the fold dries last.",
    "I'm sorting the old rolls by hand. Whoever tied them loved knots.",
    "I lose more time looking for clean nibs than I spend writing.",
  ],
  advice: [
    "I put a place and a day on every scrap. Memory edits freely.",
    "I check the last page first. That's where corrections tend to hide.",
    "I keep the ink well away from my sleeve. Usually.",
    "I ask how a name is spelled before I set it down for posterity.",
    "I read the little hand in the margin. It usually saw more.",
  ],
  reply: [
    "Give me the light over your shoulder. There, much better.",
    "Please keep the rolls in order. I know how untidy that order looks.",
    "I could use a witness that I left the inkwell on the right.",
    "Let me turn the sheet. I know where it tears.",
    "I've room for one more story, if it's short.",
  ],
  thanks: [
    "I'd write that down, but Nell would accuse me of invention.",
    "I'm glad someone reads past the first line.",
    "I shall give you the benefit of the better spelling.",
    "I like to think someone will remember us as kindly.",
    "My hand was aching. Somehow I mind it less now.",
  ],
};

const cook: Answers = {
  title: 'Cook',
  work: [
    "I can tell how thick the broth is by the pull on the ladle.",
    "I count bowls by the bench. The recruits count by the helping.",
    "I've a better use for a heel of bread than throwing it away.",
    "I'm making the salt meat last. A little goes a long way in broth.",
    "We get the flour in sacks. I find it in my hair.",
  ],
  advice: [
    "I taste before I salt. The meat brings its own.",
    "I keep dry bread for the road. It'll soften in whatever's hot.",
    "I stand well clear when the carrier swings round with both pails.",
    "I scrape the bottom of a pot before I judge what's left.",
    "I sit near the end of a bench if I'm in a hurry.",
  ],
  reply: [
    "Leave me room to swing a ladle and we're friends.",
    "I could use someone who knows how much a pinch is.",
    "Keep your cloak out of my broth. I've plenty of herbs already.",
    "I've got the cooking. You can take your time eating.",
    "Let me have the first taste. Cook's privilege.",
  ],
  thanks: [
    "An empty bowl tells me as much, but it's good to hear.",
    "I'll remember that when the onions start me crying.",
    "I give the credit to the fellow carrying all that water.",
    "My finest compliment yet. Most folk just ask for more.",
    "I like feeding people who look me in the eye.",
  ],
};

const elder: Answers = {
  title: 'Croft Elder',
  work: [
    "I keep a patch of ground between the wheel ruts and the trees.",
    "I split the small wood first. My hands take a while to wake up.",
    "I've a roof to mind and a forest trying to grow through it.",
    "I count the wagons by ear. An empty one rattles twice as loud.",
    "I sweep the step and the pines start all over again.",
  ],
  advice: [
    "I look for the bend ahead before I leave the shelter of the last.",
    "I trust a fresh boot print more than an old tale about a safe road.",
    "I give the wolves room. They've more kin in these woods than I do.",
    "I listen when the birds fall quiet all at once.",
    "I keep a dry pair of stockings rolled tight inside my pack.",
  ],
  reply: [
    "Sit with me a moment, if your feet will let you.",
    "I'd be glad of a voice that doesn't echo back from the trees.",
    "Let the split logs lie. I've put the green ones underneath.",
    "I still manage the work. It's the long evenings I feel.",
    "A little room at the step, please. I take it one foot at a time.",
  ],
  thanks: [
    "I had a neighbour who used to say that. I miss him.",
    "I'm glad this old place still looks like a welcome.",
    "I get more from a kind caller than a passing cart of gold.",
    "I do like a traveller who can spare a breath for an old man.",
    "You've made my stretch of the road a little shorter.",
  ],
};

const falconer: Answers = {
  title: 'Falconer',
  work: [
    "I'm teaching Needle to come on the first whistle. She prefers the second.",
    "I keep a morsel tucked away for a clean return to the glove.",
    "I can pick her out against a cloud by the bend of one wing.",
    "I've mended more leather than feathers this season.",
    "I let her choose the height. She lets me choose when to whistle.",
  ],
  advice: [
    "I keep still when she comes in. She lands where my fist was.",
    "I watch her shadow if I lose her against the light.",
    "I'd put that hat away near Needle. She has strong views on hats.",
    "I give a bird room to turn into the wind.",
    "I listen for her cry above the mews before I call again.",
  ],
  reply: [
    "Give me a little sky over that shoulder of yours.",
    "I'd rather you left the whistle to me. She knows my note.",
    "Stay on my bare-hand side and she'll have a clear landing.",
    "Keep still for me a moment. She's weighing you up.",
    "I have the glove. You can have the pleasure of watching.",
  ],
  thanks: [
    "I'm taking half that praise. Needle earned the rest.",
    "I think she heard you. See how she holds her head?",
    "I'll say that to her next time she keeps me waiting.",
    "I'm pleased you looked up. Most people walk right underneath her.",
    "We make a good pair, even if only one of us can fly.",
  ],
};

const gardener: Answers = {
  title: 'Royal Gardener',
  work: [
    "I cut the roses back and they come at me from both sides.",
    "I'm trying to keep the arch wide enough for a hat with a plume.",
    "I do the lower stems first. Saves me kneeling on the cuttings.",
    "I've a favourite rose by the fountain. I daren't tell the others.",
    "I sharpen both blades. A ragged cut leaves a ragged stem.",
  ],
  advice: [
    "I follow the gravel. You'd be amazed what looks like grass at dusk.",
    "I leave a little room for thorns even on the bare side of the arch.",
    "I look under the leaves before I cut. Little nests hide well.",
    "I use the fountain to find my bearings among the beds.",
    "I stop to smell the roses before I start counting the weeds.",
  ],
  reply: [
    "Give my seedlings a wide berth and you've done your part.",
    "I could do with a second opinion on that arch. A little high?",
    "Leave the fallen petals to me. They're covering tender shoots.",
    "I've got the thorns. You may admire the flowers.",
    "Mind my elbow, please. These shears open wider than they look.",
  ],
  thanks: [
    "I knew someone would notice the shape of that arch.",
    "That warms me more than a morning in the sun.",
    "I'll pass it along to the roses. They thrive on attention.",
    "I like to give the watch something pleasant to look down on.",
    "I'm glad there's still a place for flowers here.",
  ],
};

const gateSergeant: Answers = {
  title: 'Gate Sergeant',
  work: [
    "I know every key by touch. It's the faces I have to work at.",
    "I count wheels going in and heads coming out.",
    "I've seen a whole load of oil refused for a broken seal.",
    "I listen for the cart before I see it. That bridge tells on people.",
    "I watch the driver's eyes when I ask about the road.",
  ],
  advice: [
    "I'd stay clear of the bars until the whole row of teeth is up.",
    "I give the lead rope as much room as the cart.",
    "I look for fresh cuts in the tailboard when a wagon comes in.",
    "I'd keep the wagon in sight through the bends. Sound plays tricks.",
    "I look both ways under the arch. There's traffic in and out.",
  ],
  reply: [
    "Give me a clear look at whoever's coming over the bridge.",
    "I'd sooner you left the gate ring on my belt.",
    "Stand clear of the wheel lane for me, if you would.",
    "I can handle a cart. It's the crowd around it that worries me.",
    "Let my watch through when the guard changes. They know their places.",
  ],
  thanks: [
    "I'll tell the watch. They get the draughtiest end of this bargain.",
    "I'm glad to see you inside the walls in one piece.",
    "A good word at my gate is worth keeping.",
    "We hear enough grumbling when the bars are down. Thank you.",
    "I like a quiet crossing. You helped it stay that way.",
  ],
};

const guard: Answers = {
  title: 'Guard',
  work: [
    "When I come off, remind me to tell you the odd little noises.",
    "I’ve an eye on the bridge.",
    "I can hear you coming even over the squeak of these hinges.",
    "I’ll give you the names still due in when we change.",
    "I can spare a word while it’s quiet.",
  ],
  advice: [
    "Stand clear of the doors for me. They swing wide.",
    "Stay on this side of me. I’ll hear you better.",
    "Keep the way clear for me.",
    "I’ll listen. Keep your eyes on the bend.",
    "I like to hand over a short list.",
  ],
  reply: [
    "I’ve been meaning to ask. How’s the road treating you?",
    "I’ll listen. Anything to report?",
    "Go on. I can hear you.",
    "I recognise that tread. Where are you bound today?",
    "Give me a moment. I’d rather keep all my fingers.",
  ],
  thanks: [
    "I’m glad it’s you.",
    "I’ve time yet. What else did you need?",
    "I can spare a word while it’s quiet. Another thing before you go?",
    "I’ll pass the word when they change the watch.",
    "That's the first kind word I've had through this visor.",
  ],
};

/** Keep each guard's five choices per topic in the same order on return
 * visits. Only the sentry watching the bridge can see the river bend. */
export function postAnswers(id: string, role: string): Answers {
  if (role !== 'guard') return jobs[role];
  const bridge = id === 'castle:guard:bridge';
  const hall = id === 'castleKeep:guard:hall';
  const armoury = id === 'castleKeep:guard:armoury';
  const result = { ...guard, work: guard.work.slice(), advice: guard.advice.slice(), reply: guard.reply.slice() };
  if (!bridge) {
    result.work[1] = 'It’s been a long watch.';
    result.advice[3] = 'If you’re looking for the clerk, try the scales.';
  }
  if (!hall) result.work[2] = 'I recognise that tread.';
  if (!armoury) result.reply[4] = 'If you want a quiet word, now’s your chance.';
  return result;
}

const hallKeeper: Answers = {
  title: 'Hall Keeper',
  work: [
    'I listen to the hinges. That squeak means the bottom pin is working loose.',
    'We had a slate come down last winter. I check the eaves every morning now.',
    'I look for grit on the steps. It rolls under a boot like dry peas.',
    'My father cut these stones. You can still see his mark on the end one.',
    'I count the lamps before dusk. Someone always borrows one.',
  ],
  advice: [
    'I use the middle of the stairs. The edges get slick under the trees.',
    'If you need a moment out of the rain, I keep the porch clear.',
    'I can hear the gate from here. Two knocks mean someone needs a hand.',
    'I find my bearings by the Hall roof. You can see it over most of the village.',
    'I keep to the inside on a windy day. Loose tiles tend to land out there.',
  ],
  reply: [
    'Tell me if you see any cracked treads on your way down.',
    'I could use another pair of eyes. Does the lintel look level to you?',
    'If you spot a lamp left out, let me know where.',
    'I have the steps. Give the folk coming up a little room, if you would.',
    'A word to me if that door catches. I can shave a little off.',
  ],
  thanks: [
    'You noticed. That makes my day.',
    'I hear plenty when things go wrong. Good to hear the other side.',
    'We do our best. Take care on those steps.',
    'I’ll tell Alys you liked the place. She does her share.',
    'You’re very welcome. I’ll be here if you need me.',
  ],
};

const housekeeper: Answers = {
  title: 'Housekeeper',
  work: [
    "I fold the linen on the landing. Best light in the keep.",
    "I count pins twice. A sore sleeper makes a terrible breakfast guest.",
    "I've kept the riders' beds ready. All nine of them.",
    "I can see who brought mud in from the musicians' rail.",
    "I get one sheet square and a draught catches the next.",
  ],
  advice: [
    "I take the wide part of each tread when my arms are full.",
    "I keep one hand free for the rail on the way down.",
    "I check a cuff for pins before I put a hand through it.",
    "I let wet wool dry before I fold it. Saves a sour surprise.",
    "I'd turn my boots out before walking on the gallery rugs.",
  ],
  reply: [
    "Leave my folds as they are. Getting them even took some doing.",
    "A little space by my table would do nicely.",
    "Help me keep the landing clear for the page with the water.",
    "I've got the sheets in hand. Please mind the corners.",
    "I'd settle for clean boots and a closed door.",
  ],
  thanks: [
    "I'll remember you said that next time I find mud upstairs.",
    "I do take pride in a straight edge. Thank you for seeing it.",
    "You've done my temper a world of good.",
    "I like to think they'll know their rooms when they come home.",
    "My hands are too full for a proper curtsy. Take my thanks instead.",
  ],
};

const inspector: Answers = {
  title: 'Receiving Clerk',
  work: [
    "I weigh the cask full and allow for the wood. The cook wants oil.",
    "I've a catch pan for split sacks. Even spilled flour has weight.",
    "I write the town first. It's the first thing a tired driver forgets.",
    "I have to give a reason in ink for every load I turn away.",
    "I check both mills between loads. One always sounds hungrier.",
  ],
  advice: [
    "I read the waybill before I put my mark on it.",
    "I wait for the beam to settle before I take a weight.",
    "I look at the wax from the side. A fine crack casts a shadow.",
    "I'd stand well back from the lift when the rope draws tight.",
    "I keep a clean margin for losses. There's always room for a surprise.",
  ],
  reply: [
    "Keep clear of my scales for a breath. Even a sleeve can tip them.",
    "I need the light on this side to see a broken seal.",
    "I'd appreciate a little space between the desk and the pan.",
    "Let me finish counting first. I always lose my place at thirteen.",
    "I've got both ends of the board. Mind the wet ink.",
  ],
  thanks: [
    "I'm pleased someone values a careful count.",
    "I get few thanks from a driver with a refused load. This helps.",
    "I'll take that as a mark in my favour.",
    "My best work goes by without anybody going hungry.",
    "I'd offer you a handshake, but these fingers are all ink.",
  ],
};

const page: Answers = {
  title: 'Page',
  work: [
    "I can carry a brimming jug right across the hall now.",
    "I know who wants a full cup and who likes to ask twice.",
    "I fold the cloth over my arm. It saves a trip when somebody spills.",
    "I'm trying to walk quietly on the gallery. The boards have other ideas.",
    "I used to count the stairs. Now I count the trips.",
  ],
  advice: [
    "I take the turn before the stairs slowly, especially with a jug.",
    "I pour from the end of the bench. Saves leaning over somebody's supper.",
    "I'd keep an elbow off the cloth. It moves the whole setting.",
    "I look up at the rail before I sneak a crust. Nell sees everything.",
    "I carry the heavy things close. I learned that from the porters.",
  ],
  reply: [
    "Leave me a little room to pass on the stairs, please.",
    "I can get it. I'm trying to do a whole round without spilling.",
    "Keep a hand near your cup for me if the bench wobbles.",
    "I'd be glad to have a clear path to the kitchen.",
    "Let me through with the water first and we'll both fit.",
  ],
  thanks: [
    "You mean me? Oh. Thank you.",
    "I wish Nell had heard that.",
    "I'll remember you when I'm making my rounds.",
    "I'm getting better at it. I hardly drench anyone now.",
    "I can tell you weren't the one I spilled a jug on last week.",
  ],
};

const planter: Answers = {
  title: 'Hall Gardener',
  work: [
    'I cut above a pair of leaves. See how the stem forks there?',
    'I pinch the dead heads off before they set seed.',
    'I thought the frost had taken this one. Look at those little green tips.',
    'I leave a few flowers for the bees. They come up from the orchard.',
    'I turn the tubs a little each week or everything leans towards the light.',
  ],
  advice: [
    'I put a finger in the soil before I water. The top dries first.',
    'I keep cuttings in shade. Give them a day before you move them.',
    'I wait till the dew is off before I prune. Keeps the blades clean.',
    'I tuck a little wool round the roots when the frost comes.',
    'I mix sand in with the soil. Most herbs hate wet feet.',
  ],
  reply: [
    'Keep a little room around the tubs for me. Those stems bruise easily.',
    'I could use a word with whoever keeps emptying cold tea in there.',
    'If you see caterpillars on your side, would you let me know?',
    'I’ve enough hands today. Watch your sleeve on that thorn, though.',
    'Just tell me if the bees are troubling anyone by the door.',
  ],
  thanks: [
    'I’ll take that as praise for the flowers.',
    'Edwin keeps the steps clear for me. He deserves some credit too.',
    'Come back when the buds open. I think you’ll like the colour.',
    'You’re kind. My mother taught me nearly all of it.',
    'I’m glad you stopped. Most people hurry straight past.',
  ],
};

const porter: Answers = {
  title: 'Porter',
  work: [
    "I wait for a nod at the far end of the chest before I lift.",
    "I know a sack of flour by the way it settles in my arms.",
    "We've learned to take the corners wide. My knuckles are grateful.",
    "I lift high to clear the edge, then bring the load down to my hips.",
    "I can smell a split sack before I see the white on my boots.",
  ],
  advice: [
    "I find my footing before I take the weight.",
    "I keep my thumbs out from under a chest when I set it down.",
    "I take the short steps on the inside of a turn.",
    "I give a man walking backwards first claim to the passage.",
    "I listen to the rope. A lift starting up has a voice of its own.",
  ],
  reply: [
    "Give us a little space at the corner. The chest swings out.",
    "I have a partner for the heavy work. Mind the bars as we pass.",
    "Keep the landing clear for us and we'll manage.",
    "I can take my end. We both need to feel the balance.",
    "I'd welcome a moment to get the feeling back in my fingers.",
  ],
  thanks: [
    "I'll share that with the man at the other end.",
    "We hear plenty when something breaks. This is much nicer.",
    "I like seeing a load reach the shelf with every seal whole.",
    "I'm glad somebody sees the trip between the cart and the table.",
    "That puts a little spring back in my knees.",
  ],
};

const quartermaster: Answers = {
  title: 'Quartermaster',
  work: [
    "I check the tang before I polish the blade. Pretty steel can lie.",
    "I've a row of hooks and an order book. They rarely agree for long.",
    "I turn every shield over. The strap wears out before the paint.",
    "I count bracers in pairs. A single one's a question for the watch.",
    "I keep the worn blades apart until Maud's had a look.",
  ],
  advice: [
    "I wipe the rain off a blade before it goes back in the sheath.",
    "I check the buckle with my gloves on. That's how I'll need it.",
    "I'd try a shield on my arm before I spent a coin on the boss.",
    "I feel for movement in the hilt. A loose grip gets worse in a fight.",
    "I keep one good cloth for oil and another for grit.",
  ],
  reply: [
    "Keep your fingers off my edges and I can finish the count.",
    "I've set the blade on two rests. Leave it there, please.",
    "Let me have the light along the steel a little longer.",
    "I'd like to hear if anything rattles when the watch walks past.",
    "Leave me a way to the hooks. I take the long way round with a sword.",
  ],
  thanks: [
    "I take my thanks in blades that come home straight.",
    "I'll put that down as one good report and no missing gear.",
    "I like a person who looks after what keeps them alive.",
    "My compliments to you for noticing the work behind the shine.",
    "I split the credit with Maud. She'd take the larger half.",
  ],
};

const recruit: Answers = {
  title: 'Recruit',
  work: [
    "I'm learning to keep the shield up when my arm gets tired.",
    "I can tell which stroke is coming now. Sometimes before it lands.",
    "I've been circling the same patch of sand since breakfast.",
    "I keep forgetting my feet when I watch the sword.",
    "I'm trying to hear the sergeant over the ringing in my helm.",
  ],
  advice: [
    "I watch the shoulders. The point's too quick for me.",
    "I give the shield room to turn before I step in.",
    "I keep my feet apart on loose sand.",
    "I'd stand outside the ring. Even a practice blade has a long reach.",
    "I try to breathe out with the stroke. Helps me keep my pace.",
  ],
  reply: [
    "Let me finish the bout before you tell me what I missed.",
    "I could use a kind word about my footwork.",
    "Keep clear of our circle. We move out fast on the last stroke.",
    "I'd like a moment to get my breath back.",
    "I have to learn this with my own two hands, I'm afraid.",
  ],
  thanks: [
    "I think that's the first time anyone's thanked me for practising.",
    "I'll try to live up to that when I get a real post.",
    "I'm glad the dents don't show from there.",
    "It's good to hear I'm getting somewhere.",
    "I needed that more than another turn on the sand.",
  ],
};

const rowan: Answers = {
  title: 'Road Merchant',
  work: [
    "I listen for a loose pin at every turn. It's a long walk with one wheel.",
    "I take the forest road with a full bed and come home a little quicker.",
    "I give the donkey a drink before I settle the accounts.",
    "I've learned to keep the waybill out of reach of hungry teeth.",
    "I check both shafts at the halt. The near one takes most of the wear.",
  ],
  advice: [
    "I watch the bend ahead. A heavy cart takes time to stop.",
    "I'd keep clear of the gap between the donkey and the shafts.",
    "I take a turn wide enough for the rear wheel too.",
    "I let the donkey choose a pace on the slope.",
    "I look back at the load whenever the road changes underfoot.",
  ],
  reply: [
    "I keep a carrot in my pocket for her. She checks both pockets just in case.",
    "I always let her have a sniff before I touch her nose.",
    "I keep clear of the wheels while they lift the chest. The cart rocks a bit.",
    "I'd welcome a moment to read the figures on the bill.",
    "I can leave her tied here, but she still likes to hear me talking.",
  ],
  thanks: [
    "I'm glad to hear it. Some days I wonder who sees us on the road.",
    "I'll share the praise with the one doing the pulling.",
    "I like knowing where the goods end up and who uses them.",
    "That makes a long journey feel worthwhile to me.",
    "I'll think of that when the wheels start rattling again.",
  ],
};

const smith: Answers = {
  title: 'Smith and Farrier',
  work: [
    "I could shoe Old Pepper in my sleep. He gives me enough practice.",
    "I turn the toe of a shoe a little at a time. Iron remembers a bad blow.",
    "I've a soft spot for hinges. One good pair can carry half a tree.",
    "I listen for the ring of the anvil to change as the iron cools.",
    "I keep one eye on the coals and one on Bram's growing pile of repairs.",
  ],
  advice: [
    "I check a shoe by the wear on the heel. It tells me how the horse walks.",
    "I'd keep a cloak well clear of the sparks.",
    "I let the hammer fall under its own weight on the last few taps.",
    "I trust the tongs even when the iron looks cold.",
    "I keep the path from the anvil to the coals clear.",
  ],
  reply: [
    "Give me space for the backswing. My elbow goes farther than you think.",
    "I'd take a good word for the fellow who fills my trough.",
    "Let me get the heat right first. We can talk over the hammer.",
    "I have it in the jaws. Another pair of tongs would spoil the turn.",
    "Stand where I can see you. It's hard to hear a footstep here.",
  ],
  thanks: [
    "I'm glad of that. The horses have yet to say a word.",
    "I'll take that as payment for the soot on my nose.",
    "I like a job that still works long after I've gone home.",
    "My old master would have told me to get on with it. I like your way.",
    "I can hear a compliment even over an anvil.",
  ],
};

const stablehand: Answers = {
  title: 'Stable Hand',
  work: [
    "I brush Sorrel first when I want the other two to see how it's done.",
    "I've nearly got the last of the mud out of Old Pepper's coat.",
    "I can tell when Bramble wants oats. She starts counting my fingers.",
    "I keep a hand under the jaw so I feel them turn before I see it.",
    "I get the loose hair off the brush and straight onto my sleeves.",
  ],
  advice: [
    "I speak before I come round a stall. They know my voice.",
    "I keep the brush moving with the lie of the coat.",
    "I'd keep my fingers well away from Bramble's lips.",
    "I watch the ears. They tell me when I've found a tender spot.",
    "I give the grey a moment to sniff my hand before I touch his face.",
  ],
  reply: [
    "Stay where they can see you for me. Sorrel likes a good look.",
    "I can manage the brush. Mind the water trough by the end stall.",
    "Give me a little room to get between them.",
    "I'd be grateful if you kept the bright steel out of their eyes.",
    "I think a quiet voice would help. They like being spoken to.",
  ],
  thanks: [
    "I try to have them comfortable before I see to myself.",
    "I'm glad you noticed the shine on that coat.",
    "I'll tell Old Pepper. He likes hearing his name.",
    "I used to want a place on the wall. I'm happy here now.",
    "I think they know when somebody cares. So do I.",
  ],
};

const traveller: Answers = {
  title: 'Wounded Traveller',
  work: [
    "I split a spoke. Caught my arm on the splinter trying to pull it out.",
    "I brought a chest for my goods. Turns out it makes a fair seat.",
    "I'm having a long think about how much one axle can bear.",
    "I was making good time until that wheel gave way.",
    "I can mend a spoke faster than I can mend an arm.",
  ],
  advice: [
    "I ought to have listened to that little knock in the wheel.",
    "I'd watch for roots under the loose leaves.",
    "I used to take the shortest line through a bend. Look where it got me.",
    "I keep my good rope on top of the load where I can reach it.",
    "I'd listen for paws as well as boots in these woods.",
  ],
  reply: [
    "I'd be glad of a moment with someone between me and those trees.",
    "Leave the wheel where it is, please. I need the chest to sit on.",
    "I could do with a little company while I get my breath back.",
    "Give me a moment before I try to move.",
    "I'm glad you stopped. It's a lonely stretch of road down here.",
  ],
  thanks: [
    "I'm the one who ought to be thanking you.",
    "I thought every passer-by would take me for a bundle of old cloth.",
    "You came off the road for me. That's worth remembering.",
    "I'm glad of a friendly face after all that rustling.",
    "I feel a little less foolish about the wheel now.",
  ],
};

const villager: Answers = {
  title: 'Villager',
  work: [
    "I get halfway across the square and remember what I left at home.",
    "I've a dozen little errands. They all seem to lead past the fountain.",
    "I can tell when the forge is busy all the way across the village.",
    "I like the hour when the lamps come on and everyone turns for home.",
    "I get my best news standing by the well.",
  ],
  advice: [
    "I start at the fountain when I lose my bearings in the lanes.",
    "I'd speak to Odo himself if you're curious about the castle road.",
    "I keep clear of the practice yard when arrows start flying.",
    "I use the Hall of Heroes to find my way back to the square.",
    "I wait for the cart to clear a narrow lane before I turn into it.",
  ],
  reply: [
    "I can manage the errands. A little conversation's welcome.",
    "I could do with news from the far end of the road.",
    "Leave me a gap in the lane when the wagon comes by.",
    "I'd settle for a neighbourly nod next time we pass.",
    "I have everything I came for. At least I think I do.",
  ],
  thanks: [
    "I've always liked that about the Hollow. People notice.",
    "I'm glad you stopped for a word.",
    "We all take a turn at keeping this place going.",
    "You've brightened my walk home.",
    "I think that's the nicest thing I've heard all day.",
  ],
};

const woodcutter: Answers = {
  title: 'Woodcutter',
  work: [
    "I split along the grain. A knot can take the whole morning.",
    "I stack the bark side up to shed the rain.",
    "I've a chopping block that's outlasted three axe handles.",
    "I mark the sound wood by the ring it makes under the axe.",
    "I like the smell of a fresh split better than any flower.",
  ],
  advice: [
    "I keep to the high side of a fallen log. They roll without warning.",
    "I watch the tops of the pines when the wind changes.",
    "I check the head of my axe before every swing.",
    "I take the long way round a tree with a split trunk.",
    "I keep dry kindling under the eaves. The ground steals the heat.",
  ],
  reply: [
    "Keep well back from my block. The chips fly a fair way.",
    "I can do the splitting if you leave the swing clear.",
    "I'd take a little company while my hands have a rest.",
    "Leave the crooked lengths for me. They make fine handles.",
    "I have my axe and a sound stump. That's all I need.",
  ],
  thanks: [
    "I'm glad somebody thinks of the work behind a warm hearth.",
    "That'll keep my hands going for another stack.",
    "I reckon a friendly word is better than a sharp axe some days.",
    "I like knowing my work keeps the cold outside.",
    "I don't hear much praise from the trees. Thank you.",
  ],
};

// sorted
export const jobs: Record<string, Answers> = {
  archer,
  carrier,
  castellan,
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
  villager,
  woodcutter,
};
