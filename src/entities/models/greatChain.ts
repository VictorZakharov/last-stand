// The two-handers' chain and held strikes as he moves in them, and the one-handed blow from underneath: swordChain.ts's
// keys, for a weapon whose weight the hips and back carry. The right hand is the upper one; the left follows it on the
// lower grip, a forearm's length back along the haft, so the hands stay before his chest and his trunk carries the head round.

type Rows = readonly (readonly number[])[];

// Beat | the right hand (cm: left, up, ahead) | the weapon's way | the elbow's side | the palm's (each
// blow's leads the edge along the head's path, within what a wrist closed on the haft can do)
export const GREAT_HAND = {
  open: [
    // (gathered off his shoulder and straight up behind it: levelled at the foe first, it flopped forward and was hauled back,
    // like a limp first cut)
    [-0.75,  -20,   -8,   24,  -32,   90,  -28,  -63,  -60,  -50,   90,   36,   10],
    // (up over his shoulder, steep: laid out to his right, its head passed through the foe beside him unfelt)
    [-0.40,  -28,    3,   16,  -40,   88,  -26,  -66,  -50,  -56,   86,   46,   12],
    [-0.10,  -32,   13,    6,  -46,   82,  -34,  -61,  -52,  -59,   81,   56,   14],
    [0.18,  -34,   20,   -2,  -47,   66,  -58,  -50,  -75,  -42,   73,   64,   25],
    [0.42,  -30,   26,   -2,  -22,   56,  -80,  -59,  -72,  -36,   59,   73,   35],
    // (kept behind him till it comes round: let out to his right as he wound, it lay over the foe there before it struck)
    [0.64,  -31,   24,    4,  -38,   52,  -76,  -55,  -76,  -35,   55,   76,   35],
    [0.75,  -29,   17,   18,  -75,   36,  -50,  -49,  -81,  -33,   47,   81,   36],
    [0.86,  -18,    6,   39,  -95,   15,   28,  -24,  -86,  -44,   37,   89,   28],
    [0.94,   -8,    0,   46,  -66,    4,   75,  -12,  -82,  -56,   30,   93,   16],
    [1.00,    2,   -6,   53,    0,   -5,  100,   -4,  -78,  -63,   26,   96,    6],
    [1.28,   27,  -18,   38,   86,   -3,   48,  -55,  -65,  -52,   36,   90,  -24],
    // (out past the last foe and up behind his left shoulder, wound for the next: stopped level, it loitered in that foe)
    [1.50,   37,   -6,   27,   86,   34,  -10,  -46,  -76,    6,   30,   20,  -80],
    [1.72,   37,    8,   18,   62,   64,  -46,  -26,  -74,   54,   14,  -56,  -79],
    [2.00,   34,   16,   14,   36,   84,  -42,  -20,  -74,   62,   10,  -60,  -78],
  ],
  back: [
    [0.00,   34,   16,   14,   36,   84,  -42,  -20,  -74,   62,   10,  -60,  -78],
    [0.37,   37,   14,   14,   48,   70,  -56,  -20,  -75,   62,   11,  -62,  -77],
    // (kept wound up, then through at once: brought round early, its head crept past the foe on his left and waited before
    // the one ahead, and the one on the left was hurt by a weapon two frames gone)
    [0.60,   40,    6,   22,   66,   48,  -64,  -22,  -87,   40,   12,  -76,  -64],
    [0.76,   35,   -3,   36,   97,    9,   -6,  -34,  -93,   12,   11,  -93,  -36],
    // (level there, at a foe's chest: rising, the longest blade went by over that one's head)
    // (his arms out as it goes by there: drawn in, it went by before that foe and not through it)
    [0.86,   16,   -5,   48,   84,    9,   50,  -48,  -86,   10,    8,  -97,  -20],
    [1.00,  -22,   -6,   40,   40,   20,   90,  -69,  -72,   -2,    1, -100,    5],
    // (level on through the last foe: raised here, its head rose over that one's skull and fell to its waist in a frame)
    [1.34,  -36,   -2,   27,  -74,   34,   56,  -73,  -59,  -35,   50,  -72,   46],
    [1.66,  -40,    6,   18,  -88,   46,  -14,  -64,  -53,  -55,   76,   -4,   62],
    [2.00,  -36,   16,   10,  -62,   66,  -42,  -70,  -52,  -46,   82,    2,   52],
  ],
  drive: [
    // (as others see it, it is read a tenth of a beat ahead as it lands: `downBy`)
    [0.00,  -36,   16,   10,  -62,   66,  -42,  -70,  -52,  -46,   82,    2,   52],
    // (the head let down behind his back, square to his forearms: held up in line with them no wrist could keep its edge
    // on the blow's line, and an axe turned broadside and back over his head)
    [0.25,  -26,   40,   12,  -36,   66,  -66,  -82,  -49,  -29,   95,   14,   28],
    [0.48,  -19,   55,   12,  -20,   36,  -91,  -88,  -34,   34,   97,   23,   12],
    [0.66,  -16,   60,   12,  -12,   24,  -96,  -83,  -16,   54,   96,   27,    3],
    // (his hands lead and the head whips after them: with his forearms still level the wrist can't turn the haft down,
    // and it hung back and fell inside the foe)
    [0.82,   -8,   53,   30,   -3,   88,  -47,  -90,   -4,   44,   96,   29,   -3],
    [0.92,   -5,   30,   44,    3,  100,   -3,  -91,  -12,   40,   95,   31,   -5],
    [1.02,   -1,    6,   49,    8,   82,   57,  -88,  -24,   40,   96,   29,   -5],
    [1.11,    3,  -16,   46,    7,    6,  100,  -87,  -36,   34,   97,   26,   -5],
    [1.30,    2,  -32,   40,    3,  -46,   89,  -86,  -44,   24,   97,   25,   -5],
    // (hauled out of the foe and round to his right at once: left down there, he stood bent over it for eight frames)
    [1.62,  -10,  -12,   36,  -30,   -8,   92,  -86,  -46,  -18,   92,   26,    8],
    [2.00,  -28,    2,   26,  -66,   32,   62,  -86,  -46,  -20,   70,   40,   40],
  ],
  poke: [
    [0.00,  -20,  -10,   26,   -5,    5,   99,  -100,    5,    3,   100,    0,    5],
    // (from his right hip, in front of it: further back his left hand couldn't reach its grip past his own side, and he
    // held and drove a greatsword in one)
    [0.40,  -24,  -12,   20,    8,   30,   95,   -88,   30,   -3,    99,    0,   -8],
    [0.62,  -23,  -11,   25,    8,   22,   97,   -92,   20,    7,   100,    0,   -8],
    [0.82,  -15,   -2,   46,    6,    5,   99,   -92,  -35,  -16,   100,    0,   -6],
    [1.00,  -16,    8,   58,   10,   -2,   99,   -86,  -44,  -25,   100,    0,   -3],
    [1.14,  -16,    8,   58,   10,   -2,   99,   -86,  -44,  -26,   100,    0,   -3],
    [1.35,  -10,   -4,   50,    0,    8,   99,   -75,  -53,  -39,   100,    0,    0],
    [1.65,  -16,  -10,   35,  -10,   20,   97,   -86,  -36,  -36,    99,    0,   10],
    [2.00,  -18,  -10,   28,  -20,   35,   91,   -98,  -19,  -12,    98,    0,   21],
  ],
  sweep: [
    [0.36,   40,    6,   18,   56,   58,  -58,  -21,  -75,   62,   12,  -64,  -76],
    [0.72,   40,    6,   22,   66,   48,  -64,  -22,  -87,   40,   12,  -76,  -64],
    [0.83,   35,   -3,   36,   97,    9,   -6,  -34,  -93,   12,   11,  -93,  -36],
    [0.89,   16,   -5,   48,   84,    9,   50,  -48,  -86,   10,    8,  -97,  -20],
    [1.00,  -22,   -6,   40,   40,   20,   90,  -69,  -72,   -2,    1, -100,    5],
    [1.34,  -36,   -2,   27,  -74,   34,   56,  -73,  -59,  -35,   50,  -72,   46],
    [1.66,  -40,    6,   18,  -88,   46,  -14,  -64,  -53,  -55,   76,   -4,   62],
    [2.00,  -36,   16,   10,  -62,   66,  -42,  -70,  -52,  -46,   82,    2,   52],
  ],
  under: [
    [0.00,  -20,  -20,   28,  -35,  -30,   89, -100,   -4,    9,    2,  -40,   92],
    [0.40,  -32,  -31,    6,  -68,  -55,  -49,  -68,  -19,  -70,    2,  -46,   89],
    [0.69,  -21,  -29,   17,  -63,  -77,   -7,  -78,  -35,  -51,    1,  -47,   88],
    [0.90,  -10,  -25,   38,  -33,  -54,   77,  -79,  -57,  -20,   23,  -25,   94],
    [1.00,   -1,   -4,   53,   -3,   13,   99,  -92,  -37,   12,   74,   -5,   67],
    [1.16,    8,   24,   48,   16,   72,   67,  -77,  -57,   29,   97,  -20,   -2],
    [1.54,   14,   40,   36,   30,   94,   12,  -77,  -35,   50,   95,  -30,   -5],
    [2.00,   12,   30,   32,   36,   90,  -10,  -75,  -38,   52,   92,  -38,  -10],
  ],
} satisfies Record<string, Rows>;

