// Object.keys lets Vite return only names. Eager URL imports made the
// browser load over a thousand JS modules on every development boot.
const keys = Object.keys(import.meta.glob('./street/*.{mp3,webm}'));
export const files: Record<string, string> = Object.fromEntries(keys.map(path => [
  path, import.meta.env.BASE_URL + 'src/audio/' + path.slice(2),
]));
