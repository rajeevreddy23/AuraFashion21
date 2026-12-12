# API setup — connect every integration in order

Every key lives on the **backend** (Render). The app never holds a key: it calls our backend, and the
backend calls the provider. Until a key is added, that tool runs in **demo mode** and the screen still works.

Check what is connected at any time: open **Design → Pro Studio → AI lab → Connections**, or call
`GET /integrations/status` on the backend (it returns only true/false per integration, never a key).

## Order

| # | Where | Variable | What it switches on | Get it from |
|---|---|---|---|---|
| 1 | Vercel (app) → Settings → Environment Variables | `EXPO_PUBLIC_API_URL` | Connects the app to the backend. Example: `https://aura-fashion-api.onrender.com` (no trailing slash). Redeploy after setting. | Your Render service URL |
| 2 | Render (backend) → Environment | `CORS_ORIGINS` | Lets your Vercel site call the backend. Comma-separated `https://` sites. | Your Vercel domains |
| 3 | Render | `FAL_KEY` | AI fabric prints, photoreal renders, background cut-out, garment generation, try-on | fal.ai dashboard → Keys |
| 4 | Render | `ANTHROPIC_API_KEY` (optional `ANTHROPIC_MODEL`, default `claude-sonnet-5-5`) | AI designer: brief → full design spec | console.anthropic.com → API keys |
| 4b | Render (instead of 4) | `OPENAI_API_KEY` + `OPENAI_MODEL` (+ `OPENAI_BASE_URL` for any OpenAI-compatible provider) | Same AI designer through an OpenAI-compatible API. Used only when no Anthropic key is set. | Your provider's dashboard |
| 5 | Render | `MESHY_API_KEY` | Photo → 3D model (GLB) | meshy.ai → API settings |
| 6 | Render | `PROVIDER_MODE=live` | Turns every configured integration on. Leave `mock` while testing. | — |

Optional tuning on Render:

- `FAL_TEXTURE_MODEL` (default `fal-ai/flux/dev`), `FAL_RENDER_MODEL` (default `fal-ai/flux-pro/kontext`), `FAL_CUTOUT_MODEL` (default `fal-ai/birefnet`).
- `AI_REQUIRES_UNLOCK=1` (default): live AI only for signed-in users who unlocked the studio, plus boutique and admin accounts, so strangers cannot spend your API credit.
- `AI_PER_HOUR=20` (default): live AI calls per user per hour.

## Endpoints (all on the backend)

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/integrations/status` | — | `{mode, items:[{id, name, purpose, env, configured}]}` |
| POST | `/ai/texture` | `{prompt, seamless}` | `{image: data URI, mock}` |
| POST | `/ai/render` | `{image: data URI, scene: studio\|runway\|palace\|garden\|beach\|night, prompt}` | `{image, mock}` |
| POST | `/ai/cutout` | `{image}` | `{image (PNG), mock}` |
| POST | `/ai/assistant` | `{text}` | `{spec, mock}` — the app checks every field against its own lists before using it |
| POST | `/ai/image-to-3d` | `{image}` | `{task_id, mock}` |
| GET | `/ai/image-to-3d/{task_id}` | — | `{status, progress, glb (base64) when done, mock}` |

All `/ai/*` calls need a signed-in user (`Authorization: Bearer …`) and are rate limited.
App side: `src/services/integrations.ts`. Server side: `server/app/integrations.py`.

## After you add keys

1. Render redeploys by itself when you save environment variables.
2. Open the backend's `/integrations/status` and check each item shows `"configured": true` and `"mode": "live"`.
3. In the app: Pro Studio → AI lab. Each connection shows a green tick.
4. If a provider changes its API, only `server/app/integrations.py` needs an update. The app does not change.

## Existing keys (already used elsewhere in the app)

`JWT_SECRET`, `URL_SIGNING_SECRET`, `DATA_ENCRYPTION_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`,
`FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_RAZORPAY_KEY_ID` — see `server/.env.example` and the README.


## Per-use prices for live AI tools

When `PROVIDER_MODE=live`, each AI lab call is charged from the user's wallet before the engine runs and refunded if the
engine fails (`server/app/pricing.py → AI_TOOLS`, checked for worst-case profit at start-up):
designer brief ₹4, AI print ₹6, scene render ₹9, cut-out ₹3, photo-to-pattern AI read ₹6, photo to 3D ₹99.
The studio unlock and `AI_PER_HOUR` cap still apply. In mock mode every tool is free.
