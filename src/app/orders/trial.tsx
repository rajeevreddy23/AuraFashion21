import React, { useState } from 'react';
import { LayoutChangeEvent, PanResponder, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import Viewport3D from '@/studio/Viewport3D';
import { useApp } from '@/store/useApp';
import { orders } from '@/services/api';

const CHECKS = [
  { n: 'Blouse Underbust Circumference', target: 76.0, measured: 77.5, note: 'Boutique will move the inner hook', state: 'flag' },
  { n: 'Lehenga Waistband', target: 72.0, measured: 72.0, note: 'Zero gap detected', state: 'ok' },
  { n: 'Skirt Hem (with 3.5" heels)', target: 112.9, measured: 110.4, note: 'Adding 2.5 cm facing before can-can', state: 'flag' },
];

/** Virtual & in-studio trial fitting — compare 3D twin vs. real sample. */
export default function Trial() {
  const d = useApp((s) => s.activeDesign());
  const [split, setSplit] = useState(0.5);
  const [w, setW] = useState(1);
  const [busy, setBusy] = useState(false);
  const pr = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: (e) => setSplit(Math.max(0.05, Math.min(0.95, e.nativeEvent.locationX / w))),
  });

  return (
    <Screen
      header={<BackHeader title="Trial Fitting" right={<Tag label="Escrow" icon="verified_user" color={colors.primary} bg={colors.primarySoft} />} />}
      footer={
        <View style={{ gap: 8 }}>
          <Button title="Approve & Release" icon="thumb_up" loading={busy} onPress={async () => { setBusy(true); await orders.approveMilestone('AF-8942', 'trial'); setBusy(false); toast('Trial approved — milestone released'); router.replace('/orders/AF-8942'); }} />
          <Button title="Video Fit Call" icon="video_call" kind="outline" onPress={() => toast('Video call request sent to boutique')} />
        </View>
      }
    >
      <Card style={{ marginTop: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Tag label="Pre-Hemming Stage" color={colors.secondary} bg={colors.goldSoft} />
          <T v="labelMd" color={colors.onSurfaceVariant}>#AF-8942</T>
        </Row>
        <T v="titleSm" style={{ marginTop: 8 }}>Virtual & In-Studio Fitting</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>2 small adjustments flagged for the tailor before final hemming.</T>
      </Card>

      <Row style={{ justifyContent: 'space-between', marginTop: 16, marginBottom: 8 }}>
        <T v="titleSm">3D Twin vs. Real Sample</T>
        <T v="labelMd" color={colors.onSurfaceVariant}>Drag to compare</T>
      </Row>
      <View style={st.compare} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
        <Photo src="royal-zari-lehenga" label="Boutique trial photo" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { width: split * w, overflow: 'hidden' }]}>
          <View style={{ width: w, height: '100%' }}>
            <Viewport3D style={{ flex: 1 }} design={d} motion="drape" playing view="front" />
          </View>
        </View>
        <View style={[st.handle, { left: split * w - 18 }]} {...pr.panHandlers}>
          <View style={st.handleLine} />
          <View style={st.handleKnob}><Icon name="code" size={18} color={colors.primary} /></View>
        </View>
        <Tag label="3D Digital Twin" icon="auto_awesome" color="#fff" bg="rgba(28,26,23,0.82)" style={{ position: 'absolute', left: 8, top: 8 }} />
        <Tag label="Handmade Sample" icon="view_in_ar" color="#fff" bg="rgba(0,0,0,0.6)" style={{ position: 'absolute', right: 8, top: 8 }} />
      </View>

      <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 8 }}>
        <T v="headlineSm">Alteration Checklist</T>
        <T v="labelMd" color={colors.onSurfaceVariant}>{CHECKS.length} checkpoints</T>
      </Row>
      <View style={{ gap: 10 }}>
        {CHECKS.map((c, i) => {
          const diff = c.measured - c.target;
          const ok = c.state === 'ok';
          return (
            <Card key={c.n} style={!ok ? { borderColor: colors.gold, borderWidth: 1.2 } : undefined}>
              <Row gap={10} style={{ alignItems: 'flex-start' }}>
                <View style={[st.num, ok && { backgroundColor: colors.primary }]}>{ok ? <Icon name="check" size={14} color="#fff" /> : <T v="labelMd" color={colors.secondary}>{i + 1}</T>}</View>
                <View style={{ flex: 1 }}>
                  <T v="titleSm">{c.n}</T>
                  <Num v="bodySm" color={colors.onSurfaceVariant}>Target {c.target.toFixed(1)} cm • Measured {c.measured.toFixed(1)} cm</Num>
                  <T v="bodySm" color={ok ? colors.primary : colors.secondary} style={{ marginTop: 2 }}>{c.note}</T>
                </View>
                <Tag label={ok ? 'Verified' : `${diff > 0 ? '−' : '+'}${Math.abs(diff).toFixed(1)} cm`} color={ok ? colors.primary : colors.maroon} bg={ok ? colors.primarySoft : colors.maroonSoft} />
              </Row>
            </Card>
          );
        })}
      </View>
      <Notice style={{ marginTop: 14 }} title="100% Fit Guarantee" text="2 free alterations are included. The boutique is paid for this stage only after you approve the trial." />
    </Screen>
  );
}

const st = StyleSheet.create({
  compare: { height: 420, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceLow },
  handle: { position: 'absolute', top: 0, bottom: 0, width: 36, alignItems: 'center', justifyContent: 'center' },
  handleLine: { position: 'absolute', top: 0, bottom: 0, width: 3, backgroundColor: '#fff' },
  handleKnob: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
});
