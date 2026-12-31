# Enemy interruptions

`npm run lab -- interrupt` plays a solo Warrior with a Maul against a Cinder Brute. Its first
slam must hit and break the Warrior’s charge. The Warrior charges again and releases a side
Power Strike during the second warning. The Brute must survive the blow, lose the warning
and never deal the second hit. The check counts damage reaching the player through recovery.
`--canary` puts the cancelled slam back after contact and requires the extra hit to land.

The same command starts a move for every attacking enemy using its Versus controls, including
both slammers’ throws and all three Sentinel attacks. An overhead Power Strike hits the group
with its ground impact. The check steps past the original releases and fails if any ordinary
foe still attacks. Bosses, an elite and a guard keep their resistance. A Brute that already
released its throw must finish recovering. The check also compares a guest copy’s attack
clock with each ordinary foe’s actual release. Use `--cold` to skip unrelated warm-ups.
