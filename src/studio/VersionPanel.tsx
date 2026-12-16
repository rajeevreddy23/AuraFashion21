/** Versions & project files: save named versions, compare, restore; save or open a .dressmate.json project. */
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { radius } from '@/theme';
import { colors } from '@/studio/atelier';
import { Icon } from '@/components/Icon';
import { Button, Row, T, toast } from '@/components/ui';
import type { Design } from './model';
import { deleteVersion, diffSummary, openProjectFile, restoreVersion, saveProjectFile, saveVersion, useVersions } from './projectStore';

const NONE: never[] = [];
const when = (t: number) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function VersionPanel({ design }: { design: Design }) {
  const list = useVersions((s) => s.byDesign[design.id] ?? NONE);
  const lastSaved = useVersions((s) => s.lastSaved);
  const [label, setLabel] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { const r = await fn(); if (r !== null) toast(ok); } catch (e) { toast(e instanceof Error ? e.message : 'Something went wrong'); }
  };
  return (
    <View>
      <T v="bodySm" color={colors.onSurfaceVariant}>
        {lastSaved ? `Autosaved on this device at ${new Date(lastSaved).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}.` : 'Changes autosave on this device.'} Undo/redo keeps your last 40 edits.
      </T>
      <Row gap={8} style={{ marginTop: 10 }}>
        <TextInput value={label} onChangeText={setLabel} placeholder="Version name (optional)" placeholderTextColor={colors.outline} style={st.input} maxLength={40} accessibilityLabel="Version name" />
        <Button title="Save version" icon="bookmark_add" small onPress={() => { const v = saveVersion(label); setLabel(''); toast(`${v.label} saved`); }} />
      </Row>
      {list.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>No saved versions yet.</T> : null}
      {list.map((v) => {
        const changes = open === v.id ? diffSummary(JSON.parse(v.json), design) : [];
        return (
          <View key={v.id} style={st.row}>
            <Row gap={8}>
              <Icon name="history" size={18} color={colors.primary} />
              <Pressable style={{ flex: 1 }} onPress={() => setOpen(open === v.id ? null : v.id)} accessibilityRole="button" accessibilityLabel={`Compare ${v.label} with now`}>
                <T color={colors.onSurface} v="titleSm" numberOfLines={1}>{v.label}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{when(v.at)} • tap to compare</T>
              </Pressable>
              <Pressable onPress={() => { restoreVersion(v); toast(`Restored ${v.label} (undo to go back)`); }} hitSlop={6} style={st.mini} accessibilityRole="button" accessibilityLabel={`Restore ${v.label}`}>
                <T v="labelMd" color={colors.primary}>Restore</T>
              </Pressable>
              <Pressable onPress={() => deleteVersion(design.id, v.id)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Delete ${v.label}`}>
                <Icon name="delete" size={18} color={colors.error} />
              </Pressable>
            </Row>
            {open === v.id && (
              <View style={{ marginTop: 6, paddingLeft: 26 }}>
                {changes.length ? changes.map((c) => <T color={colors.onSurface} key={c} v="bodySm">• {c}</T>) : <T v="bodySm" color={colors.onSurfaceVariant}>Same as now.</T>}
              </View>
            )}
          </View>
        );
      })}
      <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
        <Button title="Save project file" icon="save" kind="outline" small onPress={() => run(saveProjectFile, 'Project file saved')} />
        <Button title="Open project file" icon="folder_open" kind="outline" small onPress={() => run(openProjectFile, 'Project opened as a new design')} />
      </Row>
    </View>
  );
}

const st = StyleSheet.create({
  input: { flex: 1, borderWidth: 1, borderColor: colors.ghost, borderRadius: radius.base, paddingHorizontal: 10, paddingVertical: 8, color: colors.onSurface, backgroundColor: colors.surfaceLowest },
  row: { borderWidth: 1, borderColor: colors.ghost, borderRadius: radius.base, padding: 10, marginTop: 8, backgroundColor: colors.surfaceLowest },
  mini: { borderWidth: 1, borderColor: colors.primary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
});
