# Serves the static tools and the launcher page with nginx (runs as non-root, port 8080).
FROM nginxinc/nginx-unprivileged:stable-alpine

COPY docker/default.conf /etc/nginx/conf.d/default.conf
# Executable bit comes from git; scripts in this folder run before nginx starts.
COPY docker/40-write-links.sh /docker-entrypoint.d/40-write-links.sh
COPY links.template.json /etc/tools/links.template.json
COPY . /usr/share/nginx/html/
# Build-only files that came in with the copy above shouldn't be served.
USER root
RUN rm -rf /usr/share/nginx/html/docker /usr/share/nginx/html/links.template.json
USER 101

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
