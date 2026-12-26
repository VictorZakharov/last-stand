# Brother Hollis and the Marshal’s Medallion

The film runs for 26 seconds from **Take the medallion**. It ends on the artifact card. Hollis’s recorded voice and the subtitles share the pauses in `src/core/hollisVoice.ts`. The score is **The Golden Medallion**. Hollis opens the binding, turns the wheel with his left hand and lifts the door by its brass pull with his right. He takes the velvet tray from the folding rails. The camera moves over his hands to show the stones lighting up.

## The vault

`hollisVault.ts` stages the medallion at Hollis's desk, even if the hero found him at a shelf. Pause his rounds and save his act, root and props. The scholar looks 1.55 m above the position he is given. The scissor lift in `vaultLedger.ts` raises the tray to his palms. Keep the disc flat on the velvet and move the camera for the close-up. The tray follows the higher palm once clear of the rails. Settle the last shot in the desk’s frame before `takeItAt` so the camera stays put as both palms extend toward it. `vaultArt.ts` draws the leather, lining, dial and velvet. Keep the stepped rim faces at distinct heights. Coplanar bronze and brass flickered in the moving close-up. Keep the circlet on the ordinary offer path. See `lab training --gift 10 --film`.

## Character notes

- His face through the scene is the one he always wears (`worn.scene()` in `entities/models/person/worn.ts`), shaped from the recording's sounds. His lids follow his eyes less there (`IN_A_SCENE`): he looks down at the lens, and handed his medallion over with his eyes all but shut. Aim the eyes from the final head pose after joint smoothing. Check the chuckle, eye contact on “Take it” and both pauses with `lab training --gift 10`, and film it with `--film --finest`.
- `scholarVestments.ts` draws the librarian’s herringbone wool and the woven arches on his cuffs and hem. `coatTails` pairs the seated and standing cuts point for point, including the front seam. The seated mesh supplies UVs in both poses. Check `lab scholar --outfit` for the full silhouette, shirt, pin and seated collar and `lab training --gift 10` for the crown, neckcloth and cuffs during the handoff. Check the profile when changing the stock. Its band and the lapels turn back under the collar together to avoid a gap below the beard as the neck moves. The two halves of the page texture meet at the spine of the brooch. Seat the cover along the slope of the lapel to keep both edges above the velvet.

## Original voice prompt

> Play Brother Hollis, the elderly keeper of a village library. You are speaking to one visitor across a candlelit desk. A low, slightly weathered voice, clear consonants, soft breath, no theatrical growl. Let a smile through the opening joke. Keep the next question conspiratorial, almost a whisper. When you finally see the medallion, say “There you are” to an old friend. Turn back to the visitor on “Watch the rim.” Give them a moment to see the light. Speak plainly and warmly about what it does. Put the weight on “all” and take quiet pride in “earned.” Deliver the eight lines below as separate clean, dry takes. No narration, sound effects, music or added words.

| Start | Hollis | Direction |
| --- | --- | --- |
| 0.28 s | Forty winters, and no one’s ever asked to borrow this book. | A private joke. Look down at the last word. |
| 5.08 s | A good place for a vault, wouldn’t you say? | Raise his brows and let his cheeks lift twice, lips closed, on the chuckle. |
| 8.44 s | There you are. The Marshal’s Medallion. | Pause as his hands close under the rim. |
| 11.55 s | Watch the rim. | Lower the voice as the camera comes over his hands. |
| 12.87 s | It remembers your victories. | Leave a beat before the first light. |
| 15.04 s | Each new challenge won at the War Table lights one stone. | Emphasize “new.” Repeating a win adds nothing. |
| 18.70 s | Each stone gives all your heroes one percent more maximum energy. | A promise to every hero on this save. |
| 23.17 s | Take it. You’ve earned that light. | Meet the visitor’s eyes and extend the tray with both hands on “Take it.” Hold it there through the last line. |

## Original music prompt

