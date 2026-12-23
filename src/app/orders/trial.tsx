import React, { useState } from 'react';
import { LayoutChangeEvent, PanResponder, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Field, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { OrderThumb, TestTag, useChosenOrder } from '@/components/OrderBits';
import { COMMERCE, rupee } from '@/config/pricing';
import Viewport3D from '@/studio/Viewport3D';
import { useApp } from '@/store/useApp';
import { orders } from '@/services/api';
import { pickPhoto } from '@/services/photo';
import { CustomOrder, milestones, TEST_MODE, useCustomOrders } from '@/services/customOrders';

const NAMES: Record<string, string> = { bust: 'Bust', underbust: 'Underbust', waist: 'Waist', hip: 'Hip', hips: 'Hip', shoulder: 'Shoulder', bicep: 'Bicep', armLength: 'Arm length', length: 'Garment length' };
/** half a centimetre either way is normal for hand stitching */
const TOLERANCE = 0.5;

/** Trial fitting: measure the piece, compare it with the sizes in the order, then approve or ask for a change. */
export default function Trial() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const got = useChosenOrder(id, '/orders/trial', 'Trial fitting', 'When your outfit is ready to try, you check its measurements here before you approve.');
  return got.order ? <Fitting o={got.order} refresh={got.refresh} /> : got.screen;
}

