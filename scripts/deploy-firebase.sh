#!/usr/bin/env bash
set -euo pipefail
project=tn-spa-bmt-667
envfile=functions/.env.tn-spa-bmt-667
trap 'rm -f "$envfile"' EXIT
probe="$(openssl rand -hex 32)"
echo "::add-mask::$probe"
printf 'SPAFLOW_NETWORK_PROBE=%s\nSPAFLOW_DIRECT_IP_VERIFIED=false\n' "$probe" > "$envfile"
npx --yes firebase-tools@14 deploy --project "$project" --only functions:spaflow:spaflowApi --non-interactive
export SPAFLOW_PROBE_KEY="$probe"
verified=false
if node functions/probe-network.js; then verified=true; fi
unset SPAFLOW_PROBE_KEY probe
printf 'SPAFLOW_NETWORK_PROBE=\nSPAFLOW_DIRECT_IP_VERIFIED=%s\n' "$verified" > "$envfile"
npm run build:release
npx --yes firebase-tools@14 deploy --project "$project" --only functions:spaflow,hosting --non-interactive
