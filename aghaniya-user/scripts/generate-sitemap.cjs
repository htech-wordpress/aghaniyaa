const fs = require('fs');
const path = require('path');

const DOMAIN = (process.env.VITE_SITE_URL || 'https://aghaniyaenterprises.com').replace(/\/+$/, '');
const STATS_PATH = path.resolve(__dirname, '../src/lib/stats.ts');
const DIST_DIR = path.resolve(__dirname, '../dist');

const STATIC_ROUTES = [
  { path: '/', priority: '1.0', changefreq: 'weekly' },
  { path: '/about', priority: '0.8', changefreq: 'monthly' },
  { path: '/contact', priority: '0.8', changefreq: 'monthly' },
  { path: '/loans', priority: '0.9', changefreq: 'weekly' },
  { path: '/emi-calculator', priority: '0.7', changefreq: 'monthly' },
  { path: '/our-team', priority: '0.6', changefreq: 'monthly' },
  { path: '/careers', priority: '0.6', changefreq: 'monthly' },
  { path: '/testimonials', priority: '0.6', changefreq: 'monthly' },
  { path: '/partners', priority: '0.6', changefreq: 'monthly' },
  { path: '/privacy-policy', priority: '0.5', changefreq: 'yearly' },
  { path: '/terms', priority: '0.5', changefreq: 'yearly' },
];

function extractLoanProductRoutes() {
  if (!fs.existsSync(STATS_PATH)) return [];
  const source = fs.readFileSync(STATS_PATH, 'utf8');
  const routeMatches = [...source.matchAll(/route:\s*['"](\/loans\/[^'"]+)['"]/g)];
  const seen = new Set();
  const routes = [];

  for (const match of routeMatches) {
    const routePath = match[1];
    if (seen.has(routePath)) continue;
    seen.add(routePath);
    routes.push({
      path: routePath,
      priority: '0.9',
      changefreq: 'weekly',
    });
  }

  return routes;
}

function generateSitemap() {
  try {
    const dynamicRoutes = extractLoanProductRoutes();
    const allRoutes = [...STATIC_ROUTES, ...dynamicRoutes];
    const lastmod = new Date().toISOString().split('T')[0];

    const sitemapContent = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allRoutes
  .map(
    (route) => `  <url>
    <loc>${DOMAIN}${route.path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

    const robotsContent = `User-agent: *
Allow: /
Content-Signal: search=yes, ai-input=yes, ai-train=yes

Sitemap: ${DOMAIN}/sitemap.xml
`;

    if (!fs.existsSync(DIST_DIR)) {
      fs.mkdirSync(DIST_DIR, { recursive: true });
    }

    fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapContent);
    fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), robotsContent);

    console.log(`Generated sitemap.xml (${allRoutes.length} routes) and robots.txt in dist/`);
  } catch (error) {
    console.error('Error generating sitemap:', error);
    process.exit(1);
  }
}

generateSitemap();
