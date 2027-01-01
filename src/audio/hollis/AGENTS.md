# Brother Hollis

Hollis's original 41 lines use Hollis Voice in ElevenLabs. The 17 library follow-ups use the local
[Chatterbox English recipe](../../../tools/voicebox/README.md) with his own `hunt.mp3` as reference.
For `hub` record “Now, then. What else?” and cut in the pause. For `ruinsSeen` slow the second sentence
to 88% for the quick “you have”. Follow the [shared audio rules](../AGENTS.md). Encode mono Opus
in WebM at 24 kb/s from the edited WAV and a matching 24 kHz MP3 fallback. Use 48 kb/s for the MP3s
of `ruinsSeen`, `hub`, `keyGiven`, `ruinsFound` and `wallStones`, 40 kb/s for the other follow-ups.
The last four fell outside his voice range at 40 kb/s in `tools/voicebox/alike.ts`.

The original lines total 702 KiB in Opus or 1.2 MiB in MP3. The 17 follow-ups total 410 KiB in Opus or 661 KiB in MP3.
Fetch only the two short door holds ahead of time. Playback needs no credentials or online speech service.

The audio clock drives the scholar and his eight portrait poses. `lips.json` holds when each sound is said, made by `npm run lips -- make` (`tools/lips`): run it after replacing a take or its words. Keep the new tracks only, since fitting the shared sounds also retimes unchanged recordings. `poses.ts` holds each take's brows and mood. Check the recordings and the first conversation with `npm run lab -- talk` and reactions with `npm run chess:test`.

Keep changing quest totals and rewards on the card. `npm run talk:test` matches each answer's spoken words
to the script below across quest states. `sunkenKey` is the reply about the key, `key` the handoff scene.
`wallStones` is the wall story, `stones` the medallion.

## Script

### Library

The directions in brackets are for the voice performance. The player reads the spoken words in `data/talk.ts` alongside the live objectives and rewards.

- `none` — Mind the candle! Last time a sleeve caught fire, we lost three kings and half a dynasty. [chuckles] Reach wave ten and I'll trust you with a little work.
- `chess` — Bertram won my glass chess set off me once. He brought it back the next morning. [chuckles] Said the horses kept turning to watch him sleep. Shall we see which way they look at you?
- `quest` — The wind tore ten pages from our oldest charter. I caught one... [sighs] then let go to catch my hat. Bring them back and the circlet's yours.
- `hunt` — I asked Bertram if he'd seen a page. [dryly] He lifted his mug to check. Look indoors as well. One blew straight back into my own library.
- `questHand` — All ten! [relieved] Oh, look. A little boot print, right across the founding of Wardenhollow. [chuckles] I think I'll leave it. Here, take the circlet.
- `questDone` — A little girl came in to ask if she'd made it into the history of Wardenhollow. I showed her the boot print she'd left on the charter. [warmly] She signed it.
- `challengeHand` — Hold out your hand. Feel that? The first stone beats a little faster than your heart. [softly] There. It's keeping time with you now.
- `fullHand` — [surprised] Every stone? Where's my pen? I promised the Marshal I'd write down the name of the first person to light them all.
- `full` — [softly] Do you know what I miss? The click each stone made when you lit it. I kept count from this very chair. [pause] I stayed up for the last one.
- `stones` — I used to rub that dark stone on my sleeve for luck. Wore a hole clean through the elbow. [wryly] Try a new challenge at the War Table instead.
- `ready` — That ticking kept me up all night. I took two clocks apart before I thought to check the medallion. [chuckles] Please, take it. I'd like some sleep.
- `challenges` — The Marshal kept a pebble for every battle she lost. One winter we played them all out on the War Table. [wryly] I won two. Win one challenge at home and I'll give you her medallion.
- `self` — Oh... [chuckles] Forty winters ago? I was a novice then. This whole library was a cart with a broken wheel. I stopped to mend it, opened a book, and... [chuckles] well, the wheel's still broken.
- `village` — When the old wall fell, we rebuilt it with headstones. We turned the names inwards, so the dead could keep an eye on us. [softly] My mother's by the gate. I tell her the news on my way home.
- `rumour` — [quietly] The old charter mentions a sealed door behind the great hall. I knocked on it once. Three quick taps, two slow. [pause] Last night I heard the very same knock. [whispers] From inside this table.

### Library follow-ups

- `below` — The charters call it the way down to the Waking Stone. Its guardians test whoever comes.
- `door` — You found the Sunken Door behind the hall. I keep its key.
- `hub` — What else?
- `keyGiven` — Take it, then. The Sunken Key.
- `notYet` — Not yet. Stand fifteen waves deep on a battleground first. The stone does not test the untested.
- `pages` — Bring me all ten pages of my chronicle, scattered by one gust and one careless novice. They are somewhere round the village and its houses. I would like them back.
- `pagesReward` — Hollis's Circlet. Set it in your homestead. Two percent more movement speed for every hero of yours. Forever.
- `pagesWhere` — By water, board, fire, fence, both roads, the stair, and three indoors. Novices are thorough in their carelessness.
- `pen` — A borrowed pen. I still have it. It writes. Not well, and not always what I meant. Rather like novices.
- `ruins` — You stood fifteen waves deep. Then you are ready for what lies behind the hall of heroes. Old ruins, and a sunken stair.
- `ruinsFound` — You found the chamber! Touch the stone, and listen. Its guardians stir only when it is ready.
- `ruinsOn` — The door at the foot of the old stair, behind the great hall. The Sunken Key opens it. Then stand back.
- `ruinsOpen` — The old stair among the ruins, behind the great hall. Down it, all the way. Mind the dark.
- `ruinsSeen` — You stood fifteen waves deep. And you have seen the ruins wake. The way down stands open to the eye, not yet to you.
- `sealer` — No one knows. The door is older than the village. The masons built round it and swore it was a wall.
- `sunkenKey` — I have it. The Sunken Key, left in my keeping by the keeper before me. Turn it at the stair's foot, and stand back.
- `wallStones` — Altar stones, milestones, a gallows or two. Best not to ask which one is your doorstep.

### At the door

- `hold1` — [warmly] Farewell.
- `hold2` — [warmly] Take heart.
- `leave1` — [warmly] Go well.
- `leave2` — [warmly] Until next time.
- `leave3` — [warmly] Read on, my friend.

### Chess

- `arrive1` — [warmly] Have you an opening in mind?
- `arrive2` — [curious] Shall we put that theory to the test?
- `arrive3` — [warmly] A quiet game before the next chapter?
- `white` — White moves first. Let's see what you've been reading.
- `black` — I'll open, then. An old favourite of mine.
- `check` — Check.
- `checked` — Oh, my king! I quite forgot about him.
- `mate` — Checkmate.
- `lost` — Checkmate. Well played, my friend.
- `decline` — Oh, no draw just yet. I want to see how this ends.
- `accept` — A draw, then. Half a point apiece.
- `goodbye` — [warmly] Thank you for the game. Now, where was I?
- `draw` — A draw. Two stubborn old kings.
- `again` — Care for another round?
- `brilliant` — Merlin's beard, that's a good move!
- `castle` — Behind stone walls, eh?
- `queen` — My queen! And she was doing so well.
- `promote` — A long walk for a little pawn.
- `take` — I'll keep that one for my collection.
- `trade` — A fair exchange, I think.
- `resign` — We'll put a bookmark there, shall we?
