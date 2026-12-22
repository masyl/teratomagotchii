# Bye Bye Hands — deployment

https://hands.bye-bye.ca is served by a small Node server (`server/server.mjs`) in a rootless
Podman container on the bye-bye.ca VPS, behind the existing Traefik. Delivery is trunk-based
**push-to-deploy**: pushing `main` to the VPS builds it (the checks run inside the build), refuses
the push if anything fails, and otherwise switches the site to it with no downtime. There is no CI
server: GitLab is not involved (see "Moving to GitLab CI later").

```
npm run deploy      (scripts/deploy.sh: on main, clean tree)
   │  git push vps main            remote vps = ssh://debian@vps.bye-bye.ca/~/git/hands.git
   ▼
pre-receive   hands-release: git archive <commit> → podman build, in hands-build.slice (capped)
   │          npm ci → check:rig/thumbs/control/capture → vite build → precompress
   │          → image localhost/hands:<commit>
   │          any failure → "pre-receive hook declined": main and the live site unchanged
   ▼
post-receive  hands-release → hands-deploy deploy --if-main <commit>
   │          tag localhost/hands:<idle colour> → start hands@<idle> → healthy → Traefik routes to it
   │          → boot symlink → stop hands@<live> → only the new colour serves (else: old one restored)
   ▼
Traefik (websecure, *.bye-bye.ca certificate) ── Host(`hands.bye-bye.ca`) ──▶ hands-blue | hands-green :8080
```

## Deploy

```
npm run deploy                  # push main; the VPS's output streams here ("remote: …")
npm run deploy -- --force       # main was rewritten (rebase, amend): --force-with-lease
```

`scripts/deploy.sh` refuses unless you are on `main` with a clean working tree, pushes `HEAD` to
the VPS's `main`, then checks that `https://hands.bye-bye.ca/healthz` reports that commit (exit 1
otherwise). A plain `git push vps main` does exactly the same on the VPS, without those checks.

A push of `main` takes about 35 s of build (npm ci, the checks, vite build, precompress; the first
build also pulls the Node base images) and 15–20 s of switch. Only `main` deploys: other branches
pushed to `vps` are stored and nothing else.

What the pusher sees:

- **Build fails** (a check, the vite build): the failing step's output, then
  `hands: BUILD FAILED … push refused` and `! [remote rejected] main -> main (pre-receive hook
  declined)`. `main` on the VPS did not move; the site is untouched. Fix and push again.
- **Deploy fails** (the new release never gets healthy, or Traefik does not route to it):
  `hands: DEPLOY FAILED … the previous release is still live`. The push itself went through (`main`
  on the VPS is the new commit), so `npm run deploy` exits 1. Fix forward, or retry the deploy
  (the command is printed).
