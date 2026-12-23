/** Look cards: turn any piece into a poster, an invitation, a ticket… and save or share the picture. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, fonts, GENZ, radius } from '@/theme';
import { BackHeader, Button, Chip, Row, Screen, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useCatalogue } from '@/components/home/StoreFront';
import { useWide } from '@/components/Nav';
import { hasPhoto, Head, INK, isBundled, MUTED } from '@/components/next/kit';
import { CARD_FONTS, CardData, drawCard, GROUNDS, loadImage, SizeKey, SIZES, TemplateKey, TEMPLATES } from '@/smart/lookcards';
import { FAMILY_INFO, familyOf } from '@/smart/colour';
import { shareLink } from '@/smart/share';
import { toUrl } from '@/services/freeTryOn';
import { CUTS } from '@/data/images.cut';
import { rupee } from '@/config/pricing';
import { useApp } from '@/store/useApp';
import { PRICES_HIDDEN } from '@/theme/prices';
import { useShop } from '@/store/useShop';

const WEB = Platform.OS === 'web';

export default function LookCard() {
  const params = useLocalSearchParams<{ p?: string }>();
  const all = useCatalogue();
  const products = useApp((s) => s.products);
  const wish = useApp((s) => s.wishlist);
  const recent = useShop((s) => s.recent);
  const wide = useWide();
  const { width, height } = useWindowDimensions();
  const choices = useMemo(() => {
    const own = [...wish, ...recent].flatMap((id) => products.find((x) => x.id === id) ?? []);
    return [...new Map([...own, ...all.filter(isBundled), ...all].filter(hasPhoto).map((x) => [x.id, x])).values()].slice(0, 30);
  }, [wish, recent, products, all]);
  const [pid, setPid] = useState(params.p ?? choices[0]?.id);
  const p = products.find((x) => x.id === pid) ?? choices[0];
  const [tpl, setTpl] = useState<TemplateKey>(GENZ ? 'drop' : 'jharokha');
  const [size, setSize] = useState<SizeKey>('story');
  const [ground, setGround] = useState(GENZ ? GROUNDS[5] : GROUNDS[0]);
  const [line, setLine] = useState<string | null>(null);
  const [sub, setSub] = useState<string | null>(null);
  const [price, setPrice] = useState(true);
  const [out, setOut] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const pics = useRef(new Map<string, Promise<HTMLImageElement>>());
  const title = line ?? TEMPLATES.find((t) => t.id === tpl)!.line;
  const under = sub ?? p?.title ?? '';

  useEffect(() => {
    if (!WEB || !p) return;
    let live = true;
    const get = (src: string, cut = false) => {
      const url = toUrl(cut && src in CUTS ? CUTS[src] : src);
      if (!url) return Promise.reject(new Error('photo'));
      if (!pics.current.has(url)) pics.current.set(url, loadImage(url));
      return pics.current.get(url)!;
    };
    const t = setTimeout(async () => {
      try {
        const extra = tpl === 'contact' ? (p.gallery ?? []).filter((g) => !/techpack|views|-sw-|seasons/.test(g)).slice(0, 4) : [];
        const [photo, more] = await Promise.all([get(p.image, tpl !== 'contact'), Promise.all(extra.map((g) => get(g).catch(() => null))), ...CARD_FONTS.map((f) => document.fonts.load(`40px ${f}`))]);
        if (!live) return;
        const v = p.variants[0]?.color;
        const cv = (canvas.current ??= document.createElement('canvas'));
        const d: CardData = { p, line: title.trim() || ' ', sub: under, ground, price: price && p.price !== undefined ? rupee(p.price) : '', colourName: p.color, hex: v && /^#[0-9a-f]{6}$/i.test(v) && v !== '#C98C8F' ? v : FAMILY_INFO[familyOf(p.color)].swatch, photo, more: more.filter((m): m is HTMLImageElement => !!m), cutout: p.image in CUTS && tpl !== 'contact' };
        drawCard(cv, tpl, size, d);
        setOut(cv.toDataURL('image/jpeg', 0.86));
        setFailed(false);
      } catch { if (live) setFailed(true); }
    }, 120);
    return () => { live = false; clearTimeout(t); };
  }, [p, tpl, size, ground, title, under, price]);

  if (!p) return <Screen header={<BackHeader title="Look cards" />}><Text style={s.note}>The shop is empty right now.</Text></Screen>;

  const file = () => new Promise<File>((ok, no) => canvas.current?.toBlob((b) => (b ? ok(new File([b], `dressmate-${tpl}-${p.id}.png`, { type: 'image/png' })) : no(new Error('blank'))), 'image/png'));
  // These cards are made from the shop's own photos to be passed around, so they are free to save (unlike try-on and design images).
  const save = async () => { try { const f = await file(); const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Card saved to your downloads'); } catch { toast('This photo could not be saved. Try another piece.'); } };
  const share = async () => {
    try {
      const f = await file();
      const nav = navigator as Navigator & { canShare?: (d: object) => boolean; share?: (d: object) => Promise<void> };
      if (nav.canShare?.({ files: [f] })) { await nav.share!({ files: [f], title, text: under }); return; }
      await shareLink(p.title, `/product/${p.id}`);
    } catch (e) { if ((e as Error).name !== 'AbortError') toast('Sharing is not available here. Save the card instead.'); }
  };
  const { w, h } = SIZES[size];
  const pw = wide ? Math.min(420, (height - 150) * (w / h)) : Math.min(width - 32, height * 0.52 * (w / h));

  const preview = (
    <View style={{ alignItems: 'center' }}>
      <View style={[s.frame, { width: pw, height: pw * (h / w) }]}>
        {WEB ? (out && !failed ? <Image source={{ uri: out }} style={{ width: '100%', height: '100%' }} accessibilityLabel={`${TEMPLATES.find((t) => t.id === tpl)!.name} card for ${p.title}`} /> : <View style={s.wait}><Text style={s.note}>{failed ? 'This photo will not load. Pick another piece.' : 'Drawing your card'}</Text></View>)
          : <Photo src={p.image} label={p.title} style={{ flex: 1 }}><View style={[s.cap, { backgroundColor: ground }]}><Text style={s.capT}>{title}</Text></View></Photo>}
      </View>
      <Row gap={10} style={{ marginTop: 14 }}>
        {WEB ? <Button title="Save picture" icon="download" onPress={save} disabled={!out || failed} /> : null}
        <Button title="Share" icon="share" kind="outline" onPress={WEB ? share : () => shareLink(title, `/product/${p.id}`, `${title}\n${under}`)} />
      </Row>
      {WEB ? null : <Text style={[s.note, { marginTop: 10, textAlign: 'center' }]}>Templates and picture download work on the Dressmate website. Here you can share the look with a link.</Text>}
    </View>
  );
  const controls = (
    <View style={{ gap: 22, flex: wide ? 1 : undefined, minWidth: 0 }}>
      {WEB ? (
        <>
          <View>
            <Head title="Template" />
            <Row gap={8} style={{ flexWrap: 'wrap' }}>{TEMPLATES.map((t) => <Chip key={t.id} label={t.name} active={t.id === tpl} onPress={() => setTpl(t.id)} />)}</Row>
          </View>
          <View>
            <Head title="Background" />
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {GROUNDS.map((g) => <Pressable key={g} onPress={() => setGround(g)} style={[s.g, { backgroundColor: g }, g === ground && s.gOn]} accessibilityRole="button" accessibilityLabel={`Background ${GROUNDS.indexOf(g) + 1}`} accessibilityState={{ selected: g === ground }}>{g === ground ? <Icon name="check" size={18} color={GROUNDS.indexOf(g) > 4 ? '#111' : '#fff'} /> : null}</Pressable>)}
            </Row>
          </View>
        </>
      ) : null}
      <View>
        <Head title="Words" />
        <TextInput value={title} onChangeText={setLine} maxLength={60} accessibilityLabel="Main line" style={s.in} />
        <TextInput value={under} onChangeText={setSub} maxLength={70} accessibilityLabel="Second line" style={[s.in, { marginTop: 8 }]} />
        <Row gap={8} style={{ marginTop: 10, flexWrap: 'wrap' }}>
          {PRICES_HIDDEN ? null : <Chip label="Show price" icon={price ? 'check' : undefined} active={price} onPress={() => setPrice(!price)} />}
          {WEB ? (Object.keys(SIZES) as SizeKey[]).map((k) => <Chip key={k} label={SIZES[k].name} active={k === size} onPress={() => setSize(k)} />) : null}
        </Row>
      </View>
      <View>
        <Head title="Piece" more={() => router.push('/search')} moreLabel="Search" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {choices.map((x) => <Pressable key={x.id} onPress={() => { setPid(x.id); setSub(null); }} style={[s.th, x.id === p.id && { borderColor: colors.primary }]} accessibilityRole="button" accessibilityLabel={x.title} accessibilityState={{ selected: x.id === p.id }}><Photo src={x.image} label={x.title} rounded={8} style={{ width: 64, height: 84 }} /></Pressable>)}
        </ScrollView>
      </View>
    </View>
  );
  return (
    <Screen header={<BackHeader title={GENZ ? 'Look cards' : 'Look cards'} sub={wide ? 'Make a poster of any piece, ready to post' : undefined} />}>
      <View style={wide ? { flexDirection: 'row', gap: 48, alignItems: 'flex-start', paddingTop: 12 } : { gap: 26, paddingTop: 6 }}>{preview}{controls}</View>
    </Screen>
  );
}
const s = StyleSheet.create({
  frame: { borderRadius: 10, overflow: 'hidden', backgroundColor: colors.surfaceLow, ...(WEB ? ({ boxShadow: '0 18px 50px rgba(20,10,16,0.2)' } as object) : { elevation: 6 }) },
  wait: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: MUTED },
  cap: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16 },
  capT: { fontFamily: fonts.serif, fontSize: 26, color: '#fff' },
  g: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)', alignItems: 'center', justifyContent: 'center' },
  gOn: { borderWidth: 3, borderColor: colors.primary },
  in: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: '#fff', paddingHorizontal: 14, fontFamily: fonts.bodyMedium, fontSize: 15.5, color: INK },
  th: { borderWidth: 2.5, borderColor: 'transparent', borderRadius: 11, padding: 1 },
});
