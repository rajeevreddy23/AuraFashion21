import React, { useState } from 'react';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { BackHeader, Button, Chip, Field, Row, Screen, T, toast } from '@/components/ui';
import { DEMO, ops } from '@/services/api';

const TOPICS: [string, string][] = [
  ['bug', 'Something broke'], ['payment', 'Payment or wallet'], ['login', 'Signing in'], ['ai_result', 'Try-on result'],
  ['slow', 'Slow'], ['design', 'Design studio'], ['privacy', 'Privacy'], ['other', 'Other'],
];

/** In-app feedback and problem reports. Read by a person; replies are never sent automatically. */
export default function Feedback() {
  const [cat, setCat] = useState('bug');
  const [msg, setMsg] = useState('');
  const [rating, setRating] = useState<number | undefined>();
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await ops.sendFeedback(msg.trim(), cat, 'feedback', rating);
      toast('Thanks, we got your message');
      router.back();
    } catch (e) { toast((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <Screen header={<BackHeader title="Help & feedback" sub="Tell us what went wrong or what you'd like" />}
      footer={<Button title="Send" icon="send" loading={busy} disabled={msg.trim().length < 3 || DEMO} onPress={send} />}>
      <T v="labelMd" style={{ marginTop: 12, marginBottom: 6 }}>What is it about?</T>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {TOPICS.map(([k, l]) => <Chip key={k} label={l} active={cat === k} onPress={() => setCat(k)} />)}
      </Row>
      <Field label="Your message" multiline numberOfLines={5} value={msg} onChangeText={setMsg} maxLength={2000}
        placeholder="What happened, and on which screen?" style={{ marginTop: 14 }} />
      <T v="labelMd" style={{ marginTop: 14, marginBottom: 6 }}>How is Dressmate for you? (optional)</T>
      <Row gap={8}>{[1, 2, 3, 4, 5].map((n) => <Chip key={n} label={`${n}★`} active={rating === n} onPress={() => setRating(rating === n ? undefined : n)} />)}</Row>
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 14 }}>
        {DEMO ? 'Feedback needs the live service, which is not connected in this build.' : "Please don't include card numbers or passwords. A person reads every message."}
      </T>
    </Screen>
  );
}
