#!/bin/sh
# Publish the prototype to https://teratomagotchii.helpinghands.dev (open, noindex).
# Builds here, then copies dist/ to the VPS, where a small static container serves it
# (~/.config/containers/systemd/teratomagotchii.container). Nothing is built on the VPS.
set -eu
cd "$(dirname "$0")/.."
npm run build
# The VPS has no rsync: send a tar and swap the folder's content in one go.
COPYFILE_DISABLE=1 tar -C dist -czf - . | ssh debian@vps.bye-bye.ca 'set -e; cd ~/infra/teratomagotchii; rm -rf site.new; mkdir site.new; tar -C site.new -xzf -; find site -mindepth 1 -delete; cp -a site.new/. site/; rm -rf site.new'
curl -fsS -o /dev/null -w "published: https://teratomagotchii.helpinghands.dev (%{http_code})\n" https://teratomagotchii.helpinghands.dev/
