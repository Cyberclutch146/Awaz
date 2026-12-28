#!/bin/sh
# Starts everything in deploy/ on this machine with made-up settings, tries it from outside, and takes it away again.
# Needs Docker. It rings nobody: the phone company is off. Run from the repo root: sh deploy/try.sh
set -eu
cd "$(dirname "$0")"
export API_HOST=api.localhost WEB_HOST=awaz.localhost WEB_BUILD=production AWAZ_RELAY=off
AWAZ_DATA_KEY=$(head -c 32 /dev/urandom | base64 | tr '+/' '-_')
export AWAZ_DATA_KEY
compose() { docker compose --env-file /dev/null -p awaz-try "$@"; }
trap 'code=$?; [ $code = 0 ] || compose logs --tail 40; compose down --volumes >/dev/null 2>&1; exit $code' EXIT
compose up --build --wait --wait-timeout 180

# For names under localhost Caddy makes its own certificate, which nobody else trusts. That is all -k is for here.
ask() { curl -sk --resolve "$API_HOST:443:127.0.0.1" --resolve "$WEB_HOST:443:127.0.0.1" "$@"; }
code() { ask -o /dev/null -w '%{http_code}' "$@"; }
want() { [ "$2" = "$3" ] && echo "ok: $1" || { echo "WRONG: $1: got $2, wanted $3"; exit 1; }; }
has() { ask -D - -o /dev/null "$2" | grep -qi "$3" && echo "ok: $1" || { echo "WRONG: $1"; exit 1; }; }

i=0; until [ "$(code "https://$API_HOST/readyz")" = 200 ] || [ $i = 30 ]; do i=$((i + 1)); sleep 1; done
want "the server is ready" "$(code "https://$API_HOST/readyz")" 200
want "the page opens" "$(code "https://$WEB_HOST/i/AAAAAAAAAAAAAAAAAAAAAA")" 200
want "the console opens" "$(code "https://$WEB_HOST/dispatch")" 200
want "the figures stay inside" "$(code "https://$API_HOST/metrics")" 404
has "the page may talk to this server only" "https://$WEB_HOST/dispatch" "connect-src 'self' https://$API_HOST;"
has "https is remembered" "https://$WEB_HOST/dispatch" strict-transport-security

id=$(head -c 16 /dev/urandom | base64 | tr '+/' '-_' | tr -d '=')
body="{\"id\":\"$id\",\"key\":\"$id$id\",\"test\":true,\"report\":$(cat ../services/api/tests/report.json)}"
send() { code -H 'content-type: application/json' -H "authorization: Bearer $1" -d "$body" "https://$API_HOST/v1/incidents"; }
want "a report without a code is refused" "$(send none)" 403
made=$(compose exec -T api python -m awaz_api.admin add-code try)
want "a report with one is taken" "$(send "$made")" 201
want "whoever has the link can read it" "$(code "https://$API_HOST/v1/incidents/$id")" 200
want "the console is shut while there is no dispatcher" "$(code -H 'authorization: Bearer x' "https://$API_HOST/v1/dispatch")" 404
compose restart api >/dev/null 2>&1
i=0; until [ "$(code "https://$API_HOST/readyz")" = 200 ] || [ $i = 30 ]; do i=$((i + 1)); sleep 1; done
want "the report is still there after a restart" "$(code "https://$API_HOST/v1/incidents/$id")" 200
