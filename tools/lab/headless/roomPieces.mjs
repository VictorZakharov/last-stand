// What of each house's room `lab roomfaults` holds clear of everything else (`roomClear.mjs`): the names its pieces
// are built under, and for a piece fixed to something, what it's let into (a hook into its wall).

/** By room: `clear` each piece's name, `into` what it may be let into (how each look starts), `beside` what hangs
 *  before a window's edges and is let. */
export const PIECES = {
  library: {
    beside: 'library curtains',
    clear: {
      'library chart': [],
      'library clock': [],
      'library curtains': [],
      'library globe': [],
      'library orrery': [],
      'library pennant': [],
      'library plant': [],
      'library sconce': [],
      'library scroll rack': [],
      'library telescope': [],
      'library trolley': [],
    },
  },
};
