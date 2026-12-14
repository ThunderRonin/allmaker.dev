# Amirali Daliri — personal portfolio

A static Astro portfolio for selected engineering work, experience, consulting, and original technical notes. Edit `src/data/portfolio.json` as the canonical content source; `src/data/portfolio.ts` exports the shared profile, projects, experience, services, notes, and testimonials used across the site.

## Local build and review

- `yarn build` builds the site into `dist/` (`dist/client` for static assets, `dist/server` for the worker).
- `yarn preview --port 4329` serves that build locally. If the port is occupied, choose another with `--port`.
- `yarn smoke:routes` checks generated titles, canonicals, and same-origin links in `dist/`.
- `yarn test` runs the résumé-authorization regression tests.
- `yarn test:interactions` runs the Node unit tests for CLI behavior and content routes.
- `node scripts/tests/cli-client-smoke.mjs` runs the browser checks against `dist/`. It uses `/home/allmaker/.local/bin/pw-wsl` by default; set `PW_WSL_BIN` to use another Playwright CLI helper.

## Résumé PDF

The HTML résumé is `/resume`. The PDF is generated from `src/data/portfolio.json` by `python3 generate_resume.py` into `src/assets/resume.pdf`, which is bundled only into the worker and never exposed as a public asset. Generation requires Python and the `reportlab` package.

Resume downloads open the Turnstile dialog on any `data-resume-gate` link or via `/?resume=1`. After verification the browser POSTs the token to `/api/resume`; the worker validates it with Cloudflare Siteverify before returning `amirali-daliri-resume.pdf` as a private, uncached attachment. `GET /api/resume` redirects to the gate, and the PDF is never served without verification.

The public sitekey defaults to the existing production widget. Override it at build time with `PUBLIC_TURNSTILE_SITE_KEY`, and configure the matching worker secret:

```bash
yarn wrangler secret put TURNSTILE_SECRET_KEY
```

Without the secret, downloads fail closed with HTTP 503. Never expose the secret through a `PUBLIC_` variable. For local testing only, put `PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA` in ignored `.env.local` and `TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA` in ignored `.dev.vars` using Cloudflare's official test keys. Remove them before a production build.

The site uses system fonts and progressive enhancement. Navigation and portfolio content render without JavaScript; the UTC clock, optional Three.js background, and interactive terminal are enhancements. The background has a static fallback when WebGL or JavaScript is unavailable. No tracking service, account, CMS, or database is required.
