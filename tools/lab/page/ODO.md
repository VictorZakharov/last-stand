# Odo's checks

What was learned writing the page's side of Odo's measures (`page/odo*.ts`), one bullet a module, moved out of
[`AGENTS.md`](AGENTS.md) as it passed 60k characters. The rules there hold here: each note in its alphabetical
place, never at the end.

- `odoGems.ts`: the bowl's gems are 5 px each from the game's own cameras over the shoulder or from above, the hero
  or the hanging candles' ring before them, so the camera is aimed at the bowl itself (`aimAt`, `EYES`); and a frame
  drawn again at the same moment differs in some 7000 px (the grain, the candle), so it's drawn twice and what differs
  between the two is left out of what a gem changes (`steadyFrame`). Its pictures are read off the frame drawn from
  that camera (`pictureBowl`): `lab.screen` steps frames first, and the game's camera went back behind the hero, every
  picture the dark room.
- `odoHands.ts`, `odoLedger.ts`: a hand's skin is posed as it's drawn, by dual quaternions (`dualSkinned`, `dqsBlend`'s
  sum): a `Vec4` sum must start at `(0, 0, 0, 0)`, as its constructor's w is 1, and with the dual part's w off by one
  every point read 1.6 m off its hand. Each point is checked to lie on its hand (`SKIN_REACH`), which caught it; with it
  read so, nothing reached the ledger and the read passed. A point is judged by its least way out of the ledger's
  solids (`ledgerDepth`), not straight down: a fingertip squaring the book's fore-edge, a millimetre inside it, read
  10 mm into the pages.
- `odoPosture.ts`: his eyes are read on the jar he reaches for alone: the one his left hand is sent to, his hand empty
  and still where it stood on the crate. Read on any jar near his wrist, the one left on the crate as he carried
  another past it read his look 112 degrees off, and the look was found 20 degrees short only once that was gone.
- `odoTouch.ts`: a solid's deepest point is always near its middle once a hand passes through it, so a read of "0.1 cm
  off its axis" is a hand through the jar, not a point misread: say which thing (a jar's number, held or not, how far
  off its hold), where each hand is sent and the frame's task. Read so, the jar's faults were four different ones in
  turn (the shelf's nudge, a jar beside the one taken, the jar's turn swapped as it was taken, the reach a few
  centimetres short), each found by its line.
