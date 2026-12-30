// Rooms never record or replay the player's costume. Keep the original geometry builders.
import type { heroCuts as live } from '../../../../entities/models/heroCuts.ts';

export const heroCuts: Pick<typeof live, 'recording' | 'read' | 'keep' | 'cut' | 'mount'> = {
  recording: false,
  read: () => undefined,
  keep: (_, geometry) => geometry,
  cut: (_, build) => build(),
  mount: () => false,
};