> Write an original 26-second instrumental fantasy chamber cue for a secret in a candlelit library. D minor, 60 BPM, intimate and close. Leave room in the middle register for an older man speaking. Open with a breath of room tone and a soft bowed D and A. At 3.8 seconds, pluck D, F, A on a gut-string harp as the leather cover opens and a brass dial turns. Leave space for the two latch clicks. At 6.5 seconds, let a low B-flat and F bloom beneath the reveal. At 9 seconds, bring in viola as two hands lift a small gold medallion. At 11 seconds, bring back the opening fifth. At 14 seconds, let one clear glass harmonic answer the first light. Warm the harmony under the blessing. At 22 seconds resolve quietly to D major, let the last line stand alone and decay to silence by 26 seconds. No drums, vocals, choir, trailer hits or loop. Deliver a 48 kHz stereo WAV and a separate dry glass-note stem.

The song plays once through the Music slider. The dialogue, stone sounds and latch clicks use Effects. The first stone sounds at 14.65 seconds and one every 0.42 seconds thereafter for each additional distinct win. A single win makes one light. Ten fill the rim. Each light adds a soft swell of filtered air. The tails overlap as the light travels around the rim. The first clear of a challenge counts once across all heroes and battlegrounds in a save slot.

## Sound effects prompts

### Vault opening

> Create a 1.5-second stereo Foley recording of a palm-sized iron safe hidden in a leather ledger, close to the listener in a quiet wood-paneled library. Start with a short, low clack as the last bolt slides free. Let a heavy little iron lid swing forward on two old brass hinges, with a dry, slightly uneven creak that swells and eases. At 1.20 seconds the lid meets its stop with a muted knock and a brief metallic shiver. Keep it intimate and clear under dialogue. No music, voices, magical chimes, electronic motors or background ambience. Deliver a dry 48 kHz WAV.

### Medallion rising

> Create a 1.5-second stereo Foley recording of a miniature brass scissor lift raising a velvet tray inside an antique book. Begin with a soft sliding sound and twelve delicate, distinct ratchet ticks. Space them farther apart at the start and end, faster in the middle. Add a restrained double click as the tray settles at 1.25 seconds, followed by a short natural decay. Keep it lighter and quieter than the vault opening. No music, voices, bells, electronic motors or magical shimmer. Deliver a dry 48 kHz WAV.

The game synthesizes the mechanisms on the Effects slider. The cover releases at 2.95 s, the dial clicks at 4.99 s, the door opens at 5.30 s and the lift starts at 6.55 s.

### Stone lighting

> A single sapphire slowly catching light in a quiet candlelit library. Create a 1.5-second, very soft stereo shimmer, like fine silk sliding over velvet with a trace of sparkling dust. Ease in from silence, bloom gently, then dissolve into the room. It should blend into one flowing texture when layered every 420 milliseconds. Keep it delicate under whispered dialogue. No pitched notes, whistles, bells, beeps, impacts, voices or music.

## Review

- `npm run lab -- sound medallion,medallion.light --canary` renders the full rim and a single light in isolation and checks for a sustained tone.
- `npm run lab -- training --gift 1` follows the offer, the vault, the lift, the lights and the reward card.
- `npm run lab -- training --gift 10 --film --screen 960x540@1` writes a 20 fps sequence and `score.wav` in `tools/lab/out/training/frames`. The mix includes the song, Hollis’s voice, stone shimmer and latch sounds. `vault.wav` renders just the mechanisms on the film clock. `dialogue.wav` keeps the identical voice and effects for auditioning other music.
- `npm run lab -- training --gift 1 --skip --screen 751x298@1` checks reduced motion, a short touch and a full hold while the vault is open. Add `--preview` for a keyboard hold in the replay. The film and battleground intros share the Trials prompt and 0.9 second hold in `ui/holdToSkip.ts`.
- At the rim, measure the lens relative to the tray between the first and last stones. The camera moves along a shallow arc around the same target, then pulls back on that side for the offer. Reduced motion keeps the middle angle.
- The library bakes the shadows of rigid meshes when the room opens. The scholar’s head moves with the neck, so leave it out of that bake. Otherwise a diagonal strip of the reading pose stays across his nose and cheek. The gift canary includes matching close-ups with the surface maps, hair, lamp shadows and point lights isolated.
