import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { KANBAN } from '@/data/mock';
import { rupee } from '@/config/pricing';

type Job = (typeof KANBAN)[number]['jobs'][number];

/** Atelier production floor — kanban by production stage. */
export default function Production() {
  const [cols, setCols] = useState(KANBAN.map((c) => ({ ...c, jobs: [...c.jobs] })));
  const [filter, setFilter] = useState<'all' | 'urgent'>('all');
  const total = cols.reduce((s, c) => s + c.jobs.length, 0);

  const advance = (ci: number, job: Job) => {
    if (ci >= cols.length - 1) { toast(`${job.id} dispatched`); setCols((cs) => cs.map((c, i) => (i === ci ? { ...c, jobs: c.jobs.filter((j) => j.id !== job.id) } : c))); return; }
    setCols((cs) => cs.map((c, i) => (i === ci ? { ...c, jobs: c.jobs.filter((j) => j.id !== job.id) } : i === ci + 1 ? { ...c, jobs: [job, ...c.jobs] } : c)));
    toast(`${job.id} → ${cols[ci + 1].label}`);
  };

  return (
    <Screen pad={false} header={<BackHeader title="Production" sub="Shree Boutique • 4 active cutters" right={<Tag label="82%" color={colors.secondary} bg={colors.goldSoft} />} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, padding: 16, paddingBottom: 4 }}>
        {[
          ['Active Jobs', String(total)],
          ['In Escrow', rupee(342000)],
          ['Urgent Trials', '03'],
          ['Dispatch SLA', '98.4%'],
        ].map(([l, v]) => (
          <View key={l} style={st.kpi}><T v="labelSm" color={colors.onSurfaceVariant}>{l}</T><Num v="titleLg">{v}</Num></View>
        ))}
      </ScrollView>
      <Row gap={8} style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
        <Chip label={`All Active ${total}`} active={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="Urgent" icon="bolt" active={filter === 'urgent'} onPress={() => setFilter('urgent')} />
        <View style={{ flex: 1 }} />
        <Button title="Scan" icon="qr_code_scanner" small kind="tonal" onPress={() => toast('Scan a job tag')} />
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16, paddingBottom: 24 }}>
        {cols.map((c, ci) => (
          <View key={c.key} style={st.col}>
            <Row gap={6} style={{ marginBottom: 10 }}>
              <Icon name={c.icon} size={18} color={colors.primary} />
              <T v="titleSm" style={{ flex: 1 }}>{ci + 1}. {c.label}</T>
              <Tag label={String(c.jobs.length)} />
            </Row>
            {c.jobs.filter((j) => filter === 'all' || j.urgent).map((j) => (
              <Pressable key={j.id} style={[st.job, j.urgent && { borderLeftColor: colors.maroon }]} onPress={() => router.push('/boutique/techpack')}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="labelMd" color={colors.onSurfaceVariant}>#{j.id}</T>
                  {j.urgent ? <Tag label="Urgent" icon="local_fire_department" color="#fff" bg={colors.maroon} /> : null}
                </Row>
                <T v="titleSm" style={{ marginTop: 4 }}>{j.title}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{j.who} • due {j.due}</T>
                <Button title={ci === cols.length - 1 ? 'Dispatch' : 'Move →'} small kind="outline" style={{ marginTop: 8 }} onPress={() => advance(ci, j)} />
              </Pressable>
            ))}
            {c.jobs.length === 0 ? <T v="bodySm" color={colors.outline}>No jobs</T> : null}
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const st = StyleSheet.create({
  kpi: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, minWidth: 120, borderWidth: 1, borderColor: colors.ghost },
  col: { width: 250, backgroundColor: colors.surfaceLow, borderRadius: radius.lg, padding: 10 },
  job: { backgroundColor: '#fff', borderRadius: radius.md, padding: 10, marginBottom: 10, borderLeftWidth: 4, borderLeftColor: colors.primary },
});
