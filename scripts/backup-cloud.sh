#!/usr/bin/env bash
set -euo pipefail
project=tn-spa-bmt-667
bucket=gs://tn-spa-bmt-667-spaflow-backups
secret=SPAFLOW_BACKUP_KEY
# Use the explicitly configured deployment identity to mint the Cloud Run ID token.
: "${GOOGLE_APPLICATION_CREDENTIALS:?Missing deployment credentials}"
gcloud auth activate-service-account --key-file="$GOOGLE_APPLICATION_CREDENTIALS" --project="$project" --quiet >/dev/null
# Fail closed if the existing bucket or key cannot be verified.
number="$(gcloud projects describe "$project" --format='value(projectNumber)')"
bucket_info="$(gcloud storage buckets describe "$bucket" --project="$project" --raw --format=json)"
actual="$(jq -er '.projectNumber' <<<"$bucket_info")"
[[ -n "$number" && "$actual" == "$number" ]] || { echo 'Backup bucket ownership could not be verified'; exit 1; }
jq -e '.iamConfiguration.uniformBucketLevelAccess.enabled == true and .iamConfiguration.publicAccessPrevention == "enforced"' <<<"$bucket_info" >/dev/null || {
  echo 'Backup bucket must enforce public access prevention and uniform access'; exit 1;
}
key="$(gcloud secrets versions access latest --secret="$secret" --project="$project")"
echo "::add-mask::$key"
export SPAFLOW_BACKUP_KEY="$key"
dir="$(mktemp -d "${RUNNER_TEMP:-/tmp}/spaflow-backup.XXXXXXXX")"
file="$dir/archive.enc"
trap 'rm -rf "$dir"; unset SPAFLOW_BACKUP_KEY SPAFLOW_BACKUP_ID_TOKEN key' EXIT
url="$(gcloud functions describe spaflowBackup --gen2 --region=asia-southeast1 --project="$project" --format='value(serviceConfig.uri)')"
[[ -n "$url" ]] || { echo 'Private backup function is unavailable'; exit 1; }
anonymous_status="$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' "$url")"
[[ "$anonymous_status" == 401 || "$anonymous_status" == 403 ]] || {
  echo 'Backup service must reject anonymous invocation at the platform boundary'; exit 1;
}
SPAFLOW_BACKUP_ID_TOKEN="$(gcloud auth print-identity-token --audiences="$url")"
echo "::add-mask::$SPAFLOW_BACKUP_ID_TOKEN"
export SPAFLOW_BACKUP_ID_TOKEN
node scripts/fetch-backup.mjs "$url" "$file"
unset SPAFLOW_BACKUP_ID_TOKEN
object="$bucket/spaflow/$(date -u +%Y%m%dT%H%M%SZ)-${GITHUB_RUN_ID:-manual}-${GITHUB_RUN_ATTEMPT:-1}.enc"
gcloud storage cp "$file" "$object" --if-generation-match=0 --project="$project" >/dev/null
gcloud storage cp "$object" "$dir/readback.enc" --project="$project" >/dev/null
node scripts/backup.mjs verify "$project" "$dir/readback.enc"
echo 'Encrypted SpaFlow backup stored and verified in the dedicated bucket.'