- **Connection drops, or Ctrl-C**, halfway: Ctrl-C does not cancel a push. The build and the
  deploy are systemd services on the VPS, not children of the SSH session, so they run to the end.
  If the connection goes during the build and the build passes, git still moves `main` on the VPS
  but can no longer run post-receive: the site stays on the previous release. `npm run deploy --
  status` shows it (`main` is not the live colour's commit). Running `npm run deploy` again pushes
  nothing, notices the live release is not `HEAD` and prints the command that deploys it
  (`ssh debian@vps.bye-bye.ca infra/hands/bin/hands-deploy deploy <sha>`). If the connection goes
  during the deploy, the deploy finishes on its own.

Concurrent pushes: one build at a time. If two people push, the second push is refused by git if
`main` moved in between (fetch and rebase, as usual), and a deploy only ever installs what `main`
is when its turn comes (`--if-main`). A commit already built (a forced push back to it, a retry)
is not built again.

## Rollback

```
npm run deploy -- rollback      # back to the release that was live before (a colour swap)
npm run deploy -- rollback      # again: forward
```

The idle colour still holds the previous release, so a rollback is a blue/green swap with the same
checks (healthy, routed, only one serving), no build, a few seconds. A failed deploy leaves the idle
colour as it was, so "rollback" always means the release before the live one.

Further back: on the VPS, `infra/hands/bin/hands-deploy deploy <sha>` (a 7+ character sha works)
for any release whose image is still there (the last 5 deployed). Then fix forward with a new push.

## Status and logs

```
npm run deploy -- status        # colours (live/idle, running, commit), main on the VPS, /healthz via Traefik, last 5 releases
npm run deploy -- logs          # the last build and deploy logs, the live instance's log
```

On the VPS (`ssh debian@vps.bye-bye.ca`):

```
~/infra/hands/bin/hands-deploy status
cat ~/infra/hands/state/releases.log                 # every deploy, rollback and failed deploy
ls -t ~/infra/hands/state/logs/                      # build and deploy logs (the newest 40)
journalctl --user -u hands@blue -u hands@green -n 50 # the instances
journalctl --user -u 'hands-build-*' -u 'hands-release-*'   # start, end and resources of each build/deploy
curl -s http://127.0.0.1:8080/api/http/services/hands@docker # Traefik's view (servers, UP/DOWN)
```

Requests are in Traefik's access log (`journalctl --user -u traefik`). The Node server logs its
start, shutdown and errors; `LOG_REQUESTS=1` adds one line per request.

## The server

`server/server.mjs` uses Node's standard library only.

| Path | Cache-Control | Notes |
|---|---|---|
| `/`, `/index.html`, 404 page | `no-cache` | revalidated with the ETag, so a deploy shows at once |
| `/assets/*` (Vite hashed) | `public, max-age=31536000, immutable` | |
| other files (`/thumbs/…`) | `public, max-age=600` | |
| `/healthz` | `no-store` | `{"status":"ok","release":"<commit>","instance":"blue"}`; 503 while draining |

- Only files present in `dist/` at startup are served (an in-memory index; no path is ever joined
  from a URL). GET and HEAD only. Strong ETags, `304` on `If-None-Match`.
- `.wasm` is `application/wasm`. Brotli or gzip from the precompressed files (the two MediaPipe
  `.wasm` go from 13 MB to 2.9 MB); compressed on the fly when they are missing (local runs).
- Graceful shutdown on SIGTERM: `/healthz` 503 at once, requests served for `DRAIN_MS`, then close.
  `keepAliveTimeout` 95 s (longer than Traefik's 90 s idle timeout, which avoids 502s).

### Headers

Every response carries:

- `Content-Security-Policy`: `default-src 'self'`; `script-src 'self' 'wasm-unsafe-eval'` (MediaPipe
  compiles WebAssembly; no JS eval); `style-src 'self'` + the hash of index.html's inline `<style>` +
  `https://fonts.googleapis.com`; `style-src-attr 'unsafe-inline'` (the UI sets a few `style=""`);
  `font-src https://fonts.gstatic.com`; `connect-src 'self' https://storage.googleapis.com` (the hand
  model); `img-src 'self' data: blob:`; `media-src 'self' blob: mediastream:`;
  `object-src 'none'`; `frame-ancestors 'self' https://bye-bye.ca https://*.bye-bye.ca`.
  The hashes are computed from `dist/index.html` at startup, so editing that `<style>` needs no
  server change.
- `Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(), usb=()`
- `Strict-Transport-Security: max-age=31536000` (no `includeSubDomains`: other `*.bye-bye.ca` sites
  decide for themselves), `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin`,
  `Cross-Origin-Resource-Policy: same-origin`.

MediaPipe (tasks-vision 1.1.1) also posts usage logs to `https://odml.pa.googleapis.com/v1/log` when
a tracker closes. The CSP blocks that on purpose (the capture's promise is that nothing leaves the
page but the model download), which shows as a console error in devtools. To allow it instead, set
`Environment=CSP_CONNECT_SRC=https://odml.pa.googleapis.com` in `hands@.container`.

### Environment

`PORT` (8080), `HOST` (127.0.0.1; the image sets 0.0.0.0), `DIST`, `RELEASE`, `INSTANCE`, `DRAIN_MS`
(0; the image sets 5000), `HSTS` (0 turns it off), `CSP_CONNECT_SRC` (extra origins, e.g. a
self-hosted model on another host), `FRAME_ANCESTORS`, `LOG_REQUESTS`.

Self-hosting the hand model: put `hand_landmarker.task` under `public/models/` and set the
`VITE_HAND_MODEL_URL` build argument's default in the `Containerfile` to
`/models/hand_landmarker.task` (same origin, no CSP change).

## Run it locally

```
npm run build && npm run precompress
npm run serve                                   # http://127.0.0.1:8080
npm run smoke:serve                             # headless Chrome: no CSP or console error, capture loads
npm run smoke:serve -- https://hands.bye-bye.ca # same against the live site
npm run test:deploy                             # hands-deploy and the git hooks against a simulated host
```

The image, with Podman (Docker reads `.dockerignore`, not `.containerignore`: copy it first):

```
podman build --format docker --build-arg RELEASE=$(git rev-parse HEAD) -t hands .
podman run --rm -p 8080:8080 --read-only --cap-drop=all hands
```

`npm run check` gates on two wall-clock budgets of `check:control`. The image build runs it with
`CHECK_TIMING=report`, which prints them without gating: the VPS's capped, niced vCPUs are about
three times slower per thread than a recent laptop.

## Files

| Repo | On the VPS (user `debian`) |
|---|---|
| `Containerfile`, `.containerignore`, `server/` | image `localhost/hands:<commit>`, built by each push |
| `deploy/vps/hands-release` | `~/infra/hands/bin/hands-release`; `~/git/hands.git/hooks/{pre,post}-receive` link to it |
| `deploy/vps/hands-deploy` | `~/infra/hands/bin/hands-deploy` |
| `deploy/vps/hands-build.slice` | `~/.config/systemd/user/hands-build.slice` |
| `deploy/vps/hands@.container` | `~/.config/containers/systemd/hands@.container` (+ symlink `hands@<live>.container`) |
| `deploy/vps/hands.env.example` | `~/infra/hands/hands.env` (created once) |
| `deploy/vps/install-hands.sh` | installs all of the above, and git (idempotent) |
| `scripts/deploy.sh` | (your machine) push, status, logs, rollback |
| `deploy/gitlab/` | nothing: archived, not active |

State: `~/infra/hands/state/` holds `releases.log`, the build and deploy locks, and `logs/`.
Build contexts are temporary (`/tmp/hands-build.*`, removed after each build).

A push changes the app, never the deploy machinery: after changing anything under `deploy/vps/`,
copy it again and re-run the installer (next section).

## First-time setup

On the VPS, from this repository on your machine. `deploy/vps` as committed replaces
`~/infra/hands/setup` (`scp -r` would nest a second copy inside an existing directory):

```
git archive HEAD:deploy/vps | ssh debian@vps.bye-bye.ca 'rm -rf ~/infra/hands/setup && mkdir -p ~/infra/hands/setup && tar -x -C ~/infra/hands/setup'
ssh debian@vps.bye-bye.ca infra/hands/setup/install-hands.sh
```

It installs git (apt, for `git-receive-pack`), the two scripts, the build slice, the Quadlet
template and `hands.env`, creates `~/git/hands.git` (bare; `receive.fsckObjects`, forced pushes
allowed, every previous `main` kept in the reflog) and links its hooks. It starts nothing and does
not touch Traefik's configuration: the instances carry their own Traefik labels.

Then, in this repository:

```
git remote add vps ssh://debian@vps.bye-bye.ca/~/git/hands.git
npm run deploy                  # the first push starts hands@blue
```

Pushing needs SSH access as `debian` (today: your key only). Teammates get push access through
GitLab later, not through extra keys on `debian`.

## Operations notes

- **Resources**: a build runs in `hands-build.slice`: at most 2 of the 6 vCPUs, a CPU weight of 20
  (the default is 100), memory reclaimed from 2.5 GB and killed at 3 GB, 512 MB of swap, `Nice=10`.
  `podman build --cgroup-parent` puts the RUN steps' containers in the slice too (without it they
  would escape to `app.slice`). Builds use `--layers=false` (no intermediate images pile up) and
  npm's cache mount. The disk has no I/O scheduler that honours I/O priorities, so a build's disk
  I/O is not throttled. `hands@*` instances are capped at 256 MB and one CPU.
- **Base images**: `node:24-bookworm-slim` (build) and `node:24-alpine` (runtime) are pulled once.
  To pick up Node security releases now and then, on the VPS:
  `infra/hands/bin/hands-release build --force --pull <main sha>` then
  `infra/hands/bin/hands-deploy deploy <main sha>` (a blue/green switch to the rebuilt image). Or
  set `BUILD_PULL=newer` in `~/infra/hands/hands.env` so that every push checks docker.io.
- **Disk**: each deploy prunes release images: the last 5 deployed, `main`, and anything built in
  the last 24 h stay; the colours always keep theirs. Logs: the newest 40.
- **Reboots**: Quadlet starts the instance whose symlink exists (`hands@<live>.container`); after a
  reboot the site returns about 10 s after the instance starts (its first health check).
- **Network**: `hands@*` joins the shared `web` network like the other services. When the planned
  per-service edge networks land, give it its own network shared with Traefik (change `Network=`
  and `traefik.docker.network` in `hands@.container`).
- **History**: `git -C ~/git/hands.git reflog main` lists every `main` the VPS accepted, forced
  pushes included.

## Moving to GitLab CI later

Keep the VPS side as it is and let a GitLab pipeline push to it: the pipeline runs the checks on
every branch and merge request, and on `main` its deploy job does
`git push ssh://debian@vps.bye-bye.ca/~/git/hands.git $CI_COMMIT_SHA:refs/heads/main` with a key
that `authorized_keys` forces to `git-receive-pack git/hands.git`. The VPS still builds, refuses a
failing commit and switches the site. `deploy/gitlab/README.md` has the steps and the pipeline; the
other files there are the earlier registry-based design, archived and not active.
