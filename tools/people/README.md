# People

Takes a person made in the owner's sdf-harness (a private repo) into the game.

```bash
npm run people -- take ../sdf-harness          # Brother Hollis
npm run people -- take ../sdf-harness hollis   # the same, by name
```

It copies the head everyone shares and his own file into `src/entities/models/person/people/`, and writes the harness's
commit in `FROM`. Then look at him in the library (`npm run lab -- live`), and run `npm run typecheck` and
`npm run lab -- scholar --grown`.
