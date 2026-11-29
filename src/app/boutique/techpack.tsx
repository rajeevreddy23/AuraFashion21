import React from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Divider, IconBtn, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import PatternCanvas from '@/studio/PatternCanvas';
import { useApp } from '@/store/useApp';
import { buildPieces, computeStrain, fitScore } from '@/studio/model';

/** Tech Pack & client measurements — generated from the shared design model. */
export default function TechPack() {
  const d = useApp((s) => s.activeDesign());
  const pieces = buildPieces(d);
  const score = fitScore(computeStrain(d));
  const total = pieces.reduce((s, p) => s + p.cut, 0);
  const rows: [string, number][] = [
    ['Bust', d.body.bust], ['Underbust', d.body.underbust], ['Waist', d.body.waist], ['Hip', d.body.hip],
    ['Shoulder', d.body.shoulder], ['Arm length', d.body.armLength], ['Bicep', d.body.bicep], ['Height', d.body.height],
    ['Blouse length', d.pattern.blouseLength], ['Front neck depth', d.pattern.neckDepthFront], ['Back neck depth', d.pattern.neckDepthBack],
    ['Sleeve length', d.pattern.sleeveLength], ['Skirt length', d.pattern.skirtLength], ['Heel allowance', d.body.heel],
  ];

  const exportPdf = () => {
    if (Platform.OS === 'web') window.print();
    else Share.share({ message: `Tech pack — ${d.name}\n` + rows.map(([k, v]) => `${k}: ${v} cm`).join('\n') });
  };

  return (
    <Screen
      header={<BackHeader title="Tech Pack" sub={`Synced v1.${d.version} • Live Studio Link`} right={<IconBtn name="share" onPress={() => toast('Shared with boutique')} />} />}
      footer={
        <Row gap={10}>
          <Button title="Export PDF" icon="picture_as_pdf" kind="outline" style={{ flex: 1 }} onPress={exportPdf} />
          <Button title="Open 2D CAD" icon="open_in_new" style={{ flex: 1 }} onPress={() => router.push('/studio/pattern')} />
        </Row>
      }
    >
      <Card style={{ marginTop: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6}><Icon name="verified" color={colors.primary} /><T v="titleSm">Meera Sengupta</T></Row>
          <Tag label="Bride" icon="workspace_premium" color={colors.secondary} bg={colors.goldSoft} />
        </Row>
        <T v="bodySm" color={colors.onSurfaceVariant}>Mumbai, Maharashtra • Sangeet & Reception</T>
        <Divider style={{ marginVertical: 10 }} />
        <Row gap={6}><Icon name="layers" size={18} color={colors.primary} /><T v="titleSm">Linked 3D Master Pattern</T></Row>
        <T v="bodyMd">{d.name} v1.{d.version}</T>
      </Card>

      <Card style={{ marginTop: 12, padding: 0, overflow: 'hidden' }}>
        <PatternCanvas part="front" tool="select" zoom={0.9} layers={{ pattern: true, stitching: true, measurements: true, fabric: false }} height={240} />
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <Row gap={6}><Icon name="architecture" size={18} color={colors.primary} /><T v="titleSm">Garment Architecture</T></Row>
          <T v="labelMd" color={colors.onSurfaceVariant}>Seam {d.pattern.seam} cm</T>
        </Row>
        {pieces.map((p) => (
          <Row key={p.key} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
            <T v="bodyMd">{p.label}</T>
            <Num v="labelLg">× {p.cut}</Num>
          </Row>
        ))}
        <Divider style={{ marginVertical: 6 }} />
        <Row style={{ justifyContent: 'space-between' }}><T v="titleSm">Total Pattern Pieces</T><Num v="titleSm">{total}</Num></Row>
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Row gap={6} style={{ marginBottom: 8 }}><Icon name="texture" size={18} color={colors.primary} /><T v="titleSm">Fabric Specifications</T></Row>
        {(['skirt', 'blouse', 'dupatta', 'lining'] as const).map((k) => (
          <Row key={k} gap={10} style={{ paddingVertical: 6 }}>
            <View style={[st.sw, { backgroundColor: d.fabrics[k].color }]} />
            <View style={{ flex: 1 }}><T v="labelLg">{k[0].toUpperCase() + k.slice(1)}</T><T v="bodySm" color={colors.onSurfaceVariant}>{d.fabrics[k].name} • {d.fabrics[k].gsm} gsm • {d.fabrics[k].embroidery}</T></View>
          </Row>
        ))}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <Row gap={6}><Icon name="straighten" size={18} color={colors.primary} /><T v="titleSm">Client Measurements (cm)</T></Row>
          <Tag label={`Fit score ${score}%`} icon="verified" color={colors.primary} bg={colors.primarySoft} />
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {rows.map(([k, v]) => (
            <View key={k} style={st.cell}>
              <T v="labelSm" color={colors.onSurfaceVariant}>{k}</T>
              <Num v="titleSm">{v.toFixed(1)}</Num>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}

const st = StyleSheet.create({
  sw: { width: 28, height: 28, borderRadius: radius.base, borderWidth: 1, borderColor: colors.ghost },
  cell: { width: '50%', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.ghost },
});
