# The co-op relay (relay.mjs, its rooms rooms.mjs, a preview's agent rooms agents.mjs, the fight service's peers
# fights.mjs, the relay it takes over from siblings.mjs): one small Node process, no state on disk.
FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY relay.mjs rooms.mjs agents.mjs fights.mjs gather.mjs heirs.mjs siblings.mjs voice.mjs ./
USER node
EXPOSE 8080
CMD ["node", "relay.mjs"]
