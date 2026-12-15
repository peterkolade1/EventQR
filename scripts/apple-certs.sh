#!/usr/bin/env bash
# Turns the Apple files into the env vars the app expects.
#
#   scripts/apple-certs.sh pass.p12 AppleWWDRCAG4.cer
#
# pass.p12      Pass Type ID certificate exported from Keychain Access (certificate + private key)
# WWDR cert     Apple Worldwide Developer Relations G4 (.cer or .pem) from apple.com/certificateauthority
#
# Writes apple-wallet.env (git-ignored). Paste its lines into Render > Environment, then delete the file.
set -euo pipefail

P12="${1:?usage: apple-certs.sh pass.p12 wwdr.cer}"
WWDR="${2:?usage: apple-certs.sh pass.p12 wwdr.cer}"
OUT="apple-wallet.env"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

read -r -s -p "Password for $P12 (blank if none): " PW; echo

# Keychain exports use legacy encryption that OpenSSL 3 rejects without -legacy.
p12() { openssl pkcs12 -in "$P12" -passin "pass:$PW" "$@" 2>/dev/null || openssl pkcs12 -legacy -in "$P12" -passin "pass:$PW" "$@"; }
p12 -clcerts -nokeys -out "$TMP/cert.raw"
p12 -nocerts -nodes -out "$TMP/key.raw"
# Re-emit as bare PEM (the raw output has "Bag Attributes" text in front of each block).
openssl x509 -in "$TMP/cert.raw" -out "$TMP/cert.pem"
openssl pkey -in "$TMP/key.raw" -out "$TMP/key.pem"

if openssl x509 -inform der -in "$WWDR" -out "$TMP/wwdr.pem" 2>/dev/null; then :; else cp "$WWDR" "$TMP/wwdr.pem"; fi

# Pass Type ID is in the certificate subject (UID=pass.xxx) and Team ID in OU.
SUBJ="$(openssl x509 -in "$TMP/cert.pem" -noout -subject -nameopt RFC2253)"
PASS_TYPE="$(sed -n 's/.*UID=\([^,]*\).*/\1/p' <<<"$SUBJ")"
TEAM="$(sed -n 's/.*OU=\([^,]*\).*/\1/p' <<<"$SUBJ")"

b64() { base64 < "$1" | tr -d '\n'; }
umask 077
{
  echo "APPLE_PASS_TYPE_ID=$PASS_TYPE"
  echo "APPLE_TEAM_ID=$TEAM"
  echo "APPLE_PASS_CERT=$(b64 "$TMP/cert.pem")"
  echo "APPLE_PASS_KEY=$(b64 "$TMP/key.pem")"
  echo "APPLE_WWDR_CERT=$(b64 "$TMP/wwdr.pem")"
} > "$OUT"

echo "Wrote $OUT"
echo "  Pass Type ID: ${PASS_TYPE:-<not found, set APPLE_PASS_TYPE_ID by hand>}"
echo "  Team ID:      ${TEAM:-<not found, set APPLE_TEAM_ID by hand>}"
echo "The private key inside is unencrypted: paste it into Render, then delete $OUT."
