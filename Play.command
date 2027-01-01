#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ ! -d node_modules/ws || ! -d node_modules/three ]]; then
  npm install
fi
echo "Opening Kumori Racing at http://127.0.0.1:8787 ..."
(sleep 1 && open "http://127.0.0.1:8787") &
node local.js
