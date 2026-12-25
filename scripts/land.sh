#!/bin/sh
# Land a track on main and release it. Run from a track's worktree, with everything committed:
#   scripts/land.sh
# Tracks are built side by side, each in its own worktree and branch; main only ever moves here.
# One landing at a time (a lock in the main checkout's .git): bring main into the track, run the
# quick checks on the result, fast-forward main to it, publish from the main checkout, push.
# Exit 2 = main does not merge cleanly into the track: resolve, commit, run again.
set -eu
here=$(git rev-parse --show-toplevel)
main=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
[ "$here" != "$main" ] || { echo "land: run this from a track worktree, not from the main checkout" >&2; exit 1; }
cd "$here"
[ -z "$(git status --porcelain)" ] || { echo "land: commit everything first" >&2; exit 1; }
lock="$main/.git/land.lock"
while ! mkdir "$lock" 2>/dev/null; do
  pid=$(cat "$lock/pid" 2>/dev/null || echo)
  if [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null; then echo "land: clearing the lock of a dead landing ($pid)"; rm -rf "$lock"; continue; fi
  echo "land: another track is landing (${pid:-?}); waiting"; sleep 5
done
echo $$ > "$lock/pid"
trap 'rm -rf "$lock"' EXIT INT TERM
[ -z "$(git -C "$main" status --porcelain)" ] || { echo "land: the main checkout has uncommitted changes; nobody works there. Report it." >&2; exit 1; }
[ "$(git -C "$main" rev-parse --abbrev-ref HEAD)" = main ] || { echo "land: the main checkout is not on main" >&2; exit 1; }
if ! git merge --no-edit main; then
  git merge --abort 2>/dev/null || true
  echo "land: main does not merge cleanly. Run 'git merge main', resolve keeping both sides, rerun your checks, commit, then run this again." >&2
  exit 2
fi
bun install --silent
bun run check
bun run build
bun run smoke
git -C "$main" merge --ff-only "$(git rev-parse HEAD)"
( cd "$main" && bun install --silent && bun run publish:site && git push origin main )
# A private copy on GitHub, for sessions started in the cloud; a failure here never stops a release.
git -C "$main" remote get-url github >/dev/null 2>&1 && git -C "$main" push -q github main || echo "land: the GitHub copy was not updated"
# Every check on the new main, once for all tracks; nobody waits for it, so nothing of it may hold this script's output open.
( cd "$main" && exec nohup scripts/sweep.sh ) < /dev/null > "$main/.git/sweep.out" 2>&1 &
echo "landed: $(git -C "$main" log -1 --format='%h %s')"
