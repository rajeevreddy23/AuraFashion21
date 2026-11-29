/** Model library UI shared by the shopper page (/models) and the boutique page (/boutique/models). */
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { Button, Check, Notice, Row, T, toast } from './ui';
import { Icon } from './Icon';
import { pickPhoto } from '@/services/photo';
import { deleteModel, saveModel, useModelAccess, useModelLibrary, useMyModels } from '@/services/modelLibrary';

export function ModelLibrary() {
  const { canAdd, limit, boutique } = useModelAccess();
  const models = useMyModels();
  const defaultId = useModelLibrary((s) => s.defaultId);
  const setDefault = useModelLibrary((s) => s.setDefault);
  const [photo, setPhoto] = useState<string>();
  const [label, setLabel] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const full = models.length >= limit;

  const choose = async (camera: boolean) => {
    try { const u = await pickPhoto(camera); if (u) setPhoto(u); } catch (e) { toast((e as Error).message); }
  };
  const save = async () => {
    if (!photo) return toast('Choose a photo first');
    if (label.trim().length < 1) return toast(boutique ? 'Add the model name and size' : 'Add a name, e.g. "Me — size M"');
    if (!consent) return toast(boutique ? 'Confirm you hold a signed model release' : 'Confirm the person agreed and is 18+');
    setBusy(true);
    try {
      await saveModel(photo, label.trim().slice(0, 60), consent);
      setPhoto(undefined); setLabel(''); setConsent(false);
      toast('Model saved');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 10 }}>
        {boutique
          ? 'Upload the models who wear your collection. Use them to create try-on previews of your dresses for your listings.'
          : 'Save photos of yourself or family once, then try any dress on them without uploading again.'}
      </T>

      {!canAdd ? (
        <View style={st.locked}>
          <Icon name="lock_outline" size={20} color={colors.onSurface} />
          <View style={{ flex: 1 }}>
            <T v="titleSm">For members</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>Saving models unlocks after your first purchase — a wallet top-up from ₹50, a try-on, or any order.</T>
            <Button title="Add money" small kind="outline" style={{ alignSelf: 'flex-start', marginTop: 10 }} onPress={() => router.push('/wallet')} />
          </View>
        </View>
      ) : full ? (
        <Notice tone="grey" style={{ marginTop: 14 }} text={`You have ${limit} of ${limit} models. Delete one to add another.`} />
      ) : (
        <View style={st.form}>
          <Row gap={12}>
            <Pressable style={st.pick} onPress={() => choose(false)} accessibilityLabel="Choose photo">
              {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <Icon name="add_a_photo" size={24} color={colors.onSurfaceVariant} />}
            </Pressable>
            <View style={{ flex: 1, gap: 8 }}>
              <TextInput value={label} onChangeText={setLabel} maxLength={60} placeholder={boutique ? 'Model name & size, e.g. Riya (S)' : 'Name, e.g. Me — size M'} placeholderTextColor={colors.outline} style={st.input} />
              <Row gap={8}>
                <Button title="Gallery" small kind="outline" style={{ flex: 1 }} onPress={() => choose(false)} />
                <Button title="Camera" small kind="outline" style={{ flex: 1 }} onPress={() => choose(true)} />
              </Row>
            </View>
          </Row>
          <View style={{ marginTop: 10 }}>
            <Check checked={consent} onPress={() => setConsent(!consent)}
              label={boutique ? 'I hold a signed model release for this person (18+) to use this photo for try-on previews.' : 'This is me, or the person agreed to this and is 18+.'} />
          </View>
          <Button title="Save model" style={{ marginTop: 12 }} loading={busy} onPress={save} />
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>Location data is removed. Only you can see or use these photos. {models.length}/{limit} saved.</T>
        </View>
      )}

      <View style={st.grid}>
        {models.map((m) => (
          <View key={m.id} style={st.card}>
            <View style={st.img}><Image source={{ uri: m.url }} style={StyleSheet.absoluteFill} resizeMode="cover" /></View>
            <T v="titleSm" numberOfLines={1} style={{ marginTop: 8 }}>{m.label}</T>
            <Row gap={6} style={{ marginTop: 8 }}>
              <Button title={defaultId === m.id ? 'Selected' : 'Use'} small kind={defaultId === m.id ? 'primary' : 'outline'} style={{ flex: 1 }}
                onPress={() => { setDefault(m.id); toast(boutique ? 'Model selected — open a dress and tap Try On' : 'Selected for your next try-on'); }} />
              <Pressable onPress={() => deleteModel(m.id).catch(() => toast('Could not delete'))} style={st.del} accessibilityLabel={`Delete ${m.label}`}>
                <Icon name="delete_outline" size={18} color={colors.error} />
              </Pressable>
            </Row>
          </View>
        ))}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  locked: { flexDirection: 'row', gap: 12, marginTop: 14, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  form: { marginTop: 14, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  pick: { width: 84, height: 112, borderRadius: radius.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outlineVariant, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  input: { borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 9, color: colors.onSurface, backgroundColor: colors.surface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  card: { width: '47%', flexGrow: 1 },
  img: { height: 200, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.surfaceLow },
  del: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.hairline, borderRadius: radius.sm },
});
