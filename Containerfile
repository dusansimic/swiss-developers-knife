# Serve the prebuilt static site with nginx.
# The `dist/` directory must be built first. `mise run container:build` does it.
FROM docker.io/library/nginx:1.30-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY dist/ /usr/share/nginx/html/

EXPOSE 80
