import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { BackHeader, Button, Card, Divider, Row, Screen, Segmented, T, Tag, toast } from '@/components/ui';
import { DEMO, OPS_NOT_CONNECTED, OpsReport, ops } from '@/services/api';
import { Line, NotConnectedPanel, StatusTag, clock } from '@/components/ops';

type Tab = 'reports' | 'feedback' | 'backups' | 'alerts';
type Feedback = Awaited<ReturnType<typeof ops.feedback>>;
type Backups = Awaited<ReturnType<typeof ops.backups>>;
type Notes = Awaited<ReturnType<typeof ops.notifications>>;

/** Reports, user feedback (with unsent draft replies), backups and the alert log. All from the server. */
export default function Records() {
  const [tab, setTab] = useState<Tab>('reports');
  const [reports, setReports] = useState<OpsReport[]>([]);
  const [feedback, setFeedback] = useState<Feedback>([]);
  const [backups, setBackups] = useState<Backups>([]);
  const [notes, setNotes] = useState<Notes>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(DEMO ? OPS_NOT_CONNECTED : null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (DEMO) return;
    setLoading(true);
    try {
      if (tab === 'reports') setReports(await ops.reports());
      if (tab === 'feedback') setFeedback(await ops.feedback());
      if (tab === 'backups') setBackups(await ops.backups());
      if (tab === 'alerts') setNotes(await ops.notifications());
      setErr(null);
    } catch (e) { setErr((e as Error).message); }
    finally { setLoading(false); }
  }, [tab]);
  useEffect(() => { load(); }, [load]);

  return (
    <Screen siteFooter={false} scroll={false}
      header={<BackHeader title="Operations records" sub="Reports, feedback, backups, alerts" onBack={() => router.replace('/admin/ops' as never)} />}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40, gap: 12, paddingTop: 8 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
        <Segmented small value={tab} onChange={setTab}
          items={[{ key: 'reports', label: 'Reports' }, { key: 'feedback', label: 'Feedback' }, { key: 'backups', label: 'Backups' }, { key: 'alerts', label: 'Alerts' }]} />
        {err ? (err === OPS_NOT_CONNECTED ? <NotConnectedPanel text="This build has no server address." /> : <Card style={{ padding: 14 }}><T v="bodySm">{err}</T></Card>) : null}

        {tab === 'reports' && !err ? (
          <>
            <Button small kind="outline" title="Preview a report for the last 24 hours" onPress={async () => {
              try { setPreview((await ops.previewReport()).text); } catch (e) { toast((e as Error).message); }
            }} />
            {preview ? <Card style={{ padding: 14 }}><T v="bodySm" style={{ fontFamily: 'monospace' }}>{preview}</T></Card> : null}
            {reports.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>No reports yet. The orchestrator writes the daily one each morning after 8:30.</T> : null}
            {reports.map((r) => (
              <Card key={r.id} onPress={() => setOpen(open === r.id ? null : r.id)} style={{ padding: 12, gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}><T v="titleSm">{r.period}</T><Tag label={r.kind} /></Row>
                <T v="bodySm" color={colors.onSurfaceVariant}>{clock(r.created_at)}</T>
                {open === r.id ? <T v="bodySm" style={{ fontFamily: 'monospace', marginTop: 6 }}>{r.text}</T> : null}
              </Card>
            ))}
          </>
        ) : null}

        {tab === 'feedback' && !err ? (
          <>
            <T v="bodySm" color={colors.onSurfaceVariant}>Draft replies are never sent automatically. Copy one only after you've checked it.</T>
            {feedback.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>No feedback from users yet.</T> : null}
            {feedback.map((f) => (
              <Card key={f.id} style={{ padding: 12, gap: 4, borderWidth: f.urgent ? 1.5 : 0, borderColor: colors.error }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="titleSm">{f.category}{f.screen ? ` · ${f.screen}` : ''}</T>
                  <Row gap={6}>{f.urgent ? <Tag label="URGENT" color="#FFFFFF" bg={colors.error} /> : null}{f.rating ? <Tag label={`${f.rating}/5`} /> : null}</Row>
                </Row>
                <T v="bodyMd">{f.message}</T>
                <T v="labelSm" color={colors.onSurfaceVariant}>{clock(f.created_at)}{f.triaged ? ' · sorted by the support agent' : ' · not sorted yet'}</T>
                {f.draft_reply ? <View style={{ marginTop: 4, padding: 10, borderRadius: 8, backgroundColor: colors.primarySoft }}><T v="labelSm" color={colors.onSurfaceVariant}>Draft reply (not sent)</T><T v="bodySm">{f.draft_reply}</T></View> : null}
              </Card>
            ))}
          </>
        ) : null}

        {tab === 'backups' && !err ? (
          <>
            {backups.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>No backups yet. The data guardian makes one each night at 3:00.</T> : null}
            {backups.map((b) => (
              <Card key={b.id} style={{ padding: 12, gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}><T v="titleSm">{clock(b.created_at)}</T><StatusTag status={b.status === 'verified' ? 'ok' : b.status === 'failed' ? 'fail' : 'warn'} /></Row>
                <Line label="Size" value={`${(b.size_bytes / 1024).toFixed(1)} KB${b.encrypted ? ', encrypted' : ''}`} />
                <Line label="Read back and checked" value={clock(b.verified_at)} />
                <Line label="Restore test" value={b.restore_tested_at ? `${clock(b.restore_tested_at)}: ${b.restore_result ?? ''}` : 'not yet'} />
                {b.row_counts ? <T v="labelSm" color={colors.onSurfaceVariant}>{Object.entries(b.row_counts).map(([k, v]) => `${k} ${v}`).join(' · ')}</T> : null}
              </Card>
            ))}
          </>
        ) : null}

        {tab === 'alerts' && !err ? (
          <Card style={{ padding: 12, gap: 6 }}>
            {notes.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>No alerts sent yet.</T> : null}
            {notes.map((n, i) => (
              <View key={n.id} style={{ gap: 2 }}>
                {i ? <Divider style={{ marginBottom: 6 }} /> : null}
                <Row style={{ justifyContent: 'space-between' }}><T v="bodyMd" style={{ flex: 1 }}>{n.subject}</T><Tag label={n.severity.toUpperCase()} /></Row>
                <T v="labelSm" color={colors.onSurfaceVariant}>{clock(n.created_at)} · {Object.entries(n.channels ?? {}).map(([k, v]) => `${k}: ${v}`).join(' · ')}</T>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
