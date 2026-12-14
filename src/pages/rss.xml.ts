import { notes } from '../data/portfolio';

export const prerender = true;
const site = 'https://allmaker.dev';
const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export async function GET() {
  const items = notes.map((note) => `<item><title>${escapeXml(note.title)}</title><link>${site}/notes/${note.slug}</link><guid>${site}/notes/${note.slug}</guid><description>${escapeXml(note.description)}</description><pubDate>${new Date(note.publishedAt).toUTCString()}</pubDate></item>`).join('');
  const body = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Amirali Daliri — Engineering notes</title><link>${site}/notes</link><description>Original notes on dependable software, real-time systems, and engineering decisions.</description><language>en</language>${items}</channel></rss>`;
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
