# The Ossuary Twins' models

`src/entities/models/twins.ts` and `sculpts/bosses/twinslab/`, `twinreliquary/` (their fight: `src/entities/twins.ts`, `twinSkulls.ts`). Moved out of
`src/entities/models/AGENTS.md` as it passed 60k characters; read it before changing either model.

## Their bodies

Two skeletons about 5.5 m tall, sculpted of the kit (`docs/agents/foe-models.md`'s section on the bosses) at a man's size
on a small rig and grown onto their own joints (`form/resized.ts`), so its bones, hands and cloth fit as written.

- **Slab** is broad: a heavy skull with a crack down its crown and a tooth gone, lapping iron pauldrons, bracers and knee
  cops, a yoke of five little skulls across his upper back, a shawl off one shoulder, a kilt of rags, and a tombstone with
  two linked rings, its foot broken off (never a cross in a ring, which reads as a hate symbol). His chain is his model's own instanced mesh of amber links from his left hip,
  laid by the game each frame, sagging slack and drawn straight and brighter as it nears its reach.
- **Reliquary** is thin and stooped: a long skull with a third socket in its brow and a thin circlet, a hood and a ragged
  mantle, a robe open over its shins, wide torn sleeves, beads with a medallion, and a small bronze house with a skull
  behind its grille, five skulls turning round it. Its hands are on the casket's sides wherever it's held (`reach`, a
  two-bone reach to a pole: with its arms swung free, its bones showed its hands held out at its sides).
- **Their skulls are one table each** (`form/boneFace.ts`): a light small and deep in each socket (as large as the socket,
  it filled it, a disc where the hollow should read), the jaw on its hinge, the neck well behind it.
- `ossuary.ts` still makes the crypt's skull of the belt's and the trophies' (`beltSkull.ts`, `world/trophies/`).
- `lab twins --parts look` pictures each from every side and says where its triangles go. It counts what the game shows;
  `npm run foes` shows every skull of both belts at once and says some 40,000 more.

## Their belts

`twins.ts`: each twin's belt (`belts`): a rope of `BELT_SKULLS` skulls at its hip on its throwing side (Slab's left, his right holding the tombstone; Reliquary's right, which lets go of the casket to throw), its own kind's in front and its brother's behind, its rope hidden at a scale of none till it inherits them (drawn at that scale, so its pipelines are made with the warm-up), and a skull of each kind in the throwing hand while one is held. Each skull hangs from a knot of its own by a cord to the iron ring through its crown, swinging a little as the twin moves (`swing`), shown or left undrawn (`visible`: `lay`, from `userData.belt`, laid by the game each frame; undrawn, its triangles cost nothing, and the skulls showing make its pipelines): the belt shows what's left, and the one in hand is off the rope from its unhook to its release. The arm's throw is a reach to points through the action (`throwArm`: down to the rope's hook, back over the shoulder, out to the release at `a.hit`, back to where the pose has it), blended in and out over the action's first and last tenth. A belt skull is `beltSkull.ts`'s, one object on the rope, in the hand, in flight and lying on the floor (`twinSkulls.ts`): the crypt's skull with the twins' jaw shut on it (the house style of Reliquary's own small skulls), its glows small and deep in its sockets, drawn at `BELT_K` (2.4: at 1.9 a skull on the floor read as a white dot under its glow from the run's camera) on a rope of `ROPE_LONG` 1.45 and `ROPE_SAG` 0.6 so four of that size hang apart. Its first was meshed on a 4.5 cm grid to fit a boss's 45k triangles, four cells across a man's skull: from Kenneth, "Those skulls need work, improve model", a lumpy dome with two flat glows stuck on it. It's meshed fine now (5.5 mm) and simplified within 1 mm (about 1.6k triangles with its eyes and ring), and the triangles came from the twins' bones: every sculpted bone is simplified as it's meshed (`fewer` in `ossuary.ts`, three's meshoptimizer: a surface net lays as many triangles on a smooth shaft as round a socket, and the edge collapse keeps its vertices on the field's surface with their normals and shading), within an eighth of its grid's cell (`FEWER_ERROR`) and a twin's own head within a twenty-fifth (`HEAD_ERROR`: at an eighth Slab's crown showed facets and his crack faded). Slab 42.4k triangles, Reliquary 39.7k, the five skulls round Reliquary's casket back on their own grid (main's 42.2k and 43.9k; the coarser orbit of #900's first round is gone). The simplifier loads with the Twins' file (`readyOssuary`, the file's `ready`, which `loadFoe` waits for), so no bone is made before it. `lab twins --parts look` pictures each twin, its head and Reliquary's casket, and counts what each draws. An arm's `reach` is never quite straight (`REACH_MOST`, 0.97 of its length, and a way across it to its pole where the forearm lies along the upper arm): a throw's points past the arm's length made the axis across a straight arm none, its turn NaN.
