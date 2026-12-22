import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { colors, fonts, radius } from '@/theme';
import { AtelierHero, AtelierSection } from '@/components/atelier';
import { BackHeader, Button, Check, IconBtn, Notice, Num, Row, Screen, Segmented, StepBar, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { GarmentSummary } from '@/components/tryon/GarmentSummary';
import { SAMPLE_MODELS } from '@/data/mock';
import { useApp } from '@/store/useApp';
import { rupee } from '@/config/pricing';
import { sanitizeImage } from '@/services/security';
import { useModelAccess, useModelLibrary, useMyModels } from '@/services/modelLibrary';
import { DEMO, tryOn } from '@/services/api';
import { freeInfo, FreeInfo, hasInvite, openInGemini } from '@/services/freeTryOn';
import { useGarment } from '@/components/tryon/GarmentSummary';

async function pick(camera: boolean): Promise<string | undefined> {
  if (camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { toast('Camera permission needed'); return; }
  }
  const fn = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const r = await fn({ mediaTypes: ['images'], quality: 0.9, allowsEditing: false, exif: false });
  if (r.canceled || !r.assets[0]) return;
  try {
    // strips EXIF/GPS and downsizes before the photo ever leaves the phone
    return await sanitizeImage(r.assets[0].uri, r.assets[0]);
  } catch (e) {
    toast((e as Error).message);
  }
}

export default function Upload() {
  const t = useApp((s) => s.tryOn);
  const role = useApp((s) => s.role);
  const myModels = useMyModels();
  const defaultId = useModelLibrary((s) => s.defaultId);
  const defaultModel = myModels.find((m) => m.id === defaultId);
  const modelAccess = useModelAccess();
  React.useEffect(() => {
    // pre-select the model chosen in My Models / Model Library
    if (!useApp.getState().tryOn.photo && defaultModel) useApp.getState().patchTryOn({ photo: { uri: defaultModel.url, sample: defaultModel.label, modelId: defaultModel.id } });
  }, [defaultModel]);
  const patch = useApp((s) => s.patchTryOn);
  const price = useApp((s) => s.prices[t.mode].price);
  const normalPrice = useApp((s) => s.prices.normal.price);
  const dual = t.mode === 'dual';
  const [twoPhotos, setTwoPhotos] = React.useState(false);
  const genders = t.personGenders ?? ['female', 'male'];
  // Quick try-on is free for a few days (Gemini on the website's own server). Wallet code stays for when it is paid again.
  const [free, setFree] = React.useState<FreeInfo>({ state: DEMO ? 'checking' : 'off', invite: false, cap: 0 });
  React.useEffect(() => {
    if (!DEMO) return;
    freeInfo().then((f) => {
      setFree(f);
      // While Quick is free, open on Quick so shoppers land on the free option (they can still pick another).
      const now = useApp.getState().tryOn;
      if (f.state !== 'off' && now.mode === 'normal' && !now.designId) useApp.getState().patchTryOn({ mode: 'quick' });
    });
  }, []);
  const quickFree = DEMO && free.state !== 'off';
  const freeNow = quickFree && t.mode === 'quick' && !t.designId;
  const g = useGarment();
  const reserve = useApp((s) => s.reserve);
  const [busy, setBusy] = React.useState(false);

  const choose = async (camera: boolean, second = false) => {
    const uri = await pick(camera);
    if (!uri) return;
    patch(second ? { photo2: { uri } } : { photo: { uri } });
  };

  const ready = !!t.photo && (!dual || !twoPhotos || !!t.photo2) && t.consent.self && t.consent.terms;
  const proceed = () => {
    if (freeNow) return startFree();
    const c = useApp.getState().canStartTryOn(t.mode);
    if (!c.ok) return toast(c.reason ?? 'Not available');
    if (!dual || !twoPhotos) patch({ photo2: undefined }); // never send a stale second photo
    router.push('/tryon/payment');
  };
  const [geminiNote, setGeminiNote] = React.useState<string | null>(null);
  const tryInGemini = async () => {
    if (!ready || !t.photo) return toast('Choose your photo and tick both boxes first');
    try {
      const r = await openInGemini(t.photo.uri, g.image ?? t.shared?.uri, String(g.category));
      if (r === 'shared') setGeminiNote('Pick Gemini in the share list. Your photo, the dress and the words are sent together; tap send in Gemini.');
      if (r === 'downloaded') setGeminiNote('Gemini opened in a new tab and both pictures were saved. In Gemini, add the two pictures (me.jpg, then outfit.jpg), paste the words we copied, and send.');
    } catch (e) { toast(String((e as Error).message || e)); }
  };
  const startFree = async () => {
    if (busy || !t.photo) return;
    if (free.state === 'checking') return toast('One moment, checking free try-on');
    if (free.state !== 'ready') return toast('Free try-on is not switched on yet. Please check back soon.');
    if (free.invite && !hasInvite()) return toast('Free try-on is open by invite for now. Open the link you were sent.');
    setBusy(true);
    try {
      patch({ photo2: undefined });
      const job = await tryOn.create({ mode: 'quick', personUrl: t.photo.uri, category: String(g.category), free: true, sample: t.photo.sample, garmentImage: g.image ?? t.shared?.uri, productId: t.productId, variantId: t.variantId });
      patch({ jobId: job.id, txnId: reserve(0, `Free try-on • ${g.title}`), resultUri: undefined });
      router.push('/tryon/progress');
    } catch (e) { toast(String((e as Error).message || e)); } finally { setBusy(false); }
  };

  const UploadBox = ({ second }: { second?: boolean }) => {
    const ph = second ? t.photo2 : t.photo;
    return (
      <View style={st.upload}>
        {ph ? (
          <Photo src={ph.sample ? undefined : ph.uri} label={ph.sample ? `Sample: ${ph.sample}` : ''} icon="person" rounded={radius.lg} style={{ width: '100%', height: 260 }}>
            <IconBtn name="close" bg="rgba(255,255,255,0.9)" size={18} style={{ position: 'absolute', right: 8, top: 8 }} onPress={() => patch(second ? { photo2: undefined } : { photo: undefined })} />
          </Photo>
        ) : (
          <>
            <View style={st.finder}>
              {(['tl', 'tr', 'bl', 'br'] as const).map((c) => <View key={c} style={[st.corner, st[c]]} />)}
              <Icon name="person" size={84} color="rgba(255,255,255,0.18)" />
              <T style={st.finderLbl}>FULL BODY · FRONT · PLAIN WALL</T>
            </View>
            <T style={{ fontFamily: fonts.serif, fontSize: 24, lineHeight: 28, marginTop: 14, color: colors.onSurface, textAlign: 'center' }}>{dual ? (twoPhotos ? (second ? 'Person 2 Photo' : 'Person 1 Photo') : 'Upload Photo of Both People') : 'Upload Your Photo'}</T>
            <T v="bodySm" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 4, paddingHorizontal: 12 }}>
              {dual && !twoPhotos
                ? 'Both people standing side by side, full body, facing the camera.'
                : 'Clear front photo, full-body or upper torso. Standing naturally against a plain background works best.'}
            </T>
          </>
        )}
        <Row gap={10} style={{ marginTop: 14, alignSelf: 'stretch' }}>
          <Button title="Choose from Gallery" icon="add_photo_alternate" style={{ flex: 1 }} onPress={() => choose(false, second)} />
          <Button title="" icon="photo_camera" kind="outline" style={{ width: 52 }} onPress={() => choose(true, second)} />
        </Row>
        {ph ? (
          <Row gap={6} style={st.selected}>
            <Icon name="check_circle" size={16} color={colors.primary} />
            <T v="labelMd" color={colors.primary}>Photo selected{ph.sample ? `: sample ${ph.sample}` : ''}</T>
          </Row>
        ) : null}
      </View>
    );
  };

  return (
    <Screen
      header={<BackHeader title="AI Virtual Try-On" right={<Icon name="auto_awesome" color={colors.gold} />} />}
      footer={
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <T v="labelMd" color={colors.onSurfaceVariant}>Try-On Fee</T>
            <Row gap={6}>
              <Num v="headlineMd" color={colors.primary}>{freeNow ? 'Free' : rupee(price)}</Num>
              {dual ? <Num v="bodySm" color={colors.outline} style={{ textDecorationLine: 'line-through' }}>{rupee(normalPrice * 2 + 1)}</Num> : null}
            </Row>
          </View>
          <Button title={freeNow ? 'Try On Free' : 'Proceed to Payment'} iconRight="arrow_forward" disabled={!ready} loading={busy} onPress={proceed} style={{ flex: 1, marginLeft: 16 }} />
        </Row>
      }
    >
      <AtelierHero
        eyebrow="Dressmate try-on"
        title="The fitting room"
        sub="See the garment on your own photo, draped with its real folds, zari and light."
        stats={[{ v: t.mode === 'design' ? '15s' : '10s', l: 'Render' }, { v: 'HD', l: 'Quality' }, { v: '0', l: 'Photos kept' }]}
      />
      <StepBar step={1} steps={freeNow ? ['Upload', 'Try on', 'Result'] : ['Upload', 'Payment', 'Result']} />
      <GarmentSummary />

      <Segmented
        style={{ marginTop: 14 }}
        value={t.mode === 'design' || t.mode === 'live' ? 'normal' : t.mode}
        onChange={(m) => { if (t.mode !== 'design') patch({ mode: m }); else toast('Design try-on is single person'); }}
        items={[
          { key: 'quick' as const, label: quickFree ? 'Quick Free' : `Quick ${rupee(useApp.getState().prices.quick.price)}` },
          { key: 'normal' as const, label: `Normal ${rupee(useApp.getState().prices.normal.price)}` },
          { key: 'dual' as const, label: `Dual ${rupee(useApp.getState().prices.dual.price)}` },
          { key: 'hd' as const, label: `HD ${rupee(useApp.getState().prices.hd.price)}` },
        ]}
      />

      {dual ? (
        <View style={st.dualBox}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="titleSm">Two people</T>
            <Segmented small style={{ width: 190 }} value={twoPhotos ? 'two' : 'one'} onChange={(k) => setTwoPhotos(k === 'two')} items={[{ key: 'one', label: 'One photo' }, { key: 'two', label: 'Two photos' }]} />
          </Row>
          <Row gap={8} style={{ marginTop: 10 }}>
            {[0, 1].map((i) => (
              <Pressable
                key={i}
                style={st.gender}
                onPress={() => {
                  const g = [...genders] as ['female' | 'male', 'female' | 'male'];
                  g[i] = g[i] === 'female' ? 'male' : 'female';
                  patch({ personGenders: g });
                }}
              >
                <Icon name={genders[i] === 'female' ? 'woman' : 'man'} size={22} color={colors.primary} />
                <T v="labelLg">Person {i + 1}: {genders[i] === 'female' ? 'Woman' : 'Man'}</T>
                <Icon name="swap_horiz" size={16} color={colors.outline} />
              </Pressable>
            ))}
          </Row>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>
            One dress image → the same dress style is adapted for both (e.g. lehenga for her, matching sherwani-kurta for him).
          </T>
        </View>
      ) : null}

      <View style={{ marginTop: 14, gap: 14 }}>
        <UploadBox />
        {dual && twoPhotos ? <UploadBox second /> : null}
      </View>

      {!dual ? (
        <>
          <AtelierSection eyebrow="Saved" title="My models" action={myModels.length ? 'Manage' : modelAccess.canAdd ? 'Add' : 'Members'} onAction={() => router.push(role === 'boutique' ? '/boutique/models' : '/models')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {myModels.map((m) => {
              const on = t.photo?.modelId === m.id;
              return (
                <Pressable key={m.id} onPress={() => patch({ photo: { uri: m.url, sample: m.label, modelId: m.id } })} style={[st.model, on && { borderColor: colors.primary, borderWidth: 2 }]}>
                  <Image source={{ uri: m.url }} style={{ width: 84, height: 108, borderRadius: radius.sm }} resizeMode="cover" />
                  <T v="labelMd" numberOfLines={1} style={{ marginTop: 4, width: 84 }}>{m.label}</T>
                </Pressable>
              );
            })}
            <Pressable onPress={() => router.push(role === 'boutique' ? '/boutique/models' : '/models')} style={[st.model, st.addModel]}>
              <Icon name={modelAccess.canAdd ? 'add' : 'lock_outline'} size={22} color={colors.onSurfaceVariant} />
              <T v="labelSm" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 4 }}>{modelAccess.canAdd ? 'Save a model' : 'Members can save models'}</T>
            </Pressable>
          </ScrollView>

          <AtelierSection eyebrow="Instant trial" title="Or use a sample model" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {SAMPLE_MODELS.map((m) => {
              const on = t.photo?.sample === m.name;
              return (
                <Pressable key={m.id} onPress={() => patch({ photo: { uri: m.image, sample: m.name } })} style={[st.model, on && { borderColor: colors.primary, borderWidth: 2 }]}>
                  <Photo src={m.image} label={m.name} icon="person" rounded={radius.md} style={{ width: 84, height: 108 }}>
                    {on ? <View style={st.modelCheck}><Icon name="check_circle" size={18} color={colors.primary} /></View> : null}
                  </Photo>
                  <T v="labelMd" style={{ marginTop: 4 }}>{m.name} ({m.size})</T>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}

      <View style={st.tips}>
        <T v="eyebrow" color="rgba(255,255,255,0.6)">For the best result</T>
        <Row gap={8} style={{ marginTop: 10 }}>
          {[
            ['wb_sunny', 'Even Light', 'No harsh shadows'],
            ['accessibility_new', 'Front Angle', 'Shoulders relaxed'],
            ['wallpaper', 'Clean Backing', 'Uncluttered wall'],
          ].map(([i, a, b]) => (
            <View key={a} style={st.tip}>
              <Icon name={i} size={20} color="#D4D7DC" />
              <T v="labelLg" color="#fff" style={{ marginTop: 6 }}>{a}</T>
              <T v="labelSm" color="rgba(255,255,255,0.6)" style={{ textAlign: 'center' }}>{b}</T>
            </View>
          ))}
        </Row>
      </View>

      <Notice
        style={{ marginTop: 16 }}
        title="Privacy Guarantee"
        text={freeNow
          ? 'To make the free picture, your photo and the dress are sent to Hugging Face, a free AI service, which handles them under its own rules. Dressmate does not keep your photo. Prefer not to? Pick a sample model instead.'
          : 'Your photo is used only for this try-on and is deleted automatically as soon as the image is generated. No face data is stored.'}
      />
      <View style={{ gap: 12, marginTop: 14 }}>
        <Check checked={t.consent.self} onPress={() => patch({ consent: { ...t.consent, self: !t.consent.self } })} label={dual ? 'I confirm everyone in the photo has given consent and is 18+ years of age.' : 'I confirm this photo is of myself (or I hold explicit consent) and I am 18+ years of age.'} />
        <Check checked={t.consent.terms} onPress={() => patch({ consent: { ...t.consent, terms: !t.consent.terms } })}>
          <T v="bodySm" color={colors.onSurfaceVariant}>
            I agree to the <T v="bodySm" color={colors.primary} style={{ textDecorationLine: 'underline' }}>Virtual Try-On Terms</T>. The image is processed solely for garment draping simulation.
          </T>
        </Check>
      </View>
      {freeNow ? (
        <View style={st.gemini}>
          <T v="bodySm" color={colors.onSurface} style={{ marginBottom: 10 }}>Try On Free makes the picture right here, on your photo or one of our sample models. You can also make it in your own Gemini app.</T>
          <Row gap={8}><Icon name="auto_awesome" size={18} color={colors.primary} /><T v="titleSm">Try it free in your Gemini app</T></Row>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>
            Sends your photo, this dress and ready-made words to Google Gemini on your phone or computer. Gemini makes the picture with your own Google account, so it is free for you. Dressmate does not keep the photos.
          </T>
          <Button title="Open in Gemini" icon="open_in_new" kind="outline" disabled={!ready} onPress={tryInGemini} style={{ marginTop: 10 }} />
          {geminiNote ? <T v="bodySm" color={colors.primary} style={{ marginTop: 8 }}>{geminiNote}</T> : null}
        </View>
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  gemini: { marginTop: 16, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  upload: { backgroundColor: '#fff', borderRadius: radius.xl, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.outlineVariant, overflow: 'hidden' },
  finder: { alignSelf: 'stretch', height: 230, borderRadius: radius.lg, backgroundColor: '#0A0A0A', alignItems: 'center', justifyContent: 'center' },
  finderLbl: { position: 'absolute', bottom: 14, fontFamily: fonts.bodySemi, fontSize: 10, letterSpacing: 1.8, color: 'rgba(255,255,255,0.55)' },
  corner: { position: 'absolute', width: 22, height: 22, borderColor: '#D4D7DC' },
  tl: { left: 14, top: 14, borderLeftWidth: 1.5, borderTopWidth: 1.5 },
  tr: { right: 14, top: 14, borderRightWidth: 1.5, borderTopWidth: 1.5 },
  bl: { left: 14, bottom: 14, borderLeftWidth: 1.5, borderBottomWidth: 1.5 },
  br: { right: 14, bottom: 14, borderRightWidth: 1.5, borderBottomWidth: 1.5 },
  selected: { marginTop: 10, backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.base },
  dualBox: { marginTop: 12, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  gender: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  addModel: { width: 92, height: 130, alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderColor: colors.outlineVariant, borderWidth: 1 },
  model: { alignItems: 'center', borderRadius: radius.md + 2, padding: 2, borderWidth: 2, borderColor: 'transparent' },
  modelCheck: { position: 'absolute', right: 4, top: 4, backgroundColor: '#fff', borderRadius: 10 },
  tips: { marginTop: 22, backgroundColor: '#0A0A0A', borderRadius: radius.lg, padding: 16 },
  tip: { flex: 1, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.2)' },
});
