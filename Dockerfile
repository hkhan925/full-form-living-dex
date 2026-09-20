# Runs the web app so nothing has to be installed on the host but a container
# runtime - no Node, no pnpm.
#
# This file sits at the repo root rather than in web/ on purpose. The build
# context has to include data/ (the app imports the catalogues directly), and
# podman-compose 1.6.0 silently drops a service's build.dockerfile override, so
# the Dockerfile must be at the context root where the default lookup finds it.

FROM node:22-alpine

# pnpm ships with Node via corepack, so the image needs no separate install.
RUN corepack enable

WORKDIR /app/web

# Dependencies first: editing source then does not re-run the install.
COPY web/package.json web/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

WORKDIR /app
COPY web ./web
# What the app imports, and only that - not the API cache, which is build-time
# data. Named file by file rather than copying data/ wholesale so that adding
# something build-time to data/ does not silently enlarge the image.
COPY data/catalog ./data/catalog
COPY data/evolutions.json ./data/evolutions.json

WORKDIR /app/web
EXPOSE 5173

# --host binds beyond localhost so the port mapping is reachable from the host.
CMD ["pnpm", "dev", "--host", "0.0.0.0", "--port", "5173"]
