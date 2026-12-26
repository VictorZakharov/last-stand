# `tools/people`

`take.mjs`: a person taken from a checkout of the owner's sdf-harness (`README.md` says how).

The rules across the tools are the [tools' AGENTS.md](../AGENTS.md).

- **It takes a person's numbers and nothing else**: this repo is public, and the owner keeps the code and the shader that
  grow and draw people in private Bulwark ("only params will be public"). Each new file is the owner's yes first, by name.
- It reads the harness and never writes there. The files are what the harness last packed (`out/people/`), which may be
  newer or older than its commit: ask the session working there which goes with which.
- They must be of the kind Bulwark's module reads (`src/engine/pkg-people/BUILT_FROM`): a file of another is refused as
  it's opened.
