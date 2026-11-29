import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { colors, radius, shadow } from '@/theme';
import { BackHeader, Button, Check, IconBtn, Notice, Num, Row, Screen, Segmented, StepBar, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { GarmentSummary } from '@/components/tryon/GarmentSummary';
import { SAMPLE_MODELS } from '@/data/mock';
import { useApp } from '@/store/useApp';
import { rupee } from '@/config/pricing';
import { sanitizeImage } from '@/services/security';
import { useModelAccess, useModelLibrary, useMyModels } from '@/services/modelLibrary';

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

  const choose = async (camera: boolean, second = false) => {
    const uri = await pick(camera);
    if (!uri) return;
    patch(second ? { photo2: { uri } } : { photo: { uri } });
  };

  const ready = !!t.photo && (!dual || !twoPhotos || !!t.photo2) && t.consent.self && t.consent.terms;
  const proceed = () => {
    const c = useApp.getState().canStartTryOn(t.mode);
    if (!c.ok) return toast(c.reason ?? 'Not available');
    if (!dual || !twoPhotos) patch({ photo2: undefined }); // never send a stale second photo
    router.push('/tryon/payment');
  };

  const UploadBox = ({ second }: { second?: boolean }) => {
    const ph = second ? t.photo2 : t.photo;
    return (
      <View style={[st.upload, shadow]}>
        {ph ? (
          <Photo src={ph.sample ? undefined : ph.uri} label={ph.sample ? `Sample: ${ph.sample}` : ''} icon="person" rounded={radius.lg} style={{ width: '100%', height: 260 }}>
            <IconBtn name="close" bg="rgba(255,255,255,0.9)" size={18} style={{ position: 'absolute', right: 8, top: 8 }} onPress={() => patch(second ? { photo2: undefined } : { photo: undefined })} />
          </Photo>
        ) : (
          <>
            <View style={st.glow} />
            <View style={st.iconFrame}><Icon name="photo_camera_front" size={34} color={colors.primary} /></View>
            <T v="headlineSm" style={{ marginTop: 12 }}>{dual ? (twoPhotos ? (second ? 'Person 2 Photo' : 'Person 1 Photo') : 'Upload Photo of Both People') : 'Upload Your Photo'}</T>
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
              <Num v="headlineMd" color={colors.primary}>{rupee(price)}</Num>
              {dual ? <Num v="bodySm" color={colors.outline} style={{ textDecorationLine: 'line-through' }}>{rupee(normalPrice * 2 + 1)}</Num> : null}
            </Row>
          </View>
          <Button title="Proceed to Payment" iconRight="arrow_forward" disabled={!ready} onPress={proceed} style={{ flex: 1, marginLeft: 16 }} />
        </Row>
      }
    >
      <StepBar step={1} steps={['Upload', 'Payment', 'Result']} />
      <GarmentSummary />

      <Segmented
        style={{ marginTop: 14 }}
        value={t.mode === 'design' || t.mode === 'live' ? 'normal' : t.mode}
        onChange={(m) => { if (t.mode !== 'design') patch({ mode: m }); else toast('Design try-on is single person'); }}
        items={[
          { key: 'quick' as const, label: `Quick ${rupee(useApp.getState().prices.quick.price)}` },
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
          <Row style={{ justifyContent: 'space-between', marginTop: 18, marginBottom: 10 }}>
            <T v="titleSm">My models</T>
            <Pressable onPress={() => router.push(role === 'boutique' ? '/boutique/models' : '/models')}><T v="labelMd" color={colors.secondary}>{myModels.length ? 'Manage' : modelAccess.canAdd ? 'Add' : 'Members'}</T></Pressable>
          </Row>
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

          <Row style={{ justifyContent: 'space-between', marginTop: 18, marginBottom: 10 }}>
            <T v="titleSm">Or test with a sample model</T>
            <T v="labelMd" color={colors.secondary}>Instant Trial</T>
          </Row>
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
        <Row gap={6}><Icon name="tips_and_updates" size={18} color={colors.secondary} /><T v="titleSm">Quick Photo Tips</T></Row>
        <Row gap={8} style={{ marginTop: 10 }}>
          {[
            ['wb_sunny', 'Even Light', 'No harsh shadows'],
            ['accessibility_new', 'Front Angle', 'Shoulders relaxed'],
            ['wallpaper', 'Clean Backing', 'Uncluttered wall'],
          ].map(([i, a, b]) => (
            <View key={a} style={st.tip}>
              <Icon name={i} size={20} color={colors.primary} />
              <T v="labelLg" style={{ marginTop: 4 }}>{a}</T>
              <T v="labelSm" color={colors.onSurfaceVariant}>{b}</T>
            </View>
          ))}
        </Row>
      </View>

      <Notice
        style={{ marginTop: 16 }}
        title="Privacy Guarantee"
        text="Your photo is used only for this try-on and is deleted automatically as soon as the image is generated. No face data is stored."
      />
      <View style={{ gap: 12, marginTop: 14 }}>
        <Check checked={t.consent.self} onPress={() => patch({ consent: { ...t.consent, self: !t.consent.self } })} label={dual ? 'I confirm everyone in the photo has given consent and is 18+ years of age.' : 'I confirm this photo is of myself (or I hold explicit consent) and I am 18+ years of age.'} />
        <Check checked={t.consent.terms} onPress={() => patch({ consent: { ...t.consent, terms: !t.consent.terms } })}>
          <T v="bodySm" color={colors.onSurfaceVariant}>
            I agree to the <T v="bodySm" color={colors.primary} style={{ textDecorationLine: 'underline' }}>Virtual Try-On Terms</T>. The image is processed solely for garment draping simulation.
          </T>
        </Check>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  upload: { backgroundColor: '#fff', borderRadius: radius.xl, padding: 18, alignItems: 'center', borderWidth: 1.5, borderColor: colors.primaryFixed, borderStyle: 'dashed', overflow: 'hidden' },
  glow: { position: 'absolute', right: -40, top: -40, width: 140, height: 140, borderRadius: 70, backgroundColor: colors.goldSoft },
  iconFrame: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  selected: { marginTop: 10, backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.base },
  dualBox: { marginTop: 12, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  gender: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  addModel: { width: 92, height: 130, alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderColor: colors.outlineVariant, borderWidth: 1 },
  model: { alignItems: 'center', borderRadius: radius.md + 2, padding: 2, borderWidth: 2, borderColor: 'transparent' },
  modelCheck: { position: 'absolute', right: 4, top: 4, backgroundColor: '#fff', borderRadius: 10 },
  tips: { marginTop: 18, backgroundColor: colors.goldSoft, borderRadius: radius.lg, padding: 14 },
  tip: { flex: 1, backgroundColor: '#fff', borderRadius: radius.md, padding: 10, alignItems: 'center' },
});
