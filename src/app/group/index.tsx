/**
 * Family & Group Outfits: a family, bride squad or team picks one occasion and one colour theme,
 * adds everyone with what they will wear, sees the whole group together, and sends ONE request.
 * One boutique stitches every outfit, so the colours, fabric lot and finish match.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, radius } from '@/theme';
import { BackHeader, Button, Card, Chip, Field, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import FamilyPreview from '@/components/group/FamilyPreview';
import {
  AGE_GROUPS, AgeGroup, groupPrice, Member, OCCASIONS, OccasionId, Outfit, OUTFITS, PRESETS, THEMES,
} from '@/data/groupThemes';
import { useApp } from '@/store/useApp';
import { newRequestId, TEST_MODE, useCustomOrders } from '@/services/customOrders';
import { TestNote } from '@/components/TestNote';
import { rupee } from '@/config/pricing';
import { cleanText } from '@/services/security';
import { groups } from '@/services/api';
import { ensureVerified } from '@/services/verify';

const DEADLINES = ['3 weeks', '1 month', '6 weeks', '2 months'];
const MAX = 30;
let seq = 0;
const newId = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`;
const withIds = (list: Omit<Member, 'id'>[]) => list.map((m) => ({ ...m, id: newId() }));

export default function GroupOutfits() {
  const addReq = useCustomOrders((s) => s.add);
  const me = useApp((s) => s.user?.name);
  const [occasion, setOccasion] = useState<OccasionId>('wedding');
  const [themeId, setThemeId] = useState('royal');
  const [style, setStyle] = useState<'match' | 'coordinate'>('coordinate');
  const [members, setMembers] = useState<Member[]>(() => withIds(PRESETS[1].members));
  const [deadline, setDeadline] = useState(DEADLINES[1]);
  const [oneFabric, setOneFabric] = useState(true);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  // suggested themes for this occasion come first
  const themes = useMemo(() => [...THEMES].sort((a, b) => Number(b.for.includes(occasion)) - Number(a.for.includes(occasion))), [occasion]);
  const price = groupPrice(members);

  const add = (age: AgeGroup) => {
    if (members.length >= MAX) return toast(`Up to ${MAX} people per group`);
    const g = AGE_GROUPS.find((a) => a.id === age)!;
    const n = members.filter((m) => m.age === age).length + 1;
    setMembers([...members, { id: newId(), name: `${g.label} ${n}`, age, outfit: g.outfits[0] }]);
  };
  const update = (id: string, patch: Partial<Member>) => setMembers(members.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const remove = (id: string) => setMembers(members.filter((m) => m.id !== id));

  const submit = async () => {
    if (!(await ensureVerified())) return;
    if (members.length < 2) return toast('Add at least 2 people for a group order');
    const clean = members.map((m) => ({ ...m, name: cleanText(m.name, 40) || AGE_GROUPS.find((a) => a.id === m.age)!.label }));
    const occ = OCCASIONS.find((o) => o.id === occasion)!.label;
    const lines = clean.map((m) => `${m.name}: ${OUTFITS[m.outfit].label}`).join('; ');
    const title = `${occ} theme · ${clean.length} outfits`;
    const spec = { occasion, themeId, style, members: clean, oneFabric };
    setBusy(true);
    try {
      await groups.create({ ...spec, deadline, notes: cleanText(notes, 500) });
    } catch (e) {
      setBusy(false);
      return toast(e instanceof Error ? e.message : 'Could not send — try again');
    }
    const id = newRequestId();
    addReq({
      id, source: 'bid', status: 'requested', boutiqueId: '', boutiqueName: '', customer: me || 'Customer', createdAt: Date.now(), material: { status: 'not_set', note: '' },
      title, budget: [Math.round((price.total * 0.85) / 100) * 100, Math.round((price.total * 1.2) / 100) * 100], deadline,
      preference: 'boutique', notes: cleanText(`${theme.name}, ${style === 'match' ? 'everyone matching' : 'coordinated shades'}${oneFabric ? ', one fabric lot for all' : ''}. ${lines}. ${notes}`, 500),
      group: spec,
    });
    setBusy(false);
    toast(TEST_MODE ? 'Group request saved' : 'Sent to boutiques');
    router.replace({ pathname: '/custom/bids', params: { id } });
  };

  return (
    <Screen
      header={<BackHeader title="Family & Group Outfits" sub="One theme, stitched together" />}
      footer={<Button title={`Get group quotes · ${members.length} outfits`} icon="send" loading={busy} onPress={submit} />}
    >
      {/* the whole group, live */}
      <Card style={{ marginTop: 12, paddingBottom: 6, backgroundColor: theme.light + '55' }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T v="labelMd" color={colors.onSurfaceVariant}>{OCCASIONS.find((o) => o.id === occasion)!.label.toUpperCase()}</T>
            <T v="titleLg">{theme.name}</T>
          </View>
          <Row gap={4}>{[theme.main, theme.accent, theme.light].map((c) => <View key={c} style={[st.dot, { backgroundColor: c }]} />)}</Row>
        </Row>
        <FamilyPreview members={members} theme={theme} mode={style} height={210} />
      </Card>

      <T v="titleSm" style={st.h}>Occasion</T>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {OCCASIONS.map((o) => <Chip key={o.id} label={o.label} icon={o.icon} active={occasion === o.id} onPress={() => setOccasion(o.id)} />)}
      </Row>

      <T v="titleSm" style={st.h}>Colour theme</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 8 }}>
        {themes.map((t) => {
          const on = t.id === themeId;
          return (
            <Pressable key={t.id} onPress={() => setThemeId(t.id)} style={[st.theme, on && { borderColor: colors.primary, borderWidth: 2 }]} accessibilityRole="button" accessibilityLabel={t.name}>
              <View style={st.swatch}>
                <View style={{ flex: 3, backgroundColor: t.main }} />
                <View style={{ flex: 1.2, backgroundColor: t.accent }} />
                <View style={{ flex: 1, backgroundColor: t.light }} />
              </View>
              <T v="labelLg" numberOfLines={2} style={{ marginTop: 6 }}>{t.name}</T>
              {t.for.includes(occasion) ? <Tag label="Suggested" color={colors.primary} bg={colors.primarySoft} style={{ marginTop: 4, alignSelf: 'flex-start' }} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>

      <T v="titleSm" style={st.h}>Style</T>
      <Row gap={10}>
        {([['match', 'Everyone matching', 'Same colour for all', 'content_copy'], ['coordinate', 'Coordinated', 'Same palette, mixed shades', 'palette']] as const).map(([k, l, d, i]) => (
          <Pressable key={k} onPress={() => setStyle(k)} style={[st.opt, style === k && st.optOn]}>
            <Icon name={i} color={colors.primary} />
            <T v="labelLg" style={{ textAlign: 'center' }}>{l}</T>
            <T v="bodySm" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>{d}</T>
          </Pressable>
        ))}
      </Row>

      <Row style={[st.h, { justifyContent: 'space-between' }]}>
        <T v="titleSm">Who's in the group ({members.length})</T>
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8, marginBottom: 10 }}>
        {PRESETS.map((p) => <Chip key={p.label} label={p.label} icon="family_restroom" onPress={() => setMembers(withIds(p.members))} />)}
      </ScrollView>

      {members.map((m) => {
        const g = AGE_GROUPS.find((a) => a.id === m.age)!;
        return (
          <Card key={m.id} style={{ marginBottom: 10 }}>
            <Row gap={10}>
              <View style={st.avatar}><Icon name={g.icon} color={colors.primary} /></View>
              <TextInput value={m.name} onChangeText={(t) => update(m.id, { name: t })} maxLength={40} style={st.name} placeholder="Name" placeholderTextColor={colors.outline} accessibilityLabel="Name" />
              <Pressable onPress={() => remove(m.id)} hitSlop={10} accessibilityLabel={`Remove ${m.name}`}><Icon name="close" color={colors.onSurfaceVariant} /></Pressable>
            </Row>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 10 }}>
              {AGE_GROUPS.map((a) => (
                <Chip key={a.id} label={a.label} active={m.age === a.id} onPress={() => update(m.id, { age: a.id, outfit: a.outfits.includes(m.outfit) ? m.outfit : a.outfits[0] })} />
              ))}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 8 }}>
              {g.outfits.map((o: Outfit) => (
                <Chip key={o} label={`${OUTFITS[o].label} · ${rupee(OUTFITS[o].price)}`} active={m.outfit === o} onPress={() => update(m.id, { outfit: o })} />
              ))}
            </ScrollView>
          </Card>
        );
      })}
      <T v="labelMd" color={colors.onSurfaceVariant} style={{ marginBottom: 8 }}>Add a person</T>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {AGE_GROUPS.map((a) => <Chip key={a.id} label={a.label} icon="person_add" onPress={() => add(a.id)} />)}
      </Row>

      <Card style={{ marginTop: 18 }}>
        <T v="titleSm">Price guide</T>
        <Row style={st.line}><T v="bodyMd" color={colors.onSurfaceVariant}>{members.length} outfits (typical stitching)</T><Num v="bodyMd">{rupee(price.subtotal)}</Num></Row>
        {price.pct ? (
          <Row style={st.line}><T v="bodyMd" color={colors.success}>Group discount ({Math.round(price.pct * 100)}%)</T><Num v="bodyMd" color={colors.success}>− {rupee(price.discount)}</Num></Row>
        ) : (
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>Add {3 - members.length} more {3 - members.length === 1 ? 'person' : 'people'} for 5% off.</T>
        )}
        <Row style={[st.line, { marginTop: 8 }]}><T v="titleSm">Estimated total</T><Num v="titleSm" color={colors.primary}>≈ {rupee(price.total)}</Num></Row>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>3–4 people 5% off · 5–7 people 10% · 8 or more 15%. Boutiques send the final quote.</T>
      </Card>

      <T v="titleSm" style={st.h}>Need it in</T>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>{DEADLINES.map((x) => <Chip key={x} label={x} active={deadline === x} onPress={() => setDeadline(x)} />)}</Row>

      <Pressable onPress={() => setOneFabric(!oneFabric)} style={[st.toggle, oneFabric && st.optOn]} accessibilityRole="checkbox" accessibilityState={{ checked: oneFabric }}>
        <Icon name={oneFabric ? 'check_box' : 'check_box_outline_blank'} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <T v="labelLg">One fabric lot for everyone</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>Cut from the same roll, so every shade matches exactly.</T>
        </View>
      </Pressable>
      <Field style={{ marginTop: 14 }} label="Notes for the boutique (optional)" placeholder="Motif, embroidery, who needs a home fitting…" value={notes} onChangeText={setNotes} multiline maxLength={500} />
      <Notice style={{ marginTop: 14 }} icon="straighten" title="Measurements" text="Add each person's measurements later, or the boutique takes them at a fitting or home visit." />
      <TestNote about="request" style={{ marginTop: 10 }} />
      <Notice style={{ marginTop: 10, marginBottom: 8 }} icon="shield" title="Escrow protected" text="You pay only after you pick a quote. The money is held and released step by step as you approve." />
    </Screen>
  );
}

const st = StyleSheet.create({
  h: { marginTop: 18, marginBottom: 8 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' },
  theme: { width: 128, padding: 10, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  swatch: { height: 44, borderRadius: radius.base, overflow: 'hidden', flexDirection: 'row' },
  opt: { flex: 1, alignItems: 'center', gap: 4, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  optOn: { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: colors.primarySoft },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, color: colors.onSurface, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.outlineVariant },
  line: { justifyContent: 'space-between', marginTop: 6 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
});
