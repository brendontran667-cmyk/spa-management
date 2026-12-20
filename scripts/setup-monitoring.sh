#!/usr/bin/env bash
set -euo pipefail
project=tn-spa-bmt-667
name='SpaFlow operational errors'
# Never replace an existing policy or its notification channels.
policies="$(gcloud monitoring policies list --project="$project" --format=json)"
exists="$(node -e 'const p=JSON.parse(require("node:fs").readFileSync(0,"utf8")); process.stdout.write(String(p.some(x=>x.displayName===process.argv[1])))' "$name" <<<"$policies")"
if [[ "$exists" == true ]]; then
  echo 'SpaFlow alert policy already exists.'
  exit 0
fi
file="$(mktemp)"
trap 'rm -f "$file"' EXIT
node > "$file" <<'NODE'
const filter = 'resource.type="cloud_run_revision" AND (jsonPayload.event="family_sync_failed" OR jsonPayload.event="spaflow_backup_failed" OR jsonPayload.event="spaflow_backup_too_large" OR (jsonPayload.event="spaflow_request" AND jsonPayload.status>=500) OR (resource.labels.service_name="indexcustomers" AND severity>=ERROR))';
const channels = (process.env.SPAFLOW_NOTIFICATION_CHANNELS || '').split(',').filter(Boolean);
process.stdout.write(JSON.stringify({
  displayName:'SpaFlow operational errors', combiner:'OR',
  documentation:{content:'Kiểm tra nhật ký SpaFlow và trạng thái đồng bộ Family Box.',mimeType:'text/markdown'},
  conditions:[{displayName:'SpaFlow API, sao lưu, đồng bộ hoặc lập chỉ mục lỗi',conditionMatchedLog:{filter}}],
  alertStrategy:{notificationRateLimit:{period:'300s'},autoClose:'604800s'},
  notificationChannels:channels
}));
NODE
gcloud monitoring policies create --project="$project" --policy-from-file="$file" --quiet >/dev/null
echo 'SpaFlow alert policy created.'
if [[ -z "${SPAFLOW_NOTIFICATION_CHANNELS:-}" ]]; then
  echo 'Chưa có kênh thông báo ngoài Cloud Monitoring.'
fi
