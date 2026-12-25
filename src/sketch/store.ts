/** Sketch library + editor state (undo/redo history, active view/layer/tool, selection). */
import { create } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { templateSpec, TEMPLATES } from './garment';
import { ART_W, GarmentSpec, IDENTITY, Layer, PartKey, PartLook, Shape, SketchDoc, SketchView, TemplateId, Tool } from './types';

export const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const newLayer = (name: string): Layer => ({ id: rid(), name, visible: true, locked: false, opacity: 1, shapes: [], erase: [] });

const newView = (t: TemplateId, view: 'front' | 'back'): SketchView => ({
  garment: templateSpec(t, view), showGarment: t !== 'custom', layers: [newLayer('Details')],
});

export function newSketch(t: TemplateId, name?: string, opts: { figure?: 'female' | 'male' | 'none'; patch?: Partial<GarmentSpec> } = {}): SketchDoc {
  const doc: SketchDoc = { id: rid(), name: name || 'Untitled design', views: { front: newView(t, 'front'), back: newView(t, 'back') }, renders: [], updatedAt: Date.now() };
  for (const k of ['front', 'back'] as const) {
    if (opts.figure) doc.views[k].figure = opts.figure;
    if (opts.patch) doc.views[k].garment = { ...doc.views[k].garment, ...opts.patch, template: t };
  }
  return doc;
}

/** Storage that never crashes the app if the device store is unavailable (falls back to memory). */
const mem = new Map<string, string>();
const safeStorage: StateStorage = {
  getItem: async (k) => { try { return (await AsyncStorage.getItem(k)) ?? mem.get(k) ?? null; } catch { return mem.get(k) ?? null; } },
  setItem: async (k, v) => { mem.set(k, v); try { await AsyncStorage.setItem(k, v); } catch { /* memory only */ } },
  removeItem: async (k) => { mem.delete(k); try { await AsyncStorage.removeItem(k); } catch { /* ignore */ } },
};

interface Library {
  sketches: SketchDoc[];
  upsert: (d: SketchDoc) => void;
  remove: (id: string) => void;
  clearAll: () => void;
}

/** Saved designs stay ON THIS DEVICE (and in the owner's private server account when signed in). */
export const useLibrary = create<Library>()(
  persist(
    (set) => ({
      sketches: [],
      upsert: (d) => set((s) => ({ sketches: [{ ...d, updatedAt: Date.now() }, ...s.sketches.filter((x) => x.id !== d.id)].slice(0, 200) })),
      remove: (id) => set((s) => ({ sketches: s.sketches.filter((x) => x.id !== id) })),
      clearAll: () => set({ sketches: [] }),
    }),
    { name: 'aura-sketches-v1', storage: createJSONStorage(() => safeStorage) },
  ),
);

