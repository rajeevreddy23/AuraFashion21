import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Notice, Row, Screen, T, Tag } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Engine, engineStatus, ENGINES } from '@/services/studioApi';
import { integrationStatus, IntegrationStatus, KNOWN_INTEGRATIONS } from '@/services/integrations';

const STATE: Record<Engine['state'], { label: string; color: string; icon: string }> = {
  live: { label: 'Live', color: '#1E7A46', icon: 'check_circle' },
  demo: { label: 'Demo (works offline)', color: '#7D5E22', icon: 'science' },
  off: { label: 'Key missing', color: '#C62E3D', icon: 'error_outline' },
  planned: { label: 'Slot ready — add provider', color: '#5E5E5E', icon: 'pending' },
  device: { label: 'On the phone — always on', color: '#1E7A46', icon: 'smartphone' },
};

/** API Connections — which AI engines the studio and try-on use, and what switches each one on. */
export default function Connections() {
  const [mode, setMode] = useState<string>('…');
  const [list, setList] = useState<Engine[]>(ENGINES.map((e) => ({ ...e, state: ['fabric_digitize', 'pattern_from_photo', 'avatar_from_photo'].includes(e.slot) ? 'device' : 'planned', providers: [] })));
  const [err, setErr] = useState('');
  const [tools, setTools] = useState<{ mode: string; items: IntegrationStatus[] }>({ mode: 'offline', items: KNOWN_INTEGRATIONS });
  const load = () => {
    setErr('');
    integrationStatus().then((r) => setTools({ mode: r.mode, items: r.items })).catch(() => {});
    engineStatus().then((r) => { setMode(r.mode); setList(r.engines); }).catch((e) => setErr(e instanceof Error ? e.message : 'Could not reach the server'));
  };
  useEffect(load, []);

  return (
    <Screen header={<BackHeader title="API Connections" sub={`Engines · ${mode === 'demo' ? 'demo mode (no server)' : mode === 'live' ? 'server live' : mode === 'mock' ? 'server in mock mode' : mode}`} right={<Button title="Refresh" small kind="outline" onPress={load} />} />}>
      <Notice tone="gold" icon="key" title="Keys stay on the server" text="Add each key as an environment variable on the backend (Render → Environment) and set PROVIDER_MODE=live. The app never holds an API key; it only sees whether an engine is on." />
      {err ? <Notice tone="maroon" icon="cloud_off" text={err} style={{ marginTop: 10 }} /> : null}
      <View style={{ gap: 10, marginTop: 14 }}>
        {list.map((e) => {
          const s = STATE[e.state];
          return (
            <View key={e.slot} style={st.card}>
              <Row gap={8}>
                <Icon name={s.icon} size={20} color={s.color} />
                <T v="titleSm" style={{ flex: 1 }}>{e.label}</T>
                <Tag label={s.label} color={s.color} />
              </Row>
              <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>{e.what}</T>
              <T v="labelSm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>Used by: {e.usedBy}</T>
              <Row gap={6} style={{ marginTop: 8, flexWrap: 'wrap' }}>
                {e.env.map((v) => <Tag key={v} label={v} icon="vpn_key" />)}
              </Row>
              {e.providers.length ? <T v="labelSm" style={{ marginTop: 6 }}>Connected: {e.providers.join(', ')}</T> : null}
            </View>
          );
        })}
      </View>
      <T v="titleLg" style={{ marginTop: 22 }}>Studio AI tools</T>
      <T v="bodySm" color={colors.onSurfaceVariant}>AI lab: fabric prints, scene renders, cut-outs, photo → 3D and the AI designer</T>
      <View style={{ gap: 10, marginTop: 10 }}>
        {tools.items.map((it) => {
          const s = STATE[tools.mode === 'live' && it.configured ? 'live' : tools.mode === 'live' ? 'off' : 'demo'];
          return (
            <View key={it.id} style={st.card}>
              <Row gap={8}>
                <Icon name={s.icon} size={20} color={s.color} />
                <T v="titleSm" style={{ flex: 1 }}>{it.name}</T>
                <Tag label={s.label} color={s.color} />
              </Row>
              <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>{it.purpose}</T>
              <Row gap={6} style={{ marginTop: 8, flexWrap: 'wrap' }}>
                {it.env.map((v) => <Tag key={v} label={v} icon="vpn_key" />)}
              </Row>
            </View>
          );
        })}
      </View>
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 14 }}>Step-by-step key setup: docs/API_SETUP.md. The request and response each engine expects is written in docs/STUDIO_PRO.md, so any provider can be swapped in on the server without changing the app.</T>
    </Screen>
  );
}

const st = StyleSheet.create({
  card: { padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLowest },
});
