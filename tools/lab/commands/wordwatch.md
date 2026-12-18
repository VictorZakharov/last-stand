# Wordwatch

With `--service`, check the lowest clearance of both palms and fingers throughout the order. Use each of
`--class ranger`, `--class mage` and `--class warrior`. The Ranger reaches with the right hand, the others
with the left. The `--canary` run raises the test surface 20 cm under the seated hands for one sample.
The lab checks Bertram's hands at the rim, his left wrist and elbow relative to his chest on the full
delivery walk, and that the Room to Board glide is still moving after 0.6 seconds.
Both wrist and elbow must move at most 15 mm per frame at 60 Hz. The test also checks
body clearance against the guest and tabletop during the approach, release and collection.
Check both arms from shoulder to fingertips and measure the mug's offset along the guest's left or right.
Checking joints alone missed a 10 cm overlap of Bertram's forearm with the Ranger's arm on collection.
In the solo deal, time the entire order from the menu click to service, including the walk to the
shelf and the pour (18 seconds at most). At 60 Hz the mug must come within 4 cm of its spot in
35 frames, settle in the next six frames and finish the release within 60 frames. Both resting hands
must touch the top within 3 mm. Check the front and overhead views at rest and on release.

Use `npm run lab -- coop --scenarios wordwatch --party 4 --pictures` to seat four real game pages, compare the keeper and reader views, have both pairs play, and break the deal on leaving. The same scenario with two or three pages checks the cooperative rotation.

Run `npm run lab -- wordwatch` for the private deals, practice reach and reveals. With `--canary` a reader sees a secret seal and the check must report it. With `--film --screen 1280x720@1` the same game is recorded at 20 fps in `out/wordwatch/film/wordwatch.mp4`. Use `ui --states wordwatch` for window fit, Rules and a tap.

Use `npm run lab -- wordwatch --service` for Bertram's walk, a full mug put down and taken up again, the drink and the empty mug collected. Checks that Board and Tilt cannot take the mug, the boost waits for the drink and the hero remains seated. Add `--film` for `out/wordwatch/film/service.mp4` at 20 fps with the full delivery walk and the last part of collection. The two-page co-op check also orders cider as the guest and compares the positions, bonus and empty mug across both games.
