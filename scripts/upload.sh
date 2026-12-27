#!/usr/bin/env bash

[[ ! -f .gitignore ]] && echo "[!] run from the project root" && exit 1

if [ -z "$1" ]; then
    echo "[?] usage: $0 user@host:/remote/path"
    exit 1
fi

rsync -avz --delete \
    --exclude .git \
    --exclude .morgul \
    --exclude bin \
    --exclude data \
    ./ "$1"
