# shellcheck shell=sh
# Makes a throw-away certificate so that n8n accepts the stand-in as "Google".
# n8n trusts it only inside this demo. It is deleted with the demo's volumes.
set -eu
cd /work
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj "/CN=Demo only" \
  -keyout ca.key -out ca.crt 2>/dev/null
openssl req -newkey rsa:2048 -nodes -subj "/CN=sheets.googleapis.com" \
  -keyout server.key -out server.csr 2>/dev/null
printf 'subjectAltName=DNS:sheets.googleapis.com,DNS:gmail.googleapis.com,DNS:www.googleapis.com\nbasicConstraints=CA:FALSE\n' > server.ext
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 2 \
  -extfile server.ext -out server.crt 2>/dev/null
chmod 644 ./*
