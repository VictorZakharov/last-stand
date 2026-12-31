// Ship hashed URLs. Only fetch the selected reply, even for very short lines.
export const files = import.meta.glob<string>('./street/*.{mp3,webm}', {
  eager: true, query: '?url&no-inline', import: 'default',
});
