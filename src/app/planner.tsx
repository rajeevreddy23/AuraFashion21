/** Occasion planner: every function with its date, the outfit for it, and what the whole thing costs. */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, fonts, GENZ, pal, radius } from '@/theme';
import { BackHeader, Button, Chip, Row, Screen, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { ProductArt } from '@/components/shop';
import { useCatalogue } from '@/components/home/StoreFront';
import { useWide } from '@/components/Nav';
import { hasPhoto, Head, INK, MUTED, Round, Sheet } from '@/components/next/kit';
import { countdown, dayKey, EMPTY_PLAN, fromPreset, parseDay, PlanEvent, planTotal, PRESETS, sorted, suggestFor, toIcs } from '@/smart/planner';
import { OCCASION_NAME, OccasionKey } from '@/smart/search';
import { saveFile } from '@/studio/saveFile';
import { rupee } from '@/config/pricing';
import { priceText } from '@/data/price';
import { useApp } from '@/store/useApp';
import { PRICES_HIDDEN } from '@/theme/prices';
import { useShop } from '@/store/useShop';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const nice = (k: string) => { const d = parseDay(k); return d ? `${DAYS[d.getDay()].slice(0, 3)}, ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}` : k; };
/** the colour of the day's flag */
const TINT: Record<OccasionKey, string> = { wedding: '#8E1B2E', haldi: '#E0A91B', mehendi: '#3E7A45', sangeet: '#8A3FA0', reception: '#1F3A6E', festive: '#C9562B', party: '#C2256B', daily: '#4F7C8A', office: '#4A4F5C', festival: '#5B2EFF', gym: '#1E7B4F', date: '#B5506A' };

function Calendar({ value, onPick }: { value?: string; onPick: (k: string) => void }) {
  const now = new Date(), today = dayKey(now);
  const start = (value && parseDay(value)) || now;
  const [m, setM] = useState(new Date(start.getFullYear(), start.getMonth(), 1));
  const lead = m.getDay(), count = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const first = m.getFullYear() === now.getFullYear() && m.getMonth() === now.getMonth();
  const move = (n: number) => setM(new Date(m.getFullYear(), m.getMonth() + n, 1));
  return (
    <View>
      <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <Round icon="chevron_left" label="Previous month" size={42} bg={colors.surfaceLow} fg={first ? colors.outlineVariant : INK} onPress={() => { if (!first) move(-1); }} />
        <Text style={s.month}>{MONTHS[m.getMonth()]} {m.getFullYear()}</Text>
        <Round icon="chevron_right" label="Next month" size={42} bg={colors.surfaceLow} fg={INK} onPress={() => move(1)} />
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {DAYS.map((d) => <Text key={d} style={s.wd}>{d.slice(0, 2)}</Text>)}
        {Array.from({ length: lead }, (_, i) => <View key={`x${i}`} style={s.cell} />)}
        {Array.from({ length: count }, (_, i) => {
          const k = dayKey(new Date(m.getFullYear(), m.getMonth(), i + 1)), past = k < today, on = k === value;
          return (
            <Pressable key={k} disabled={past} onPress={() => onPick(k)} style={s.cell} accessibilityRole="button" accessibilityLabel={`${i + 1} ${MONTHS[m.getMonth()]}`} accessibilityState={{ selected: on, disabled: past }}>
              <View style={[s.day, on && { backgroundColor: colors.primary }]}><Text style={[s.dayT, past && { color: colors.outlineVariant }, on && { color: '#fff' }]}>{i + 1}</Text></View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

type Open = { kind: 'date'; id: string } | { kind: 'outfit'; id: string } | { kind: 'add' } | { kind: 'start'; preset: number } | null;

export default function Planner() {
  const plan = useShop((x) => x.plan);
  const setPlan = useShop((x) => x.setPlan);
  const list = useCatalogue();
  const products = useApp((x) => x.products);
  const wide = useWide();
  const [open, setOpen] = useState<Open>(null);
  // arriving from a product page: the piece waits here until a day is picked for it
  const { p: sent } = useLocalSearchParams<{ p?: string }>();
  const [waiting, setWaiting] = useState<string | undefined>(sent);
  const [sure, setSure] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<OccasionKey>('party');
  const presets = PRESETS[GENZ ? 'genz' : 'classic'];
  const get = (id?: string) => (id ? products.find((p) => p.id === id) : undefined);
  const events = useMemo(() => sorted(plan.events), [plan.events]);
  const t = planTotal(plan, (id) => { const p = get(id); return p && (p.price ?? 0); });
  const unpriced = plan.events.filter((e) => { const p = get(e.productId); return p && p.price === undefined; }).length;
  const patch = (id: string, p: Partial<PlanEvent>) => setPlan((x) => ({ ...x, events: x.events.map((e) => (e.id === id ? { ...e, ...p } : e)) }));
  const cur = open && 'id' in open ? plan.events.find((e) => e.id === open.id) : undefined;
  const picks = useMemo(() => (open?.kind === 'outfit' && cur ? suggestFor(cur, plan, list, 18) : []), [open, cur, plan, list]);
  const nextUp = events.find((e) => countdown(e.date) !== 'Done');
  const over = t.left !== null && t.left < 0;
  const exportIcs = async () => { try { await saveFile('dressmate-plan.ics', toIcs(plan, (id) => get(id)?.title), 'text/calendar'); toast('Calendar file ready. Open it to add the dates.'); } catch { toast('Could not make the calendar file'); } };

  const piece = get(waiting);
  const sheets = (
    <>
      <Sheet open={!!piece && events.length > 0 && !open} onClose={() => setWaiting(undefined)} title="Which day is it for?">
        <Text style={[s.sub, { marginBottom: 8 }]}>{piece?.title}</Text>
        {events.map((e) => (
          <Pressable key={e.id} onPress={() => { patch(e.id, { productId: waiting }); setWaiting(undefined); }} style={s.pick} accessibilityRole="button">
            <View style={[s.pickDot, { backgroundColor: TINT[e.kind] }]} />
            <Text style={[s.eName, { flex: 1 }]}>{e.name}</Text>
            <Text style={s.sub}>{e.productId ? 'Replaces the outfit there' : nice(e.date)}</Text>
          </Pressable>
        ))}
      </Sheet>
      <Sheet open={open?.kind === 'start'} onClose={() => setOpen(null)} title={open?.kind === 'start' && presets[open.preset].rows.length > 2 && !GENZ ? 'When is the main day?' : 'Which day?'}>
        {open?.kind === 'start' ? <Calendar onPick={(k) => { const p = presets[open.preset]; setPlan((x) => ({ ...x, title: p.name, events: fromPreset(p.rows, k) })); setOpen(null); }} /> : null}
      </Sheet>
      <Sheet open={open?.kind === 'date' && !!cur} onClose={() => setOpen(null)} title={cur ? cur.name : ''}>
        {cur ? <Calendar value={cur.date} onPick={(k) => { patch(cur.id, { date: k }); setOpen(null); }} /> : null}
      </Sheet>
      <Sheet open={open?.kind === 'outfit' && !!cur} onClose={() => setOpen(null)} title={cur ? `Outfits for ${cur.name}` : ''}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 }}>
          {picks.map((p) => {
            const on = cur?.productId === p.id;
            return (
              <Pressable key={p.id} onPress={() => { patch(cur!.id, { productId: p.id }); setOpen(null); }} style={{ width: '33.33%', padding: 5 }} accessibilityRole="button" accessibilityLabel={`Wear ${p.title}, ${priceText(p)}`}>
                <Photo src={p.image} label={p.title} rounded={12} style={[{ width: '100%', aspectRatio: 0.76 }, on && { borderWidth: 3, borderColor: colors.primary }]} art={hasPhoto(p) ? undefined : <ProductArt p={p} />} />
                <Text style={s.pt} numberOfLines={1}>{p.title}</Text><Text style={s.pp}>{priceText(p)}</Text>
              </Pressable>
            );
          })}
        </View>
        {picks.length ? null : <Text style={s.sub}>Nothing in the shop suits this yet.</Text>}
        <Button title="Search for something else" kind="outline" style={{ marginTop: 12 }} onPress={() => { setOpen(null); router.push('/search'); }} />
      </Sheet>
      <Sheet open={open?.kind === 'add'} onClose={() => setOpen(null)} title="Add a day">
        <TextInput value={name} onChangeText={setName} maxLength={40} placeholder="Name, such as Engagement" placeholderTextColor={MUTED} accessibilityLabel="Name of the day" style={s.field} />
        <Row gap={6} style={{ flexWrap: 'wrap', marginVertical: 12 }}>{(Object.keys(OCCASION_NAME) as OccasionKey[]).map((k) => <Chip key={k} label={OCCASION_NAME[k]} active={kind === k} onPress={() => setKind(k)} />)}</Row>
        <Calendar onPick={(k) => { setPlan((x) => ({ ...x, events: [...x.events, { id: `m${Date.now().toString(36)}`, name: name.trim() || OCCASION_NAME[kind], kind, date: k }].slice(0, 20) })); setName(''); setOpen(null); }} />
        <Text style={[s.sub, { textAlign: 'center' }]}>Pick the date to add it.</Text>
      </Sheet>
    </>
  );

  if (!events.length) {
    return (
      <Screen header={<BackHeader title={GENZ ? 'Outfit planner' : 'Wedding planner'} />}>
        <Text style={[s.lead, wide && { fontSize: 52, lineHeight: 56 }]}>{GENZ ? 'Big week coming? Plan every fit.' : 'Every function, one plan.'}</Text>
        <Text style={[s.sub, { fontSize: 15.5, lineHeight: 23, maxWidth: 520, marginTop: 8 }]}>Pick the occasion and the date. We lay out the days, {PRICES_HIDDEN ? 'and suggest an outfit for each one.' : 'suggest an outfit for each one and keep count of the budget.'}</Text>
        {piece ? <Text style={[s.sub, { color: colors.primary, fontSize: 15, marginTop: 10 }]}>{piece.title} is ready to add once you pick a date.</Text> : null}
        <View style={[{ gap: 12, marginTop: 24 }, wide && { flexDirection: 'row' }]}>
          {presets.map((p, i) => (
            <Pressable key={p.id} onPress={() => setOpen({ kind: 'start', preset: i })} style={({ pressed }) => [s.preset, wide && { flex: 1, minHeight: 200 }, { backgroundColor: GENZ ? [pal.butter, pal.bubble, pal.sky][i] : ['#6E1622', '#0D3A30', '#371044'][i], opacity: pressed ? 0.9 : 1 }]} accessibilityRole="button">
              <Icon name={p.icon} size={28} color={GENZ ? INK : '#E3C48A'} />
              <View><Text style={[s.pTitle, { color: GENZ ? INK : '#fff' }]}>{p.name}</Text><Text style={[s.sub, { color: GENZ ? INK : 'rgba(255,255,255,0.8)' }]}>{p.sub}</Text></View>
            </Pressable>
          ))}
        </View>
        <Button title="Start with a blank plan" kind="ghost" style={{ marginTop: 14, alignSelf: 'flex-start' }} onPress={() => setOpen({ kind: 'add' })} />
        {sheets}
      </Screen>
    );
  }

  return (
    <Screen header={<BackHeader title={plan.title || 'Your plan'} sub={nextUp ? `${nextUp.name}: ${countdown(nextUp.date).toLowerCase()}` : undefined} />}>
      <View style={[{ gap: 20, paddingTop: 10 }, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        <View style={{ flex: wide ? 1.7 : undefined, gap: 12 }}>
          {events.map((e) => {
            const p = get(e.productId);
            const d = parseDay(e.date)!;
            return (
              <View key={e.id} style={s.ev}>
                <Pressable onPress={() => setOpen({ kind: 'date', id: e.id })} style={[s.flag, { backgroundColor: TINT[e.kind] }]} accessibilityRole="button" accessibilityLabel={`Change the date of ${e.name}, now ${nice(e.date)}`}>
                  <Text style={s.fD}>{DAYS[d.getDay()].slice(0, 3)}</Text><Text style={s.fN}>{d.getDate()}</Text><Text style={s.fD}>{MONTHS[d.getMonth()].slice(0, 3)}</Text>
                </Pressable>
                <View style={{ flex: 1, minWidth: 0, paddingVertical: 12, justifyContent: 'space-between' }}>
                  <View><Text style={s.eName} numberOfLines={1}>{e.name}</Text><Text style={s.sub}>{countdown(e.date)}</Text></View>
                  {p ? <Text style={[s.sub, { color: INK }]} numberOfLines={2}>{p.title}, {priceText(p)}</Text> : null}
                  <Row gap={14}>
                    <Pressable onPress={() => setOpen({ kind: 'outfit', id: e.id })} hitSlop={8} style={s.linkB} accessibilityRole="button" accessibilityLabel={`${p ? 'Change' : 'Choose'} the outfit for ${e.name}`}><Text style={s.link}>{p ? 'Change outfit' : 'Choose outfit'}</Text></Pressable>
                    <Pressable onPress={() => setPlan((x) => ({ ...x, events: x.events.filter((y) => y.id !== e.id) }))} hitSlop={8} style={s.linkB} accessibilityRole="button" accessibilityLabel={`Remove ${e.name}`}><Text style={[s.link, { color: MUTED }]}>Remove</Text></Pressable>
                  </Row>
                </View>
                <Pressable onPress={() => (p ? router.push(`/product/${p.id}`) : setOpen({ kind: 'outfit', id: e.id }))} style={s.evImg} accessibilityLabel={p ? `Open ${p.title}` : `Choose an outfit for ${e.name}`}>
                  {p ? <Photo src={p.image} label={p.title} style={{ flex: 1 }} art={hasPhoto(p) ? undefined : <ProductArt p={p} />} /> : <View style={s.hole}><Icon name="add" size={26} color={MUTED} /></View>}
                </Pressable>
              </View>
            );
          })}
          <Button title="Add a day" icon="add" kind="outline" onPress={() => setOpen({ kind: 'add' })} />
        </View>
        <View style={[s.side, wide && { flex: 1 }]}>
          {PRICES_HIDDEN ? <Head title="Your plan" /> : (
            <>
              <Head title="Budget" />
              <Row gap={6} style={s.budget}>
                <Text style={s.rs}>₹</Text>
                <TextInput value={plan.budget ? plan.budget.toLocaleString('en-IN') : ''} onChangeText={(v) => { const n = Math.min(9999999, parseInt(v.replace(/\D/g, ''), 10) || 0); setPlan((x) => ({ ...x, budget: n })); }} keyboardType="number-pad" placeholder="Set a budget" placeholderTextColor={MUTED} accessibilityLabel="Total budget in rupees" style={[s.bIn, { outlineStyle: 'none' } as object]} />
              </Row>
              {plan.budget ? <View style={s.bar}><View style={{ height: 8, borderRadius: 4, width: `${Math.min(100, (t.spent / plan.budget) * 100)}%`, backgroundColor: over ? colors.maroon : colors.primary }} /></View> : null}
            </>
          )}
          <Row style={{ justifyContent: 'space-between', marginTop: 12 }}><Text style={s.sub}>Outfits chosen</Text><Text style={s.num}>{t.done} of {events.length}</Text></Row>
          {PRICES_HIDDEN ? null : (
            <>
              <Row style={{ justifyContent: 'space-between', marginTop: 6 }}><Text style={s.sub}>Total so far</Text><Text style={s.num}>{rupee(t.spent)}</Text></Row>
              {unpriced ? <Text style={[s.sub, { marginTop: 6 }]}>{unpriced} {unpriced === 1 ? 'outfit has' : 'outfits have'} no price yet and {unpriced === 1 ? 'is' : 'are'} not in this total</Text> : null}
              {t.left !== null ? <Row style={{ justifyContent: 'space-between', marginTop: 6 }}><Text style={s.sub}>{over ? 'Over budget by' : 'Left to spend'}</Text><Text style={[s.num, over && { color: colors.maroon }]}>{rupee(Math.abs(t.left))}</Text></Row> : null}
            </>
          )}
          <Button title="Fill the empty days for me" style={{ marginTop: 16 }} disabled={t.done === events.length} onPress={() => setPlan((x) => { let next = x; for (const e of sorted(x.events)) if (!e.productId) { const best = suggestFor(e, next, list, 1)[0]; if (best) next = { ...next, events: next.events.map((y) => (y.id === e.id ? { ...y, productId: best.id } : y)) }; } return next; })} />
          <Button title="Add to my calendar" icon="event" kind="outline" style={{ marginTop: 10 }} onPress={exportIcs} />
          <Button title="Dress the whole family to match" kind="ghost" style={{ marginTop: 6 }} onPress={() => router.push('/group')} />
          <Button title={sure ? 'Tap again to clear this plan' : 'Start a new plan'} kind="ghost" onPress={() => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return; } setSure(false); setPlan(() => EMPTY_PLAN); }} />
        </View>
      </View>
      {sheets}
    </Screen>
  );
}
const s = StyleSheet.create({
  lead: { fontFamily: GENZ ? fonts.display : fonts.serif, fontSize: 38, lineHeight: 41, letterSpacing: GENZ ? -1.6 : 0, color: INK, marginTop: 14, maxWidth: 640 },
  sub: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19, color: MUTED },
  preset: { borderRadius: 22, padding: 22, minHeight: 132, justifyContent: 'space-between' },
  pTitle: { fontFamily: GENZ ? fonts.headExtra : fonts.serif, fontSize: GENZ ? 21 : 28, lineHeight: GENZ ? 26 : 31 },
  month: { fontFamily: fonts.bodyBold, fontSize: 15.5, color: INK },
  wd: { width: '14.28%', textAlign: 'center', fontFamily: fonts.bodyMedium, fontSize: 12, color: MUTED, paddingVertical: 6 },
  cell: { width: '14.28%', height: 46, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dayT: { fontFamily: fonts.bodySemi, fontSize: 15, color: INK },
  ev: { flexDirection: 'row', gap: 14, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceLowest, borderWidth: 1, borderColor: colors.hairline, minHeight: 142 },
  flag: { width: 66, alignItems: 'center', justifyContent: 'center' },
  fD: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: 'rgba(255,255,255,0.9)' },
  fN: { fontFamily: GENZ ? fonts.display : fonts.serif, fontSize: 34, lineHeight: 38, color: '#fff' },
  eName: { fontFamily: GENZ ? fonts.headExtra : fonts.serif, fontSize: GENZ ? 18 : 24, lineHeight: GENZ ? 23 : 27, color: INK },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderTopWidth: 1, borderTopColor: colors.hairline },
  pickDot: { width: 14, height: 14, borderRadius: 7 },
  evImg: { width: 104 },
  hole: { flex: 1, backgroundColor: colors.surfaceLow, alignItems: 'center', justifyContent: 'center' },
  linkB: { minHeight: 32, justifyContent: 'center' },
  link: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: colors.primary },
  side: { borderRadius: radius.lg, padding: 18, backgroundColor: colors.surfaceLow },
  budget: { height: 54, borderRadius: radius.md, borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: '#fff', paddingHorizontal: 14 },
  rs: { fontFamily: fonts.bodyBold, fontSize: 19, color: INK },
  bIn: { flex: 1, minWidth: 0, height: '100%', fontFamily: fonts.bodyBold, fontSize: 19, color: INK },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.09)', marginTop: 14, overflow: 'hidden' },
  num: { fontFamily: fonts.bodyBold, fontSize: 15, color: INK },
  field: { height: 50, borderRadius: radius.md, borderWidth: 1, borderColor: colors.inputBorder, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 16, color: INK },
  pt: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: INK, marginTop: 5 },
  pp: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: INK },
});
