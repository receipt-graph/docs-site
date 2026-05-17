# ReceiptGraph Docs Site

This Docusaurus app renders the consumer documentation in the repository root
[`docs/`](../docs) directory.

## Installation

```bash
npm install
```

## Local Development

```bash
npm run docs:dev
```

Open <http://127.0.0.1:3002/docs/>. The docs use `/docs/` as their base path
locally so the route matches production.

## Build

```bash
npm run docs:build
```

This generates static content in `docs-site/build`.

Preview the static build locally with:

```bash
npm run docs:serve
```

Then open <http://127.0.0.1:3002/docs/>.

## Production

The production web image builds this Docusaurus app and copies
`docs-site/build` into `web/public/docs`. The Next.js web container serves the
generated files at `/docs/`, so the docs ride with the same container that
serves the app. Caddy already forwards non-`/api` traffic to the web service,
so `/docs/` is handled there in production.

Build the production web image with:

```bash
docker compose -f docker-compose.prod.yml build web
```