function Fitting({ o, refresh }: { o: CustomOrder; refresh: () => void }) {
  const patch = useCustomOrders((s) => s.patch);
  const design = useApp((s) => s.designs.find((d) => d.id === o.designId));
  const [got, setGot] = useState<Record<string, string>>({});
  const [photo, setPhoto] = useState<string>();
  const [split, setSplit] = useState(0.5);
  const [w, setW] = useState(1);
  const [busy, setBusy] = useState(false);
  const stage = milestones(o, COMMERCE.escrowMilestones).find((s) => s.key === 'trial')!;
  const rows = Object.entries(o.measurements ?? {}).filter(([k]) => NAMES[k]);
  const off = rows.flatMap(([k, want]) => { const n = Number(got[k]); return got[k] && Number.isFinite(n) && Math.abs(n - want) > TOLERANCE ? [`${NAMES[k]}: should be ${want} cm, measures ${n} cm`] : []; });
  const pan = PanResponder.create({ onStartShouldSetPanResponder: () => true, onPanResponderMove: (_, g) => setSplit(Math.max(0.05, Math.min(0.95, start.current + g.dx / w))), onPanResponderGrant: () => { start.current = split; } });
  const start = React.useRef(0.5);

  const approve = async () => {
    setBusy(true);
    try {
      await orders.approveMilestone(o.id, 'trial');
      patch(o.id, { released: [...(o.released ?? []), 'trial'] });
      refresh();
      toast(TEST_MODE ? 'Trial approved (test order)' : `Trial approved, ${rupee(stage.amount)} released`);
      router.replace(`/orders/${o.id}`);
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not update'); } finally { setBusy(false); }
  };
  const change = () => router.push({ pathname: '/orders/dispute', params: { id: o.id, details: off.join('. ') } });

  return (
    <Screen
      header={<BackHeader title="Trial fitting" sub={`#${o.id}`} />}
      footer={stage.state === 'ready' ? (
        <View style={{ gap: 8 }}>
          {off.length ? <Button title={`Ask the boutique to fix ${off.length}`} icon="straighten" onPress={change} /> : null}
          <Button title={`Approve and release ${rupee(stage.amount)}`} icon="thumb_up" kind={off.length ? 'outline' : 'primary'} loading={busy} onPress={approve} />
          {off.length ? null : <Button title="Ask for a change" icon="flag" kind="outline" onPress={change} />}
        </View>
      ) : <Button title="Back to the order" kind="outline" onPress={() => router.replace(`/orders/${o.id}`)} />}
    >
      <Card style={{ marginTop: 12 }}>
        <Row gap={12}>
          <OrderThumb o={o} w={64} h={80} />
          <View style={{ flex: 1, gap: 4 }}>
            <T v="titleSm">{o.title}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{stage.state === 'approved' ? 'You approved this trial.' : stage.state === 'ready' ? 'Ready for your trial.' : o.status === 'trial' || o.status === 'delivered' ? 'Approve the earlier stage first.' : 'The boutique has not marked it ready to try yet.'}</T>
            <Row><TestTag /></Row>
          </View>
        </Row>
      </Card>

      {design ? (
        <>
          <Row style={{ justifyContent: 'space-between', marginTop: 18, marginBottom: 8 }}>
            <T v="titleSm">{photo ? 'Your design and the real piece' : 'Your design'}</T>
            {photo ? <T v="labelMd" color={colors.onSurfaceVariant}>Drag to compare</T> : null}
          </Row>
          <View style={st.compare} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
            {photo ? <Photo src={photo} label="Your trial photo" style={StyleSheet.absoluteFill} /> : null}
            <View style={[StyleSheet.absoluteFill, { width: photo ? split * w : w, overflow: 'hidden' }]}>
              <View style={{ width: w, height: '100%', backgroundColor: colors.surfaceLow }}><Viewport3D style={{ flex: 1 }} design={design} motion="drape" playing view="front" /></View>
            </View>
            {photo ? (
              <View style={[st.handle, { left: split * w - 18 }]} {...pan.panHandlers}>
                <View style={st.line} />
                <View style={st.knob}><Icon name="code" size={18} color={colors.primary} /></View>
              </View>
            ) : null}
          </View>
        </>
      ) : photo ? <Photo src={photo} label="Your trial photo" rounded={radius.lg} style={{ height: 420, marginTop: 18 }} /> : null}
      <Button title={photo ? 'Change the photo' : 'Add a photo from the trial'} icon="photo_camera" kind="outline" style={{ marginTop: 10 }} onPress={async () => { try { const u = await pickPhoto(); if (u) setPhoto(u); } catch (e) { toast((e as Error).message); } }} />
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>The photo stays on this page and is not uploaded.</T>

      <T v="headlineSm" style={{ marginTop: 20 }}>Measure the piece</T>
      {rows.length ? (
        <>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 10 }}>Lay a tape along each line and type what you get. Up to {TOLERANCE} cm either way is normal.</T>
          <View style={{ gap: 10 }}>
            {rows.map(([k, want]) => {
              const n = Number(got[k]);
              const typed = !!got[k] && Number.isFinite(n);
              const diff = Math.round((n - want) * 10) / 10;
              const bad = typed && Math.abs(diff) > TOLERANCE;
              return (
                <Card key={k} style={bad ? { borderColor: colors.gold, borderWidth: 1.2 } : undefined}>
                  <Row gap={10}>
                    <View style={{ flex: 1 }}>
                      <T v="titleSm">{NAMES[k]}</T>
                      <Num v="bodySm" color={colors.onSurfaceVariant}>Should be {want} cm</Num>
                      {typed ? <Tag label={bad ? `${Math.abs(diff)} cm too ${diff > 0 ? 'big' : 'small'}` : 'Matches'} color={bad ? colors.maroon : colors.primary} bg={bad ? colors.maroonSoft : colors.primarySoft} style={{ alignSelf: 'flex-start', marginTop: 4 }} /> : null}
                    </View>
                    <Field style={{ width: 104 }} accessibilityLabel={`${NAMES[k]} measured in cm`} placeholder="cm" keyboardType="decimal-pad" value={got[k] ?? ''} onChangeText={(t) => setGot({ ...got, [k]: t.replace(/[^0-9.]/g, '').slice(0, 5) })} />
                  </Row>
                </Card>
              );
            })}
          </View>
        </>
      ) : <Notice tone="grey" style={{ marginTop: 10 }} icon="straighten" text="No measurements were sent with this order, so check the fit by trying it on." />}
      <Notice style={{ marginTop: 14 }} title="You decide" text="The boutique is paid for this stage only after you approve the trial." />
    </Screen>
  );
}

const st = StyleSheet.create({
  compare: { height: 420, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceLow },
  handle: { position: 'absolute', top: 0, bottom: 0, width: 36, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', top: 0, bottom: 0, width: 3, backgroundColor: '#fff' },
  knob: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
