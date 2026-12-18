import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors } from '@/theme';
import { BackHeader, Button, Card, Divider, Field, Row, Screen, SectionHeader, Segmented, T, Tag, toast } from '@/components/ui';
import { DEMO, OPS_NOT_CONNECTED, OpsAgentDetail, OpsRun, OpsSchedule, ops } from '@/services/api';
import { Line, NotConnectedPanel, SevTag, StatusTag, clock, when } from '@/components/ops';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** One agent: Run now (a real server job), pause, schedule, permissions, latest checks, history, issues, actions. */
export default function AgentScreen() {
  const { agent: id } = useLocalSearchParams<{ agent: string }>();
  const [d, setD] = useState<OpsAgentDetail | null>(null);
  const [err, setErr] = useState<string | null>(DEMO ? OPS_NOT_CONNECTED : null);
  const [loading, setLoading] = useState(!DEMO);
  const [live, setLive] = useState<OpsRun | null>(null);
  const [sched, setSched] = useState<OpsSchedule | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    if (DEMO || !id) return;
    setLoading(true);
    try { const r = await ops.agent(id); setD(r); setSched(r.agent.schedule); setErr(null); }
    catch (e) { setErr((e as Error).message); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); return () => { if (poll.current) clearInterval(poll.current); }; }, [load]);

  const watch = (runId: string) => {
    if (poll.current) clearInterval(poll.current);
    poll.current = setInterval(async () => {
      try {
        const r = await ops.run(runId);
        setLive(r);
        if (!['queued', 'running'].includes(r.status)) { if (poll.current) clearInterval(poll.current); poll.current = null; load(); }
      } catch { /* keep polling */ }
    }, 2000);
  };
  const runNow = async () => {
    if (!id) return;
    try { const r = await ops.runNow(id); toast('Run started on the server'); watch(r.run_id); setLive({ id: r.run_id, status: 'queued' } as OpsRun); }
    catch (e) { toast((e as Error).message); }
  };
  const act = async (fn: () => Promise<unknown>, msg: string) => {
    try { await fn(); toast(msg); load(); } catch (e) { toast((e as Error).message); }
  };

  const a = d?.agent;
  const latest = live && live.checks ? live : d?.latest;
  const running = live && ['queued', 'running'].includes(live.status);

  return (
    <Screen siteFooter={false} scroll={false}
      header={<BackHeader title={a ? a.name : 'Agent'} sub={a ? a.schedule_text : undefined} onBack={() => router.replace('/admin/ops' as never)} />}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40, gap: 12 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
        {err ? (err === OPS_NOT_CONNECTED ? <NotConnectedPanel text="This build has no server address, so this agent can't be reached." />
          : <Card style={{ padding: 14, gap: 6 }}><StatusTag status="error" /><T v="bodySm">{err}</T></Card>) : null}

        {a ? (
          <>
            <Card style={{ padding: 14, gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="titleSm">Status</T>
                {a.paused ? <StatusTag status="skipped" /> : <StatusTag status={a.verified ? a.last_status : 'never_run'} />}
              </Row>
              <T v="bodySm" color={colors.onSurfaceVariant}>{a.description}</T>
              <Line label="Watches" value={a.watches.join(', ')} />
              <Line label="Last run" value={`${when(a.last_run_at)} (${clock(a.last_run_at)})`} />
              <Line label="Last verified success" value={clock(a.last_success_at)} />
              <Line label="Next run" value={a.paused ? 'Paused' : a.retry_at ? `Retry ${clock(a.retry_at)}` : clock(a.next_run_at)} />
              {a.missed_runs ? <Line label="Missed runs caught up" value={String(a.missed_runs)} /> : null}
              <Row gap={8} style={{ marginTop: 6, flexWrap: 'wrap' }}>
                <Button small title={running ? `Running (${live?.status})` : 'Run now'} icon="play_arrow" loading={!!running} disabled={!!running || a.paused} onPress={runNow} />
                {a.paused ? <Button small kind="outline" title="Resume" onPress={() => act(() => ops.resume(a.id), 'Resumed')} />
                  : <Button small kind="outline" title="Pause" onPress={() => act(() => ops.pause(a.id), 'Paused')} />}
              </Row>
            </Card>

            {latest ? (
              <>
                <SectionHeader title={live && live.checks ? 'This run' : 'Latest completed run'} sub={`${latest.trigger ?? ''} · ${clock(latest.finished_at || latest.started_at)}${latest.duration_ms ? ` · ${(latest.duration_ms / 1000).toFixed(1)} s` : ''}`} />
                <Card style={{ padding: 14, gap: 8 }}>
                  <Row style={{ justifyContent: 'space-between' }}><T v="bodySm" style={{ flex: 1 }}>{latest.summary || latest.error || ''}</T><StatusTag status={latest.status} /></Row>
                  {(latest.checks ?? []).map((c, n) => (
                    <View key={n} style={{ gap: 2 }}>
                      <Divider style={{ marginBottom: 6 }} />
                      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <T v="bodyMd" style={{ flex: 1, marginRight: 8 }}>{c.name}</T><StatusTag status={c.status} />
                      </Row>
                      <T v="bodySm" color={colors.onSurfaceVariant}>{c.detail}</T>
                    </View>
                  ))}
                </Card>
              </>
            ) : <T v="bodySm" color={colors.onSurfaceVariant}>This agent has not completed a run yet, so nothing about it is verified.</T>}

            <SectionHeader title="Schedule" sub={`Time zone ${a.timezone}`} />
            {sched ? (
              <Card style={{ padding: 14, gap: 10 }}>
                <Segmented small value={sched.type} onChange={(t) => setSched(t === 'interval' ? { type: t, minutes: 60 } : { type: t, at: '09:00', ...(t === 'weekly' ? { day: 0 } : {}) })}
                  items={[{ key: 'interval', label: 'Every…' }, { key: 'daily', label: 'Daily' }, { key: 'weekly', label: 'Weekly' }]} />
                {sched.type === 'interval' ? (
                  <Field label="Minutes between runs (15 to 1440)" keyboardType="number-pad" value={String(sched.minutes ?? '')}
                    onChangeText={(v) => setSched({ ...sched, minutes: Number(v.replace(/\D/g, '')) || 0 })} />
                ) : (
                  <Field label="Time (24-hour, HH:MM)" value={sched.at ?? ''} onChangeText={(v) => setSched({ ...sched, at: v.slice(0, 5) })} />
                )}
                {sched.type === 'weekly' ? (
                  <Row gap={6} style={{ flexWrap: 'wrap' }}>
                    {DAYS.map((x, n) => <Button key={x} small kind={sched.day === n ? 'primary' : 'outline'} title={x} onPress={() => setSched({ ...sched, day: n })} />)}
                  </Row>
                ) : null}
                <Row gap={8}>
                  <Button small title="Save schedule" onPress={() => act(() => ops.setSchedule(a.id, sched), 'Schedule saved on the server')} />
                  <Button small kind="ghost" title="Use default" onPress={() => setSched(a.default_schedule)} />
                </Row>
              </Card>
            ) : null}

            <SectionHeader title="What this agent may do" sub="A: automatic · B: automatic while its switch is on, and you can turn it off · C: always waits for your approval" />
            <Card style={{ padding: 14, gap: 8 }}>
              {a.permissions.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>Read-only: this agent only reports.</T> : null}
              {a.permissions.map((p) => (
                <Row key={p.key} style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1, marginRight: 8 }}><T v="bodyMd">{p.label}</T><T v="labelSm" color={colors.onSurfaceVariant}>Group {p.group}</T></View>
                  {p.group === 'B' ? <Switch value={p.on} onValueChange={(v) => act(() => ops.setPermission(a.id, p.key, v), v ? 'Switched on' : 'Switched off')} />
                    : <Tag label={p.group === 'A' ? 'Automatic' : 'Needs approval'} />}
                </Row>
              ))}
            </Card>

            <SectionHeader title="Issues" sub={`${d!.issues.filter((i) => i.status !== 'resolved').length} open`} />
            {d!.issues.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>No issues recorded.</T> : null}
            {d!.issues.map((i) => (
              <Card key={i.id} onPress={() => setOpen(open === i.id ? null : i.id)} style={{ padding: 12, gap: 4, opacity: i.status === 'resolved' ? 0.6 : 1 }}>
                <Row style={{ justifyContent: 'space-between' }}><T v="titleSm" style={{ flex: 1 }}>{i.title}</T><SevTag severity={i.severity} /></Row>
                <T v="bodySm" color={colors.onSurfaceVariant}>{i.status} · {i.service} · {i.occurrences}× · first {clock(i.first_seen)} · last {clock(i.last_seen)}</T>
                {open === i.id ? (
                  <View style={{ gap: 4, marginTop: 4 }}>
                    {i.evidence ? <T v="bodySm" style={{ fontFamily: 'monospace' }}>{JSON.stringify(i.evidence, null, 1).slice(0, 900)}</T> : null}
                    {i.root_cause ? <Line label="Likely cause" value={i.root_cause} /> : null}
                    {i.recommendation ? <Line label="Recommended fix" value={i.recommendation} /> : null}
                    {i.action_taken ? <Line label="Action taken" value={i.action_taken} /> : null}
                    {i.verification ? <Line label="Verified" value={i.verification} /> : null}
                    {i.correlation_id ? <Line label="Linked incident" value={i.correlation_id.slice(0, 8)} /> : null}
                    {i.status === 'open' ? <Button small kind="outline" title="Acknowledge" onPress={() => act(() => ops.ack(i.id), 'Acknowledged; it stays open until a check passes')} /> : null}
                  </View>
                ) : null}
              </Card>
            ))}

            <SectionHeader title="Actions" />
            {d!.actions.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>No actions yet.</T> : null}
            {d!.actions.map((x) => (
              <Card key={x.id} style={{ padding: 12, gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}><T v="bodyMd" style={{ flex: 1 }}>{x.description}</T><Tag label={`${x.group} · ${x.status.replace('_', ' ')}`} /></Row>
                {x.result ? <T v="bodySm" color={colors.onSurfaceVariant}>{x.result}</T> : null}
                {x.verification ? <T v="bodySm" color={colors.success}>{x.verification}</T> : null}
                {x.status === 'pending_approval' ? (
                  <Row gap={8}>
                    <Button small title={x.can_execute ? 'Approve and run' : 'Mark as handled'} onPress={() => act(() => ops.approve(x.id), 'Done')} />
                    <Button small kind="ghost" title="Reject" onPress={() => act(() => ops.reject(x.id), 'Rejected')} />
                  </Row>
                ) : null}
              </Card>
            ))}

            <SectionHeader title="Run history" sub="Last 30 runs" />
            <Card style={{ padding: 12, gap: 6 }}>
              {d!.runs.map((r, n) => (
                <View key={r.id}>
                  {n ? <Divider style={{ marginBottom: 6 }} /> : null}
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T v="bodySm" style={{ flex: 1 }}>{clock(r.created_at)} · {r.trigger}{r.attempt > 1 ? ` · retry ${r.attempt - 1}` : ''}{r.duration_ms ? ` · ${(r.duration_ms / 1000).toFixed(1)} s` : ''}</T>
                    <StatusTag status={r.status} />
                  </Row>
                  {r.error ? <T v="bodySm" color={colors.error}>{r.error}</T> : null}
                  <T v="labelSm" color={colors.onSurfaceVariant}>{Object.entries(r.counts).filter(([, v]) => v).map(([k, v]) => `${v} ${k.replace('_', ' ')}`).join(' · ')}</T>
                </View>
              ))}
            </Card>
            {latest?.log?.length ? (
              <>
                <SectionHeader title="Run log" />
                <Card style={{ padding: 12 }}>
                  {latest.log.map((l, n) => <T key={n} v="labelSm" style={{ fontFamily: 'monospace' }}>{l}</T>)}
                </Card>
              </>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
