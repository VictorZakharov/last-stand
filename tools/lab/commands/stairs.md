# stairs

`npm run lab -- stairs --class ranger --pictures` follows the knees and ankles in both directions on the Sunken Stair,
the hall steps and the Homestead loft. Use `--canary` to put a foot up at the hip and check the guard catches it.
Run with `--script` for the script solver.

For the Warrior, `npm run lab -- runfilm --class warrior --stairs` records six runs from the third-person
camera at 30 fps. Each holds W through the flight and releases it on the landing. Two more cases off camera
release W halfway up the loft stairs and wait 36 frames before pressing S, or switch straight to S halfway down.
Use `--measure` to skip filming.

At 60 Hz the checks read the knees and the bearing points of the actual boot meshes against the visible treads.
They check running pace, contacts every other step going up and every step going down, and flag a planted sole
sliding over 5 mm in a frame. They also flag a knee changing over 18 degrees in a frame, a sole more than 4 cm
inside a step or both boots more than 2 cm above the stairs for over a tenth of a second.
