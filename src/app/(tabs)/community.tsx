/**
 * Social: people share their designs with their own price, and everyone can like them.
 * The wall mixes posts made by shoppers with pieces from the Dressmate shop (real photos only).
 */
import React, { useCallback, useMemo, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, FRESH, GENZ, radius } from '@/theme';
import { Button, Check, Chip, Row, Screen, toast, useColumns } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { TopBar } from '@/components/shop';
import { useCatalogue } from '@/components/home/StoreFront';
import { useWide } from '@/components/Nav';
import { Empty, hasPhoto, Head, INK, isBundled, MUTED, Round, Sheet } from '@/components/next/kit';
import { rupee } from '@/config/pricing';
import { NO_PRICE } from '@/data/price';
import type { Product } from '@/data/mock';
import { useApp } from '@/store/useApp';
import { pickPhoto } from '@/services/photo';
import { likeCount, photoForPost, SOCIAL_CATEGORIES, SocialCategory, SocialPost, useSocial } from '@/social/store';

type Filter = 'trending' | 'newest' | 'liked' | 'mine' | SocialCategory;
const SHAPES = [1.32, 1.18, 1.45, 1.25, 1.38];
const PAGE = 24;
const LINE = colors.hairline;

const catOf = (p: Product): SocialCategory =>
  p.category === 'Sarees' ? 'Sarees'
    : p.category === 'Lehenga' ? 'Lehenga'
      : p.category === 'Kurtis' || p.category === 'Anarkali' || p.category === 'Salwar' ? 'Suits & Kurtis'
        : p.category === 'Gowns' || p.category === 'Dresses' ? 'Gowns'
          : p.category === 'Blouses' || p.category === 'Crop Tops' ? 'Blouses' : 'Other';

const priceOf = (x: SocialPost) => (x.price === undefined ? NO_PRICE : rupee(x.price));
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || 'D';
function ago(t: number) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

/** Shop pieces with photos that ship with the app, shown as posts from their boutique. */
function useShowcase(): SocialPost[] {
  const list = useCatalogue();
  return useMemo(() => {
    // photos that ship with the app first, then the rest; boutiques taken in turn so the wall is not one shop after another
    const withPhoto = [...list.filter(isBundled), ...list.filter((p) => !isBundled(p) && hasPhoto(p))];
    const byShop = new Map<string, Product[]>();
    withPhoto.forEach((p) => byShop.set(p.boutique, [...(byShop.get(p.boutique) ?? []), p]));
    const queues = [...byShop.values()];
    const mixed: Product[] = [];
    while (queues.some((q) => q.length)) queues.forEach((q) => { const p = q.shift(); if (p) mixed.push(p); });
    return mixed.map((p, i) => ({
      id: `shop-${p.id}`, title: p.title, price: p.price, category: catOf(p), image: p.image, author: p.boutique, boutique: p.boutique,
      productId: p.id, createdAt: 0 - i, note: p.description,
    }));
  }, [list]);
}

function Avatar({ name, size = 26, dark }: { name: string; size?: number; dark?: boolean }) {
  return (
    <View style={[s.av, { width: size, height: size, borderRadius: size / 2 }, dark && { backgroundColor: colors.primary }]}>
      <Text style={[s.avT, { fontSize: size * 0.38 }, dark && { color: '#fff' }]}>{initials(name)}</Text>
    </View>
  );
}

function Heart({ post, size = 34 }: { post: SocialPost; size?: number }) {
  const liked = useSocial((x) => x.liked.includes(post.id));
  const toggle = useSocial((x) => x.toggleLike);
  const n = likeCount(post, liked);
  return (
    <Pressable onPress={() => toggle(post.id)} hitSlop={6} style={[s.heart, { height: size, minWidth: size }]} accessibilityRole="button" accessibilityState={{ selected: liked }} accessibilityLabel={liked ? `Unlike ${post.title}` : `Like ${post.title}`}>
      <Icon name={liked ? 'favorite' : 'favorite_border'} size={size * 0.5} color={liked ? colors.maroon : INK} />
      {n ? <Text style={s.heartN}>{n}</Text> : null}
    </Pressable>
  );
}

