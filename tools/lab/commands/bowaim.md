# `lab bowaim`

Each drawn shot of the ranger's is held at full draw over something and loosed, in each view, and three places are read
on the screen as it was drawn, in pixels of a screen 1080 high: the aim (the crosshair, or from above the pointer), the
end of the red line, and where the arrow's point really stopped. All three must lie within 14 px of each other, 20 from
above, where the pointer is on a thing's top or back and the arrow in its front. A prop
of a battleground is thicker: there a shot from above may end in the prop's near face, straight on the way to the pointer.

In the training yard: the quintain's hanging sack and shield, a straw target near, far and from the side, the gap between
the two targets, the pell, a straw bale, and the grass near and far. With `--arena crypt` or `--arena forest`, that
battleground's floor and props.

From above, the pointer is put on the grass past the fence too, once with a straw target in the way: the shot is stopped
on its way there, as it should be, so its line is held to the arrow and its way off the bow to within 1.5 degrees of the
way to the pointer.

The last column is that angle for every row. `<` marks a row that fails.

- `--views top,third,first`, `--skills nockShot,fanShot,piercingShot,snarebloom` and `--only sack,target` run a part.
- `--canary` turns the drawn line aside by 7 degrees: every row must fail.
- `--film` makes each view's shots an mp4, held to landed (a few of them: `--only`, `--skills`).
- `--pictures` keeps the screen as each shot is held, and once its arrow has stopped.

It was written for "Aim not accurate. Aim should be with mouse when in birds eye view": the aim's ray passed through the
wall's parts, the yard's straw targets among them, so the shot was aimed at the floor behind and the arrow, leaving from
beside the eye, struck the target 20 to 45 px off the crosshair; and the hanging sack stopped neither.
