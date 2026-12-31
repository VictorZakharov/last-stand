// A Vite server that watches no file, for a tool that serves the tree as it stands.

/**
 * No file watched. (`watch: null` in a tool's own settings is dropped as
 * Vite merges them with the game's, and every file
 * of the tree was watched, its scratch too: 41 s before a first page, over a minute in a tree with 6 GB of it.)
 * @returns {import('vite').Plugin}
 */
export const watchingNothing = () => ({
  name: 'tools-no-watching',
  configResolved: (config) => { config.server.watch = null; },
});
