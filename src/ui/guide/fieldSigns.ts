// A short, visible cue and a response for the opening of each bestiary page.
// Keep them independent of tuning. The figures underneath are read from the encounter.
import type { EnemyId } from '../../data/enemies';

const SIGNS: Partial<Record<EnemyId, [string, string]>> = {
  barkhulk: ['A vine snakes along the ground.', 'Cross its path before it reaches your boots.'],
  bellwarden: ['The bell swings back to toll.', 'Leave the mark, then focus one bell at a time.'],
  bigpod: ['A great pod lands among the smaller ones.', 'Break the great pod first. Keep hitting until it splits.'],
  brute: ['A red ring opens at your feet.', 'Lead the pack into the ring and step clear of the slam.'],
  cantor: ['Two bells guard the Cantor.', 'Silence both bells to break the ward. Save your biggest hit for the Cantor.'],
  colossus: ['The first fan of magma cuts across your path.', 'Strafe past it, then reverse direction. The second fan leads your run.'],
  husk: ['The Husk raises its arm.', 'Back out of reach. Strike as the arm comes down.'],
  imp: ['The pack spreads around your flanks.', 'Fall back until they bunch up, then sweep the whole group.'],
  mossback: ['The Mossback winds up a swing.', 'Slip out of reach and hit it before it recovers.'],
  rootmother: ['Vines race out from the roots.', 'Cut sideways across them. Turn on the pods as soon as they land.'],
  seedpod: ['A pod drops behind the fight.', 'Hit it once before it hatches. Catch a cluster with an area attack.'],
  sporecaller: ['The caster ducks under a shot.', 'Aim an area attack at the ground or wait until it starts a throw.'],
  stag: ['A burning lane points at you.', 'Stand in front of a tree and sidestep the charge. Strike while the Stag reels.'],
  thornheart: ['The Elder roars for help.', 'Clear the Thornlings first. Use a tree to block the next volley.'],
  thornling: ['Thornlings rush you in a group.', 'Hold your ground and catch the pack with one area attack.'],
  twinreliquary: ['Reliquary begins mending the pair.', 'Interrupt with a stun or freeze. Keep pressure on Slab to prevent another mend.'],
  twinslab: ['The lane between the Twins lights up.', 'Step clear of the chain or stun either brother before they pull.'],
  witch: ['The caster raises both arms.', 'Move sideways. Attack from the flank to deny her blink.'],
};

/** New creatures inherit the first threat and response from their own guide notes. */
export function fieldSigns(id: EnemyId, threats: string[], counters: string[]): string {
  const [tell, counter] = SIGNS[id] ?? [threats[0], counters[0]];
  if (!tell || !counter) return '';
  return `<div class="gd-sign warn"><span>Watch for</span><p>${tell}</p></div>`
    + `<div class="gd-sign answer"><span>Your move</span><p>${counter}</p></div>`;
}
