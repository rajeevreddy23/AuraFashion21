// Free try-on. First choice: the open-source IDM-VTON model on its public Hugging Face Space (free GPU time
// each day; more with a free Hugging Face account token in HF_TOKEN). Second choice: Google's Gemini image
// model (works once billing is on for the GEMINI_API_KEY project).
// IDM-VTON's licence is CC BY-NC-SA 4.0 (non-commercial use only), so this route is for free showcase try-ons.
// The key is read ONLY from the Vercel environment variable GEMINI_API_KEY. It never reaches the browser.
// Nothing is stored: both photos are held in memory for this one request and dropped when it ends.
//
// Settings (Vercel > Project > Settings > Environment Variables):
//   HF_TOKEN              optional, a Hugging Face read token: the Space's free daily GPU time then counts on your account.
//   TRYON_HF_SPACES       optional, default yisol-idm-vton (hf.space host names, tried in order; levihsu-ootdiffusion also works but copies the model's hair and arms from our product photos).
//   GEMINI_API_KEY        optional second engine.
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

// Showcase only: Hugging Face gets Dressmate's own sample models, never a shopper's photo (Rajeev, Dec 22 2026).
const SAMPLE_PHOTOS = {
  aanya: '1793363953729-fc79753f8bf2',
  meera: '1779400205156-e21b3d8d1e4f',
  tara: '1780566758193-cd5c36e2373f',
  rhea: '1715541448446-3369e1cc0ee9',
};
async function samplePhoto(id) {
  const photo = SAMPLE_PHOTOS[id];
  if (!photo) return null;
  const r = await fetch(`https://images.unsplash.com/photo-${photo}?auto=format&fm=jpg&fit=crop&crop=top&w=768&h=1024&q=80`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) return null;
  return { mime_type: 'image/jpeg', data: Buffer.from(await r.arrayBuffer()).toString('base64') };
}

const HF_SPACES = (process.env.TRYON_HF_SPACES || 'yisol-idm-vton').split(',').map((s) => s.trim()).filter(Boolean);

/** Calls a Gradio Space over its public HTTP API. Returns a data URL, or throws with a short reason. */
// OOTDiffusion dresses the whole body for 'Dress', so long garments keep the person's own build.
function ootdCategory(c) {
  const t = String(c).toLowerCase();
  if (/crop|top|blouse|kurti|shirt|jacket|tee/.test(t)) return 'Upper-body';
  if (/pant|skirt|jeans|trouser|short/.test(t) && !/set|co-?ord/.test(t)) return 'Lower-body';
  return 'Dress';
}

