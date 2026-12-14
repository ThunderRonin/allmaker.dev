export const prerender = true;
export async function GET() {
  return new Response('User-agent: *\nAllow: /\nDisallow: /404\nSitemap: https://allmaker.dev/sitemap.xml\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
