/**
 * Flipkart-style Sort | Filter bar for the Shop page, a filter panel grouped by fabric, colour, rating,
 * discount, boutique and features, and a row of applied filters that each clear with one tap.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { PRICES_HIDDEN } from '@/theme/prices';
import { colors, fonts, radius } from '@/theme';
import type { Product } from '@/data/mock';
import { activeChips, applyFilter, facets, filterCount, NO_FILTER, ShopFilter, toggleIn } from '@/data/shopFilter';
import { Icon } from './Icon';
import { Button, Chip, Row, T } from './ui';

export function SortFilterBar({ sortLabel, onSort, filters, onFilter, open }: { sortLabel?: string; onSort: () => void; filters: number; onFilter: () => void; open: boolean }) {
  return (
    <View style={st.bar}>
      {sortLabel ? (
        <>
          <Pressable style={st.barBtn} onPress={onSort} accessibilityRole="button" accessibilityLabel={`Sort, now ${sortLabel}`}>
            <Icon name="swap_vert" size={18} color={colors.onSurface} />
            <View>
              <T v="labelMd" style={{ fontFamily: fonts.bodySemi }}>Sort</T>
              <T v="labelSm" color={colors.onSurfaceVariant} numberOfLines={1}>{sortLabel}</T>
            </View>
          </Pressable>
          <View style={st.barSep} />
        </>
      ) : null}
      <Pressable style={st.barBtn} onPress={onFilter} accessibilityRole="button" accessibilityLabel={`Filter, ${filters} on`} testID="shop-filter">
        <Icon name="filter_list" size={18} color={open ? colors.maroon : colors.onSurface} />
        <T v="labelMd" style={{ fontFamily: fonts.bodySemi }}>Filter</T>
        {filters ? <View style={st.badge}><T v="labelSm" color="#fff" style={{ fontSize: 10 }}>{filters}</T></View> : null}
      </Pressable>
    </View>
  );
}

export function AppliedFilters({ f, onChange }: { f: ShopFilter; onChange: (f: ShopFilter) => void }) {
  const chips = activeChips(f);
  if (!chips.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 6 }}>
      {chips.map((c) => (
        <Pressable key={c.label} onPress={() => onChange(c.clear(f))} style={st.applied} accessibilityLabel={`Remove ${c.label}`}>
          <T v="labelSm" style={{ fontFamily: fonts.bodySemi }}>{c.label}</T>
          <Icon name="close" size={14} color={colors.onSurfaceVariant} />
        </Pressable>
      ))}
      <Pressable onPress={() => onChange(NO_FILTER)} style={[st.applied, { borderColor: 'transparent' }]}>
        <T v="labelSm" color={colors.maroon} style={{ fontFamily: fonts.bodySemi }}>Clear all</T>
      </Pressable>
    </ScrollView>
  );
}

const SECTIONS = ['Fabric', 'Colour', 'Customer rating', 'Discount', 'Boutique', 'Features'] as const;

export function FilterPanel({ base, value, onApply, onClose }: { base: Product[]; value: ShopFilter; onApply: (f: ShopFilter) => void; onClose: () => void }) {
  const [f, setF] = useState<ShopFilter>(value);
  const [sec, setSec] = useState<(typeof SECTIONS)[number]>('Fabric');
  const fc = useMemo(() => facets(base), [base]);
  const hits = useMemo(() => applyFilter(base, f).length, [base, f]);
  const list = (key: 'fabrics' | 'colors' | 'boutiques', items: { value: string; n: number }[]) => (
    <View style={st.opts}>
      {items.slice(0, 18).map((it) => (
        <Chip key={it.value} label={it.value} count={it.n} active={f[key].includes(it.value)} onPress={() => setF({ ...f, [key]: toggleIn(f[key], it.value) })} />
      ))}
    </View>
  );
  const one = <K extends 'rating' | 'discount'>(key: K, opts: { v: ShopFilter[K]; label: string }[]) => (
    <View style={st.opts}>
      {opts.map((o) => <Chip key={String(o.v)} label={o.label} active={f[key] === o.v} onPress={() => setF({ ...f, [key]: f[key] === o.v ? 0 : o.v })} />)}
    </View>
  );
  return (
    <View style={st.panel} testID="filter-panel">
      <Row style={{ justifyContent: 'space-between', padding: 12, borderBottomWidth: 1, borderColor: colors.hairline }}>
        <T v="titleSm">Filters</T>
        <Row gap={14}>
          <Pressable onPress={() => setF(NO_FILTER)}><T v="labelMd" color={colors.maroon} style={{ fontFamily: fonts.bodySemi }}>Clear all</T></Pressable>
          <Pressable onPress={onClose} accessibilityLabel="Close filters"><Icon name="close" size={20} color={colors.onSurface} /></Pressable>
        </Row>
      </Row>
      <View style={{ flexDirection: 'row', minHeight: 250 }}>
        <View style={st.side}>
          {SECTIONS.filter((s) => (s !== 'Customer rating' || base.some((p) => p.reviews)) && (s !== 'Discount' || !PRICES_HIDDEN)).map((s) => {
            const on = s === sec;
            const n = s === 'Fabric' ? f.fabrics.length : s === 'Colour' ? f.colors.length : s === 'Boutique' ? f.boutiques.length : s === 'Customer rating' ? +!!f.rating : s === 'Discount' ? +!!f.discount : +f.tryOn + +f.custom;
            return (
              <Pressable key={s} onPress={() => setSec(s)} style={[st.sideItem, on && st.sideOn]}>
                <T v="labelMd" color={on ? colors.onSurface : colors.onSurfaceVariant} style={{ fontFamily: on ? fonts.bodySemi : fonts.body }}>{s}</T>
                {n ? <View style={[st.badge, { position: 'relative', top: 0, right: 0 }]}><T v="labelSm" color="#fff" style={{ fontSize: 10 }}>{n}</T></View> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={{ flex: 1, padding: 12 }}>
          {sec === 'Fabric' ? list('fabrics', fc.fabrics) : null}
          {sec === 'Colour' ? list('colors', fc.colors) : null}
          {sec === 'Boutique' ? list('boutiques', fc.boutiques) : null}
          {sec === 'Customer rating' ? one('rating', [{ v: 4.5, label: '4.5★ & above' }, { v: 4, label: '4★ & above' }, { v: 3, label: '3★ & above' }]) : null}
          {sec === 'Discount' ? one('discount', [{ v: 50, label: '50% or more' }, { v: 30, label: '30% or more' }, { v: 20, label: '20% or more' }]) : null}
          {sec === 'Features' ? (
            <View style={st.opts}>
              <Chip label="Try-on ready" icon="checkroom" active={f.tryOn} onPress={() => setF({ ...f, tryOn: !f.tryOn })} />
              <Chip label="Customisable" icon="edit" active={f.custom} onPress={() => setF({ ...f, custom: !f.custom })} />
            </View>
          ) : null}
        </View>
      </View>
      <Row style={{ justifyContent: 'space-between', padding: 12, borderTopWidth: 1, borderColor: colors.hairline }}>
        <View>
          <T v="titleSm">{hits}</T>
          <T v="labelSm" color={colors.onSurfaceVariant}>{hits === 1 ? 'style found' : 'styles found'}</T>
        </View>
        <Button title="Apply" small onPress={() => onApply(f)} />
      </Row>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, marginTop: 10 },
  barBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10 },
  barSep: { width: 1, alignSelf: 'stretch', marginVertical: 8, backgroundColor: colors.hairline },
  badge: { position: 'absolute', top: 6, right: '30%', minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.maroon, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  applied: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  panel: { backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, marginTop: 10, overflow: 'hidden' },
  side: { width: 130, backgroundColor: colors.surface, borderRightWidth: 1, borderColor: colors.hairline },
  sideItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 14, borderLeftWidth: 3, borderLeftColor: 'transparent' },
  sideOn: { backgroundColor: colors.surfaceLowest, borderLeftColor: colors.maroon },
  opts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
