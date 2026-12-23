#!/bin/sh
# Publish the prototype to https://teratomagotchii.helpinghands.dev (open, noindex).
# Builds here, then copies dist/ to the VPS, where a small static container serves it
# (~/.config/containers/systemd/teratomagotchii.container). Nothing is built on the VPS.
# Open games reload themselves when version.json changes, so the site must be whole by then:
# the new files go in beside the old ones, then index.html, then version.json, then the old files go.
set -eu
cd "$(dirname "$0")/.."
site=https://teratomagotchii.helpinghands.dev
bun run build
# The VPS has no rsync: send a tar.
COPYFILE_DISABLE=1 tar -C dist -czf - . | ssh debian@vps.bye-bye.ca 'set -e
  cd ~/infra/teratomagotchii
  rm -rf site.new; mkdir site.new; tar -C site.new -xzf -
  tar -C site.new --exclude=./index.html --exclude=./version.json -cf - . | tar -C site -xf -
  for f in index.html version.json; do cp -a site.new/$f site/.$f; mv site/.$f site/$f; done
  (cd site; find . -type f | while read -r f; do [ -e "../site.new/$f" ] || rm "$f"; done; find . -mindepth 1 -type d -empty -delete)
  rm -rf site.new'
curl -fsS "$site/version.json" | cmp - dist/version.json
echo "version: $(cat dist/version.json)"
curl -fsS -o /dev/null -w "published: $site (%{http_code})\n" "$site/"