function PostCard({ post, i, onOpen }: { post: SocialPost; i: number; onOpen: (p: SocialPost) => void }) {
  return (
    <View style={s.card}>
      <Pressable onPress={() => onOpen(post)} accessibilityRole="button" accessibilityLabel={`${post.title} by ${post.author}, ${priceOf(post)}`}>
        <Photo src={post.image} label={post.title} style={{ width: '100%', aspectRatio: 1 / SHAPES[i % SHAPES.length] }}>
          <View style={[s.kind, post.productId ? null : { backgroundColor: colors.primary }]}>
            <Icon name={post.productId ? 'storefront' : 'draw'} size={11} color={post.productId ? INK : '#fff'} />
            <Text style={[s.kindT, !post.productId && { color: '#fff' }]}>{post.productId ? 'Shop piece' : 'Own design'}</Text>
          </View>
        </Photo>
        <View style={s.body}>
          <Text style={s.title} numberOfLines={1}>{post.title}</Text>
          <Text style={s.price}>{priceOf(post)}</Text>
          <Row gap={7} style={{ marginTop: 8, alignItems: 'center' }}>
            <Avatar name={post.author} size={22} dark={!post.productId} />
            <Text style={s.by} numberOfLines={1}>{post.mine ? 'You' : post.author}</Text>
          </Row>
        </View>
      </Pressable>
      <View style={s.heartAt}><Heart post={post} /></View>
    </View>
  );
}

