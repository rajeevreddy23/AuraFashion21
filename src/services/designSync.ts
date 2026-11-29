/** Save a sketch on this device and (when signed in to the real backend) in the owner's private account. */
import { DEMO } from './api';
import { designsApi } from './backend';
import { useLibrary } from '@/sketch/store';
import { SketchDoc } from '@/sketch/types';

export async function saveSketch(doc: SketchDoc): Promise<SketchDoc> {
  let out = { ...doc, updatedAt: Date.now() };
  if (!DEMO) {
    const data = { views: doc.views };
    const gt = doc.views.front.garment.template;
    const r = out.serverId
      ? await designsApi.update(out.serverId, out.version ?? 1, doc.name, gt, data)
      : await designsApi.create(doc.name, gt, data);
    out = { ...out, serverId: r.id, version: r.version };
  }
  useLibrary.getState().upsert(out);
  return out;
}
