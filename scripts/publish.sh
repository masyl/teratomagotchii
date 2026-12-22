#!/bin/sh
# Publish the prototype to https://teratomagotchii.helpinghands.dev (open, noindex).
# Builds here, then copies dist/ to the VPS, where a small static container serves it
# (~/.config/containers/systemd/teratomagotchii.container). Nothing is built on the VPS.
set -eu
cd "$(dirname "$0")/.."
npm run build
rsync -az --delete dist/ debian@vps.bye-bye.ca:infra/teratomagotchii/site/
curl -fsS -o /dev/null -w "published: https://teratomagotchii.helpinghands.dev (%{http_code})\n" https://teratomagotchii.helpinghands.dev/
