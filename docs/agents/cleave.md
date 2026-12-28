# Cleave

Read before changing how a Cleave meets a foe or how either body answers it.

- `impact.ts` shares contact between Cleave and a surviving foe. Time the foe's recoil on game time and the
  weapon's rebound on cast time, which incoming hits can slow. A daze cancels the real attack and its ring.
  Fade only the interrupted pose. Keep reactions in the pose script and JS rig in sync. The hero's own game
  judges the incoming hit after block and ward and sends its decision in the hurt action for replay.
  Poise is sampled on confirmed hits. Keep the recovery window separate from the visual recoil. A swing
  crossing a pack shares one hold duration, set by the most resistant contact. Project its travel into
  each foe's own facing before choosing a shoulder, including when the foe is facing away.
  Keep each blow on its original clock in `Recoil`. An opposite impact changes the motion of the shoulders
  while the hips, trailing hand and catch step finish the earlier reaction. A cancelled attack has its own
  fade clock. Restarting that fade with the next hit briefly resurrected the attack.
