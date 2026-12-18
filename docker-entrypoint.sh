#!/bin/sh
# A Railway volume mounts at /data owned by root, while the app runs as node.
# Take ownership of the data directory here, then drop privileges for the server.
set -e
DATA_DIR="${JUDGECRAFT_DATA_DIR:-/data}"
mkdir -p "$DATA_DIR"
chown -R node:node "$DATA_DIR" 2>/dev/null || true
# The app (node) reads the database; the code it judges runs as nobody and must
# not. Owner-only permissions on the directory and the SQLite files keep the two
# apart, and they are re-applied on every boot so a fresh volume starts closed.
chmod 700 "$DATA_DIR" 2>/dev/null || true
for f in "$DATA_DIR"/*.db "$DATA_DIR"/*.db-wal "$DATA_DIR"/*.db-shm; do
  [ -e "$f" ] && chmod 600 "$f" 2>/dev/null || true
done
exec gosu node npx next start -p 3000 -H 0.0.0.0
