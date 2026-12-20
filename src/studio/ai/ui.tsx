/** Shared pieces of the AI Fashion Studio: the two world looks, setup notices, cost confirm, views and results. */
import React, { useEffect, useRef, useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, TextStyle, View, ViewStyle } from 'react-native';
import { T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { PayChoice } from '@/components/PayChoice';
import { rupee } from '@/config/pricing';
import { assetsApi } from '@/services/backend';
import { useJob } from '@/services/paidJobs';
import { ViewKey, VIEW_LABEL, World } from './catalog';

export interface Look {
  bg: string; panel: string; card: string; ink: string; sub: string; accent: string; accent2: string; pop: string; line: string; onAccent: string;
  display: string; head: string; body: string; bodySemi: string; r: number; rSm: number; upper: boolean;
}
export const LOOKS: Record<World, Look> = {
  genz: {
    bg: '#FFFFFF', panel: '#F4F1FF', card: '#FFFFFF', ink: '#14121F', sub: '#5B5870', accent: '#5B2EFF', accent2: '#FF3D71', pop: '#C8F53B', line: '#E5E1F2', onAccent: '#FFFFFF',
    display: 'PlusJakartaSans_800ExtraBold', head: 'PlusJakartaSans_700Bold', body: 'DMSans_400Regular', bodySemi: 'DMSans_600SemiBold', r: 20, rSm: 12, upper: false,
  },
  classic: {
    bg: '#FBF8F3', panel: '#F3EDE3', card: '#FFFDF9', ink: '#1E1714', sub: '#6B5F57', accent: '#7A1B27', accent2: '#A88A52', pop: '#EADFCB', line: '#E6DDD0', onAccent: '#FFFFFF',
    display: 'CormorantGaramond_600SemiBold', head: 'PlusJakartaSans_600SemiBold', body: 'DMSans_400Regular', bodySemi: 'DMSans_600SemiBold', r: 6, rSm: 4, upper: true,
  },
};

export function H({ look, children, size = 30, style }: { look: Look; children: React.ReactNode; size?: number; style?: StyleProp<TextStyle> }) {
  return <T style={[{ fontFamily: look.display, fontSize: size, lineHeight: size * 1.12, color: look.ink, letterSpacing: look.upper ? 0.2 : -0.6 }, style]}>{children}</T>;
}
export function Eyebrow({ look, children, color }: { look: Look; children: React.ReactNode; color?: string }) {
  return <T style={{ fontFamily: look.bodySemi, fontSize: 11, letterSpacing: 1.8, textTransform: 'uppercase', color: color ?? look.accent }}>{children}</T>;
}
export function P({ look, children, style, sub = true }: { look: Look; children: React.ReactNode; style?: StyleProp<TextStyle>; sub?: boolean }) {
  return <T style={[{ fontFamily: look.body, fontSize: 14, lineHeight: 20, color: sub ? look.sub : look.ink }, style]}>{children}</T>;
}

export function Btn({ look, title, onPress, kind = 'solid', icon, disabled, style, small, testID }: {
  look: Look; title: string; onPress?: () => void; kind?: 'solid' | 'line' | 'soft' | 'pop'; icon?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; small?: boolean; testID?: string;
}) {
  const bg = kind === 'solid' ? look.accent : kind === 'pop' ? look.pop : kind === 'soft' ? look.panel : 'transparent';
  const fg = kind === 'solid' ? look.onAccent : look.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ backgroundColor: bg, borderColor: kind === 'line' ? look.ink : 'transparent', borderWidth: kind === 'line' ? 1.2 : 0, borderRadius: look.r === 6 ? 4 : 999,
        paddingVertical: small ? 8 : 13, paddingHorizontal: small ? 12 : 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }, style]}>
      {icon ? <Icon name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <T style={{ fontFamily: look.bodySemi, fontSize: small ? 13 : 15, color: fg, letterSpacing: look.upper && !small ? 0.6 : 0 }}>{title}</T>
    </Pressable>
  );
}

export function Pill({ look, label, on, onPress, swatch }: { look: Look; label: string; on?: boolean; onPress?: () => void; swatch?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: look.r === 6 ? 4 : 999, borderWidth: 1.2,
        borderColor: on ? look.accent : look.line, backgroundColor: on ? (look.r === 6 ? look.pop : look.panel) : look.card }}>
      {swatch ? <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: swatch, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' }} /> : null}
      <T style={{ fontFamily: on ? look.bodySemi : look.body, fontSize: 13, color: look.ink }}>{label}</T>
    </Pressable>
  );
}

/** Says plainly what a feature needs before it can make real images. */
export function SetupNote({ look, text }: { look: Look; text: string | null }) {
  if (!text) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: look.rSm, backgroundColor: '#FFF6E5', borderWidth: 1, borderColor: '#F0D9A8', marginTop: 12 }}>
      <Icon name="settings" size={18} color="#8A5A00" />
      <T style={{ flex: 1, fontFamily: look.body, fontSize: 13, lineHeight: 18, color: '#5C3D00' }}>{text}</T>
    </View>
  );
}

/** Shows the cost and the payment choice before anything is charged. */
export function CostConfirm({ look, price, count = 1, what, pay, setPay, disabled }: { look: Look; price: number; count?: number; what: string; pay: 'wallet' | 'razorpay'; setPay: (p: 'wallet' | 'razorpay') => void; disabled?: boolean }) {
  return (
    <View style={{ marginTop: 12, opacity: disabled ? 0.55 : 1 }} pointerEvents={disabled ? 'none' : 'auto'}>
      <PayChoice price={price * count} value={pay} onChange={setPay} note={`${what}: ${count > 1 ? `${count} × ${rupee(price)}` : rupee(price)}. Taken only when it starts and refunded automatically if it fails.`} />
    </View>
  );
}

