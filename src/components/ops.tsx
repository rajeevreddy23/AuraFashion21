/** Small shared pieces for the AURA Autonomous Command Center (admin only). */
import React from 'react';
import { View } from 'react-native';
import { colors } from '@/theme';
import { Card, Row, T, Tag } from '@/components/ui';
import type { OpsCheckStatus, OpsSeverity } from '@/services/api';

export const SEV_COLOR: Record<OpsSeverity, string> = {
  critical: colors.error, high: colors.maroon, medium: colors.warning, low: colors.onSurfaceVariant,
};

const STATUS: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  ok: { label: 'OK', color: colors.success, bg: '#E6F4EC', icon: 'check_circle' },
  succeeded: { label: 'OK', color: colors.success, bg: '#E6F4EC', icon: 'check_circle' },
  warn: { label: 'WARNING', color: colors.warning, bg: '#FFF3E0', icon: 'warning' },
  fail: { label: 'FAILING', color: colors.error, bg: colors.errorContainer, icon: 'error' },
  failed: { label: 'RUN FAILED', color: colors.error, bg: colors.errorContainer, icon: 'error' },
  error: { label: 'CHECK ERROR', color: colors.error, bg: colors.errorContainer, icon: 'report' },
  not_connected: { label: 'NOT CONNECTED', color: '#5E5E5E', bg: '#ECECEC', icon: 'link_off' },
  not_applicable: { label: 'N/A', color: '#8A8F98', bg: '#F4F5F7', icon: 'remove_circle_outline' },
  skipped: { label: 'SKIPPED', color: '#8A8F98', bg: '#F4F5F7', icon: 'skip_next' },
  running: { label: 'RUNNING', color: colors.primary, bg: colors.primarySoft, icon: 'autorenew' },
  queued: { label: 'QUEUED', color: colors.primary, bg: colors.primarySoft, icon: 'schedule' },
  never_run: { label: 'NOT VERIFIED YET', color: '#5E5E5E', bg: '#ECECEC', icon: 'help_outline' },
  timed_out: { label: 'TIMED OUT', color: colors.error, bg: colors.errorContainer, icon: 'timer_off' },
  interrupted: { label: 'INTERRUPTED', color: colors.warning, bg: '#FFF3E0', icon: 'sync_problem' },
};

export function StatusTag({ status }: { status: OpsCheckStatus | string }) {
  const s = STATUS[status] ?? { label: status.toUpperCase(), color: colors.onSurfaceVariant, bg: '#F4F5F7', icon: 'info' };
  return <Tag label={s.label} icon={s.icon} color={s.color} bg={s.bg} />;
}

export function SevTag({ severity }: { severity: OpsSeverity }) {
  return <Tag label={severity.toUpperCase()} color="#FFFFFF" bg={SEV_COLOR[severity]} />;
}

/** "3 min ago", "in 40 min", in the reader's own time. */
export function when(iso: string | null | undefined, empty = 'never') {
  if (!iso) return empty;
  const d = new Date(iso);
  const diff = Math.round((d.getTime() - Date.now()) / 60000);
  const abs = Math.abs(diff);
  const rel = abs < 1 ? 'now' : abs < 60 ? `${abs} min` : abs < 1440 ? `${Math.round(abs / 60)} h` : `${Math.round(abs / 1440)} d`;
  if (rel === 'now') return 'just now';
  return diff < 0 ? `${rel} ago` : `in ${rel}`;
}
export const clock = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';

/** Shown instead of any data when the build has no backend: never fake numbers. */
export function NotConnectedPanel({ text }: { text: string }) {
  return (
    <Card style={{ padding: 16, gap: 8, borderWidth: 1.5, borderColor: '#5E5E5E' }}>
      <Row><StatusTag status="not_connected" /></Row>
      <T v="titleSm">Monitoring is not connected</T>
      <T v="bodySm" color={colors.onSurfaceVariant}>{text}</T>
      <T v="bodySm" color={colors.onSurfaceVariant}>
        Nothing on this screen is simulated. Once the app points at the Dressmate server, the agents' real results appear here.
      </T>
    </Card>
  );
}

export function Stat({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <Card style={{ flexGrow: 1, flexBasis: 120, padding: 12 }}>
      <T v="labelSm" color={colors.onSurfaceVariant}>{label}</T>
      <T v="titleLg" color={color}>{String(value)}</T>
    </Card>
  );
}

export const Line = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
    <T v="bodySm" color={colors.onSurfaceVariant}>{label}</T>
    <View style={{ flexShrink: 1, alignItems: 'flex-end', marginLeft: 12 }}>{typeof value === 'string' ? <T v="bodySm" style={{ textAlign: 'right' }}>{value}</T> : value}</View>
  </Row>
);