function ShareCard({ onShare, mine }: { onShare: () => void; mine: number }) {
  const wide = useWide();
  return (
    <LinearGradient colors={GENZ ? (FRESH ? ['#2A0FA8', '#5B2EFF'] : [colors.night, colors.primary]) : ['#0C0C0E', '#1C1C20', '#2E2A2B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.share, wide && { flexDirection: 'row', alignItems: 'center', padding: 30 }]}>
      <View style={{ flex: wide ? 1 : undefined }}>
        <Text style={s.shareK}>DRESSMATE SOCIAL</Text>
        <Text style={[s.shareH, wide && { fontSize: 36, lineHeight: 40 }]}>Share your design.{'\n'}Set your price.</Text>
        <Text style={s.shareP}>Post a photo of a dress you designed or stitched, with the price you want. People like it, save it and ask for it to be made.</Text>
      </View>
      <View style={{ marginTop: wide ? 0 : 18, gap: 10, alignItems: wide ? 'flex-end' : 'flex-start' }}>
        <Pressable onPress={onShare} style={s.shareBtn} accessibilityRole="button" accessibilityLabel="Share a design">
          <Icon name="add_photo_alternate" size={19} color={INK} />
          <Text style={s.shareBtnT}>Share a design</Text>
        </Pressable>
        {mine ? <Text style={s.shareNote}>{mine === 1 ? 'You have 1 post' : `You have ${mine} posts`}</Text> : null}
      </View>
    </LinearGradient>
  );
}

function Composer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useApp((x) => x.user);
  const share = useSocial((x) => x.share);
  const [image, setImage] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [cat, setCat] = useState<SocialCategory>('Sarees');
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [own, setOwn] = useState(false);
  const [busy, setBusy] = useState(false);
  const shownAs = (name.trim() || user?.name?.trim() || 'Dressmate member').slice(0, 40);
  const amount = Number(price.replace(/[^0-9]/g, ''));
  const ok = !!image && title.trim().length >= 3 && amount >= 50 && amount <= 500000 && own;

  const choose = async (camera: boolean) => {
    try {
      const uri = await pickPhoto(camera);
      if (!uri) return;
      setBusy(true);
      setImage(await photoForPost(uri));
    } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  };
  const reset = () => { setImage(null); setTitle(''); setPrice(''); setNote(''); setOwn(false); setCat('Sarees'); };
  const post = () => {
    if (!ok || !image) return;
    share({ title: title.trim().slice(0, 60), price: amount, category: cat, image, note: note.trim().slice(0, 280) || undefined, author: shownAs });
    toast('Your design is on Social');
    reset();
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Share a design">
      <Pressable onPress={() => choose(false)} style={s.pick} accessibilityRole="button" accessibilityLabel={image ? 'Change the photo' : 'Choose a photo'}>
        {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Icon name="add_photo_alternate" size={30} color={MUTED} />
            <Text style={s.pickT}>{busy ? 'Getting the photo ready…' : 'Choose a photo of your design'}</Text>
            <Text style={s.hint}>A real photo of the dress works best</Text>
          </View>
        )}
      </Pressable>
      {Platform.OS !== 'web' ? <Button title="Take a photo" icon="photo_camera" kind="ghost" small style={{ alignSelf: 'center', marginTop: 6 }} onPress={() => choose(true)} /> : null}

      <Text style={s.label}>Name of the design</Text>
      <TextInput value={title} onChangeText={setTitle} maxLength={60} placeholder="e.g. Ivory chikankari anarkali" placeholderTextColor={colors.outline} style={s.input} />
      <Text style={s.label}>Your price (₹)</Text>
      <TextInput value={price} onChangeText={(t) => setPrice(t.replace(/[^0-9]/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="e.g. 4500" placeholderTextColor={colors.outline} style={s.input} />
      {price && (amount < 50 || amount > 500000) ? <Text style={s.warn}>Use a price between ₹50 and ₹5,00,000</Text> : null}
      <Text style={s.label}>Type</Text>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {SOCIAL_CATEGORIES.map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}
      </Row>
      <Text style={s.label}>A few words (optional)</Text>
      <TextInput value={note} onChangeText={setNote} maxLength={280} multiline placeholder="Fabric, work, sizes, how long it takes to make…" placeholderTextColor={colors.outline} style={[s.input, { height: 84, textAlignVertical: 'top', paddingTop: 10 }]} />
      <Text style={s.label}>Shown as</Text>
      <TextInput value={name} onChangeText={setName} maxLength={40} placeholder={user?.name?.trim() || 'Dressmate member'} placeholderTextColor={colors.outline} style={s.input} />
      <View style={{ marginTop: 14 }}>
        <Check checked={own} onPress={() => setOwn(!own)} label="This is my own design or my own photo, and I am happy for people to see it" />
      </View>
      <Button title="Post to Social" icon="send" disabled={!ok} style={{ marginTop: 16 }} onPress={post} />
      <Text style={[s.hint, { marginTop: 10, textAlign: 'center' }]}>Your post is saved on this device. Posting to everyone opens once the Dressmate server is on.</Text>
    </Sheet>
  );
}

function Detail({ post, onClose }: { post: SocialPost | null; onClose: () => void }) {
  const remove = useSocial((x) => x.remove);
  const wide = useWide();
  if (!post) return null;
  return (
    <Sheet open={!!post} onClose={onClose} title={post.title}>
      <View style={[wide && { flexDirection: 'row', gap: 18 }]}>
        <Photo src={post.image} label={post.title} style={[{ borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceLow }, wide ? { width: 240, height: 340 } : { width: '100%', aspectRatio: 4 / 5 }]} />
        <View style={{ flex: wide ? 1 : undefined, marginTop: wide ? 0 : 14 }}>
          <Row gap={10} style={{ alignItems: 'center' }}>
            <Avatar name={post.author} size={34} dark={!post.productId} />
            <View style={{ flex: 1 }}>
              <Text style={s.title}>{post.mine ? 'You' : post.author}</Text>
              <Text style={s.hint}>{post.productId ? 'Verified boutique on Dressmate' : `Shared ${ago(post.createdAt)}`}</Text>
            </View>
            <Heart post={post} size={40} />
          </Row>
          <Text style={[s.price, { fontSize: 22, marginTop: 14, color: INK, fontFamily: fonts.bodyBold }]}>{priceOf(post)}</Text>
          <Text style={[s.hint, { marginTop: 2 }]}>{post.productId ? 'Shop price' : 'Price set by the designer'} · {post.category}</Text>
          {post.note ? <Text style={s.note} numberOfLines={6}>{post.note}</Text> : null}
          <View style={{ gap: 10, marginTop: 16 }}>
            {post.productId ? (
              <Button title="See the piece" icon="arrow_forward" onPress={() => { onClose(); router.push(`/product/${post.productId}`); }} />
            ) : (
              <Button title="Get one stitched like this" icon="content_cut" onPress={() => { onClose(); router.push('/custom/request'); }} />
            )}
            {post.mine ? <Button title="Delete my post" icon="delete_outline" kind="ghost" onPress={() => { remove(post.id); onClose(); toast('Post deleted'); }} /> : null}
          </View>
        </View>
      </View>
    </Sheet>
  );
}

export default function Social() {
  // every tab is mounted at startup; the wall waits until this one is opened, so other pages never load its photos
  const [opened, setOpened] = useState(false);
  useFocusEffect(useCallback(() => setOpened(true), []));
  return opened ? <Feed /> : <Screen header={<TopBar title="Social" />}>{null}</Screen>;
}

function Feed() {
  const showcase = useShowcase();
  const mine = useSocial((x) => x.posts);
  const liked = useSocial((x) => x.liked);
  const [filter, setFilter] = useState<Filter>('trending');
  const [q, setQ] = useState('');
  const [n, setN] = useState(PAGE);
  const [composing, setComposing] = useState(false);
  const [open, setOpen] = useState<SocialPost | null>(null);
  const cols = useColumns(200, 5);

  const all = useMemo(() => [...mine, ...showcase], [mine, showcase]);
  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    let list = t ? all.filter((p) => `${p.title} ${p.author} ${p.category}`.toLowerCase().includes(t)) : all;
    if (filter === 'liked') list = list.filter((p) => liked.includes(p.id));
    else if (filter === 'mine') list = list.filter((p) => p.mine);
    else if (filter !== 'trending' && filter !== 'newest') list = list.filter((p) => p.category === filter);
    if (filter === 'newest') return [...list].sort((a, b) => b.createdAt - a.createdAt);
    // ranked by everyone's likes (from the server), not by this device's own taps, so a card never jumps away when you like it
    if (filter === 'trending') return [...list].sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0) || Number(!!b.mine) - Number(!!a.mine));
    return list;
  }, [all, q, filter, liked]);
  const shown = found.slice(0, n);
  const columns = useMemo(() => {
    const c = Array.from({ length: cols }, () => ({ h: 0, items: [] as { p: SocialPost; i: number }[] }));
    shown.forEach((p, i) => { const t = c.reduce((a, b) => (b.h < a.h - 0.01 ? b : a)); t.items.push({ p, i }); t.h += SHAPES[i % SHAPES.length] + 0.45; });
    return c;
  }, [shown, cols]);
  const pick = (f: Filter) => { setFilter(f); setN(PAGE); };
  const chips: { f: Filter; label: string; icon?: string }[] = [
    { f: 'trending', label: 'Trending', icon: 'local_fire_department' },
    { f: 'newest', label: 'Newest', icon: 'schedule' },
    ...SOCIAL_CATEGORIES.filter((c) => c !== 'Other').map((c) => ({ f: c as Filter, label: c })),
    { f: 'liked', label: liked.length ? `Liked · ${liked.length}` : 'Liked', icon: 'favorite_border' },
    { f: 'mine', label: 'My posts', icon: 'person_outline' },
  ];

  return (
    <Screen header={<TopBar title="Social" />}>
      <ShareCard onShare={() => setComposing(true)} mine={mine.length} />
      <View style={s.search}>
        <Icon name="search" size={20} color={MUTED} />
        <TextInput value={q} onChangeText={(t) => { setQ(t); setN(PAGE); }} placeholder="Search designs, designers, sarees…" placeholderTextColor={MUTED} style={[s.searchIn, { outlineStyle: 'none' } as object]} />
        {q ? <Round icon="close" label="Clear the search" size={30} bg={colors.surfaceLow} fg={INK} onPress={() => setQ('')} /> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 14 }}>
        {chips.map((c) => <Chip key={c.f} label={c.label} icon={c.icon} active={filter === c.f} onPress={() => pick(c.f)} />)}
      </ScrollView>
      {found.length ? (
        <>
          <Head title={filter === 'mine' ? 'Your posts' : filter === 'liked' ? 'Designs you liked' : filter === 'newest' ? 'Newest designs' : filter === 'trending' ? 'Trending on Dressmate' : filter} sub={`${found.length} ${found.length === 1 ? 'design' : 'designs'}`} />
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            {columns.map((c, k) => <View key={k} style={{ flex: 1, minWidth: 0, gap: 14 }}>{c.items.map(({ p, i }) => <PostCard key={p.id} post={p} i={i} onOpen={setOpen} />)}</View>)}
          </View>
          {found.length > n ? <Button title="Show more designs" kind="outline" style={{ marginTop: 22, alignSelf: 'center' }} onPress={() => setN(n + PAGE)} /> : null}
        </>
      ) : filter === 'mine' ? (
        <Empty icon="add_photo_alternate" title="No posts yet" text="Share a photo of a dress you designed, with your price.">
          <Button title="Share a design" onPress={() => setComposing(true)} />
        </Empty>
      ) : (
        <Empty icon={filter === 'liked' ? 'favorite_border' : 'search'} title={filter === 'liked' ? 'Nothing liked yet' : 'No designs like that yet'} text={filter === 'liked' ? 'Tap the heart on any design to keep it here.' : 'Try another word or type.'}>
          <Button title="Show all designs" onPress={() => { setQ(''); pick('trending'); }} />
        </Empty>
      )}
      <Composer open={composing} onClose={() => setComposing(false)} />
      <Detail post={open} onClose={() => setOpen(null)} />
    </Screen>
  );
}

