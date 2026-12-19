/*
 * Runs after `react-scripts build` (see "postbuild" in package.json).
 *
 * GitHub Pages has no server, so a deep link like /villas/raj-farms-mangalore
 * used to hit 404.html and bounce to "/" — search engines saw a 404 for every
 * villa. This writes build/villas/<slug>.html for each property, a copy of
 * build/index.html with that villa's own title, description, canonical URL,
 * Open Graph tags, structured data and readable text. GitHub Pages serves
 * /villas/<slug> from villas/<slug>.html with a 200, and the React app still
 * boots and takes over as usual.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const BUILD = path.resolve(ROOT, process.argv[2] || 'build');
const SITE = 'https://www.himaestates.com';

function loadData() {
  const src = fs.readFileSync(path.join(ROOT, 'src/data/properties.js'), 'utf8');
  const cjs = src.replace(/^export const /gm, 'const ') +
    '\nmodule.exports = { properties, WHATSAPP, PHONE, EMAIL };\n';
  const sandbox = { module: { exports: {} } };
  vm.runInNewContext(cjs, sandbox, { filename: 'properties.js' });
  return sandbox.module.exports;
}

const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const inr = (n) => n.toLocaleString('en-IN');

// Same wording as useSEO() in src/pages/PropertyDetail.jsx, so the page
// reads the same before and after the app loads.
function seoFor(p) {
  return {
    title: `${p.name} — Villa for Vacation Rental in ${p.subtitle} | HIMA ESTATES`,
    description: `Book ${p.name} in ${p.subtitle}, sleeps ${p.guests} across ${p.bedrooms} bedrooms. ${p.tagline ? `${p.tagline}. ` : ''}From ₹${inr(p.price)}/night — direct booking, best rates.`,
    url: `${SITE}/villas/${p.slug}`,
    image: `${SITE}${p.coverImage}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'LodgingBusiness',
      name: `${p.name} — ${p.subtitle}`,
      description: p.description.split('\n\n')[0],
      image: p.images.map((img) => `${SITE}${img}`),
      url: `${SITE}/villas/${p.slug}`,
      telephone: p.phone,
      priceRange: `₹${inr(p.price)} / night`,
      address: {
        '@type': 'PostalAddress',
        addressLocality: p.subtitle,
        addressRegion: 'Karnataka',
        addressCountry: 'IN',
      },
      numberOfRooms: p.bedrooms,
      amenityFeature: p.amenities.map((a) => ({ '@type': 'LocationFeatureSpecification', name: a, value: true })),
    },
  };
}

function bodyFor(p, WHATSAPP, PHONE) {
  const paras = p.description.split('\n\n').map((t) => `<p>${esc(t)}</p>`).join('');
  const highlights = p.highlights.map((h) => `<li>${esc(h)}</li>`).join('');
  return '<main>' +
    `<h1>${esc(p.name)} — ${esc(p.subtitle)}</h1>` +
    `<p>${esc(p.location)} · ${p.guests} guests · ${p.bedrooms} bedrooms · ${p.bathrooms} bathrooms · ₹${inr(p.price)} per night</p>` +
    paras +
    `<h2>Highlights</h2><ul>${highlights}</ul>` +
    `<p>Book directly with HIMA ESTATES: <a href="https://wa.me/${esc(WHATSAPP)}">WhatsApp</a> or call <a href="tel:${esc(PHONE)}">${esc(PHONE)}</a>.</p>` +
    '<p><a href="/">See all HIMA ESTATES villas</a></p>' +
    '</main>';
}

function setMeta(html, attr, key, value) {
  const re = new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`);
  if (!re.test(html)) throw new Error(`index.html has no <meta ${attr}="${key}">`);
  return html.replace(re, `$1${esc(value)}$2`);
}

function main() {
  const { properties, WHATSAPP, PHONE } = loadData();
  const template = fs.readFileSync(path.join(BUILD, 'index.html'), 'utf8');
  fs.mkdirSync(path.join(BUILD, 'villas'), { recursive: true });

  for (const p of properties) {
    const s = seoFor(p);
    let html = template;
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(s.title)}</title>`);
    html = setMeta(html, 'name', 'description', s.description);
    html = setMeta(html, 'property', 'og:url', s.url);
    html = setMeta(html, 'property', 'og:title', s.title);
    html = setMeta(html, 'property', 'og:description', s.description);
    html = setMeta(html, 'property', 'og:image', s.image);
    html = setMeta(html, 'name', 'twitter:url', s.url);
    html = setMeta(html, 'name', 'twitter:title', s.title);
    html = setMeta(html, 'name', 'twitter:description', s.description);
    html = setMeta(html, 'name', 'twitter:image', s.image);
    html = html.replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${s.url}"`);

    // Swap the site-wide structured data for this villa's own.
    const ld = JSON.stringify(s.jsonLd).replace(/</g, '\\u003c');
    const ldRe = /<script type="application\/ld\+json">[\s\S]*?<\/script>/;
    if (!ldRe.test(html)) throw new Error('index.html has no JSON-LD block');
    html = html.replace(ldRe, `<script type="application/ld+json" data-prerendered>${ld}</script>`);

    // Readable text for crawlers; React replaces it when the app starts.
    const rootRe = /<div id="root"><\/div>/;
    if (!rootRe.test(html)) throw new Error('index.html has no empty #root');
    html = html.replace(rootRe, `<div id="root">${bodyFor(p, WHATSAPP, PHONE)}</div>`);

    fs.writeFileSync(path.join(BUILD, 'villas', `${p.slug}.html`), html);
    console.log(`prerendered /villas/${p.slug}`);
  }
}

main();
