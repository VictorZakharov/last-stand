# `src/world/places`

## Notes by module

- `yard.ts`, `../yardPicture.ts`, `../../data/yardDressing.ts`: the training yard's dressing, each side one class's own corner, all laid out in the data (the builder, the meadow's worn ground `wearYard`, the minimap and its two lamps read it). One group merged apart: five materials, 7 draws and 20 thousand triangles at most, whatever is added in those materials costs no draw. Keep the middle clear: only what stands by the fence is met by a body, and the ring's stones and the toe board lie under 2 cm. The two lamps fill the lit shaders' list (24): another needs a street lamp less. Pale wood goes on the sheet's cloth square, as the wood's map turns every tint the fence's dark brown. `lab yardlook` pictures and counts it.
