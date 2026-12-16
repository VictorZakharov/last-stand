// Chess.com reports separate ratings per clock. These numbers are for display
// only. A username lookup is not proof of ownership and never participates in Elo.
const clocks = { chess_rapid: 'Rapid', chess_blitz: 'Blitz', chess_bullet: 'Bullet', chess_daily: 'Daily' } as const;
export interface PublicRating {
  username: string;
  clock: typeof clocks[keyof typeof clocks];
  rating: number;
  checked: number;
}
export const FRESH_FOR = 12 * 60 * 60 * 1000;
const valid = (name: string) => /^[a-z0-9_-]{1,25}$/i.test(name);
const score = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n > 0 && n < 10000;

export function savedRating(raw: string | null): PublicRating | null {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw);
    return typeof r?.username === 'string' && valid(r.username) && Object.values(clocks).includes(r.clock)
      && score(r.rating) && Number.isSafeInteger(r.checked) && r.checked > 0 ? r : null;
  } catch { return null; }
}

export async function publicRating(input: string, signal: AbortSignal, request = fetch): Promise<PublicRating | string> {
  const username = input.trim().toLowerCase();
  if (!valid(username)) return 'Enter a username using letters, numbers, _ or -.';
  try {
    const response = await request('https://api.chess.com/pub/player/' + username + '/stats', {
      credentials: 'omit', referrerPolicy: 'no-referrer', signal,
    });
    if (response.status === 404 || response.status === 410) return 'Player not found. Check the username.';
    if (response.status === 429) return 'Too many requests. Try again later.';
    if (!response.ok) return 'Chess.com is unavailable. Try again later.';
    const stats = await response.json();
    for (const [key, clock] of Object.entries(clocks)) {
      const rating = stats?.[key]?.last?.rating;
      if (score(rating)) return { username, clock, rating, checked: Date.now() };
    }
    return 'This player has no rated Rapid, Blitz, Bullet or Daily games.';
  } catch {
    return 'Could not reach Chess.com. Check your connection and try again.';
  }
}
