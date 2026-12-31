# Odo's memory (`src/world/memory/`)

The set and the people of the film in Odo's quest: the night the old wall fell. The quest itself, and where the film
sits in it, is [the attic's note](../../../docs/agents/attic.md). Look at it with `npm run lab -- hornfilm` (`--close`:
the horn and the faces; `--play`: played and skipped; `--canary`).

- It is a room of its own (`oldWall`, `data/houses/oldWall.ts`), reached from the attic and never walked into. It's
  built on the page, not in the rooms' worker, and its code is a chunk nobody downloads before the wardrobe is moved.
- `data/hornFilm.ts` has the shots: each one's camera, light and line. `stage.ts` stages each from the film's own time
  alone, so a harness can hold any moment of it. A shot that needs last frame's state can't be held: don't write one.
- **What moves or is shown for a shot or two is kept apart (`keepApart`).** The room's finish merges everything else
  into one mesh a material: the torches, the horn and the cart were merged where they were built, so nobody held
  anything and the cart stood in every shot.
- `cast.ts`: a body posed by `Act`. What's in the hand is seated in the fist after the pose (`seatHeld`), and the horn
  is put to his lips first and his hands to the horn after.
- `people.ts`: the castle's bodies (`castle/folk.ts`) in looks of their own. The boy is a child by his `frame` and
  `crown` (narrow shoulders, a short neck, a head large for him), not a man scaled down.
- Its ten lights are carried each frame to the flames nearest the camera. A lantern's hangs by its bearer's skirts: its
  light is put half a metre ahead of him, or it burns a white patch on the apron.
- The horn (`horn.ts`) is one model, seen here, on the chest in the attic, at Odo's lips and over the gate.
- **It's drawn at the level's own pixels, not a talk's** (`game/talkShare.ts`): a room by how it's built, it was drawn at
  every pixel of the screen as a face in a talk is, and its charge took a laptop 126 ms a frame.
- **Its crowd is in the depth drawn first** (`CROWD_CLOSE`, `engine/globals.ts`, on while the film plays): two dozen
  bodies one over another, each lit by ten torches, were shaded wherever they overlapped (126 ms to 61 at a laptop's
  pixels). Their pipelines are others then: a body is marked `IN_CROWD`, or 14 were first asked for as the film played.
- **A fallen stone is laid by its lowest corner** (`settle`, `village.ts`): laid by its foot, one tipped on a corner hung
  in the air over its own shadow. It lies near flat: on a corner it stood a metre and a half high, before the boy.
  `lab hornfilm` counts any in the air (`--shots windows`).
- **`gather.ts` has what rough things are made of, `dressing.ts` what the village is dressed in** (from Kenneth, of the
  breach, the captain and the lit windows: "this could use a lot better detail"). What each got wrong first:
  - `hewn`: a stone keeps 0.6 of each face's own plane. Its normals smoothed whole, the wall was a stack of pillows.
  - a timber's picture is laid down its own length (`alongGrain`): laid by its place, a lying beam was a washboard.
  - straw and grass are `slips`, one triangle each, and need both sides drawn: from one side the thatch showed none. Few and
    broad: three times as many and half as wide, with rounded edges on boards nobody can tell from square, they took a
    laptop's charge from 46 fps to 36 (44 now).
  - the moon is dim (`MOONLIT`), or the grade presses its face into one grey. It is a look of its own (`moonFaceMaterial`): a plain unlit disc is laid over by the engine's fog, `fog: false`
    or not, and stood brown. The sky divides the light's place by `SKY_LIGHT_FAR`: put any further, its own disc grew
    until it filled a third of the sky, white and blank.
  - a fallen stone rests on another only where its lowest corner is over it, and falls by dice of its own: thrown by the
    village's, a barrel more by a door laid a stone over the cart shot's camera.
  - what the breach threw down is on a node of its own, shown once the wall is most of the way over.
