# Which elemental effects fit Last Stand?

For [#345](https://github.com/VictorZakharov/last-stand/issues/345), 2026-12-26. Last Stand at `13d1e3385`. I read [Ultra Elements at 698b720](https://github.com/IanCadle/ultra-elements/tree/698b720c81d8f1f282bae53633d72413b5c4408d) as source only. No third-party code ran or entered the game. This comparison uses the implementations and published timings. It does not measure our GPU or compare matched screenshots.

**Try one change first.** Give the falling crystals in [Starfall](../../src/combat/skills/starfall.ts) a short, narrow leading highlight that fades before impact. Pay for it by reducing the existing glow. A player should see the direction of the fall against daylight and still see the enemy through several overlapping strikes. Keep our landing markers and timings. The [other implementation](https://github.com/IanCadle/ultra-elements/blob/698b720c81d8f1f282bae53633d72413b5c4408d/src/spells/arcane/starfall.js) separates sharp moving points from diffuse tails. Its dark sky volume and extra lights would obscure the fight and compete with the village and party for light slots.

| Skill | What already reads in our effect | Decision |
| --- | --- | --- |
| [Cinderburst](../../src/fx/cinder.ts) | Hot centre, tapering wake, dark trailing fire, falling sparks | Keep it. The useful difference in the [fire study](https://github.com/IanCadle/ultra-elements/blob/698b720c81d8f1f282bae53633d72413b5c4408d/src/spells/fire.js) is that the flame edge cools first. If the impact looks flat, shorten the outer particles’ luminous life before considering any new material. |
| [Glacial Nova](../../src/combat/skills/glacialNova.ts) | One outward ice ring with a visible snowflake | Keep the single ring. A second bright layer already exceeded the 5% limit in the Crypt. A refractive shell would need another scene read. Test contrast against moving Mossbacks separately from the frost. |
| Starfall | Faceted crystals, dust, frost and cracks at each landing | Separate the moving highlight from the lingering marks. Use the current particle pool. Skip the sky overlay, extra camera shake and per-crystal shadows. |

## Cost and portability

[Published benchmark](https://github.com/IanCadle/ultra-elements/blob/698b720c81d8f1f282bae53633d72413b5c4408d/README.md#performance) in milliseconds per **whole frame**. Each cell gives the mean and the slowest quarter-second average. Desktop used High at 3.3 MP. The phone used Low with 0.6 resolution scaling. These are different workloads.

| Reference spell | RTX 3060 | OnePlus Nord 4 |
| --- | ---: | ---: |
| Fireball | 2.76 / 3.07 | 6.57 / 7.93 |
| Absolute Zero | 2.32 / 2.71 | 6.35 / 7.53 |
| Starfall | 2.44 / 2.83 | 6.47 / 7.63 |

The reference arena alone took 1.37 ms and 34 draws on desktop. Its Starfall builds two instanced sprite meshes and uses shared effects. Those meshes alone cannot give a total draw count. The [design budget](https://github.com/IanCadle/ultra-elements/blob/698b720c81d8f1f282bae53633d72413b5c4408d/PLAN.md) of 70 peak draws is a target. Per-spell draw counts were not published alongside the timings.

The reference uses three.js, WebGL2 shaders, shared simulation textures and a separate transparency pass. Copying that pipeline would require engine work on both Bulwark backends. Colour and lifetime changes within existing pools work on both. Keep the near-camera fade, pooled lights and load-time warm-up. Compare the same cast with and without the highlight in both biomes and all three views using `lab cast`. Check #214's bright area, local peak, mean change, flashes and late compiles. Compare frame costs on the phone profile before shipping.

The source has an [MIT licence](https://github.com/IanCadle/ultra-elements/blob/698b720c81d8f1f282bae53633d72413b5c4408d/LICENSE) and [separate notices](https://github.com/IanCadle/ultra-elements/blob/698b720c81d8f1f282bae53633d72413b5c4408d/THIRD_PARTY_NOTICES.md) for dependencies and adapted shaders. Keep the work original and procedural. No external textures, code, names or models are needed.
