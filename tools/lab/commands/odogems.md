# `lab odogems`

Odo's bowl of gems on his counter (`world/houses/merchant.ts`), as the player sees it. From Kenneth's play: the
purple gem showed as a huge flat lilac blob over the bowl, with purple streaks along the glossy counter.

What it was: Odo's gem in hand was a clone of the bowl's purple gem, sharing its geometry. His trade's card in the
guide builds a second Odo on the real shop's plan for its picture (`ui/guide/folkPortraits.ts`), and disposes his
geometries once the picture is made (`disposeGeometries`). That disposed the bowl gem's geometry: the engine dropped
its mesh, but the bowl gem's draw still named the mesh's id (a draw is written again only when what it's made of
changes), so the gem wasn't drawn, or was drawn with whatever later took that id, glowing purple on the counter. Now
Odo holds a gem of his own, on a copy of the geometry, and the bowl keeps its four.

The hero walks into the shop and up to the counter, and the camera is aimed at the bowl from two eyes: walking up
(1.9 m off, as the player comes to the counter) and close up (0.55 m, over it). From each, each gem is hidden in turn
at the same moment and the frame drawn again: the pixels it changes near it, against its sphere's disc on the screen
(at least 0.12 of it and at most 4 times it: a facet's glint blooms round the stone, the topaz's and the sapphire's
3.2 times theirs close up; the fault it was written for, a stone drawn the tray's size, is some 60), and away from it (at most 0.25 of its disc: a glint, never streaks).
The frame is drawn twice first and what differs between the two (the grain, the candle) is left out.

It reads the bowl:

- as the shop opens;
- once his trade's picture is made (`portrait('odo')`, made afresh), the moment main lost the gem;
- while Odo holds the gem he weighs (the bowl still full), and the gem in his hand (at least 0.05 of its disc: his
  fingers hide most of it);
- after he has put it down.

Each moment is pictured from both eyes, the bowl close up at the screen's own pixels (on the sheet a stone is a few
pixels) and the stones nearer still (0.7 m off, as a stone's facets are judged). The display table's top is pictured
as the shop opens, walking up and close up: its oiled wood round the goods on it (from Kenneth's play, long streaks
of magenta and gold light along its planks and the counter's: the oiled wood was near a mirror, each ridge of its
grain's normal map catching a light as a line). A stone is told by its material: a glow of its own and a roughness of
0.2 at most. The bowl (a silver tray since Kenneth's play of #1114, `world/gemTray.ts`; the plan still calls it the
bowl) holds seven cut stones (`world/cutGems.ts`, from Victor's review of #1114: "Gems look like
candy"): a stone's hue is read off its material's glow, white under a saturation of 0.25, and two of one colour are
named apart ("blue 2"). Odo's picture is pictured as his card shows it, and the bowl from the game's own views stood
at the counter beside it (pressing V, as the player does: `setView` alone was back to the room's camera the next
frame): both show the tray on the counter (in the old bowl, over the shoulder the counter's lip hid it). The gem in
Odo's hand is read and pictured once he has lifted it clear of the tray: as he takes it his fingers lie over its top. `--canary` disposes the bowl's purple gem's geometry once his picture is made,
as the picture did on main, which the reads after must catch (0 px). Against main (`--ab=upstream/main`) the purple
gem reads 0 px once the picture is made and while he holds his gem.

About 12 s on a booted page.
