#!/bin/zsh -l
# Starts Prompt Loop and opens it in the default browser. Close this window to stop it.
cd "$(dirname "$0")"
PORT="${PORT:-4317}"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install it from https://nodejs.org and run this file again."
  read -k1 "?Press any key to close."
  exit 1
fi
( sleep 1; open "http://127.0.0.1:$PORT" ) &
exec node server.mjs
