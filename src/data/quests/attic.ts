// Odo's quest in the Hall's attic, as its card tells it (ui/questTracker.ts): each step's line and hint, by the step
// `questAttic` stands at (game/atticQuest.ts `ATTIC`).
/** the wave reached that has Odo ask (a hero who has stood a watch) */
export const ATTIC_WAVE = 5;

export const ATTIC_QUEST = {
  title: 'The Homeward Horn',
  giver: 'Odo',
  steps: {
    1: { does: 'Follow Odo to the Hall of Heroes', hint: 'He waits for you by the ladder at the front of the hall.' },
    2: { does: 'Open the shutters', hint: 'It’s too dark to search. The round window is by the hatch.' },
    3: { does: 'Follow the chalk to the wardrobe', hint: 'Odo drew it when he was seven. Push the wardrobe aside with him.' },
    4: { does: 'Call Odo to the old chest', hint: 'What he hid lies on it, under a cloth, behind the wardrobe.' },
  } as Partial<Record<number, { does: string; hint: string }>>,
} as const;
