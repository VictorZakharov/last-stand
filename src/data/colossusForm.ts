// Colossus Form's tuning (the warrior's: combat/skills/colossusForm.ts, entities/colossusForm.ts, docs/agents/colossus-form.md):
// what the form does to him for its `duration` (the skill's own, in data/classes/warrior.ts), each number a first take
// for Kenneth to tune in play. A dev build tunes them live as `colossusForm.<field>` (`lab --tune`).

export const COLOSSUS = {
  /** how many times his size he grows to, and the seconds it takes to grow and to crumble back (eased) */
  scale: 2,
  grow: 0.5,
  shrink: 0.6,
  /** the share of every blow he still takes (0.6: 40% less) */
  taken: 0.6,
  /** Extra Health on entry, as a share of ordinary maximum Health. Spent first. */
  extraHealth: 1,
  /** his pace's share: a giant's heavier stride */
  pace: 0.6,
  /** a step's shockwave: at most one every `stepEvery` s (a ring on the floor under 1.5 a second: the flash rule), the
   *  metres walked between two, its reach round his feet (m), its damage and how hard it throws (m/s) */
  stepEvery: 0.7,
  stride: 2.6,
  stepRadius: 3,
  stepDamage: 60,
  stepKnock: 5,
  /** his blows while the form lasts (`SLAMS`): their reach and arc times these (the arc no wider than a half turn),
   *  their damage times `slamDamage`, their wind-up times `slamTime`; and each sends a slam's ring through the floor
   *  where it lands, `slamRadius` m round, dealing `slamShare` of the blow to all in it but the foes it struck */
  slamReach: 1.6,
  slamArc: 1.3,
  slamDamage: 1.6,
  slamTime: 1.3,
  slamRadius: 2.6,
  slamShare: 0.5,
  /** the third-person camera's boom times this at full size (its pull-back), eased with his growth */
  boom: 1.7,
  /** through his own eyes, this share of his growth alone: the view rises with him a little and the arms in it are a
   *  little larger (never twice: the view leaping 2 m up and arms filling it would be sickening) */
  eyes: 0.4,
  /** s a host and the fight server still take his hits as slams' after his form was last seen on (combat/hitMost.ts):
   *  a hit reported from his own game arrives a little after his state did, and its last slam lands as it ends */
  heardFor: 1.5,
};

/** The skills whose blows become slams under the form (each impl's): his weapon's and his fists' strikes. A channel
 *  among them (Steel Tempest, Rampage) reaches and hits harder but sends no rings. */
export const SLAMS: readonly string[] = ['cleave', 'crescent', 'rampage', 'savageFists', 'tempest', 'twinFangs', 'wrath'];
