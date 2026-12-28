#!/usr/bin/env bash

[[ ! -f .gitignore ]] && echo "[!] run from the project root" && exit 1

mkdir -p data

COMPOSE="${COMPOSE:-podman compose}"

$COMPOSE down || true
pkill aardvark-dns || true
$COMPOSE up -d --build || exit 1

for i in $(seq 1 30); do
    if podman exec caddy wget -qO- http://frontend:80 >/dev/null 2>&1; then
        echo "[+] caddy -> frontend ok"
        exit 0
    fi
    sleep 1
done

echo "[!] caddy cannot reach frontend" >&2
exit 1

