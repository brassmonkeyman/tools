#!/bin/sh
# Writes links.json (the "Homelab apps" tiles) from environment variables.
# Apps whose URL variable is blank are skipped by the page.
set -eu
envsubst '${YT_CHAPTERS_URL}' < /etc/tools/links.template.json > /tmp/links.json
echo "40-write-links: wrote /tmp/links.json"
