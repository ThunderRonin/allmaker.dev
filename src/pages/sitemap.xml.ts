import { projects, notes } from '../data/portfolio';

export const prerender = true;
const site = 'https://allmaker.dev';

export async function GET() {
  const latestNoteDate = [...notes].map((note) => note.publishedAt.slice(0, 10)).sort().pop();
  const entries: Array<{ path: string; lastmod?: string }> = [
    { path: '/', lastmod: latestNoteDate },
    { path: '/resume' },
    { path: '/work' },
    { path: '/notes', lastmod: latestNoteDate },
    ...projects.map((project) => ({ path: `/work/${project.slug}` })),
    ...notes.map((note) => ({ path: `/notes/${note.slug}`, lastmod: note.publishedAt.slice(0, 10) })),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.map(({ path, lastmod }) => `<url><loc>${site}${path}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`).join('')}</urlset>`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
