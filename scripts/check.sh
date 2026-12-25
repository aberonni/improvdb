#!/bin/bash
# The fast checks a change must pass before it's done: typecheck, lint, unit
# tests, migrations and integration tests. Starts its own throwaway Postgres,
# so it never touches the database in .env, and needs no Docker. Run by the
# Stop hook in cloud sessions and by CI. E2E and Lighthouse are slower and run
# in CI only (npm run test:e2e locally).
set -uo pipefail
cd "$(dirname "$0")/.."

# Install when node_modules didn't come from this exact lockfile (same marker
# as scripts/prepare-app.sh)
lock_hash=$( (sha256sum package-lock.json 2>/dev/null || shasum -a 256 package-lock.json) | cut -d" " -f1)
if [ "$(cat node_modules/.lock-hash 2>/dev/null)" != "$lock_hash" ]; then
  npm ci --no-audit --no-fund || exit 1
  echo "$lock_hash" > node_modules/.lock-hash
fi

# Postgres binaries: on PATH (macOS Homebrew), or Debian/Ubuntu's versioned dir
pg_bin=$(dirname "$(command -v initdb 2>/dev/null)" 2>/dev/null)
if [ -z "$pg_bin" ] || [ "$pg_bin" = "." ]; then
  pg_bin=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -n 1)
fi
if [ ! -x "$pg_bin/initdb" ]; then
  echo "Postgres isn't installed: on Ubuntu, apt-get install -y postgresql" >&2
  exit 1
fi

# initdb refuses to run as root, so cloud sessions and containers run it as
# the postgres user that the Ubuntu package creates. LC_ALL=C: Postgres won't
# start with the unset or unknown locale macOS shells often have.
as_pg() {
  if [ "$(id -u)" = 0 ]; then runuser -u postgres -- env LC_ALL=C "$@"; else env LC_ALL=C "$@"; fi
}

pg_dir=$(mktemp -d)
[ "$(id -u)" = 0 ] && chown postgres "$pg_dir"
port=$(node -e 'const s=require("net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
cleanup() {
  as_pg "$pg_bin/pg_ctl" -D "$pg_dir/data" -m immediate stop >/dev/null 2>&1
  rm -rf "$pg_dir" "${logs:-}"
}
trap cleanup EXIT
as_pg "$pg_bin/initdb" -D "$pg_dir/data" -U postgres --auth=trust -E UTF8 --no-locale >/dev/null || exit 1
as_pg "$pg_bin/pg_ctl" -D "$pg_dir/data" -l "$pg_dir/log" -w \
  -o "-p $port -k $pg_dir -c listen_addresses=127.0.0.1 -c fsync=off" start >/dev/null \
  || { cat "$pg_dir/log" >&2; exit 1; }
"$pg_bin/psql" -q -h 127.0.0.1 -p "$port" -U postgres -c "create database shadow" || exit 1

# Every variable the app reads, with fake values, so nothing comes from .env
export DATABASE_URL="postgresql://postgres@127.0.0.1:$port/postgres"
export NEXTAUTH_SECRET=check NEXTAUTH_URL=http://127.0.0.1:3000
export GOOGLE_CLIENT_ID=check GOOGLE_CLIENT_SECRET=check
export EMAIL_SERVER_HOST=127.0.0.1 EMAIL_SERVER_PORT=1025 EMAIL_SERVER_USER=check
export EMAIL_SERVER_PASSWORD=check EMAIL_FROM="ImprovDB <noreply@improvdb.test>"
unset DATABASE_URL_POOLED SHADOW_DATABASE_URL SENTRY_DSN UPSTASH_REDIS_REST_URL UPSTASH_REDIS_REST_TOKEN

failed=()
logs=$(mktemp -d)
step() {
  local name=$1; shift
  echo "== $name"
  if "$@" 2>&1 | tee "$logs/$name"; then echo "ok: $name"; else echo "FAILED: $name"; failed+=("$name"); fi
}
# Diffs against a shadow database: Prisma 7 refuses one equal to DATABASE_URL,
# which this diff doesn't need
no_pending_migrations() {
  local shadow="${DATABASE_URL%/postgres}/shadow"
  DATABASE_URL="" SHADOW_DATABASE_URL="$shadow" npx prisma migrate diff \
    --from-migrations ./prisma/schema/migrations --to-schema ./prisma/schema --exit-code
}

step "prisma generate" npx prisma generate
step "typecheck" npm run typecheck
step "lint" npm run lint
step "playwright version" ./scripts/check-playwright-version.sh
step "unit tests" npm test
step "no pending migrations" no_pending_migrations
step "migrations apply" npx prisma migrate deploy
step "integration tests" npm run test:integration

if [ ${#failed[@]} -gt 0 ]; then
  # Repeat what failed last: the Stop hook shows Claude only the end of the output
  for name in "${failed[@]}"; do
    echo "== $name failed:"
    tail -n 25 "$logs/$name" | tail -c 2500
  done
  echo "check.sh failed: ${failed[*]}"
  exit 1
fi
echo "check.sh passed"
