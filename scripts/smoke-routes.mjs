import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const defaultBuild = existsSync(path.join(projectRoot, 'dist/client')) ? 'dist/client' : 'dist';
const distRoot = path.resolve(projectRoot, process.argv[2] ?? defaultBuild);
const siteOrigin = 'https://allmaker.dev';
assert.ok(existsSync(distRoot), 'Run `npm run build` or pass an existing build directory before the route smoke check.');

const htmlFiles = [];
function visit(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) visit(target);
    else if (entry.name.endsWith('.html')) htmlFiles.push(target);
  }
}
visit(distRoot);

const canonicalUrls = new Set();
let checkedLinks = 0;
const errors = [];
const targetFor = (url) => {
  const route = decodeURIComponent(url.pathname);
  if (route === '/') return path.join(distRoot, 'index.html');
  if (route === '/404') return path.join(distRoot, '404.html');
  if (route.endsWith('/')) return path.join(distRoot, route.slice(1), 'index.html');
  if (path.extname(route)) return path.join(distRoot, route.slice(1));
  return path.join(distRoot, route.slice(1), 'index.html');
};

for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const relative = path.relative(distRoot, file).replaceAll(path.sep, '/');
  const expectedPath = relative === 'index.html' ? '/' : relative === '404.html' ? '/404' : relative.endsWith('/index.html') ? `/${relative.slice(0, -'index.html'.length).replace(/\/$/, '')}` : `/${relative}`;
  const titleCount = (html.match(/<title(?:\s|>)/gi) ?? []).length;
  const canonicals = [...html.matchAll(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']+)["'][^>]*>/gi)].map((match) => match[1]);
  if (titleCount !== 1) errors.push(`${relative}: expected one page title, found ${titleCount}`);
  if (canonicals.length !== 1) errors.push(`${relative}: expected one canonical URL, found ${canonicals.length}`);
  for (const canonical of canonicals) {
    try {
      const url = new URL(canonical);
      if (url.origin !== siteOrigin) errors.push(`${relative}: canonical origin is ${url.origin}`);
      const canonicalPath = url.pathname === '/' ? '/' : url.pathname.replace(/\/$/, '');
      if (canonicalPath !== expectedPath) errors.push(`${relative}: canonical path ${url.pathname} does not match ${expectedPath}`);
      if (canonicalUrls.has(canonical)) errors.push(`${relative}: duplicate canonical ${canonical}`);
      canonicalUrls.add(canonical);
    } catch {
      errors.push(`${relative}: invalid canonical URL ${canonical}`);
    }
  }

  for (const match of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)) {
    const raw = match[1].replaceAll('&amp;', '&');
    if (!raw || raw.startsWith('#') || raw.startsWith('data:') || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('javascript:')) continue;
    let url;
    try { url = new URL(raw, siteOrigin); } catch { errors.push(`${relative}: invalid link ${raw}`); continue; }
    if (url.origin !== siteOrigin) continue;
    checkedLinks += 1;
    const target = targetFor(url);
    if (!existsSync(target)) errors.push(`${relative}: broken local link ${raw} (expected ${path.relative(distRoot, target)})`);
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Route smoke passed: ${htmlFiles.length} HTML pages, ${canonicalUrls.size} unique page canonicals, ${checkedLinks} local links/assets.`);
}
