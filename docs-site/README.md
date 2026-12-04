# Docs site

The source of [docs.shadowclone.co](https://docs.shadowclone.co). The build copies the Markdown in `docs/` into Astro Starlight, so you edit the pages in `docs/` only.

## Build and open it

```bash
bun run --cwd docs-site build
python3 -m http.server 4321 --directory docs-site/dist
```

Open `http://127.0.0.1:4321`. Use `bun run --cwd docs-site dev` to see changes while you edit.

## Deploy

Create a Netlify site from this repository with these settings:

1. Set the package directory to `docs-site`, and leave the base directory empty.
2. Netlify reads `docs-site/netlify.toml`, builds the site, and publishes `docs-site/dist`.
3. Add the custom domain `docs.shadowclone.co`.

The build writes `dist/_headers` with the security headers for each page.
