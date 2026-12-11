# `emotes`

One command of the lab in full, moved here from [`COMMANDS.md`](../COMMANDS.md) (which lists every command, and the
options every command takes).

`emotes`: the village emotes (#993) played by the hero as set up (`--class`), each for 2.4 s a frame (`page/emotes.ts`;
`game/emotes.ts`, `entities/models/emotePose.ts`). Held to, on each frame of each emote:

- every joint of his arms and back within the body's ranges, with 5 degrees of slack (`ROM` and `breaches`,
  `models/anatomy.ts`): the first poses bent an elbow and turned a shoulder past them, which read as a dislocated
  shoulder (Victor's review of #1374, on the mage);
- his parts out of each other, 2 cm at most (`overlaps`): a clap's forearms through his chest, a cheer's fist in his head;
- no snap: the fastest turn of any joint from one frame to the next at most 14 degrees (the dance's is the greatest, 10
  to 12 on the three heroes);
- the state each names reached: a wave's hand by his head's height, a cheer's two fists over his head, a clap's palms
  within 0.45 m of each other.

`--emotes wave,cheer` runs some alone. `--pictures` makes a sheet of each, two moments (0.6 s and 1.4 s) from the front
and the game's camera, near (`focus: 'chest'`, 3.4 m): look at it as the player sees it before reading any number, a
pose is decided as a person would hold it and only then measured. `--canary` plants three faults one after another (an
elbow bent past its range, a forearm through the chest, a snap of a shoulder) and each must be caught.

The weapon and the shield go away on his model while an emote plays, as in the game, so the sheet shows his hands.
