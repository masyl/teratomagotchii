#!/usr/bin/env bash
# Deploy Bye Bye Hands to https://hands.bye-bye.ca (docs/DEPLOY.md).
#
#   npm run deploy                     push main to the VPS: it builds (checks included), refuses
#                                      the push if that fails, then switches the site (blue/green)
#   npm run deploy -- --force          same, when main was rewritten (--force-with-lease)
#   npm run deploy -- status           which release is live, main on the VPS, recent deploys
#   npm run deploy -- logs             the last build and deploy logs, the live instance's log
#   npm run deploy -- rollback         back to the previous release (again: forward)
#
# Trunk-based: only a clean main deploys. The VPS side is ~/git/hands.git (hooks: hands-release)
# and ~/infra/hands/bin/hands-deploy. HANDS_REMOTE (vps), HANDS_SSH (debian@vps.bye-bye.ca) and
# HANDS_URL (https://hands.bye-bye.ca) override the defaults.
set -euo pipefail

remote=${HANDS_REMOTE:-vps}
ssh_target=${HANDS_SSH:-debian@vps.bye-bye.ca}
url=${HANDS_URL:-https://hands.bye-bye.ca}
remote_url=ssh://$ssh_target/~/git/hands.git

die() {
  echo "deploy: $*" >&2
  exit 1
}
vps() { ssh "$ssh_target" "infra/hands/bin/hands-deploy $1"; }
live_release() { { curl -fsS --max-time 10 "$url/healthz" 2>/dev/null || true; } | sed -n 's/.*"release":"\([0-9a-f]*\)".*/\1/p'; }

case "${1:-}" in
  status | logs | rollback)
    vps "$1"
    exit
    ;;
  "" | --force) ;;
  *) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
esac

cd "$(git rev-parse --show-toplevel)"
branch=$(git symbolic-ref --quiet --short HEAD || true)
[[ $branch == main ]] || die "on '${branch:-a detached HEAD}', not main: only main deploys (trunk-based)"
[[ -z $(git status --porcelain) ]] || die "the working tree is not clean (commit or stash first; git status)"
git remote get-url "$remote" >/dev/null 2>&1 || die "no git remote '$remote'; add it: git remote add $remote $remote_url"

head=$(git rev-parse HEAD)
lease=()
[[ ${1:-} == --force ]] && lease=(--force-with-lease)
echo "deploy: pushing main ($(git log -1 --format='%h %s' HEAD)) to $remote"
# The VPS streams its build and deploy here ("remote: …"). A failed build refuses the push.
git push ${lease[@]+"${lease[@]}"} "$remote" "$head:refs/heads/main" || die "push refused: main on the VPS and the live site are unchanged (see the output above)"

live=$(live_release)
if [[ $live == "$head" ]]; then
  echo "deploy: live at $url ($head)"
else
  echo "deploy: $url reports release '${live:-?}', not $head." >&2
  echo "        If main was already on the VPS (nothing pushed), deploy it there: ssh $ssh_target infra/hands/bin/hands-deploy deploy $head" >&2
  exit 1
fi
