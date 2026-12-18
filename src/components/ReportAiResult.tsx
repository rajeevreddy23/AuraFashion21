import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { colors, radius } from '@/theme';
import { Button, Chip, Field, Row, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { DEMO, ops } from '@/services/api';

const REASONS: [string, string][] = [
  ['offensive', 'Offensive or sexual'], ['wrong_person', 'Changed my body or face'], ['not_me', 'Not my photo'],
  ['poor', 'Poor quality'], ['other', 'Something else'],
];

/**
 * "Report this result" on AI-made images (Google Play asks apps with AI-generated content to offer it).
 * Sends the report to the team as feedback in the ai_result category, linked to the job; a person reviews it.
 */
export function ReportAiResult({ jobId, screen }: { jobId?: string; screen: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const send = async () => {
    setBusy(true);
    try {
      const label = REASONS.find(([k]) => k === reason)?.[1] ?? reason;
      await ops.sendFeedback(`Reported AI result: ${label}${note.trim() ? `. ${note.trim()}` : ''}`, 'ai_result', screen, undefined, jobId ?? '');
      setSent(true);
      setOpen(false);
      toast('Thanks. A person will review this result.');
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <Row gap={6} style={{ marginTop: 10 }}>
        <Icon name="flag" size={16} color={colors.onSurfaceVariant} />
        <T v="bodySm" color={colors.onSurfaceVariant}>You reported this result. A person will review it.</T>
      </Row>
    );
  }
  return (
    <View style={{ marginTop: 10 }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityLabel="Report this result">
        <Row gap={6}>
          <Icon name="outlined_flag" size={16} color={colors.maroon} />
          <T v="labelMd" color={colors.maroon}>Report this result</T>
        </Row>
      </Pressable>
      {open ? (
        <View style={{ marginTop: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.surfaceLow }}>
          <T v="bodySm" color={colors.onSurfaceVariant}>What's wrong with this AI image?</T>
          <Row gap={8} style={{ flexWrap: 'wrap', marginTop: 8 }}>
            {REASONS.map(([k, l]) => <Chip key={k} label={l} active={reason === k} onPress={() => setReason(k)} />)}
          </Row>
          <Field label="Anything to add? (optional)" value={note} onChangeText={setNote} maxLength={500} style={{ marginTop: 10 }} />
          <Button title="Send report" icon="flag" kind="outline" small loading={busy} disabled={!reason || busy || DEMO}
            style={{ marginTop: 10 }} onPress={send} />
          {DEMO ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>NOT CONNECTED: reports need the live service, which this build doesn't have.</T> : null}
        </View>
      ) : null}
    </View>
  );
}
