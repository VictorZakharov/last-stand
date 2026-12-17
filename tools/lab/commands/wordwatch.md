# Wordwatch

Use `npm run lab -- wordwatch --home` to invite seven simulated guests, place a rotated set, check eight seats, play a Wisp deal and return the table to storage. Use `npm run lab -- coop --scenarios wordwatch-home --pictures` for two connected games. A party guest furnishes the house and invites the party host. They compare keeper and reader screens, play two turns and end the game by leaving.

Use `npm run lab -- coop --scenarios wordwatch --party 4 --pictures` to seat four real game pages, compare the keeper and reader views, have both pairs play, and break the deal on leaving. The same scenario with two or three pages checks the cooperative rotation.

Run `npm run lab -- wordwatch` for the private deals, practice reach and reveals. With `--canary` a reader sees a secret seal and the check must report it. With `--film --screen 1280x720@1` the same game is recorded at 20 fps in `out/wordwatch/film/wordwatch.mp4`. Use `ui --states wordwatch` for window fit, Rules and a tap.
