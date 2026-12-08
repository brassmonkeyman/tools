# Tools

Small browser tools, each in its own folder as a single page you can open directly.

| Tool | What it does |
| --- | --- |
| [Crossword grid maker](crossword-grid-maker/) | Builds a UK-style crossword grid from a list of answers, with clues, symmetry options, image exports and saved puzzles. |

`index.html` at the top level is a launcher: a grid of tool tiles. It works as a GitHub Pages site and as the home page of the homelab container.

## What belongs here

Only single-page HTML tools that run entirely in the browser. Apps that need a server (such as [YT Chapters](https://github.com/brassmonkeyman/youtube-mp3)) keep their own repo and container. The launcher links to them under **Homelab apps**.

## Adding a tool

1. Put it in its own folder with an `index.html`.
2. Add a tile to the **Browser tools** list in the top-level `index.html` (copy an existing `<li>`; the icon is an inline SVG).
3. Add a row to the table above.

## Adding a linked app

1. Add an entry to `links.template.json` with `name`, `description`, `icon` and `"url": "${SOME_APP_URL}"`.
2. Add `SOME_APP_URL` to the `envsubst` list in `docker/40-write-links.sh`, to `docker-compose.yml` and to `.env.example`.
3. Optionally add an `<template id="icon-...">` SVG in `index.html`; without one the tile gets a generic icon.

Tiles whose URL is blank are hidden. On GitHub Pages there is no `links.json`, so the Homelab apps section doesn't appear at all, and homelab addresses never end up in the public repo.

## Running it in Docker

The container is nginx (non-root) serving this repo's files on port **8080**, with a health check at `/healthz`. At start-up it writes `links.json` from the environment variables.

```sh
cp .env.example .env        # then fill in the values
docker network create cloudflare-net   # once, if it doesn't exist
docker compose up -d --build
```

The compose file doesn't publish a host port. For local testing, uncomment the `ports:` block (`8096:8080`) and open http://localhost:8096.

### Variables

| Variable | Default | What it does |
| --- | --- | --- |
| `YT_CHAPTERS_URL` | blank | Full address of YT Chapters, e.g. `https://yt.example.com`. Blank hides its tile. |
| `TUNNEL_ENABLE` | `false` | `true` to publish through the Cloudflare tunnel via DockFlare |
| `PUBLIC_HOSTNAME` | blank | Public hostname for DockFlare, e.g. `tools.example.com` |
| `TUNNEL_NETWORK` | `cloudflare-net` | Docker network shared with DockFlare/cloudflared (must exist) |

## Deployment (Dockhand)

Deployed as a Git-linked stack in Dockhand that builds the image on the host from this repo's `Dockerfile`.

1. **Stacks → Add from Git.**
2. Repository: `https://github.com/brassmonkeyman/tools`, branch `main`, compose path `docker-compose.yml`.
3. Add the stack environment variables from `.env.example` with real values.
4. Enable the webhook and generate a secret. In GitHub: **Settings → Webhooks → Add webhook**, with the payload URL Dockhand shows, content type `application/json`, the same secret, and the **push** event only.
5. Deploy once manually and check the logs.

After that, merging to `main` redeploys automatically. To roll back, revert the merge commit on `main`.

## Files

- `index.html`: the launcher page
- `links.template.json`: linked apps; `${VARS}` are filled in at container start
- `Dockerfile`, `docker/`: nginx image, site config and the start-up script
- `docker-compose.yml`, `.env.example`: the stack for Dockhand
- `.github/workflows/ci.yml`: builds the image and checks the pages on every PR
