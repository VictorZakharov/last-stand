# `npm run lab -- castle`

Run `npm run lab -- castle --cold --screen 844x390@3 --boot low@518400` to check touch entry on a
landscape phone viewport. The hero is placed at each interaction point. A tap must leave the hero
in place and a hold must open the door. Check the talk targets on the first room change, then
stand by each speaker and check who is in reach. Leave through both doors.

Use `--canary` to withhold the smith from the first arrival reading. To check partners on separate
clients, run `npm run lab -- coop --scenarios castle --cold --boot low@518400`.