/* ------------------------------------------------------------------ editor */
type ViewKey = 'front' | 'back';
interface Editor {
  doc: SketchDoc | null;
  view: ViewKey;
  tool: Tool;
  layerId: string | null;
  selected: string | null;
  stroke: string;
  width: number;
  fill: string;
  zoom: number;
  pan: { x: number; y: number };
  past: string[];
  future: string[];
  dirty: boolean;
  open: (d: SketchDoc) => void;
  setTool: (t: Tool) => void;
  setView: (v: ViewKey) => void;
  set: (p: Partial<Pick<Editor, 'stroke' | 'width' | 'fill' | 'zoom' | 'pan' | 'selected' | 'layerId' | 'partSel' | 'mirror' | 'grid' | 'snap' | 'recent' | 'look'>>) => void;
  /** how garments are drawn: coloured fabric, or a fashion sketch in graphite */
  look: 'fabric' | 'sketch';
  /** drawing paper dots and snapping shapes to the 1 cm grid */
  grid: boolean;
  snap: boolean;
  /** colours used lately, newest first */
  recent: string[];
  pickColour: (c: string) => void;
  /** layer actions (each one goes through undo) */
  addLayer: () => void;
  removeLayer: (id: string) => void;
  patchLayer: (id: string, p: Partial<Pick<Layer, 'name' | 'visible' | 'locked' | 'opacity'>>) => void;
  moveLayer: (id: string, dir: -1 | 1) => void;
  /** move the selected drawing up or down inside its layer */
  orderSelected: (dir: -1 | 1) => void;
  /** garment piece being designed in the Parts panel (highlighted on the canvas) */
  partSel: PartKey | null;
  /** symmetry: every new stroke or shape is mirrored across the centre line (CLO-style symmetric drawing) */
  mirror: boolean;
  setLook: (part: PartKey, patch: Partial<PartLook> | null) => void;
  /** every edit goes through here so undo/redo always works */
  edit: (fn: (d: SketchDoc, v: SketchView) => void) => void;
  undo: () => void;
  redo: () => void;
  // convenience actions
  addShape: (s: Omit<Shape, 'id' | 'xf'> & { xf?: Shape['xf'] }) => string | null;
  updateShape: (id: string, patch: Partial<Shape>, record?: boolean) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  setGarment: (patch: Partial<GarmentSpec>) => void;
  applyTemplate: (t: TemplateId) => void;
  markSaved: () => void;
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const MAX_HISTORY = 60;

export const activeLayer = (e: Pick<Editor, 'doc' | 'view' | 'layerId'>) =>
  e.doc?.views[e.view].layers.find((l) => l.id === e.layerId) ?? null;

export const useEditor = create<Editor>((set, get) => ({
  doc: null, view: 'front', tool: 'pen', layerId: null, selected: null,
  stroke: '#1A1A1A', width: 3, fill: 'none', zoom: 1, pan: { x: 0, y: 0 },
  past: [], future: [], dirty: false, partSel: null, mirror: false, grid: true, snap: false, recent: [], look: 'fabric',
  pickColour: (c) => {
    const { selected, recent } = get();
    set({ stroke: c, recent: [c, ...recent.filter((x) => x.toLowerCase() !== c.toLowerCase())].slice(0, 8) });
    if (selected) get().updateShape(selected, { stroke: c, ...(get().doc?.views[get().view].layers.some((l) => l.shapes.some((s) => s.id === selected && (s.fill !== 'none' || s.kind === 'stamp'))) ? { fill: c } : {}) });
  },
  addLayer: () => {
    let id = '';
    get().edit((_d, v) => { const l = newLayer(`Layer ${v.layers.length + 1}`); id = l.id; v.layers.push(l); });
    if (id) set({ layerId: id });
  },
  removeLayer: (id) => {
    const v = get().doc?.views[get().view];
    if (!v || v.layers.length <= 1) return;
    get().edit((_d, vv) => { vv.layers = vv.layers.filter((l) => l.id !== id); });
    const left = get().doc?.views[get().view].layers;
    set({ layerId: left?.at(-1)?.id ?? null, selected: null });
  },
  patchLayer: (id, p) => get().edit((_d, v) => { const l = v.layers.find((x) => x.id === id); if (l) Object.assign(l, p); }),
  moveLayer: (id, dir) => get().edit((_d, v) => {
    const i = v.layers.findIndex((l) => l.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= v.layers.length) return;
    [v.layers[i], v.layers[j]] = [v.layers[j], v.layers[i]];
  }),
  orderSelected: (dir) => {
    const id = get().selected;
    if (!id) return;
    get().edit((_d, v) => v.layers.forEach((l) => {
      const i = l.shapes.findIndex((s) => s.id === id), j = i + dir;
      if (i < 0 || j < 0 || j >= l.shapes.length) return;
      [l.shapes[i], l.shapes[j]] = [l.shapes[j], l.shapes[i]];
    }));
  },
  setLook: (part, patch) => get().edit((_d, v) => {
    const looks = { ...(v.garment.looks ?? {}) };
    if (patch === null) delete looks[part];
    else looks[part] = { ...(looks[part] ?? {}), ...patch };
    v.garment.looks = looks;
  }),

  open: (d) => set({ doc: clone(d), view: 'front', layerId: d.views.front.layers.at(-1)?.id ?? null, selected: null, past: [], future: [], dirty: false, zoom: 1, pan: { x: 0, y: 0 } }),
  setTool: (tool) => set({ tool, selected: tool === 'select' ? get().selected : null }),
  setView: (view) => {
    const d = get().doc;
    set({ view, selected: null, layerId: d?.views[view].layers.at(-1)?.id ?? null });
  },
  set: (p) => set(p),

  edit: (fn) => {
    const { doc, view, past } = get();
    if (!doc) return;
    const before = JSON.stringify(doc);
    const next = clone(doc);
    fn(next, next.views[view]);
    next.updatedAt = Date.now();
    set({ doc: next, past: [...past, before].slice(-MAX_HISTORY), future: [], dirty: true });
  },
  undo: () => {
    const { past, doc, future } = get();
    if (!past.length || !doc) return;
    const prev = JSON.parse(past[past.length - 1]) as SketchDoc;
    const layerOk = prev.views[get().view].layers.some((l) => l.id === get().layerId);
    set({ doc: prev, past: past.slice(0, -1), future: [JSON.stringify(doc), ...future].slice(0, MAX_HISTORY), selected: null, dirty: true,
      layerId: layerOk ? get().layerId : prev.views[get().view].layers.at(-1)?.id ?? null });
  },
  redo: () => {
    const { past, doc, future } = get();
    if (!future.length || !doc) return;
    const next = JSON.parse(future[0]) as SketchDoc;
    set({ doc: next, future: future.slice(1), past: [...past, JSON.stringify(doc)].slice(-MAX_HISTORY), selected: null, dirty: true });
  },

  addShape: (s) => {
    const e = get();
    const layer = activeLayer(e);
    if (!layer || layer.locked || !layer.visible) return null;
    const id = rid();
    e.edit((_d, v) => {
      const shapes = v.layers.find((l) => l.id === layer.id)!.shapes;
      const xf = s.xf ?? { ...IDENTITY };
      shapes.push({ ...s, id, xf });
      if (e.mirror) {
        // mirror across the croquis centre line (x = ART_W / 2): flip about the shape's own centre, then move it over
        const cx = s.box.x + s.box.w / 2;
        const mx = { ...xf, sx: -xf.sx, rot: -xf.rot, tx: ART_W - 2 * cx - xf.tx };
        if (Math.abs(cx + xf.tx - ART_W / 2) > 2) shapes.push({ ...s, id: rid(), xf: mx });
      }
    });
    return id;
  },
  updateShape: (id, patch, record = true) => {
    const apply = (v: SketchView) => {
      for (const l of v.layers) {
        const sh = l.shapes.find((x) => x.id === id);
        if (sh) Object.assign(sh, patch);
      }
    };
    if (record) get().edit((_d, v) => apply(v));
    else {
      const d = get().doc;
      if (!d) return;
      const next = { ...d, views: { ...d.views, [get().view]: clone(d.views[get().view]) } } as SketchDoc;
      apply(next.views[get().view]);
      set({ doc: next, dirty: true });
    }
  },
  deleteSelected: () => {
    const id = get().selected;
    if (!id) return;
    get().edit((_d, v) => v.layers.forEach((l) => { if (!l.locked) l.shapes = l.shapes.filter((s) => s.id !== id); }));
    set({ selected: null });
  },
  duplicateSelected: () => {
    const id = get().selected;
    if (!id) return;
    let newId: string | null = null;
    get().edit((_d, v) => {
      for (const l of v.layers) {
        const s = l.shapes.find((x) => x.id === id);
        if (s && !l.locked) {
          newId = rid();
          l.shapes.push({ ...clone(s), id: newId, xf: { ...s.xf, tx: s.xf.tx + 24, ty: s.xf.ty + 24 } });
        }
      }
    });
    if (newId) set({ selected: newId });
  },
  setGarment: (patch) => get().edit((_d, v) => { v.garment = { ...v.garment, ...patch }; v.showGarment = true; }),
  applyTemplate: (t) => get().edit((d) => {
    for (const k of ['front', 'back'] as const) {
      const keep = d.views[k].garment;
      const fresh = templateSpec(t, k);
      // traditional → traditional keeps your colours; modern silhouettes start from their own palette
      d.views[k].garment = TEMPLATES[t].modern || TEMPLATES[keep.template]?.modern ? fresh : { ...fresh, colour: keep.colour, colour2: keep.colour2, accent: keep.accent };
      d.views[k].showGarment = t !== 'custom';
    }
  }),
  markSaved: () => set({ dirty: false }),
}));
