# The saves service (saves.mjs): one small Node process, its one package (@simplewebauthn/server, the passkeys'
# checks) from the lock; its accounts and saves on the volume at /data.
FROM node:24-alpine
WORKDIR /app/server/saves
COPY server/saves/package.json server/saves/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY server/saves/saves.mjs server/saves/store.mjs server/saves/passkeys.mjs server/saves/cleanup.mjs server/saves/google.mjs server/saves/backups.mjs server/saves/restore.mjs server/saves/friends.mjs server/saves/odo.mjs server/saves/serve.mjs ./
# Node 24 reads the same typed prices as the game's shop.
COPY src/data/decor.ts src/data/merchant.ts ../../src/data/
COPY src/util.ts ../../src/
COPY src/loot/curioLot.ts src/loot/itemId.ts src/loot/stores.ts src/loot/profileSum.ts ../../src/loot/
COPY server/fight/reward.mjs ../fight/
COPY src/furniture/data/joinery.ts src/furniture/data/furnitureLot.ts src/furniture/data/gallery.ts ../../src/furniture/data/
# (the volume takes the folder's owner the first time it's mounted)
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 8080
CMD ["node", "serve.mjs"]
