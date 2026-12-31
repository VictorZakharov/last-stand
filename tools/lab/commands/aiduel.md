# aiduel

`npm run lab -- aiduel` starts two offline matches through the Homestead's War Table.
The first is a single round against a mage. The second puts the hero and a bot
against a pair and checks the reset at the next round. Each waits for actual
bot movement, aim, casting and damage. A local cast exercises the Chronicle
and the report names any changed records or gear. The check finishes the round with
lethal blows, takes the result or forfeits, and checks the party and hero's
gear, inventory and records back at the table. Screens are under `out/aiduel`.

In doubles the check also follows a surviving partner after the local hero
falls and verifies camera control returns at the next round and on exit.
The regular checks cover same-side healing, personal damage totals and
ignoring incoming PvP messages. `--canary` temporarily puts a teammate on the wrong side. The same hit that
normally does nothing must then cost Health.

The score check measures both names in the engine's panels. Neither may run
off its strip or across the round badge. The result must name the War Table.

`--film` plays one round per size at normal speed with the hero's primary
attack. No setup damage, forced endings or canary. It records the choices,
arena, scoring and return to `out/aiduel/film` at 20 fps. A round still in
progress after a minute fails the capture. Keep the final exchange intact.
Use `--teams 1v1` or `--teams 2v2` to play only one size.
