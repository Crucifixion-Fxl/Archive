#!/bin/bash
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if curl -fsS http://127.0.0.1:43871/studio/ >/dev/null; then
  open http://127.0.0.1:43871/studio/
else
  python3 scripts/studio.py
fi