export function ViewTabs({ look, views, value, onChange, have }: { look: Look; views: ViewKey[]; value: ViewKey; onChange: (v: ViewKey) => void; have?: Partial<Record<ViewKey, unknown>> }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
      {views.map((v) => (
        <Pressable key={v} onPress={() => onChange(v)} accessibilityRole="tab" accessibilityState={{ selected: value === v }}
          style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: look.r === 6 ? 3 : 999, backgroundColor: value === v ? look.ink : look.panel, flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          {have?.[v] ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: value === v ? look.pop : look.accent }} /> : null}
          <T style={{ fontFamily: look.bodySemi, fontSize: 12, color: value === v ? look.bg : look.ink }}>{VIEW_LABEL[v]}</T>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** A generated image. Signed links expire, so it asks the server for a fresh link once if loading fails. */
export function Shot({ uri, assetId, style, onZoom, fit = 'contain' }: { uri: string; assetId?: string; style?: StyleProp<ViewStyle>; onZoom?: (u: string) => void; fit?: 'contain' | 'cover' }) {
  const [src, setSrc] = useState(uri);
  const tried = useRef(false);
  useEffect(() => { setSrc(uri); tried.current = false; }, [uri]);
  const retry = async () => {
    if (tried.current || !assetId) return;
    tried.current = true;
    try { setSrc(await assetsApi.url(assetId)); } catch { /* expired: shown as empty */ }
  };
  return (
    <Pressable disabled={!onZoom} onPress={() => onZoom?.(src)} style={style} accessibilityLabel="Zoom image">
      <Image source={{ uri: src }} onError={retry} style={{ width: '100%', height: '100%' }} resizeMode={fit} />
    </Pressable>
  );
}

export function Zoom({ uri, onClose }: { uri: string | null; onClose: () => void }) {
  const [scale, setScale] = useState(1);
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(10,10,14,0.94)' }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center' }} maximumZoomScale={4} minimumZoomScale={1}>
          {uri ? <Image source={{ uri }} style={{ width: `${92 * scale}%` as unknown as number, aspectRatio: 0.75 }} resizeMode="contain" /> : null}
        </ScrollView>
        <View style={{ position: 'absolute', top: 16, right: 16, flexDirection: 'row', gap: 8 }}>
          {Platform.OS === 'web' ? (
            <>
              <Pressable onPress={() => setScale((s) => Math.max(1, s - 0.5))} style={zs.b}><Icon name="zoom_out" color="#fff" /></Pressable>
              <Pressable onPress={() => setScale((s) => Math.min(3, s + 0.5))} style={zs.b}><Icon name="zoom_in" color="#fff" /></Pressable>
            </>
          ) : null}
          <Pressable onPress={() => { setScale(1); onClose(); }} style={zs.b} accessibilityLabel="Close"><Icon name="close" color="#fff" /></Pressable>
        </View>
      </View>
    </Modal>
  );
}
const zs = StyleSheet.create({ b: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' } });

/** Follows one paid job; reports its result once. Renders a small progress row while it runs. */
export function JobRow({ look, jobId, label, onDone, onFail }: { look: Look; jobId: string; label: string; onDone: (out: { uri: string; assetId?: string }) => void; onFail?: () => void }) {
  const { job, pct, remaining, cancel } = useJob(jobId);
  const sent = useRef(false);
  useEffect(() => {
    if (job?.status === 'succeeded' && job.output_url && !sent.current) { sent.current = true; onDone({ uri: job.output_url, assetId: job.output_asset_id }); }
    if ((job?.status === 'failed' || job?.status === 'cancelled') && !sent.current) {
      sent.current = true;
      if (job.status === 'failed') toast(`${label} failed — your money was refunded`);
      if (onFail) setTimeout(onFail, 8000); // leave the row up for a moment so the reason can be read
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job?.status]);
  if (!job || job.status === 'succeeded') return null;
  const failed = job.status === 'failed' || job.status === 'cancelled';
  return (
    <View style={{ padding: 10, borderRadius: look.rSm, backgroundColor: look.panel, gap: 6, marginTop: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T style={{ fontFamily: look.bodySemi, fontSize: 13, color: look.ink }}>{label}</T>
        <T style={{ fontFamily: look.body, fontSize: 12, color: failed ? '#C62E3D' : look.sub }}>
          {job.status === 'failed' ? 'Failed — refunded' : job.status === 'cancelled' ? 'Cancelled — refunded' : job.status === 'queued' ? 'In queue' : job.status === 'awaiting_payment' ? 'Waiting for payment' : `About ${remaining}s left`}
        </T>
      </View>
      {!failed ? <View style={{ height: 5, borderRadius: 3, backgroundColor: look.line, overflow: 'hidden' }}><View style={{ width: `${pct}%`, height: 5, backgroundColor: look.accent }} /></View> : null}
      {failed && job.error ? <T style={{ fontSize: 12, color: '#C62E3D' }}>{job.error}</T> : null}
      {job.status === 'queued' ? <Pressable onPress={cancel}><T style={{ fontFamily: look.bodySemi, fontSize: 12, color: look.accent }}>Cancel and refund</T></Pressable> : null}
    </View>
  );
}

export const card = (look: Look): ViewStyle => ({ backgroundColor: look.card, borderRadius: look.r, borderWidth: 1, borderColor: look.line, padding: 14 });

export function Section({ look, eyebrow, title, children, style }: { look: Look; eyebrow?: string; title: string; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginTop: 24 }, style]}>
      {eyebrow ? <Eyebrow look={look}>{eyebrow}</Eyebrow> : null}
      <H look={look} size={22} style={{ marginTop: 2, marginBottom: 10 }}>{title}</H>
      {children}
    </View>
  );
}