/** the axe and the mace in one hand, up from beside his heel */
export const UNDER_HAND: Rows = [
  [0.00,  -33,  -35,   -1,  -33,  -48,   81,  -64,   10,  -76,  -26,  -45,   85],
  [0.40,  -29,  -35,  -23,  -60,  -54,  -59,  -41,   28,  -87,  -14,  -36,   92],
  [0.69,  -25,  -35,   -9,  -63,  -77,    8,  -55,    3,  -83,   17,  -32,   93],
  [0.90,  -23,  -30,   32,  -18,  -50,   85,  -99,    0,  -13,   69,  -31,   66],
  [1.00,   -8,   -2,   56,   -4,   14,   99,  -93,  -36,   -4,   96,   -9,   26],
  [1.16,    4,   28,   52,   16,   72,   67,  -90,  -31,   29,   98,   -2,  -18],
  [1.54,   14,   48,   33,   39,   88,  -25,  -83,  -20,   52,   71,    1,  -70],
  [2.00,   12,   34,   26,   43,   74,  -53,  -88,  -28,   39,    8,    4, -100],
];

// Beat | his chest's turn, fold and bank | how far he sinks, goes to his left and ahead (cm) | the free arm | his hips
// (swordChain.ts's `BODY`): the blow from underneath, sunk over his back leg and driven up out of it.
export const UNDER_BODY: Rows = [
  [0.00, -20, 12, -2,  10, -4,  -2,   20, 26, 70,  -10],
  [0.40, -62, 32, -14, 26, -10, -12,  50, 26, 60,  -38],
  [0.69, -50, 36, -12, 28, -6,   4,   44, 30, 70,  -12],
  [0.90, -10, 26, -4,  20,  1,  26,   10, 34, 84,   18],
  [1.00,  20,  8,  4,   8,  4,  40,  -22, 34, 84,   28],
  [1.16,  40, -10, 8,   0,  5,  44,  -40, 34, 80,   32],
  [1.54,  50, -18, 9,  -1,  5,  44,  -44, 32, 76,   34],
  [2.00,  34, -4,  3,   6,  3,  34,  -14, 28, 74,   18],
];

