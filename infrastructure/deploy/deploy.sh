#!/usr/bin/env bash
set -euo pipefail

# One deploy at a time on this VPS. Two stacks pulling images at once collide in containerd
# ("rename ... ingest ... no such file or directory"), so a second deploy waits here, up to 20 minutes, instead of failing.
exec 7>/run/lock/vps-deploy.lock
flock -w 1200 7 || { echo "another deploy held the VPS lock for 20 minutes" >&2; exit 1; }

# Invoked as an SSH forced command (see authorized_keys) — see
# /opt/netviz/deploy.sh for the identical restriction pattern this mirrors.
# The image tag arrives as SSH_ORIGINAL_COMMAND because the forced command
# overrides whatever the client asked to run; the CI key can only ever
# execute this one script, never an arbitrary command, even though the
# `deploy` account itself has passwordless sudo.
TAG="${SSH_ORIGINAL_COMMAND:-}"
if [ -z "$TAG" ]; then
  echo "Usage: ssh -i <deploy key> deploy@host '<image-tag>'" >&2
  exit 1
fi
# Defense in depth: release.yml already validates the tag against
# ^v[0-9]+\.[0-9]+\.[0-9]+... before it ever reaches here, but this script
# is reachable by anything holding the CI key, so it re-checks rather than
# trusting the caller — this value goes straight into a sed expression below.
if ! [[ "$TAG" =~ ^[A-Za-z0-9._-]+$ ]]; then
  echo "Refusing tag '$TAG' — unexpected characters." >&2
  exit 1
fi

cd /opt/nutrilens

# ── Blue-green: `nutrilens` (the api) only — NOT nutrilens-ai, NOT
# nutrilens-db. See docker-compose.prod.yml's comment above the `x-nutrilens`
# anchor for why: nutrilens-ai has no Caddy ingress at all (nothing to avoid
# a traffic gap in) and nutrilens-db is the one Postgres instance holding
# real user data (two instances on one volume corrupt each other, same as
# every other stateful service in this migration). Both stay untouched by
# this script; only the api's own slot gets started/probed/cut over.
#
# The old slot keeps serving 100% of traffic until the new one answers
# /readyz with 200. `active_slot` is the one source of truth for which slot
# Caddy currently points at; written only after a successful cutover below.
ACTIVE_SLOT_FILE=active_slot
if [ ! -f "$ACTIVE_SLOT_FILE" ]; then
  echo "No ${ACTIVE_SLOT_FILE} — the one-time blue/green bootstrap must run by hand before this script can flip anything." >&2
  exit 1
fi
CURRENT=$(cat "$ACTIVE_SLOT_FILE")
case "$CURRENT" in
  blue) TARGET=green ;;
  green) TARGET=blue ;;
  *)
    echo "Corrupt ${ACTIVE_SLOT_FILE}: '${CURRENT}' (expected blue or green)." >&2
    exit 1
    ;;
esac

sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=${TAG}/" .env

# nutrilens-ai and nutrilens-db are NOT named here — only the target api
# slot. `docker compose up -d nutrilens-${TARGET}` still honours
# `depends_on: condition: service_healthy` for both of them, but since
# neither is ever recreated by this script, compose finds them already
# running and healthy and leaves them alone; it does not restart or
# recreate a dependency just because a dependent service was named.
echo "Active slot is ${CURRENT}. Starting nutrilens-${TARGET} on tag ${TAG} alongside it (not replacing it)..."
docker compose -f docker-compose.prod.yml pull "nutrilens-${TARGET}"
docker compose -f docker-compose.prod.yml up -d "nutrilens-${TARGET}"

