import { useEffect } from 'react';
import { Platform } from 'react-native';

const SITE = 'https://aura-fashion-hazel.vercel.app';

/** Set or add one <meta>/<link> in the page head (the template already has the home-page values). */
function upsert(selector: string, make: () => HTMLElement, attr: 'content' | 'href', value: string | null) {
  let el = document.head.querySelector(selector) as HTMLElement | null;
  if (value === null) { el?.remove(); return; }
  if (!el) { el = make(); document.head.appendChild(el); }
  el.setAttribute(attr, value);
}
const meta = (key: 'name' | 'property', k: string) => () => { const m = document.createElement('meta'); m.setAttribute(key, k); return m; };

/**
 * Per-page title, description, canonical link and share preview (web only; nothing on Android / iOS).
 * Updates the tags in place so search engines never see two different descriptions.
 * Private pages pass `noindex` so they never show in search.
 */
export function Seo({ title, description, path, noindex }: { title: string; description?: string; path?: string; noindex?: boolean }) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const full = title.includes('Dressmate') ? title : `${title} · Dressmate`;
    document.title = full;
    if (description) {
      upsert('meta[name="description"]', meta('name', 'description'), 'content', description);
      upsert('meta[property="og:description"]', meta('property', 'og:description'), 'content', description);
      upsert('meta[name="twitter:description"]', meta('name', 'twitter:description'), 'content', description);
    }
    upsert('meta[property="og:title"]', meta('property', 'og:title'), 'content', full);
    upsert('meta[name="twitter:title"]', meta('name', 'twitter:title'), 'content', full);
    const url = path ? SITE + path : null;
    upsert('link[rel="canonical"]', () => { const l = document.createElement('link'); l.setAttribute('rel', 'canonical'); return l; }, 'href', url);
    if (url) upsert('meta[property="og:url"]', meta('property', 'og:url'), 'content', url);
    upsert('meta[name="robots"]', meta('name', 'robots'), 'content', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
  }, [title, description, path, noindex]);
  return null;
}

/* Titles and descriptions for every public page; private pages are kept out of search. */
const PAGES: Record<string, { title: string; description: string }> = {
  '/': { title: 'Dressmate — Design, try on and stitch Indian outfits', description: 'Design sarees, lehengas, kurtis and more in a 3D studio, try them on virtually, and get them stitched by verified boutiques with secure escrow payments.' },
  '/shop': { title: 'Shop sarees, lehengas and kurtis', description: 'Shop boutique sarees, lehengas, kurtis and sherwanis, try any of them on virtually and order with secure escrow payments.' },
  '/design': { title: 'Design your own outfit', description: 'Sketch, pick fabric, borders and motifs, and see your design in 3D on a realistic model.' },
  '/community': { title: 'Social', description: 'Designs shared by Dressmate shoppers and boutiques, each with its price. Like the ones you love, or share your own.' },
  '/studio/pro': { title: 'Pro 3D design studio', description: 'Pattern drafting, sewing, fabric simulation, colourways, tech packs and photoreal renders for designers and boutiques.' },
  '/studio/heritage': { title: 'Indian heritage motifs', description: 'Paisley, buta and other traditional Indian motifs from public-domain museum collections, ready to place on your design.' },
  '/studio/motifs': { title: 'Motifs and embroidery', description: 'Add zari, mirror work, block prints and embroidery motifs to any part of your outfit.' },
  '/search': { title: 'Search outfits in your own words', description: 'Type what you need, such as a red saree for a wedding under 5000, and see matching sarees, lehengas, kurtis and co-ords.' },
  '/match': { title: 'Find your style', description: 'Swipe through a few outfits and get a style profile with pieces picked to match your taste.' },
  '/planner': { title: 'Wedding outfit planner', description: 'Plan an outfit for every function from mehendi to reception, keep to a budget and add the dates to your calendar.' },
  '/stories': { title: 'Outfit stories', description: 'Shoppable stories of new sarees, festive edits and street drops.' },
  '/lookcard': { title: 'Look card maker', description: 'Turn any outfit into a poster, invitation, magazine cover or ticket and share it.' },
  '/login': { title: 'Log in or create an account', description: 'Log in to Dressmate with email or Google to save designs, try on outfits and order from boutiques.' },
};
const PRIVATE = ['/admin', '/boutique', '/security', '/wallet', '/cart', '/wishlist', '/compare', '/orders', '/notifications', '/models', '/tryon/payment', '/profile'];

export function RouteSeo({ path }: { path: string }) {
  const p = PAGES[path];
  if (p) return <Seo title={p.title} description={p.description} path={path} />;
  if (PRIVATE.some((x) => path === x || path.startsWith(x + '/'))) return <Seo title="Dressmate" noindex />;
  // any other page: its own canonical link, with the site-wide title and description
  return <Seo title={PAGES['/'].title} description={PAGES['/'].description} path={path} />;
}