/** The two-handers' own bodies through the chain and the backhand they open with (`UNDER_BODY`'s columns): wound up from
 *  the hips and turned right through the blow, sunk under the head's weight and carried on after it by it. Under the
 *  one-handed cuts' turns the arms swung an axe that weighed nothing. */
/** a two-hander held overhead: sunk over his back foot, his chest opened and turned from the foe, his weight behind the blow to
 *  come. (Stood up tall under it at arm's length, he hoisted it like a flagpole.) Columns as `GREAT_BODY`'s, with no beat */
export const GREAT_COILED = [-52, -21, -5, 11, -6, 3, 46, 32, 72, -30] as const;

export const GREAT_BODY: Record<'open' | 'back' | 'drive' | 'poke' | 'sweep', Rows> = {
  open: [
    [-0.75,   0,  4,  0,   4,  0,   0,    0,  8, 18,    0],
    [-0.20, -44,  0, -4,   9, -7,  -8,   26, 24, 70,  -26],
    [0.18,  -76, -9, -11, 12, -13, -14,  42, 30, 78,  -44],
    [0.42,  -78, -7, -10, 14, -10,  -8,  40, 34, 76,  -34],
    [0.72,  -44, 24, -3,  20,  0,  12,   10, 36, 78,    8],
    [1.00,   24, 42,  8,  22,  8,  34,  -22, 32, 84,   34],
    [1.32,   60, 36, 13,  18, 11,  34,  -36, 26, 90,   40],
    [2.00,   66,   19,   10,   13,   11,   25,  -34,   25,   92,   38],
  ],
  // (his body goes down and across with it, off the leg that comes up under him: upright, the return was struck with his arms)
  back: [
    [0.00,   66,   19,   10,   13,   11,   25,  -34,   25,   92,   38],
    [0.31,   86,  6,  4,  17,   9,  14,  -26, 26, 98,   34],
    [0.62,   74, 14,  0,  21,   6,  18,  -30, 29, 98,   24],
    [0.81,   26, 28, -8,  24,  -4,  33,  -40, 34, 95,  -16],
    [1.00,  -50, 40, -15, 23, -13, 40,  -38, 44, 84,  -40],
    [1.30,  -68, 32, -16, 21, -14, 38,  -26, 46, 78,  -44],
    [2.00,  -70,   10,  -13,   14,  -13,   29,   -8,   46,   72,  -40],
  ],
  // (from behind him, where the player looks on, a body bent straight ahead hardly shows: so he rises with his shoulders
  // turned off the foe, and drops onto his knees' bend with the blow. Turned further as it lands, the head came down slower)
  drive: [
    [0.00,  -70,   10,  -13,   14,  -13,   29,   -8,   46,   72,  -40],
    [0.30,  -60,  -15,   -9,    4,  -10,    9,   40,   34,   74,  -36],
    [0.58,  -44,  -26,   -9,   -3,   -7,    4,   48,   32,   72,  -28],
    [0.76,  -20,  -13,   -4,    3,   -2,   21,   34,   30,   80,   -4],
    // (bent over the blow as it lands, not after it: upright there, it was struck with his arms alone)
    [0.92,    0,   13,   -2,   15,    1,   36,    4,   24,   92,    9],
    [1.02,    5,   34,   -3,   20,    2,   40,  -14,   22,   96,   11],
    [1.11,    9,   48,   -2,   28,    3,   42,  -24,   20,  100,   14],
    [1.30,   16,   56,    2,   33,    5,   41,  -36,   18,  104,   18],
    [1.60,    4,   36,    0,   22,    2,   33,  -22,   20,   92,    8],
    [2.00,  -30,   12,   -3,   12,   -3,   20,    2,   24,   78,  -14],
  ],
  // (turned further than the one-handed thrust's, so his left shoulder comes round over the hilt, and driven in deeper)
  poke: [
    [0.00, -30,  4, -2,   8, -4,  -4,   20, 26, 70,  -16],
    [0.40, -66,  6, -4,  15, -7, -14,   52, 22, 40,  -40],
    [0.62, -54, 11, -2,  19, -4,   4,   40, 26, 56,  -14],
    [0.82,  -8, 18,  2,  18,  1,  40,    4, 32, 84,   18],
    [1.00,  26, 25,  0,  15,  4,  52,  -26, 32, 78,   30],
    [1.14,  28, 26,  0,  15,  4,  53,  -32, 30, 74,   31],
    [1.45,  20, 17,  2,  14,  2,  44,  -16, 28, 80,   20],
    [2.00, -10,  8,  0,  10, -1,  28,   10, 26, 80,   -2],
  ],
  sweep: [
    [0.36,   86,  0,  2,  11,  7,  19,  -26, 26, 98,   34],
    [0.66,   80,  6, -2,  13,  4,  21,  -30, 29, 98,   18],
    [0.81,   30, 16, -7,  17, -3,  29,  -40, 34, 95,  -14],
    [1.00,  -44, 30, -13, 16, -11, 36,  -38, 44, 84,  -34],
    [1.30,  -62,   17,  -14,   16,  -13,   32,  -26,   46,   78,  -39],
    [2.00,  -70,   10,  -13,   14,  -13,   29,   -8,   46,   72,  -40],
  ],
};
