/** AI vision read of a dress photo, as the app accepts it: every value checked against the app's own lists. */
const pick = <T extends string>(v: unknown, allowed: readonly T[]): T | undefined => (typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : undefined);
const hexOk = (v: unknown) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

export interface VisionRead {
  type?: 'lehenga' | 'saree' | 'blouse' | 'gown';
  silhouette?: 'straight' | 'a-line' | 'flared' | 'ball';
  sleeve?: 'sleeveless' | 'cap' | 'elbow' | 'full';
  neckline?: 'high' | 'round' | 'sweetheart' | 'deep';
  work?: 'print' | 'resham' | 'zari' | 'sequin' | 'mirror' | 'none';
  colour?: string;
  accent?: string;
  kaliCount?: number;
  skirtLengthRatio?: number;
  notes?: string;
}

/** check every value the vision model sent against the app's own lists (unknown values are dropped) */
export function cleanVision(raw: Record<string, unknown>): VisionRead {
  const out: VisionRead = {};
  out.type = pick(raw.type, ['lehenga', 'saree', 'blouse', 'gown'] as const);
  out.silhouette = pick(raw.silhouette, ['straight', 'a-line', 'flared', 'ball'] as const);
  out.sleeve = pick(raw.sleeve, ['sleeveless', 'cap', 'elbow', 'full'] as const);
  out.neckline = pick(raw.neckline, ['high', 'round', 'sweetheart', 'deep'] as const);
  out.work = pick(raw.work, ['print', 'resham', 'zari', 'sequin', 'mirror', 'none'] as const);
  const c = raw.colour as { hex?: unknown } | undefined, a = raw.accent as { hex?: unknown } | undefined;
  if (c && hexOk(c.hex)) out.colour = String(c.hex).toUpperCase();
  if (a && hexOk(a.hex)) out.accent = String(a.hex).toUpperCase();
  const k = Number(raw.kali_count);
  if (Number.isInteger(k) && k >= 4 && k <= 24) out.kaliCount = k;
  const r = Number(raw.skirt_length_ratio);
  if (isFinite(r) && r >= 0.3 && r <= 0.75) out.skirtLengthRatio = r;
  if (typeof raw.notes === 'string') out.notes = raw.notes.slice(0, 240);
  for (const key of Object.keys(out) as (keyof VisionRead)[]) if (out[key] === undefined) delete out[key];
  return out;
}