const s = StyleSheet.create({
  share: { borderRadius: radius.xl, padding: 22, overflow: 'hidden', marginBottom: 14 },
  shareK: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.4, color: GENZ ? '#C8F53B' : '#C9CDD4' },
  shareH: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 32, color: '#fff', marginTop: 8 },
  shareP: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: 'rgba(255,255,255,0.78)', marginTop: 8, maxWidth: 520 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: 22, borderRadius: 999, backgroundColor: '#fff' },
  shareBtnT: { fontFamily: fonts.bodyBold, fontSize: 14.5, color: INK },
  shareNote: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: 'rgba(255,255,255,0.7)' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, borderRadius: 999, borderWidth: 1, borderColor: LINE, backgroundColor: colors.surfaceLowest, paddingLeft: 16, paddingRight: 8 },
  searchIn: { flex: 1, fontFamily: fonts.body, fontSize: 14.5, color: INK },
  card: { backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: LINE, overflow: 'hidden' },
  body: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
  title: { fontFamily: fonts.bodySemi, fontSize: 14, color: INK },
  price: { fontFamily: fonts.bodySemi, fontSize: 14.5, color: GENZ ? colors.primary : INK, marginTop: 2 },
  by: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 12.5, color: MUTED },
  kind: { position: 'absolute', left: 8, top: 8, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.92)' },
  kindT: { fontFamily: fonts.bodySemi, fontSize: 10.5, color: INK, letterSpacing: 0.2 },
  heartAt: { position: 'absolute', right: 8, top: 8 },
  heart: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.94)' },
  heartN: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: INK },
  av: { backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  avT: { fontFamily: fonts.bodyBold, color: INK },
  pick: { height: 220, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outlineVariant, backgroundColor: colors.surfaceLow, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pickT: { fontFamily: fonts.bodySemi, fontSize: 14, color: INK },
  label: { fontFamily: fonts.bodySemi, fontSize: 13, color: INK, marginTop: 14, marginBottom: 6 },
  input: { height: 46, borderRadius: radius.base, borderWidth: 1, borderColor: colors.inputBorder, paddingHorizontal: 12, fontFamily: fonts.body, fontSize: 14.5, color: INK, backgroundColor: colors.surfaceLowest },
  hint: { fontFamily: fonts.body, fontSize: 12.5, color: MUTED },
  warn: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: colors.error, marginTop: 4 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: MUTED, marginTop: 12 },
});
