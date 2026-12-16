# Brother Hollis

These 41 lines are the requested exception for prerecorded speech. Each is one take of Hollis Voice in ElevenLabs, normalized to −18 LUFS and encoded as a mono MP3 at 24 kHz. The five main story takes use 48 kb/s, other library replies 40 kb/s and the shorter chess reactions 64 kb/s. No credentials or online speech service are needed at play time. Keep the set under 1.2 MiB, fetching only the two short door holds ahead of time. Keep changing quest totals and rewards on the card.

The audio clock drives the scholar and his eight portrait poses. `poses.ts` marks the visible sounds and accented syllables on each recording in hundredths of a second. When replacing a take, retime its cues against the final MP3, including the closures on m, b and p. The filtered volume shapes the jaw drop and silences the mouth during pauses. Check all 41 tracks and the first conversation with `npm run lab -- talk` and reactions with `npm run chess:test`.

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
