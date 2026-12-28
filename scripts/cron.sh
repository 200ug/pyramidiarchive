#!/usr/bin/env bash

(crontab -l 2>/dev/null || true; echo "15 6 * * * cd /app && /app/archiver 2>&1") | crontab -

