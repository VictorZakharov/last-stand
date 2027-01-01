# stairs

`npm run lab -- stairs --class ranger --pictures` follows the knees and ankles in both directions on the Sunken Stair,
the hall steps and the Homestead loft. Use `--canary` to put a foot up at the hip and check the guard catches it.
Run with `--script` for the script solver.

For the Warrior, `npm run lab -- runfilm --class warrior --stairs` records six runs from the third-person
camera at 30 fps. Hold W well onto the flat at both ends of the hall to catch a second slowdown from steps
behind the player. The other two flights use their shorter landings. Four cases off camera release W shortly
after the hall in both directions, wait 36 frames halfway up the loft stairs before pressing S, or switch
straight to S halfway down.
Use `--measure` to skip filming.

At 60 Hz the checks read the knees and the bearing points of the actual boot meshes against the visible treads.
They check running pace, contacts every other step going up and every step going down, and flag a planted sole
sliding over 5 mm in a frame. They also flag a knee changing over 18 degrees in a frame, a sole more than 4 cm
inside a step or both boots more than 2 cm above the stairs for over a tenth of a second.

From the final riser, track how far the stair pose and foot corrections continue, and measure the speed
after a tenth of a second. At the hall check that he accelerates back into his normal run. Beyond the original
landing a full sprint has a longer flight phase. Check that separately on the additional stretch of level ground.
