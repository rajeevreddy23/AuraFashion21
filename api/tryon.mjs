// Free try-on for a few days, using Google's Gemini image model (AI Studio key).
// The key is read ONLY from the Vercel environment variable GEMINI_API_KEY. It never reaches the browser.
// Nothing is stored: both photos are held in memory for this one request and dropped when it ends.
//
// Settings (Vercel > Project > Settings > Environment Variables):
//   GEMINI_API_KEY        required. Without it the try-on shows "warming up".
//   TRYON_INVITE_CODES    optional, comma separated. When set, only links with ?invite=<code> can try on.
//   TRYON_DAILY_CAP       optional, try-ons per person per day (default 5).
//   GEMINI_IMAGE_MODEL    optional, default gemini-2.5-flash-image.

const MODEL = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';
// Tried only when Google says the main model has no free allowance at all (limit 0) on this key.
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-2.0-flash-preview-image-generation';
const CAP = Math.max(1, Number(process.env.TRYON_DAILY_CAP || 5));
const MAX_IMAGE_CHARS = 2_200_000; // ~1.6 MB per image after base64
const hits = new Map(); // best-effort daily count per visitor, kept in this server instance only

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const codes = () => (process.env.TRYON_INVITE_CODES || '').split(',').map((s) => s.trim()).filter(Boolean);
const today = () => new Date().toISOString().slice(0, 10);
const parseImage = (s) => {
  const m = typeof s === 'string' && s.length < MAX_IMAGE_CHARS && /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(s);
  return m ? { mime_type: m[1], data: m[2] } : null;
};

export async function GET() {
  return json({ ready: !!process.env.GEMINI_API_KEY, invite: codes().length > 0, cap: CAP });
}

export async function POST(request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return json({ error: 'warming', message: 'Free try-on is warming up. Please try again a little later.' }, 503);

  // Only the Dressmate site itself may call this.
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (!origin || !host || new URL(origin).host !== host) return json({ error: 'forbidden', message: 'Not allowed.' }, 403);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad', message: 'Could not read the photos.' }, 400); }

  const allowed = codes();
  if (allowed.length && !allowed.includes(String(body.invite || ''))) {
    return json({ error: 'invite', message: 'Free try-on is open by invite for now. Open the link you were sent.' }, 403);
  }

  const person = parseImage(body.person);
  const garment = parseImage(body.garment);
  if (!person || !garment) return json({ error: 'bad', message: 'Choose your photo and a dress first.' }, 400);
  const category = String(body.category || 'outfit').replace(/[^\w\s&-]/g, '').slice(0, 40) || 'outfit';

  const who = `${(request.headers.get('x-forwarded-for') || 'x').split(',')[0].trim()}|${String(body.invite || '')}`;
  const day = today();
  const h = hits.get(who);
  const used = h && h.day === day ? h.n : 0;
  if (used >= CAP) return json({ error: 'limit', message: `You have used today's ${CAP} free try-ons. Try again tomorrow.` }, 429);

  const prompt = [
    'Virtual try-on. The first image is a photo of a person. The second image shows a garment',
    `(${category}). Create one photorealistic photo of the SAME person from the first image wearing exactly this garment.`,
    'Keep their face, skin tone, hair, body shape, pose, framing and background unchanged.',
    'Copy the garment faithfully: same design, colours, print, fabric, embroidery, borders, neckline, sleeves and length.',
    'If it is a saree, drape it properly with the pleats and pallu. If it is a lehenga or a suit, include the matching pieces shown.',
    'Natural lighting, clean realistic result. Do not add text, logos or extra people. Return only the image.',
  ].join(' ');

  const call = (model) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }, { inline_data: person }, { inline_data: garment }] }],
      generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
    }),
    signal: AbortSignal.timeout(50_000),
  });

  let res;
  let used_model = MODEL;
  try {
    res = await call(MODEL);
    if (res.status === 429) {
      const t = await res.text().catch(() => '');
      console.error('gemini tryon 429', MODEL, t.replace(/\s+/g, ' ').slice(0, 600));
      if (/limit:\s*0\b/.test(t) && FALLBACK_MODEL && FALLBACK_MODEL !== MODEL) {
        used_model = FALLBACK_MODEL;
        res = await call(FALLBACK_MODEL);
      } else {
        res = new Response(t, { status: 429 });
      }
    }
  } catch {
    return json({ error: 'busy', message: 'The try-on took too long. Please try again.' }, 504);
  }

  if (res.status === 429 || res.status === 404 || res.status === 400) {
    const t = await res.text().catch(() => '');
    console.error('gemini tryon', res.status, used_model, t.replace(/\s+/g, ' ').slice(0, 600));
    if (res.status !== 429 || /limit:\s*0\b/.test(t)) {
      return json({ error: 'not_enabled', message: 'Our free try-on is not switched on yet. Use "Open in Gemini" below to try it free in your own Gemini app.' }, 503);
    }
    const daily = /PerDay|per day/i.test(t);
    return json(daily
      ? { error: 'quota', message: 'Today\'s free try-ons are used up. Try again tomorrow.' }
      : { error: 'busy', message: 'Lots of people are trying on right now. Please try again in a minute.' }, 429);
  }
  if (!res.ok) {
    console.error('gemini tryon failed', res.status, (await res.text().catch(() => '')).slice(0, 300));
    return json({ error: 'failed', message: 'The try-on could not be made this time. Please try again.' }, 502);
  }

  const data = await res.json().catch(() => null);
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const img = parts.find((p) => p.inlineData?.data || p.inline_data?.data);
  const inline = img && (img.inlineData || img.inline_data);
  if (!inline) {
    return json({ error: 'no_image', message: 'The AI could not make this try-on. Try a clear, front-facing photo of yourself.' }, 422);
  }
  hits.set(who, { day, n: used + 1 });
  if (hits.size > 5000) hits.clear();
  return json({ image: `data:${inline.mimeType || inline.mime_type || 'image/png'};base64,${inline.data}`, left: CAP - used - 1, model: used_model });
}
