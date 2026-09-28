# The web dev server, for `podman-compose up` / `docker compose up`.
#
# At the repo root rather than in web/ because the build context must include
# data/, and podman-compose 1.6 ignores a service's build.dockerfile override.

FROM node:22-alpine
RUN corepack enable

WORKDIR /app/web
COPY web/package.json web/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

WORKDIR /app
COPY web ./web
COPY data ./data

WORKDIR /app/web
EXPOSE 5173
CMD ["pnpm", "dev", "--host", "0.0.0.0", "--port", "5173"]
