#!/usr/bin/env bash
set -euo pipefail
project=tn-spa-bmt-667
bucket=gs://tn-spa-bmt-667-spaflow-backups
secret=SPAFLOW_BACKUP_KEY
# Provision only a dedicated SpaFlow bucket. Existing buckets are never reconfigured.
if ! gcloud storage buckets describe "$bucket" --project="$project" >/dev/null 2>&1; then
  gcloud storage buckets create "$bucket" --project="$project" --location=asia-southeast1 \
    --uniform-bucket-level-access --public-access-prevention >/dev/null
fi
number="$(gcloud projects describe "$project" --format='value(projectNumber)')"
bucket_info="$(gcloud storage buckets describe "$bucket" --project="$project" --raw --format=json)"
actual="$(jq -er '.projectNumber' <<<"$bucket_info")"
[[ -n "$number" && "$actual" == "$number" ]] || { echo 'Backup bucket ownership could not be verified'; exit 1; }
if ! gcloud secrets describe "$secret" --project="$project" >/dev/null 2>&1; then
  openssl rand -base64 32 | tr -d '\n' | gcloud secrets create "$secret" --project="$project" --replication-policy=automatic --data-file=- >/dev/null
fi
jq -e '.iamConfiguration.uniformBucketLevelAccess.enabled == true and .iamConfiguration.publicAccessPrevention == "enforced"' <<<"$bucket_info" >/dev/null || {
  echo 'Backup bucket must enforce public access prevention and uniform access'; exit 1;
}
key="$(gcloud secrets versions access latest --secret="$secret" --project="$project")"
echo "::add-mask::$key"
export SPAFLOW_BACKUP_KEY="$key"
dir="$(mktemp -d "${RUNNER_TEMP:-/tmp}/spaflow-backup.XXXXXXXX")"
file="$dir/archive.enc"
trap 'rm -rf "$dir"; unset SPAFLOW_BACKUP_KEY key' EXIT
node scripts/backup.mjs export "$project" "$file"
object="$bucket/spaflow/$(date -u +%Y%m%dT%H%M%SZ)-${GITHUB_RUN_ID:-manual}-${GITHUB_RUN_ATTEMPT:-1}.enc"
gcloud storage cp "$file" "$object" --if-generation-match=0 --project="$project" >/dev/null
gcloud storage cp "$object" "$dir/readback.enc" --project="$project" >/dev/null
node scripts/backup.mjs verify "$project" "$dir/readback.enc"
echo 'Encrypted SpaFlow backup stored in the dedicated bucket.'
