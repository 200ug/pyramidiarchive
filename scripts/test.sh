#!/usr/bin/env bash

[[ ! -f .gitignore ]] && echo "[!] run from the project root" && exit 1

python3 -m http.server "${1:-8000}" --bind 127.0.0.1
