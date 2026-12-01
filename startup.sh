#!/bin/sh
# Restart contract: bring the Emigo dev server back up (idempotent, non-blocking).
cd "$(dirname "$0")" || exit 1
if curl -sf -o /dev/null --max-time 1 http://127.0.0.1:8080/api/v1/health; then
  exit 0
fi
nohup npm run dev > /tmp/emigo-dev.log 2>&1 &
exit 0
