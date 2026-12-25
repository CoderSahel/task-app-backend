#!/bin/sh
# With DATABASE_URL set, just start the API. Without it, start a throwaway
# PostgreSQL inside the container first. Its data is lost on restart.
set -e
if [ -z "$DATABASE_URL" ]; then
  bin=$(ls -d /usr/lib/postgresql/*/bin)
  data=/tmp/pg/data
  mkdir -p /tmp/pg
  rm -rf "$data"
  "$bin/initdb" -D "$data" -U postgres --auth=trust --no-locale -E UTF8 >/dev/null
  # Local socket only: nothing outside the container can reach it.
  "$bin/pg_ctl" -D "$data" -w -l /tmp/pg/log \
    -o "-c listen_addresses='' -k /tmp/pg -c shared_buffers=32MB -c max_connections=20" start >/dev/null
  export DATABASE_URL="postgresql://postgres@/postgres?host=/tmp/pg"
fi
exec node dist/index.js
