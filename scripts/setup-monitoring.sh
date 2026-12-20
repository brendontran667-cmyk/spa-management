#!/usr/bin/env bash
set -euo pipefail
project=tn-spa-bmt-667
name='SpaFlow operational errors'
# Never replace an existing policy or its notification channels.
policies="$(gcloud monitoring policies list --project="$project" --format=json)"
if jq -e --arg name "$name" 'any(.[]; .displayName == $name)' <<<"$policies" >/dev/null; then
  echo 'SpaFlow alert policy already exists.'
  exit 0
fi
file="$(mktemp)"
trap 'rm -f "$file"' EXIT
filter='resource.type="cloud_run_revision" AND (jsonPayload.event="family_sync_failed" OR (jsonPayload.event="spaflow_request" AND jsonPayload.status>=500) OR (resource.labels.service_name="indexcustomers" AND severity>=ERROR))'
jq -n --arg name "$name" --arg filter "$filter" --arg channels "${SPAFLOW_NOTIFICATION_CHANNELS:-}" '{
 displayName:$name, combiner:"OR",
 documentation:{content:"Kiểm tra nhật ký SpaFlow và trạng thái đồng bộ Family Box.",mimeType:"text/markdown"},
 conditions:[{displayName:"SpaFlow API, đồng bộ hoặc lập chỉ mục lỗi",conditionMatchedLog:{filter:$filter}}],
 alertStrategy:{notificationRateLimit:{period:"300s"},autoClose:"604800s"},
 notificationChannels:($channels|split(",")|map(select(length>0)))
}' > "$file"
gcloud monitoring policies create --project="$project" --policy-from-file="$file" --quiet >/dev/null
echo 'SpaFlow alert policy created.'
if [[ -z "${SPAFLOW_NOTIFICATION_CHANNELS:-}" ]]; then
  echo '::warning::Chưa cấu hình kênh nhận cảnh báo. Chính sách chỉ tạo sự cố trong Cloud Monitoring.'
fi
