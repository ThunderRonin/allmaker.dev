# Amirali Daliri — personal portfolio

A static Astro portfolio for selected engineering work, experience, consulting, and original technical notes. Edit `src/data/portfolio.json` as the canonical content source; `src/data/portfolio.ts` exports the shared profile, projects, experience, services, notes, and testimonials used across the site.

## Local build and review

- `yarn build` builds the static site into `dist/`.
- `yarn preview --port 4329` serves that build locally. If the port is occupied, choose another with `--port`.
- `yarn smoke:routes` checks generated titles, canonicals, and same-origin links in `dist/`.
- `yarn test:interactions` runs the Node unit tests for CLI behavior and content routes.
- `node scripts/tests/cli-client-smoke.mjs` runs the browser checks against `dist/`. It uses `/home/allmaker/.local/bin/pw-wsl` by default; set `PW_WSL_BIN` to use another Playwright CLI helper.

## Résumé PDF

The PDF is generated from `src/data/portfolio.json` by `python3 generate_resume.py`. Generation requires Python and the `reportlab` package. The public PDF is `/resume.pdf`; the HTML résumé is `/resume`.

The site uses system fonts and progressive enhancement. Navigation and portfolio content render without JavaScript; the UTC clock, optional Three.js background, and interactive terminal are enhancements. The background has a static fallback when WebGL or JavaScript is unavailable. No tracking service, account, CMS, or database is required.
