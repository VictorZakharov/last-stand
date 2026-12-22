# `lab crossing`

Whether every foe of a crowd sets off after a hero across the arena (from the owner: "some foes were stuck behind
obstacles and not moving with the crowd... like 7-8 foes out of 1000").

- `npm run lab -- crossing --ab` stands foes against the wall all the way round, each knocked at it, and against four
  sides of every prop, with the hero at one end of the arena and then the other. Each foe over 17 m from him has 3 s to
  come at least 0.3 of the way its pace would bring it. The ones that stay are named with their places, and so is any
  that stands in the wall. `--biomes crypt`, `--foe brute`.
- `--canary` leaves the cells too narrow for a body with no way out, as they were: it must be caught.

The far foes are steered by the Rust swarm straight from the flow field, which had no way out of a cell too narrow for a
body: a foe pushed into one by the crowd stood there for good. Before that was mended, 162 of 197 and 136 of 209 never set
off in the Crypt and 77 of 175 and 66 of 159 in the Thornwood, up to 45 of them standing in the wall; since, none.
