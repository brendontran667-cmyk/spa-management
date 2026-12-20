#!/usr/bin/env bash
set -euo pipefail
node scripts/emulator-bridge.mjs &
bridge=$!
trap 'kill "$bridge" 2>/dev/null || true' EXIT
for attempt in $(seq 1 30); do
  if curl -s http://127.0.0.1:15001/api/version >/dev/null; then break; fi
  sleep 1
done
if [[ "${SPAFLOW_UI_ONLY:-0}" != 1 ]]; then node scripts/emulator-smoke.cjs; fi

if [[ "${SPAFLOW_LOAD_TEST:-0}" == 1 ]]; then node scripts/load-emulator.cjs; fi

if [[ "${SPAFLOW_UI_TEST:-0}" == 1 ]]; then node scripts/ui-smoke.cjs; fi
