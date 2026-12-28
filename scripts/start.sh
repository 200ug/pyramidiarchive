#!/usr/bin/env bash

# immediately fetches today's item, if SEED=1 is set (false by default)

cd /app || exit 1

DATA_DIR="/app/data"
SEED="${PYRAMIDIARCHIVE_SEED:-0}"

if [[ "$SEED" == "1" || "$SEED" == "true" ]] && [[ -z "$(ls -A "$DATA_DIR" 2>/dev/null)" ]]; then
    /app/archiver || echo "[!] seed fetch failed"
fi

exec crond -f -l 0
