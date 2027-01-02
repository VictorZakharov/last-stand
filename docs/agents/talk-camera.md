# The camera of a talk

One of the village's folk talked to: `src/game/talkCam.ts` (the flight and the shot), `src/game/talkZoom.ts` (the wheel),
`src/data/talkShots.ts` (each one's shot and what his banners point at).

- **The shot.** The camera flies to him and back. What can be picked fades in once it lands (`sinceLanding`). The hero
  is left out with his staff, a partner in the way too (`inTalkShot`); the one talked to looks into it (`G.talkEye`). A
  narrower screen opens the shot up, an upright one stands before his face.
- **The watchtowers.** A flight to an archer would pass through the roof. Cut straight to the platform and back.
  The shot shares the post's turn and uses the village scene while the hero is aboard. Check all four conversations
  with `villagelife --only climb`. Inspect the eyes under the tilted kettle helm in the talk pictures too. The lab
  checks the camera height and the head's place on screen, which alone can't catch a low brim. Outdoors the minimap
  needs the same talk check as indoors (`villageOut` in `main.ts`). It covered the close button in portrait.
- **Met away from his place** (`TalkShot.met`), he stays there and is seen from the hero's side, past what stands
  between; E and his name go with him (`folkPlaces.ts`). `pinnedAt` is where what he offers is on the screen.
- **Nothing stands before his face** (`clearTo`): of the sides he can be seen from, the one with nothing drawn between the eye and
  him is taken as the talk begins, met by `world/drawnNear.ts`. What moves can still come across afterwards (from the owner, of
  a horse's head over its groom's face: "this is a bug right ?"), so what stands by a speaker keeps off while he talks.
  `npm run talk -- <who> --rounds` meets Highwarden's folk all along their rounds, from every side.
- **The wheel or a pinch brings him nearer**, wherever the pointer is (from the owner: "mouse wheel should zoom in",
  "when talk is active", "because it has no other use"). The lens narrows on his face, and he moves in from an edge only
  as far as his head needs. It stops as his head fills its part of the screen (`nearest`), so it has no figure to tune.
  The banners slide to the row they have where nothing is pinned, as what they point at leaves the picture: held at the
  screen's foot instead, they lay over the words and the order button.
- **He may walk** (Odo, Bertram): the wide shot lets him stray a little before it follows (`FOLLOW`), less the nearer he's
  brought, none with the wheel all the way in: strayed 20 cm there, his hat ran under the questions.
- **His whole head stays in the picture** (from the owner: "make sure character head is not cut off or touching screen
  borders"), at rest and with the wheel in, hat and plume with it: `TalkShot.reach` is how far it goes from his face's
  middle. Odo's hat was cut by the top of an upright phone, whose shot was framed for a bare head. A new hat or a larger
  head is a new `reach`.
- **Scripted close-ups** (Bertram's welcome in `ui/screens/talk/keeperWelcome.ts`, Hollis's key in `game/keyScene.ts`)
  widen their lens on a screen narrower than they're framed for (`GREETING_WIDE`, `KEY_WIDE`): half of Hollis was off a
  phone's.

- **A talk is drawn at every pixel of the screen, whatever the level** (`game/talkSharp.ts`, put to use by
  `talkShare.ts`; from play, of Hollis on a phone: "this is very low on phones, can we do better ?"). Low and Very low
  draw half of them each way with no smoothing on a phone, and close up his hair was steps and his spectacles dots. So
  is a scene of his in his room (the medallion, the key, Bertram's welcome). Only the scene's targets change size, no
  shader. Where the frames fall under 55 a second (or under 0.8 of what the device had before, where that was fewer) it
  tries three quarters, then the level's own, and remembers for the visit. Auto judges nothing meanwhile. A Resolution
  the player chose is left alone, and so is a game of chess, which goes on for many minutes.

What holds it: `npm run talk` (each talk on six screens, no game booted: `tools/talk/README.md`) reads his head against
the edges and the words, at rest and with the wheel all the way in; `npm run lab -- talk` the flight; `lab keeperwelcome`,
`trials` and `training --gift` read the scenes on five shapes of screen (`tools/lab/page/headRoom.ts`).
