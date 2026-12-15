#!/usr/bin/env bash
# Smoke test a running deployment (local or Render). Read-only: it never scans or changes data.
#
#   scripts/smoke.sh https://your-app.onrender.com [TICKET_TOKEN]
#
# With a ticket token it also checks the ticket page, PDF and wallet routes.
set -u

BASE="${1:?usage: smoke.sh BASE_URL [TICKET_TOKEN]}"
BASE="${BASE%/}"
TOKEN="${2:-}"
FAIL=0

check() { # name, expected-status-regex, curl args...
  local name="$1" want="$2"; shift 2
  local code; code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$@" || true)"
  if [[ "$code" =~ ^($want)$ ]]; then printf '  ok    %-34s %s\n' "$name" "$code"
  else printf '  FAIL  %-34s got %s, wanted %s\n' "$name" "$code" "$want"; FAIL=1; fi
}
contains() { # name, url, needle
  if curl -s --max-time 20 "$2" | grep -q "$3"; then printf '  ok    %s\n' "$1"
  else printf '  FAIL  %s (missing "%s")\n' "$1" "$3"; FAIL=1; fi
}

echo "Smoke testing $BASE"

echo "Deployment"
HEALTH="$(curl -s --max-time 20 "$BASE/api/health" || true)"
echo "  /api/health: $HEALTH"
for k in db migrated clerk adminEmails; do
  if grep -q "\"$k\":true" <<<"$HEALTH"; then printf '  ok    %s\n' "$k"; else printf '  FAIL  %s\n' "$k"; FAIL=1; fi
done
grep -q '"appUrlHttps":true' <<<"$HEALTH" || echo "  warn  NEXT_PUBLIC_APP_URL is not https (QR links and wallet passes need it)"

echo "Public pages and assets"
check "home"                    200 "$BASE/"
check "sign-in"                 200 "$BASE/sign-in"
check "manifest"                200 "$BASE/manifest.webmanifest"
check "service worker"          200 "$BASE/sw.js"
check "icon 192"                200 "$BASE/icon-192.png"
check "icon 512"                200 "$BASE/icon-512.png"
check "maskable icon"           200 "$BASE/icon-maskable-512.png"
check "apple touch icon"        200 "$BASE/apple-icon.png"
check "unknown ticket -> 404"   404 "$BASE/t/AAAAAAAAAAAAAAAAAAAAAA"

echo "Staff routes must not be public"
check "scan API rejects anon"   '401|403|404' -X POST -H 'Content-Type: application/json' -d '{"code":"x"}' "$BASE/api/scan"
# Signed-out visitors get a redirect to sign-in (or the Clerk handshake), never a 5xx and never the page.
check "/admin not a 5xx"        '200|30[1-8]|401|403|404' "$BASE/admin"
check "/validate not a 5xx"     '200|30[1-8]|401|403|404' "$BASE/validate"
if curl -s --max-time 20 "$BASE/admin" | grep -q "Recent scans"; then echo "  FAIL  /admin leaked admin content to an anonymous visitor"; FAIL=1; else echo "  ok    /admin shows no admin content when signed out"; fi

if [[ -n "$TOKEN" ]]; then
  echo "Ticket $TOKEN"
  check "ticket page"           200 "$BASE/t/$TOKEN"
  contains "ticket shows QR"    "$BASE/t/$TOKEN" "Ticket QR code"
  check "ticket PDF"            200 "$BASE/t/$TOKEN/pdf"
  # Wallet routes: 200/302 when configured, 501 when not. Anything else is a bug.
  check "apple wallet route"    '200|501' "$BASE/t/$TOKEN/wallet/apple"
  check "google wallet route"   '302|501' "$BASE/t/$TOKEN/wallet/google"
fi

echo
if [[ $FAIL -eq 0 ]]; then echo "PASS"; else echo "FAILED"; exit 1; fi
