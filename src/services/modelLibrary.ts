/**
 * Saved try-on models.
 *  - Boutiques: a model library (with model-release consent) to show their dresses on real people.
 *  - Shoppers who have paid for anything: up to 5 saved photos (self / family) to try on without re-uploading.
 * The server enforces who may save, the limits, and that a model can only be used by its owner.
 */
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { DEMO } from './api';
import { modelsApi, SavedModel } from './backend';
import { useApp } from '@/store/useApp';
import { PREMIUM_FREE } from '@/config/pricing';

interface Lib {
  models: SavedModel[];
  defaultId: string | null; // pre-selected on the try-on screen
  set: (m: SavedModel[]) => void;
  add: (m: SavedModel) => void;
  remove: (id: string) => void;
  setDefault: (id: string | null) => void;
}
export const useModelLibrary = create<Lib>((set) => ({
  models: [],
  defaultId: null,
  set: (models) => set({ models }),
  add: (m) => set((s) => ({ models: [m, ...s.models] })),
  remove: (id) => set((s) => ({ models: s.models.filter((x) => x.id !== id), defaultId: s.defaultId === id ? null : s.defaultId })),
  setDefault: (defaultId) => set({ defaultId }),
}));

export const MODEL_LIMIT = { boutique: 30, member: 5 };

/** Demo rule mirrors the server: boutiques, or anyone with a real payment (the free welcome credit does not count). */
export function useModelAccess() {
  const role = useApp((s) => s.role);
  const roles = useApp((s) => s.roles);
  const unlocked = useApp((s) => s.studioUnlocked);
  const paid = useApp((s) => s.txns.some((t) => t.id !== 'welcome' && (t.status === 'credited' || t.status === 'charged')));
  const boutique = role === 'boutique' && roles.includes('boutique');
  const [server, setServer] = useState<{ can_add: boolean; limit: number } | null>(null);
  useEffect(() => {
    if (DEMO) return;
    modelsApi.list().then((r) => { setServer({ can_add: r.can_add, limit: r.limit }); useModelLibrary.getState().set(r.models); }).catch(() => {});
  }, []);
  if (server) return { canAdd: PREMIUM_FREE || server.can_add, limit: server.limit, boutique };
  return { canAdd: PREMIUM_FREE || boutique || unlocked || paid, limit: boutique ? MODEL_LIMIT.boutique : MODEL_LIMIT.member, boutique };
}

/** Demo keeps both logins in one browser, so tag each model with the account view that saved it. */
export const ownerKey = () => `${useApp.getState().role}:${useApp.getState().user?.phone ?? ''}`;
export const useMyModels = () => {
  const models = useModelLibrary((s) => s.models);
  const role = useApp((s) => s.role);
  const phone = useApp((s) => s.user?.phone ?? '');
  return DEMO ? models.filter((m) => (m as SavedModel & { owner?: string }).owner === `${role}:${phone}`) : models;
};

export async function saveModel(uri: string, label: string, consent: boolean): Promise<SavedModel> {
  const m = DEMO ? { id: 'mdl_' + Date.now().toString(36), label, url: uri, owner: ownerKey() } : await modelsApi.add(uri, label, consent);
  useModelLibrary.getState().add(m);
  return m;
}

export async function deleteModel(id: string) {
  if (!DEMO) await modelsApi.remove(id);
  useModelLibrary.getState().remove(id);
}
