#!/bin/bash
cd "$(dirname "$0")"
echo "Starting Top Racing on http://127.0.0.1:8787 ..."
(sleep 1 && open "http://127.0.0.1:8787") &
node local.js