async function hfTryOn(space, person, garment, category, deadline) {
  const base = `https://${space}.hf.space`;
  const auth = process.env.HF_TOKEN ? { authorization: `Bearer ${process.env.HF_TOKEN}` } : {};
  const left = () => Math.max(1000, deadline - Date.now());
  const toBlob = (img) => new Blob([Buffer.from(img.data, 'base64')], { type: img.mime_type });

  // Gradio 5 serves under /gradio_api, Gradio 4 at the root.
  let prefix = '/gradio_api';
  const upload = async (img, name) => {
    for (const p of [prefix, '']) {
      const fd = new FormData();
      fd.append('files', toBlob(img), name);
      const r = await fetch(`${base}${p}/upload`, { method: 'POST', headers: auth, body: fd, signal: AbortSignal.timeout(left()) });
      if (r.status === 404) continue;
      if (!r.ok) throw new Error(`upload ${r.status}`);
      prefix = p;
      const [path] = await r.json();
      return { path, meta: { _type: 'gradio.FileData' }, orig_name: name };
    }
    throw new Error('upload 404');
  };
  const personFile = await upload(person, 'person.jpg');
  const garmentFile = await upload(garment, 'garment.jpg');
  const ootd = space.includes('ootd');
  const api = ootd ? 'process_dc' : 'tryon';
  const data = ootd
    ? [personFile, garmentFile, ootdCategory(category), 1, 20, 2.0, 42]
    : [
      { background: personFile, layers: [], composite: null },
      garmentFile,
      `${category}`.slice(0, 60),
      true,   // auto mask
      true,   // auto crop and resize
      30,     // denoise steps
      42,     // seed
    ];
  const start = await fetch(`${base}${prefix}/call/${api}`, {
    method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ data }), signal: AbortSignal.timeout(left()),
  });
  if (!start.ok) throw new Error(`call ${start.status}`);
  const { event_id } = await start.json();
  const stream = await fetch(`${base}${prefix}/call/${api}/${event_id}`, { headers: auth, signal: AbortSignal.timeout(left()) });
  const text = await stream.text();
  const blocks = text.split('\n\n');
  for (const b of blocks) {
    const ev = /event:\s*(\w+)/.exec(b)?.[1];
    const raw = /data:\s*(.*)/s.exec(b)?.[1];
    if (ev === 'error') throw new Error(`space error ${String(raw || '').slice(0, 200)}`);
    if (ev === 'complete' && raw) {
      let out = JSON.parse(raw)[0];
      if (Array.isArray(out)) out = out[0]?.image ?? out[0];   // OOTDiffusion returns a gallery
      const url = out?.url || (out?.path ? `${base}${prefix}/file=${out.path}` : null);
      if (!url) throw new Error('no picture');
      const img = await fetch(url, { headers: auth, signal: AbortSignal.timeout(left()) });
      if (!img.ok) throw new Error(`fetch result ${img.status}`);
      const type = img.headers.get('content-type') || 'image/png';
      return `data:${type};base64,${Buffer.from(await img.arrayBuffer()).toString('base64')}`;
    }
  }
  throw new Error(`no result ${text.slice(0, 200)}`);
}

export async function GET() {
  return json({ ready: HF_SPACES.length > 0 || !!process.env.GEMINI_API_KEY, invite: codes().length > 0, cap: CAP, engine: HF_SPACES[0] || 'gemini' });
}

export async function POST(request) {
  const key = process.env.GEMINI_API_KEY;
  const deadline = Date.now() + 55_000;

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

  // 1) Free open-source try-on on Hugging Face. Sample models use Dressmate's own photo;
  // uploaded photos are sent too (Rajeev chose this on Dec 22 2026; the upload page tells shoppers).
  let hfReason = '';
  const sampleId = String(body.sample || '').toLowerCase();
  const sample = Object.hasOwn(SAMPLE_PHOTOS, sampleId) ? await samplePhoto(sampleId).catch(() => null) : null;
  const hfPerson = sample || person;
  const want = String(body.engine || '').toLowerCase();
  const spaces = want ? [...HF_SPACES.filter((x) => x.includes(want)), ...HF_SPACES.filter((x) => !x.includes(want))] : HF_SPACES;
  for (const [i, space] of spaces.entries()) {
    if (deadline - Date.now() < 15_000) break;
    // Leave the next engine enough time if this one is slow or queued.
    const until = i < spaces.length - 1 ? Math.min(deadline, Date.now() + 34_000) : deadline;
    try {
      const image = await hfTryOn(space, hfPerson, garment, category, until);
      hits.set(who, { day, n: used + 1 });
      if (hits.size > 5000) hits.clear();
      return json({ image, left: CAP - used - 1, model: `hf:${space}` });
    } catch (e) {
      hfReason = String(e?.message || e);
      console.error('hf tryon failed', space, hfReason.slice(0, 400));
    }
  }
  if (!key || deadline - Date.now() < 8_000) {
    const busy = /quota|GPU|exceeded|429|queue/i.test(hfReason);
    return json({
      error: busy ? 'quota' : 'failed',
      message: busy
        ? 'Today\'s free try-on time is used up. Please try again later, or use "Open in Gemini" below.'
        : 'The free try-on could not make this picture right now. Please try again, or use "Open in Gemini" below.',
    }, busy ? 429 : 502);
  }

  // 2) Gemini, when its key has billing on.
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
      return json({ error: 'not_enabled', message: 'The free try-on could not make this picture right now. Please try again in a little while, or use "Open in Gemini".' }, 503);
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
