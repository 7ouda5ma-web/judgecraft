#!/bin/sh
# A Railway volume mounts at /data owned by root, while the app runs as node.
# Take ownership of the data directory here, then drop privileges for the server.
set -e
DATA_DIR="${JUDGECRAFT_DATA_DIR:-/data}"
mkdir -p "$DATA_DIR"
chown -R node:node "$DATA_DIR" 2>/dev/null || true
exec gosu node npx next start -p 3000 -H 0.0.0.0
