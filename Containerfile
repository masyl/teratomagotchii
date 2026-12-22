# Bye Bye Hands: the production image (docs/DEPLOY.md).
#
#   podman build --format docker --build-arg RELEASE=$(git rev-parse HEAD) -t hands .
#   podman run --rm -p 8080:8080 --read-only --cap-drop=all hands       # http://127.0.0.1:8080
#
# Stage 1 installs, runs the checks and builds: a failed check or build fails the image build, so
# the VPS refuses the push and there is nothing to deploy (deploy/vps/hands-release builds each push
# to main with --layers=false and the commit as RELEASE). Stage 2 is Node on Alpine, non-root, with
# only the server and dist/.

ARG NODE_BUILD_IMAGE=docker.io/library/node:24-bookworm-slim
ARG NODE_RUNTIME_IMAGE=docker.io/library/node:24-alpine

FROM ${NODE_BUILD_IMAGE} AS build
WORKDIR /src
ENV CI=true \
    npm_config_audit=false \
    npm_config_fund=false \
    npm_config_update_notifier=false
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
# check:rig, check:thumbs, check:control, check:capture (package.json "check"). The wall-clock
# budgets of check:control are reported, not gated: this runs on the shared VPS, capped and niced.
RUN CHECK_TIMING=report npm run check
# Empty: the hand model comes from Google's model storage. A same-origin path (e.g. /models/…)
# self-hosts it (change the default here); another origin also needs CSP_CONNECT_SRC at runtime.
ARG VITE_HAND_MODEL_URL=
RUN npx vite build && node server/precompress.mjs dist

FROM ${NODE_RUNTIME_IMAGE}
ARG RELEASE=dev
LABEL org.opencontainers.image.title="Bye Bye Hands" \
      org.opencontainers.image.url="https://hands.bye-bye.ca" \
      org.opencontainers.image.revision="${RELEASE}"
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    DRAIN_MS=5000 \
    RELEASE=${RELEASE}
WORKDIR /app
# Owned by root, readable by all: the server (user node) cannot change what it serves.
COPY --from=build /src/server/server.mjs /app/server/server.mjs
COPY --from=build /src/dist /app/dist
USER node
EXPOSE 8080
# Docker-format images only (podman build --format docker); the Quadlet sets its own HealthCmd.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
STOPSIGNAL SIGTERM
CMD ["node", "server/server.mjs"]
