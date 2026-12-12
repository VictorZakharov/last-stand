// The war table's challenges' reward (from play, Kenneth's: "Complte all challenges once to recuive an artifact from
// Hollis giving you 3% extra energy for all charecters for ever"): pure data, no behaviour. Every challenge of
// data/challenges.ts cleared once, on any battleground, by any hero of the save slot, and Hollis hands over the
// Marshal's Medallion (game/challengeReward.ts): +3% energy for every hero, forever, the medallion on its stand in the
// Hall of Records' trophy cabinet (world/trophies/medallion.ts).

export const CHALLENGE_REWARD = {
  title: 'Every Challenge Cleared',
  giver: 'Brother Hollis',
  /** the share more of their energy every hero of the slot has once it's taken */
  energy: 0.03,
  rewardShort: '+3% energy, every hero, forever',
  rewardItem: 'The Marshal’s Medallion',
  /** its name where a line names it ("Hollis hands you ..."): its own article */
  rewardNamed: 'the Marshal’s Medallion',
} as const;
