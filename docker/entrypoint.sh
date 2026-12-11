#!/bin/sh
set -e

CLOUD_ENV_VAL="${CLOUD_ENV:-PRIVATE}"
HYPERVISOR_VAL="${HYPERVISOR:-docker-local}"
SERVER_NAME_VAL="${SERVER_NAME:-$(hostname)}"
DEPLOYED_AT_VAL="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

cat <<EOF > /usr/share/nginx/html/env-config.js
window.__ENV__ = {
  CLOUD_ENV: "${CLOUD_ENV_VAL}",
  HYPERVISOR: "${HYPERVISOR_VAL}",
  SERVER_NAME: "${SERVER_NAME_VAL}",
  DEPLOYED_AT: "${DEPLOYED_AT_VAL}"
};
EOF

exec "$@"
