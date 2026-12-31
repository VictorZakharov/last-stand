# A PR's preview as Dokci builds it (.dokci/project.yaml `previews`): the game built from the PR's head, served by
# nginx at the root of the PR's own host, https://pr-N.ls.wellscoped.dev/. Built with the repo's root as its context
# (compose.yaml beside this file), the root's .dockerignore letting in only what the build reads.
#
# What the install reads of package.json: with its scripts left out, a new npm script (most of its changes) reuses the
# installed packages, 476 MB a copy in the server's build cache, and the build after them.
FROM node:22-alpine AS packages
WORKDIR /src
COPY package.json package-lock.json ./
RUN node -e "const fs = require('fs'); const pkg = JSON.parse(fs.readFileSync('package.json')); \
  delete pkg.scripts; delete pkg.description; fs.writeFileSync('package.json', JSON.stringify(pkg))"

FROM node:22-alpine AS build
WORKDIR /src
COPY --from=packages /src ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=peer --no-audit --no-fund
# (only what the page's build reads: a change to a server or to these files leaves the build below as it was)
COPY index.html heroes.html pictures.html play.html vite.config.ts tsconfig.json ./
COPY docs/screenshots docs/screenshots
COPY scripts scripts
COPY public public
COPY src src
# BUILD_PREVIEW builds the developer mode in, src/dev: a preview's alone, never production's. BUILD_STAMP leaves the
# commit and the time to the stage below. BUILD_KEEP holds pictures made by earlier builds (scripts/kept.ts). Vite is
# run by node: npx took two seconds to find it. Pictures, sound and the engine leave dist/ for a folder of their own.
RUN --mount=type=cache,target=/kept \
  BUILD_PREVIEW=1 BUILD_STAMP=1 BUILD_KEEP=/kept node node_modules/vite/bin/vite.js build \
  && mkdir -p /still/assets \
  && find dist/assets -type f ! -name '*.js' ! -name '*.css' -exec mv {} /still/assets/ \;

# The PR's head (Dokci's DOKCI_SOURCE_SHA) and the build's time, for the pause menu's build label: put in the pages
# after the build, so a push that changes none of the game's files reuses it. The image has no git to read the commit from.
FROM build AS stamp
ARG SOURCE_COMMIT=""
RUN mkdir /stamped && ref="$(printf %.7s "${SOURCE_COMMIT:-local}")" && time="$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  && for file in index.html heroes.html pictures.html play.html version.json; do \
    sed "s/@BUILD_REF@/$ref/g; s/@BUILD_TIME@/$time/g" "dist/$file" > "/stamped/$file"; done

FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY server/game-preview/nginx.conf /etc/nginx/conf.d/default.conf
COPY server/game-preview/presence.js /etc/nginx/presence.js
# (the pictures and sounds, over half the image, are the same in nine builds of ten: a layer of their own isn't packed
# and unpacked again)
COPY --from=build /still /usr/share/nginx/html
COPY --from=build /src/dist /usr/share/nginx/html
COPY --from=stamp /stamped /usr/share/nginx/html
EXPOSE 8080
CMD ["nginx", "-g", "load_module /usr/lib/nginx/modules/ngx_http_js_module.so; daemon off;"]
