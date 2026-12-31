# stairs

`npm run lab -- stairs --class ranger --pictures` follows the knees and ankles in both directions on the Sunken Stair,
the hall steps and the Homestead loft. Use `--canary` to put a foot up at the hip and check the guard catches it.
Run with `--script` for the script solver.

For the Warrior, `npm run lab -- runfilm --class warrior --stairs` records the same six walks from the
third-person camera at 30 fps. Each walk holds W through the flight and releases it on the landing. Checks
sample both knees and the bearing points of the actual boot meshes at 60 Hz. They flag a knee changing
over 18 degrees in one frame, a sole more than 4 cm inside a step or both boots more than 2 cm off the
stairs for over a tenth of a second. Use `--measure` to skip filming.
