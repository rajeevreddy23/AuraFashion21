import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, Row, Screen, Segmented, T, toast } from '@/components/ui';
import Viewport3D from '@/studio/Viewport3D';
import type { Motion, View3D } from '@/studio/Garment3D';
import { decodeShare } from '@/studio/share';
import { useApp } from '@/store/useApp';
import type { Design } from '@/studio/model';

/** Read-only 3D view of a design shared by link (/studio/view#d=…). Nothing is sent to a server. */
export default function SharedView() {
  const { width } = useWindowDimensions();
  const createDesign = useApp((s) => s.createDesign);
  const [d, setD] = useState<Design | null | undefined>(undefined);
  const [view, setView] = useState<View3D>('front');
  const [motion, setMotion] = useState<Motion>('drape');

  useEffect(() => {
    const read = () => {
      const hash = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hash : '';
      const m = /[#&]d=([A-Za-z0-9_-]+)/.exec(hash);
      setD(m ? decodeShare(m[1]) : null);
    };
    read();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('hashchange', read);
      return () => window.removeEventListener('hashchange', read);
    }
  }, []);

  const copy = () => {
    if (!d) return;
    const shared = d;
    createDesign(shared.type, `${shared.name} (copy)`, (x) => {
      const id = x.id;
      Object.assign(x, JSON.parse(JSON.stringify(shared)), { id, updatedAt: Date.now(), version: 1 });
    });
    toast('Copied to your designs');
    router.push('/studio/pro');
  };

  const vpH = Math.min(620, Math.max(400, width * 1.05));
  return (
    <Screen pad={false} header={<BackHeader title={d ? d.name : 'Shared design'} sub="View only · drag to turn" />}>
      {d === undefined ? null : d === null ? (
        <View style={{ padding: 24, gap: 10 }}>
          <T v="titleLg">This link doesn’t open a design</T>
          <T v="bodyMd" color={colors.onSurfaceVariant}>It may have been cut short when it was copied. Ask for the link again.</T>
        </View>
      ) : (
        <>
          <View style={{ height: vpH }}>
            <Viewport3D design={d} motion={motion} playing view={view} style={{ flex: 1 }} />
          </View>
          <View style={{ padding: 16, gap: 12 }}>
            <Segmented small value={view} onChange={setView} items={[{ key: 'front', label: 'Front' }, { key: 'side', label: 'Side' }, { key: 'back', label: 'Back' }, { key: '360', label: 'Turntable' }]} />
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {(['drape', 'walk', 'twirl', 'turn', 'runway', 'sit'] as Motion[]).map((m) => <Chip key={m} label={m} active={motion === m} onPress={() => setMotion(m)} />)}
            </Row>
            <View style={st.card}>
              <T v="bodySm" color={colors.onSurfaceVariant}>{d.type} · {d.fabrics.skirt.name} · {d.pattern.kaliCount} kalis</T>
              <Button title="Make a copy to edit" icon="content_copy" kind="outline" onPress={copy} />
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({ card: { padding: 14, borderRadius: radius.lg, backgroundColor: colors.surfaceLow, gap: 10 } });
