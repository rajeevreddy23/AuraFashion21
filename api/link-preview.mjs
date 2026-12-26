// Reads a product link that a shopper pasted and returns what the store itself publishes about the page:
// its title, main picture, price and shop name (Open Graph tags and schema.org Product data).
// Nothing is stored. Only public https pages are fetched; local and private network addresses are refused,
// and every redirect is checked again. Some stores build their pages in the browser or turn servers away,
// so a link can come back with no picture; the app then asks for a screenshot instead.
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 8000;
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function privateIp(ip) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')) return true;
    const m = /::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v);
    return m ? privateIp(m[1]) : false;
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

async function safeUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return null;
  const host = u.hostname;
  if (!host.includes('.') || /\.(local|internal|localhost)$/i.test(host) || isIP(host)) return null;
  try {
    const addrs = await lookup(host, { all: true });
    if (!addrs.length || addrs.some((a) => privateIp(a.address))) return null;
  } catch { return null; }
  return u;
}

async function fetchPage(start) {
  let url = start;
  for (let hop = 0; hop < 4; hop++) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    let r;
    try {
      r = await fetch(url, {
        redirect: 'manual', signal: ctl.signal,
        headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 DressmateLinkPreview/1.0', accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'accept-language': 'en-IN,en;q=0.9' },
      });
    } finally { clearTimeout(t); }
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
      const next = await safeUrl(new URL(r.headers.get('location'), url).toString());
      if (!next) throw new Error('blocked redirect');
      url = next;
      continue;
    }
    if (!r.ok) throw new Error(`status ${r.status}`);
    const type = r.headers.get('content-type') || '';
    if (!/html/i.test(type)) throw new Error('not a web page');
    const reader = r.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      chunks.push(value);
      if (size > MAX_BYTES) { reader.cancel(); break; }
    }
    return { url, html: new TextDecoder().decode(Buffer.concat(chunks.map((c) => Buffer.from(c)))) };
  }
  throw new Error('too many redirects');
}

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n))).trim();

function meta(html, names) {
  for (const n of names) {
    const re = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${n}["'][^>]*>`, 'i');
    const tag = re.exec(html)?.[0];
    const c = tag && /content=["']([^"']*)["']/i.exec(tag)?.[1];
    if (c) return decode(c);
  }
  return '';
}

function jsonLdProduct(html) {
  const blocks = html.match(/<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const b of blocks) {
    try {
      const data = JSON.parse(b.replace(/^<script[^>]*>|<\/script>$/gi, ''));
      const list = [data, ...(Array.isArray(data) ? data : []), ...(Array.isArray(data?.['@graph']) ? data['@graph'] : [])];
      const p = list.find((x) => x && (x['@type'] === 'Product' || (Array.isArray(x['@type']) && x['@type'].includes('Product'))));
      if (p) {
        const offer = Array.isArray(p.offers) ? p.offers[0] : p.offers;
        const img = Array.isArray(p.image) ? p.image[0] : typeof p.image === 'object' ? p.image?.url : p.image;
        return { title: p.name, image: img, price: offer?.price ?? offer?.lowPrice, currency: offer?.priceCurrency, brand: typeof p.brand === 'object' ? p.brand?.name : p.brand };
      }
    } catch { /* not valid JSON */ }
  }
  return {};
}

export async function GET(request) {
  const raw = new URL(request.url).searchParams.get('url') || '';
  if (raw.length > 2048) return json({ error: 'That link is too long' }, 400);
  const start = await safeUrl(raw.trim());
  if (!start) return json({ error: 'Paste a public https:// link to a product page' }, 400);
  let page;
  try { page = await fetchPage(start); } catch (e) {
    return json({ ok: false, why: String(e?.message || e).slice(0, 80), site: start.hostname.replace(/^www\./, ''), reason: 'The store did not let Dressmate open this page. Add a screenshot of the dress instead.' });
  }
  const { html, url } = page;
  const ld = jsonLdProduct(html);
  const title = (ld.title || meta(html, ['og:title', 'twitter:title']) || decode(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] || '')).slice(0, 140);
  let image = ld.image || meta(html, ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']);
  try { image = image ? new URL(image, url).toString() : ''; } catch { image = ''; }
  if (image && !image.startsWith('https://')) image = '';
  const priceRaw = String(ld.price ?? meta(html, ['product:price:amount', 'og:price:amount', 'price']) ?? '').replace(/[^0-9.]/g, '');
  const price = priceRaw ? Math.round(Number(priceRaw)) || null : null;
  const currency = (ld.currency || meta(html, ['product:price:currency', 'og:price:currency', 'priceCurrency']) || '').slice(0, 3).toUpperCase() || null;
  const site = meta(html, ['og:site_name']) || url.hostname.replace(/^www\./, '');
  return json({
    ok: !!image,
    title, image, price, currency, site: site.slice(0, 60), brand: ld.brand ? String(ld.brand).slice(0, 60) : null,
    reason: image ? null : 'This page does not share a picture of the dress in its link. Add a screenshot of the dress instead.',
  });
}
