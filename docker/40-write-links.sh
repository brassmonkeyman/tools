#!/bin/sh
# Writes links.json (the "Homelab apps" tiles) from environment variables.
# Apps whose URL variable is blank are skipped by the page.
set -eu
envsubst '${YT_CHAPTERS_URL} ${TRAVEL_WALLET_URL} ${EV_DASHBOARD_URL} ${AURA_WEB_URL} ${EMAIL_ASSISTANT_URL} ${WEBSITE_MANAGER_URL} ${FRAME_SYNC_URL}' < /etc/tools/links.template.json > /tmp/links.json
echo "40-write-links: wrote /tmp/links.json"
