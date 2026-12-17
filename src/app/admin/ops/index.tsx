import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { BackHeader, Button, Card, Divider, Row, Screen, SectionHeader, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { DEMO, OPS_NOT_CONNECTED, OpsAction, OpsIssue, OpsOverview, ops } from '@/services/api';
import { Line, NotConnectedPanel, SEV_COLOR, SevTag, Stat, StatusTag, clock, when } from '@/components/ops';

/**
 * AURA Autonomous Command Center: what the 8 agents and the orchestrator really found.
 * Every value comes from the server. With no server, the screen says NOT CONNECTED.
 */
export default function CommandCenter() {
  const [data, setData] = useState<OpsOverview | null>(null);
  const [issues, setIssues] = useState<OpsIssue[]>([]);
  const [pending, setPending] = useState<OpsAction[]>([]);
  const [err, setErr] = useState<string | null>(DEMO ? OPS_NOT_CONNECTED : null);
  const [loading, setLoading] = useState(!DEMO);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (DEMO) return;
    setLoading(true);
    try {
      const [o, i, p] = await Promise.all([ops.overview(), ops.issues('open'), ops.actions('pending_approval')]);
      setData(o); setIssues(i); setPending(p); setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  const runNow = async (id: string) => {
    setBusy(id);
    try { await ops.runNow(id); toast('Run started on the server'); router.push(`/admin/ops/${id}` as never); }
    catch (e) { toast((e as Error).message); }
    finally { setBusy(null); }
  };
  const decide = async (a: OpsAction, yes: boolean) => {
    setBusy(a.id);
    try { const r = yes ? await ops.approve(a.id) : await ops.reject(a.id); toast(r.result || r.status); await load(); }
    catch (e) { toast((e as Error).message); }
    finally { setBusy(null); }
  };

  const hb = data?.scheduler.heartbeat_at;
  const hbAge = hb ? (Date.now() - new Date(hb).getTime()) / 60000 : Infinity;
  const schedulerStatus = !data ? 'not_connected' : !data.scheduler.enabled ? 'skipped' : hbAge < 10 ? 'ok' : hbAge < 120 ? 'warn' : 'fail';

  return (
    <Screen
      siteFooter={false}
      scroll={false}
      header={<BackHeader title="Command Center" sub="AURA autonomous operations" onBack={() => router.replace('/admin' as never)}
        right={<Button small kind="ghost" title="Records" icon="folder_open" onPress={() => router.push('/admin/ops/records' as never)} />} />}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: 40, gap: 12 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
        {err ? (
          err === OPS_NOT_CONNECTED ? <NotConnectedPanel text="This build of the app has no server address (EXPO_PUBLIC_API_URL), so no agent can be reached." />
            : <Card style={{ padding: 16, gap: 8 }}><StatusTag status="error" /><T v="bodySm">Could not load the Command Center: {err}</T><Button small title="Try again" onPress={load} /></Card>
        ) : null}

        {data ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
              <Stat label="Open issues" value={data.issues.open} />
              {(['critical', 'high', 'medium', 'low'] as const).map((s) => (
                <Stat key={s} label={s[0].toUpperCase() + s.slice(1)} value={data.issues.by_severity[s] ?? 0} color={data.issues.by_severity[s] ? SEV_COLOR[s] : undefined} />
              ))}
              <Stat label="Waiting for your approval" value={data.pending_approvals} color={data.pending_approvals ? colors.maroon : undefined} />
            </View>

            <Card style={{ padding: 14, gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}><T v="titleSm">Background scheduler</T><StatusTag status={schedulerStatus} /></Row>
              <Line label="Last heartbeat" value={`${when(hb)} (${data.scheduler.heartbeat_source ?? 'none'})`} />
              <Line label="Outside wake-up call" value={data.scheduler.external_tick_at ? when(data.scheduler.external_tick_at) : 'NOT CONNECTED'} />
              <Line label="Time zone" value={data.timezone} />
              <Line label="Release" value={data.release || 'unknown'} />
              {data.scheduler.note ? <T v="bodySm" color={colors.warning}>{data.scheduler.note}</T> : null}
              {data.ai_paused ? (
                <Row style={{ marginTop: 6, justifyContent: 'space-between' }}>
                  <T v="bodySm" color={colors.error}>AI features are paused by the spend guard.</T>
                  <Button small title="Resume AI" onPress={async () => { await ops.resumeAi(); load(); }} />
                </Row>
              ) : null}
            </Card>

            {pending.length ? (
              <>
                <SectionHeader title="Waiting for your approval" sub="Group C actions never run on their own" />
                {pending.map((a) => (
                  <Card key={a.id} style={{ padding: 14, gap: 8, borderWidth: 1.5, borderColor: colors.maroon }}>
                    <Row style={{ justifyContent: 'space-between' }}><T v="titleSm" style={{ flex: 1 }}>{a.description}</T><Tag label={`Group ${a.group}`} /></Row>
                    <T v="bodySm" color={colors.onSurfaceVariant}>{a.agent_id} · {clock(a.created_at)}{a.can_execute ? '' : ' · you do this step yourself; approving records it'}</T>
                    <Row gap={8}>
                      <Button small title={a.can_execute ? 'Approve and run' : 'Mark as handled'} loading={busy === a.id} onPress={() => decide(a, true)} />
                      <Button small kind="ghost" title="Reject" onPress={() => decide(a, false)} />
                    </Row>
                  </Card>
                ))}
              </>
            ) : null}

            <SectionHeader title="Agents" sub="Green only after a real run on the server passed" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {data.agents.map((a) => (
                <Card key={a.id} onPress={() => router.push(`/admin/ops/${a.id}` as never)} style={{ flexGrow: 1, flexBasis: 300, padding: 14, gap: 6 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T v="titleSm" style={{ flex: 1 }}>{a.number ? `${a.number}. ` : ''}{a.name}</T>
                    {a.paused ? <StatusTag status="skipped" /> : <StatusTag status={a.verified ? a.last_status : 'never_run'} />}
                  </Row>
                  <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={2}>{a.description}</T>
                  <Line label="Schedule" value={a.paused ? 'Paused' : a.schedule_text} />
                  <Line label="Last run" value={when(a.last_run_at)} />
                  <Line label="Next run" value={a.paused ? '—' : a.retry_at ? `retry ${when(a.retry_at)}` : when(a.next_run_at, 'not scheduled')} />
                  {a.open_issues ? <Line label="Open issues" value={String(a.open_issues)} /> : null}
                  {a.consecutive_failures ? <T v="bodySm" color={colors.error}>{a.consecutive_failures} failed run(s) in a row</T> : null}
                  <Row gap={8} style={{ marginTop: 4 }}>
                    <Button small title="Run now" icon="play_arrow" loading={busy === a.id} disabled={a.paused} onPress={() => runNow(a.id)} />
                    <Button small kind="ghost" title="Details" onPress={() => router.push(`/admin/ops/${a.id}` as never)} />
                  </Row>
                </Card>
              ))}
            </View>

            <SectionHeader title="Open issues" sub="Resolved only when a later check passes" />
            {issues.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>No open issues from the latest runs.</T> : null}
            {issues.slice(0, 25).map((i) => (
              <Card key={i.id} onPress={() => router.push(`/admin/ops/${i.agent_id}` as never)} style={{ padding: 12, gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}><T v="titleSm" style={{ flex: 1 }}>{i.title}</T><SevTag severity={i.severity} /></Row>
                <T v="bodySm" color={colors.onSurfaceVariant}>{i.agent_id} · {i.service} · seen {i.occurrences}× · last {when(i.last_seen)}{i.status === 'acknowledged' ? ' · acknowledged' : ''}</T>
                {i.recommendation ? <T v="bodySm">{i.recommendation}</T> : null}
              </Card>
            ))}

            <SectionHeader title="Integrations" sub="What the agents can and can't reach" />
            <Card style={{ padding: 14, gap: 8 }}>
              {data.integrations.map((g, n) => (
                <View key={g.name} style={{ gap: 2 }}>
                  {n ? <Divider style={{ marginBottom: 6 }} /> : null}
                  <Row style={{ justifyContent: 'space-between' }}><T v="bodyMd" style={{ flex: 1 }}>{g.name}</T><StatusTag status={g.connected ? 'ok' : 'not_connected'} /></Row>
                  {!g.connected ? <T v="bodySm" color={colors.onSurfaceVariant}>Needs: {g.needs}</T> : null}
                </View>
              ))}
              <Divider />
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="bodyMd">Alerts</T>
                <Row gap={6}>{Object.entries(data.alerts).map(([k, on]) => <Tag key={k} label={`${k}: ${on ? 'on' : 'NOT CONNECTED'}`} />)}</Row>
              </Row>
              <Button small kind="ghost" title="Send a test alert" onPress={async () => {
                try { const r = await ops.testAlert(); toast(Object.entries(r.channels ?? {}).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'No alert channel is connected'); }
                catch (e) { toast((e as Error).message); }
              }} />
            </Card>

            {data.not_connected_checks.length ? (
              <>
                <SectionHeader title="Checks that can't run yet" sub={`${data.not_connected_checks.length} from the latest runs`} />
                <Card style={{ padding: 14, gap: 6 }}>
                  {data.not_connected_checks.map((c, n) => (
                    <Row key={n} style={{ alignItems: 'flex-start' }} gap={8}>
                      <Icon name="link_off" size={16} color={colors.onSurfaceVariant} />
                      <T v="bodySm" style={{ flex: 1 }}><T v="bodySm" style={{ fontWeight: '600' }}>{c.name}</T> ({c.agent}): {c.detail}</T>
                    </Row>
                  ))}
                </Card>
              </>
            ) : null}
            <T v="labelSm" color={colors.onSurfaceVariant}>Updated {clock(data.now)} · refreshes every 30 seconds</T>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
