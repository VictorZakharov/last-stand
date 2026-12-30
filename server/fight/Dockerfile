# The fight service (service.mjs, a worker a room: room.worker.mjs) as Dokci deploys it beside the relay
# (server/relay/compose.yaml). Built with the repo's root as its context, the root's .dockerignore letting in what the
# server's build reads. The self-contained build uses Bulwark for ez-tree, as the browser build does.
#
# What the install reads of package.json, as in server/game-preview/Dockerfile: a new npm script reuses the packages.
FROM node:24-alpine AS packages
WORKDIR /src
COPY package.json package-lock.json ./
RUN node -e "const fs = require('fs'); const pkg = JSON.parse(fs.readFileSync('package.json')); \
  delete pkg.scripts; delete pkg.description; fs.writeFileSync('package.json', JSON.stringify(pkg))"

FROM node:24-alpine AS build
WORKDIR /src
COPY --from=packages /src ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=peer --no-audit --no-fund
COPY . .
RUN npx vite build --config server/fight/vite.config.ts

FROM node:24-alpine
WORKDIR /app
COPY server/fight/service.mjs server/fight/room.worker.mjs server/fight/headroom.mjs server/fight/reward.mjs ./
COPY --from=build /src/server/fight/dist ./dist
# (an ES module folder: the build's chunks and these files are modules)
RUN echo '{"type":"module"}' > package.json
USER node
EXPOSE 8080
CMD ["node", "service.mjs"]
