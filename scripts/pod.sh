#!/usr/bin/env bash

[[ ! -f .gitignore ]] && echo "[!] run from the project root" && exit 1

mkdir -p data

COMPOSE="${COMPOSE:-podman compose}"

$COMPOSE down || true
$COMPOSE up -d --build

