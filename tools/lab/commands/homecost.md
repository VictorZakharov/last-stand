# Homestead editor cost

Run `npm run lab -- homecost` in each checkout with the same Node version. For a revision that predates
the command, copy only `tools/lab/node/commands/homecost.mjs` to that checkout. The command uses Vite
to load the checkout's own game modules without starting a game or a browser.

The hearth rug moves in ten 5 cm steps starting at its original position. The first measurement calls
the placement check. The second checks a preview including interaction warnings, with the original layout
as the previous layout. A collision and an obstructed still must both be detected. The third reads each saved layout
in exact mode, with no recovery. Every move must be accepted and every saved x position restored. A move
beyond the wall must fail.

After five warm-up batches, each row reports the median and nearest-rank 95th percentile of 30 batch
averages, in milliseconds per call. A batch runs the ten positions twice. These are CPU costs for a
starter home. They exclude room construction, drawing, input and the preview-only catalogue.
