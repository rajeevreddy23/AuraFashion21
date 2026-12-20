/**
 * Design History Service (on the device): every AI studio design with its spec history (undo / redo),
 * generated views, try-ons, chat with the assistant and sketch strokes. Persisted like the sketch library.
 */
import { create } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ViewKey, World } from './catalog';
import { DesignSpec, titleOf } from './spec';

export interface Render { assetId?: string; uri: string; at: number; specKey: string; saved?: boolean }
export interface ModelLook { gender: string; body?: string; skin?: string; hair?: string; pose?: string; background?: string }
export interface TryOn { id: string; kind: 'photo' | 'model'; model?: ModelLook; label: string; views: Partial<Record<ViewKey, Render>>; at: number }
export interface Stroke { id: string; tool: 'pencil' | 'brush' | 'eraser' | 'line' | 'rect' | 'ellipse'; color: string; width: number; pts: number[] }
export interface ChatLine { who: 'me' | 'ai'; text: string; at: number }
export type Source = 'describe' | 'build' | 'sketch' | 'upload' | 'trend';
/** A paid job still running; kept so its result is saved even if the user leaves and comes back. */
export interface Pending { jobId: string; label: string; target: 'design' | 'tryon'; view: ViewKey; specKey: string; tryId?: string; at: number }

export interface AiDesign {
  id: string;
  name: string;
  world: World;
  source: Source;
  spec: DesignSpec;
  past: DesignSpec[];
  future: DesignSpec[];
  serverId?: string;
  renders: Partial<Record<ViewKey, Render>>;
  tryons: TryOn[];
  chat: ChatLine[];
  sketch?: { front: Stroke[]; back: Stroke[]; outline?: string; mode?: 'beginner' | 'free' };
  reference?: { uri: string; assetId?: string; keep: boolean; backUri?: string };
  size?: { bust?: string; waist?: string; hips?: string; length?: string; notes?: string };
  pending?: Pending[];
  updatedAt: number;
}

export const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
/** Same spec = same key, so a view generated for this exact design is reused instead of paid for again. */
export const specKey = (s: DesignSpec) => JSON.stringify(Object.keys(s).sort().reduce((o, k) => ({ ...o, [k]: (s as unknown as Record<string, unknown>)[k] }), {}));

const mem = new Map<string, string>();
const safe: StateStorage = {
  getItem: async (k) => { try { return (await AsyncStorage.getItem(k)) ?? mem.get(k) ?? null; } catch { return mem.get(k) ?? null; } },
  setItem: async (k, v) => { mem.set(k, v); try { await AsyncStorage.setItem(k, v); } catch { /* memory only */ } },
  removeItem: async (k) => { mem.delete(k); try { await AsyncStorage.removeItem(k); } catch { /* ignore */ } },
};

interface Lib {
  designs: AiDesign[];
  create: (world: World, source: Source, spec: DesignSpec, extra?: Partial<AiDesign>) => AiDesign;
  patch: (id: string, p: Partial<AiDesign>) => void;
  /** change the spec and push the old one onto the undo stack */
  setSpec: (id: string, spec: DesignSpec) => void;
  undo: (id: string) => void;
  redo: (id: string) => void;
  duplicate: (id: string) => AiDesign | undefined;
  remove: (id: string) => void;
  setRender: (id: string, view: ViewKey, r: Render) => void;
  addTryOn: (id: string, t: TryOn) => void;
  setTryOnView: (id: string, tryId: string, view: ViewKey, r: Render) => void;
  say: (id: string, line: Omit<ChatLine, 'at'>) => void;
  addPending: (id: string, p: Pending) => void;
  /** a pending job finished: store its image where it belongs and forget the job */
  finish: (id: string, jobId: string, out?: { uri: string; assetId?: string }) => void;
}

const touch = (d: AiDesign, p: Partial<AiDesign>): AiDesign => ({ ...d, ...p, updatedAt: Date.now() });

export const useStudio = create<Lib>()(
  persist(
    (set, get) => {
      const upd = (id: string, f: (d: AiDesign) => AiDesign) => set((s) => ({ designs: s.designs.map((d) => (d.id === id ? f(d) : d)) }));
      return {
        designs: [],
        create: (world, source, spec, extra = {}) => {
          const d: AiDesign = { id: rid(), name: titleOf(spec), world, source, spec, past: [], future: [], renders: {}, tryons: [], chat: [], updatedAt: Date.now(), ...extra };
          set((s) => ({ designs: [d, ...s.designs].slice(0, 200) }));
          return d;
        },
        patch: (id, p) => upd(id, (d) => touch(d, p)),
        setSpec: (id, spec) => upd(id, (d) => touch(d, { spec, past: [...d.past, d.spec].slice(-40), future: [] })),
        undo: (id) => upd(id, (d) => (d.past.length ? touch(d, { spec: d.past[d.past.length - 1], past: d.past.slice(0, -1), future: [d.spec, ...d.future] }) : d)),
        redo: (id) => upd(id, (d) => (d.future.length ? touch(d, { spec: d.future[0], future: d.future.slice(1), past: [...d.past, d.spec] }) : d)),
        duplicate: (id) => {
          const src = get().designs.find((d) => d.id === id);
          if (!src) return;
          const copy: AiDesign = { ...JSON.parse(JSON.stringify(src)), id: rid(), name: `${src.name} copy`, serverId: undefined, tryons: [], chat: [], updatedAt: Date.now() };
          set((s) => ({ designs: [copy, ...s.designs] }));
          return copy;
        },
        remove: (id) => set((s) => ({ designs: s.designs.filter((d) => d.id !== id) })),
        setRender: (id, view, r) => upd(id, (d) => touch(d, { renders: { ...d.renders, [view]: r } })),
        addTryOn: (id, t) => upd(id, (d) => touch(d, { tryons: [t, ...d.tryons].slice(0, 20) })),
        setTryOnView: (id, tryId, view, r) => upd(id, (d) => touch(d, { tryons: d.tryons.map((t) => (t.id === tryId ? { ...t, views: { ...t.views, [view]: r } } : t)) })),
        addPending: (id, p) => upd(id, (d) => ({ ...d, pending: [...(d.pending ?? []).filter((x) => x.jobId !== p.jobId), p] })),
        finish: (id, jobId, out) => upd(id, (d) => {
          const p = (d.pending ?? []).find((x) => x.jobId === jobId);
          const rest = (d.pending ?? []).filter((x) => x.jobId !== jobId);
          if (!p || !out) return { ...d, pending: rest };
          const r: Render = { uri: out.uri, assetId: out.assetId, at: Date.now(), specKey: p.specKey };
          if (p.target === 'tryon' && p.tryId) return touch(d, { pending: rest, tryons: d.tryons.map((t) => (t.id === p.tryId ? { ...t, views: { ...t.views, [p.view]: r } } : t)) });
          return touch(d, { pending: rest, renders: { ...d.renders, [p.view]: r } });
        }),
        say: (id, line) => upd(id, (d) => ({ ...d, chat: [...d.chat, { ...line, at: Date.now() }].slice(-60) })),
      };
    },
    { name: 'dressmate-ai-studio-v1', storage: createJSONStorage(() => safe) },
  ),
);

export const useDesign = (id?: string) => useStudio((s) => s.designs.find((d) => d.id === id));
