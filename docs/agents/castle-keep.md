# Building the keep at Highwarden

These paths are relative to `src/world/castle/`.

- `keepRoom.ts` uploads scenery while seating folk. Rescan both floors for additions under the storey.
  `decorWorker.ts` builds wall finishes, archive shelves, chapel fittings, furniture and hearths.
  Start during the yard, dispatch the hall first and keep moving parts such as the banner local.
  Preserve the merged chess set when the screen first sees the board. Reassembling all 32
  pieces in `showPosition` cost 20–24 ms in a single courtyard tick, reported under screens.
  Replay placements by section, order and name. Reject mismatches.
  Measure bounds and collision hulls in floor coordinates
  before merging siblings. Keep overhead groups separate, moving seats and lights live, and
  fixed seats linked to their collision circles. A late worker must never hold the door open.
  Send small batches of whole props and yield within each batch as meshes are restored.
  Take batches before the panels, the hall and the lower rooms. Check each count and the
  keep's outfit count. Queue its clothing behind the ward's so each gets the correct uniforms.
  A late hall batch left 40 ms of work on one walking frame. Use shelveAsOneSteps for large
  bookcases. Write directly into final vertex buffers. A last merge of hundreds of volumes can
  stall a frame even when the shelves yield. Keep the register and movable volume separate.
  Drop cached bounds when a piece gets more children on the page. Wrap only static geometry,
  such as the linen table before Nell's moving sheet.
  Transfer interactive assemblies together when they share object references. The chessboard
  uses roomPack to keep its pieces, sliding chairs and obstacles linked. Lab castle checks
  those identities, and --canary exercises the fallback without the board worker.
  `roomsAhead.ts` steps the same build from arrival in the ward and remembers when all uploads
  and pipeline compiles are done. Rechecking the global queue on entry cost 5 s after a ready walk.
  Keep it resident until the player leaves the ward.
  Share the frame deadline with gameplay. Stop earlier when exploring beyond 30 m.
  In 00MG-8H8E and 7P92-WN1M the same first five seconds after arrival averaged about 21 ms
  of CPU per frame. Compare the lab's First walk line as well as gaps and press to first frame.
  Inspect Walk # for each spike. If keep work dominates, split the named generator at prop
  boundaries and check both worker and fallback paths. If tick dominates, inspect player,
  arena and render separately. A faster average alone can hide a missed frame.
  Indoor positions are local. Check village portal proximity only outside. The ward walk could trigger
  a fight build, costing 48 ms in a single tick (`lab castle --entry --key`).
  `lab castle --cold` walks straight to the keep before visiting the ward speakers on the way out.
  It measures the press through the first indoor frame on the browser clock. Use `--entry` for that leg alone.
  One task queue builds ahead during the walk and hold. A second pass on input costs a frame.
  Yield between windows, pieces of furniture and groups of bounds checks. The knight's surface comes
  from wardPrep.worker, the pieces are carved one at a time with the active table restored between them.
