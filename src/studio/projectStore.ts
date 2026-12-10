/**
 * Project saving: designs autosave to the device (AsyncStorage — localStorage on web), named versions can be
 * saved and restored, and a whole project can be written to / opened from a .dressmate.json file.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { useApp } from '@/store/useApp';
import type { Design } from './model';
import { safeName, saveFile } from './saveFile';

const DESIGNS_KEY = 'dm.designs.v1';
const VERSIONS_KEY = 'dm.versions.v1';
const FILE_FORMAT = 'dressmate-project';
const MAX_VERSIONS = 20;

export interface Version { id: string; at: number; label: string; json: string }

interface VersionState {
  byDesign: Record<string, Version[]>;
  lastSaved: number;
  set: (byDesign: Record<string, Version[]>) => void;
}
export const useVersions = create<VersionState>((set) => ({ byDesign: {}, lastSaved: 0, set: (byDesign) => set({ byDesign }) }));

let hydrated = false;
let timer: ReturnType<typeof setTimeout> | null = null;

/** load saved designs and versions once, then autosave every change (debounced) */
export async function startProjectPersistence() {
  if (hydrated) return;
  hydrated = true;
  try {
    const [rawD, rawV] = await Promise.all([AsyncStorage.getItem(DESIGNS_KEY), AsyncStorage.getItem(VERSIONS_KEY)]);
    if (rawD) {
      const saved: Design[] = JSON.parse(rawD);
      if (Array.isArray(saved) && saved.length) {
        useApp.setState((s) => {
          const ids = new Set(saved.map((d) => d.id));
          return { designs: [...saved.map(migrate), ...s.designs.filter((d) => !ids.has(d.id))] };
        });
      }
    }
    if (rawV) useVersions.getState().set(JSON.parse(rawV));
  } catch {
    // storage unavailable (private mode): keep working in memory
  }
  useApp.subscribe((s, prev) => {
    if (s.designs === prev.designs) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      AsyncStorage.setItem(DESIGNS_KEY, JSON.stringify(useApp.getState().designs))
        .then(() => useVersions.setState({ lastSaved: Date.now() }))
        .catch(() => {});
    }, 800);
  });
}

/** fill fields added in later versions so older saved designs keep working */
function migrate(d: Design): Design {
  return { ...d, motifs: d.motifs ?? [], hidden: d.hidden ?? [], locked: d.locked ?? [], trims: d.trims ?? [], accessories: d.accessories ?? [] };
}

function persistVersions(byDesign: Record<string, Version[]>) {
  useVersions.getState().set(byDesign);
  AsyncStorage.setItem(VERSIONS_KEY, JSON.stringify(byDesign)).catch(() => {});
}

export function saveVersion(label?: string) {
  const d = useApp.getState().activeDesign();
  const byDesign = { ...useVersions.getState().byDesign };
  const list = byDesign[d.id] ?? [];
  const v: Version = { id: `v-${Date.now().toString(36)}`, at: Date.now(), label: label?.trim() || `Version ${list.length + 1}`, json: JSON.stringify(d) };
  byDesign[d.id] = [v, ...list].slice(0, MAX_VERSIONS);
  persistVersions(byDesign);
  return v;
}

export function restoreVersion(v: Version) {
  const restored: Design = migrate(JSON.parse(v.json));
  // goes through updateDesign so the restore itself can be undone
  useApp.getState().updateDesign((x) => {
    const id = x.id;
    for (const k of Object.keys(x) as (keyof Design)[]) delete (x as Partial<Design>)[k];
    Object.assign(x, restored, { id });
  });
}

export function deleteVersion(designId: string, id: string) {
  const byDesign = { ...useVersions.getState().byDesign };
  byDesign[designId] = (byDesign[designId] ?? []).filter((v) => v.id !== id);
  persistVersions(byDesign);
}

/** what changed between a version and the current design, in plain words */
export function diffSummary(a: Design, b: Design): string[] {
  const out: string[] = [];
  const num = (label: string, x: number, y: number, unit = 'cm') => { if (Math.abs(x - y) > 1e-6) out.push(`${label}: ${+x.toFixed(1)} → ${+y.toFixed(1)} ${unit}`); };
  for (const k of ['bust', 'waist', 'hip', 'height'] as const) num(k[0].toUpperCase() + k.slice(1), a.body[k], b.body[k]);
  num('Skirt length', a.pattern.skirtLength, b.pattern.skirtLength);
  num('Kalis', a.pattern.kaliCount, b.pattern.kaliCount, '');
  num('Flare', a.pattern.flare, b.pattern.flare, '');
  for (const p of ['skirt', 'blouse', 'dupatta'] as const) {
    if (a.fabrics[p].name !== b.fabrics[p].name) out.push(`${p[0].toUpperCase() + p.slice(1)} fabric: ${a.fabrics[p].name} → ${b.fabrics[p].name}`);
    else if (a.fabrics[p].color !== b.fabrics[p].color) out.push(`${p[0].toUpperCase() + p.slice(1)} colour changed`);
  }
  if (a.motifs.length !== b.motifs.length) out.push(`Motif layers: ${a.motifs.length} → ${b.motifs.length}`);
  if ((a.accessories ?? []).length !== (b.accessories ?? []).length) out.push(`Accessories: ${(a.accessories ?? []).length} → ${(b.accessories ?? []).length}`);
  return out;
}

/* ---------------------------------------------------------------- project files */
export async function saveProjectFile() {
  const d = useApp.getState().activeDesign();
  const body = JSON.stringify({ format: FILE_FORMAT, version: 1, savedAt: new Date().toISOString(), design: d, versions: useVersions.getState().byDesign[d.id] ?? [] }, null, 1);
  await saveFile(`${safeName(d.name)}.dressmate.json`, body, 'application/json');
}

/** validate and open a project file; it becomes a new design (never overwrites one silently) */
export function importProject(text: string): Design {
  let data: { format?: string; design?: Design; versions?: Version[] };
  try { data = JSON.parse(text); } catch { throw new Error('That file is not a Dressmate project'); }
  if (data.format !== FILE_FORMAT || !data.design || typeof data.design !== 'object') throw new Error('That file is not a Dressmate project');
  const src = data.design;
  if (!src.body || !src.pattern || !src.fabrics || typeof src.type !== 'string') throw new Error('The project file is incomplete');
  const d = migrate({ ...src, id: `d-${Date.now().toString(36)}`, name: `${String(src.name ?? 'Imported design').slice(0, 60)}`, updatedAt: Date.now() });
  useApp.setState((s) => ({ designs: [d, ...s.designs], activeDesignId: d.id, undoStack: [], redoStack: [] }));
  if (Array.isArray(data.versions) && data.versions.length) {
    const byDesign = { ...useVersions.getState().byDesign, [d.id]: data.versions.slice(0, MAX_VERSIONS).filter((v) => typeof v?.json === 'string') };
    persistVersions(byDesign);
  }
  return d;
}

export async function openProjectFile(): Promise<Design | null> {
  if (Platform.OS === 'web') {
    const text = await new Promise<string | null>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = () => {
        const f = input.files?.[0];
        if (!f) return resolve(null);
        if (f.size > 20 * 1024 * 1024) return resolve(null);
        f.text().then(resolve, () => resolve(null));
      };
      input.click();
    });
    return text ? importProject(text) : null;
  }
  const DocumentPicker = await import('expo-document-picker');
  const FileSystem = await import('expo-file-system/legacy');
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return null;
  const text = await FileSystem.readAsStringAsync(res.assets[0].uri);
  return importProject(text);
}
