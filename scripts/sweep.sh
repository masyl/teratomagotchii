#!/bin/sh
# Every check on what main is now, once for all tracks: scripts/land.sh starts it after a release and does not wait for it.
#   scripts/sweep.sh            one at a time; a release that lands meanwhile is swept when this one is through, the newest only
# It works in a worktree of its own, at a low priority, one check at a time (TTG_SWEEP_JOBS=2 for two). Results, in the main checkout's .git/sweep/: <commit>.md (the table),
# <commit>/ (what the failed checks printed), log (one line per sweep: "ok <commit>" or "FAIL <commit>: names").
set -eu
main=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
out="$main/.git/sweep"
tree="$(dirname "$main")/teratomagotchii-wt/sweep"
mkdir -p "$out"
if ! mkdir "$out/lock" 2>/dev/null; then
  pid=$(cat "$out/lock/pid" 2>/dev/null || echo)
  if [ -z "$pid" ] || kill -0 "$pid" 2>/dev/null; then echo "sweep: one is under way; it goes on to the newest release by itself"; exit 0; fi
  rm -rf "$out/lock"; mkdir "$out/lock"
fi
echo $$ > "$out/lock/pid"
trap 'rm -rf "$out/lock"' EXIT INT TERM
[ -d "$tree" ] || git -C "$main" worktree add -q --detach "$tree" main
cd "$tree"
done=
while head=$(git -C "$main" rev-parse --short main) && [ "$head" != "$done" ]; do
  git checkout -q --detach "$head"
  bun install --silent
  rm -rf shots/checks
  if nice -n 10 bun run check:all --jobs "${TTG_SWEEP_JOBS:-1}" > "$out/$head.md" 2>&1; then
    echo "ok $head" >> "$out/log"
  else
    mkdir -p "$out/$head"
    names=$(sed -n 's/^| \([a-z0-9-]*\) | FAIL.*/\1/p' "$out/$head.md" | tr '\n' ' ')
    for name in $names; do cp "shots/checks/$name.log" "shots/checks/$name.2.log" "$out/$head/" 2>/dev/null || true; done
    echo "FAIL $head: ${names:-the run itself}" >> "$out/log"
  fi
  done=$head
done
