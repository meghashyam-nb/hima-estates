import { useEffect } from 'react';

function setMeta(name, content, attr = 'name') {
  if (!content) return;
  let el = document.querySelector(`meta[${attr}="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url) {
  let el = document.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', url);
}

// Sets per-page title/description/canonical (overwriting index.html's
// site-wide defaults) and optionally injects a JSON-LD block, since this
// is a client-rendered SPA with one shared index.html for every route.
export default function useSEO({ title, description, canonical, jsonLd }) {
  useEffect(() => {
    const prevTitle = document.title;
    if (title) document.title = title;
    if (description) setMeta('description', description);
    if (description) setMeta('og:description', description, 'property');
    if (title) setMeta('og:title', title, 'property');
    if (canonical) {
      setCanonical(canonical);
      setMeta('og:url', canonical, 'property');
    }

    let script;
    if (jsonLd) {
      // A villa page served from build/villas/<slug>.html already carries this
      // villa's JSON-LD (scripts/prerender-villas.js); drop it so there's one copy.
      document.querySelectorAll('script[data-prerendered]').forEach((el) => el.remove());
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.text = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }

    return () => {
      document.title = prevTitle;
      if (script) document.head.removeChild(script);
    };
  }, [title, description, canonical, jsonLd]);
}
