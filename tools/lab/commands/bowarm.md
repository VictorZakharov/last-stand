# `lab bowarm`

Plays the ranger's moves in first person in the training yard and reads both arms every frame, as they
stand in the view. The bow arm must come in from the left (its forearm, 6 cm back from the wrist, left of
the wrist on the screen) and the drawing arm, whenever its hand is in the frame, from the right. It also reads
the bow wrist's bend, the elbow's largest move in a frame, and that the bow arm's shoulder is out of the frame,
so no cut-off sleeve shows.

For #145 the check also follows the right elbow through the fetch and reload, including a five-arrow
shot. It reports the largest step in camera space and fails a step over 20 cm while the hand moves
5 cm or less. All three states must occur. The canary plants a 40 cm jump on one quiet hand frame.

The moves: looking round, up and down, walking each way, every skill and what follows it, coming back from the
other views, quick shots, and the bow elbow put on its inner side, where the arm used to stay caught (from play:
"make it come from left, not from heart"): it must be back on the left within `FREED` frames.

`--wear none` plays bare hands, `--wear hands` gloves; `--screen 900x900@1` or `390x844@2` other windows.
`--at` and `--facing` stand him elsewhere in the village.
`--pictures` pictures rest, looking down and up, a walk, a drawn shot, a loosed one and a fan. `--film` films a rest, a walk, a drawn shot and a fan
as an mp4 instead (with `--ab`, each side's). `--canary` holds the elbow on the
chest's side and must find the arm on the wrong side.
