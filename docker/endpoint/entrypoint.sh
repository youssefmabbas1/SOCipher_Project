#!/bin/sh
set -eu
case "$ENDPOINT_ID" in
  endpoint-01) ip route replace 10.10.20.0/24 via 10.10.10.254 ;;
  endpoint-02) ip route replace 10.10.10.0/24 via 10.10.20.254 ;;
  *) echo "Invalid endpoint ID" >&2; exit 1 ;;
esac
exec setpriv --reuid=node --regid=node --clear-groups --bounding-set=-all --inh-caps=-all --ambient-caps=-all --no-new-privs "$@"