# ── Wait for /readyz, not the image's own /health: readiness means
# "database reachable" (application/src/routes/health.routes.ts, backed by a
# real `SELECT 1` through DatabaseConnectionPool.isReachable() — a round
# trip, not a driver-internal state flag) — the thing that must gate a
# traffic switch. Neither slot publishes a host port (Caddy is the only
# public process on this VPS), so the probe runs inside the container's own
# network namespace via `docker exec`, using Node 22's global `fetch` — no
# curl/wget dependency to add to a slim image.
#
# A single 200 is not trusted on its own — see /opt/portfolio/deploy.sh's
# own comment for the incident this was measured in: a target container
# with a wrong DB credential answered a mongoose-backed /readyz with 200
# once, on a transient connect/auth-flicker, and cutting traffic over on
# that flicker caused a real ~2-minute outage on woofi-developments.at.
# nutrilens's own /readyz runs an actual query rather than trusting driver
# state, which should not have that specific flicker, but REQUIRED_CONSECUTIVE
# costs nothing to keep here too — the failure mode it guards is "a single
# probe result is not enough evidence", which is not specific to mongoose.
REQUIRED_CONSECUTIVE=3
CID=$(docker compose -f docker-compose.prod.yml ps -q "nutrilens-${TARGET}")
READY=0
CONSECUTIVE=0
for i in $(seq 1 30); do
  if docker exec "$CID" node -e '
    fetch("http://127.0.0.1:8080/readyz")
      .then((r) => process.exit(r.ok ? 0 : 1))
      .catch(() => process.exit(1));
  ' >/dev/null 2>&1; then
    CONSECUTIVE=$((CONSECUTIVE + 1))
    echo "[$i/30] nutrilens-${TARGET} readyz ok (${CONSECUTIVE}/${REQUIRED_CONSECUTIVE} consecutive)"
    if [ "$CONSECUTIVE" -ge "$REQUIRED_CONSECUTIVE" ]; then
      READY=1
      break
    fi
  else
    CONSECUTIVE=0
    echo "[$i/30] nutrilens-${TARGET} not ready yet"
  fi
  sleep 4
done

if [ "$READY" -ne 1 ]; then
  echo "nutrilens-${TARGET} never answered /readyz on tag ${TAG} within 2 minutes — nutrilens-${CURRENT} stays live and keeps 100% of traffic. Cleaning up nutrilens-${TARGET}:" >&2
  docker compose -f docker-compose.prod.yml logs --tail 50 "nutrilens-${TARGET}" >&2
  docker compose -f docker-compose.prod.yml stop "nutrilens-${TARGET}"
  docker compose -f docker-compose.prod.yml rm -f "nutrilens-${TARGET}"
  echo "nutrilens-${TARGET} removed. nutrilens-${CURRENT} was never touched. Deploy failed." >&2
  exit 1
fi

echo "nutrilens-${TARGET} is ready on tag ${TAG}. Flipping Caddy's upstream from nutrilens-${CURRENT} to nutrilens-${TARGET}..."
CADDYFILE=/opt/portfolio/Caddyfile
if ! grep -qE "reverse_proxy nutrilens-(blue|green):8080" "$CADDYFILE"; then
  echo "Caddyfile has no nutrilens-blue/green upstream line to flip — aborting before touching anything." >&2
  docker compose -f docker-compose.prod.yml stop "nutrilens-${TARGET}"
  docker compose -f docker-compose.prod.yml rm -f "nutrilens-${TARGET}"
  exit 1
fi
# `>` (truncate-write into the existing inode), never `sed -i` (temp file +
# rename, i.e. a NEW inode): the Caddyfile is bind-mounted into the caddy
# container as a single file, and Linux binds that mount to the inode
# present at mount time, not the path. `sed -i` orphans the running
# container's view of this file onto the old, now-unlinked inode forever —
# see /opt/caddy-reload.sh's own comment for the full incident this was
# first discovered in.
NEW_CADDYFILE=$(sed -E -e "s/reverse_proxy nutrilens-(blue|green):8080/reverse_proxy nutrilens-${TARGET}:8080/" -e "s/^( +name )nutrilens-(blue|green)\$/\\1nutrilens-${TARGET}/" "$CADDYFILE")
printf '%s\n' "$NEW_CADDYFILE" > "$CADDYFILE"

if ! /opt/caddy-reload.sh; then
  echo "Caddy rejected the new config — reverting the upstream line, nutrilens-${CURRENT} stays live." >&2
  REVERTED_CADDYFILE=$(sed -E -e "s/reverse_proxy nutrilens-(blue|green):8080/reverse_proxy nutrilens-${CURRENT}:8080/" -e "s/^( +name )nutrilens-(blue|green)\$/\\1nutrilens-${CURRENT}/" "$CADDYFILE")
  printf '%s\n' "$REVERTED_CADDYFILE" > "$CADDYFILE"
  docker compose -f docker-compose.prod.yml stop "nutrilens-${TARGET}"
  docker compose -f docker-compose.prod.yml rm -f "nutrilens-${TARGET}"
  exit 1
fi

echo "$TARGET" > "$ACTIVE_SLOT_FILE"
echo "Cutover done, nutrilens-${TARGET} now serves all traffic. Removing old slot nutrilens-${CURRENT}..."
docker compose -f docker-compose.prod.yml stop "nutrilens-${CURRENT}"
docker compose -f docker-compose.prod.yml rm -f "nutrilens-${CURRENT}"

echo "Deploy of tag ${TAG} complete. Active slot: ${TARGET}."
