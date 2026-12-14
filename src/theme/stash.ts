/**
 * Theme-switch stash checks (pure, no React Native imports, so they are unit-tested in node).
 */
/** A stash older than this is ignored: it only has to survive the one restart a theme switch needs. */
export const STASH_TTL_MS = 2 * 60 * 1000;
export const STASH_ROLES = ['shopper', 'boutique', 'admin'] as const;

/** The plain data in the store (functions are rebuilt by the store itself). */
export function dataOf(st: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(st)) if (typeof v !== 'function') out[k] = v;
  return out;
}
const kind = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

/**
 * Check a stash before it is put back. It lives in storage the page can edit, so nothing in it is trusted:
 * only keys the store already has are kept, each must have the same kind of value as now (numbers finite),
 * roles must be real role names (the server still checks every role on every call), and an old stash is thrown away.
 */
export function cleanStash(json: string | null, current: Record<string, unknown>, now = Date.now()): Record<string, unknown> | null {
  if (!json || json.length > 5_000_000) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(json); } catch { return null; }
  if (!parsed || typeof parsed !== 'object') return null;
  const { at, data } = parsed as { at?: unknown; data?: unknown };
  if (typeof at !== 'number' || now - at > STASH_TTL_MS || at - now > 5000) return null;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const base = dataOf(current);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    if (!Object.prototype.hasOwnProperty.call(base, k)) continue;
    const want = kind(base[k]);
    const got = kind(v);
    const okUser = k === 'user' && (got === 'null' || (got === 'object' && typeof (v as { name?: unknown }).name === 'string'));
    if (k !== 'user' && want !== got) continue;
    if (k === 'user' && !okUser) continue;
    if (got === 'number' && !Number.isFinite(v as number)) continue;
    out[k] = v;
  }
  const signedIn = !!out.user;
  const roles = Array.isArray(out.roles) ? (out.roles as unknown[]).filter((r): r is (typeof STASH_ROLES)[number] => typeof r === 'string' && (STASH_ROLES as readonly string[]).includes(r)) : [];
  if (!signedIn) {
    delete out.roles; delete out.role; // no session: stay a guest shopper
  } else {
    out.roles = roles.length ? Array.from(new Set(roles)) : ['shopper'];
    out.role = typeof out.role === 'string' && (out.roles as string[]).includes(out.role) ? out.role : (out.roles as string[])[0];
  }
  if (typeof out.wallet === 'number' && (out.wallet as number) < 0) delete out.wallet;
  return out;
}

