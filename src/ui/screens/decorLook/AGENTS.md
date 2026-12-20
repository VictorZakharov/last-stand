# Odo’s curio stands

- `decorLook.ts` owns the village’s `decor` action. Inspect the piece already on the stand. Only **Talk to Odo** calls `askAbout` and starts the walk. Leave the purchase and the stash in the trade window. Close the view if the stand changes stock.
- `decorLook.ts` keeps the original village object while browsing. Follow the stands around the room, skipping bare ones. Odo needs the selected spot and its current stock, even when the hero stands across the room.
- `decorLook.ts` follows the requested zoom with the War Table’s camera motion. Queue it during the opening flight. After closing, finish each stand’s shortest turn home unless the piece is removed or inspected again. The lab defaults to reduced motion, so enable motion to check both glides.
- `decorLookInput.ts` turns the shop copy temporarily. Frame the pivot using the opening bounds, so an off-centre lid cannot pull the camera around when turning or zooming. Keep the transparent backdrop out of hit testing and the card in it.
- `decorLookSheet.ts` shares the price tag with the Curios tab. Keep the card and the camera framing together. Measure the piece alone for turning. Project the stand's paper tag separately for the opening view and ease back to the piece as the player zooms in. Keep the camera clear of the staged view’s 30 cm near plane.
- `npm run lab -- decor --shop` covers inspection, resizing, leaving and buying. `npm run lab -- ui --states decorLook,decorLookTouch` shows the Silver Snuff Box.
