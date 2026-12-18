import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { BackHeader, Button, Card, Screen, T } from '@/components/ui';

/**
 * Terms of Use and refund rules. Public page (no sign-in), linked from sign-in and Profile.
 * Every rule here describes what the code actually does (server/app/main.py, services.py, pricing.py).
 * The owner should review the wording before the app goes live.
 */
const UPDATED = '19 December 2026';

const SECTIONS: { id: string; title: string; body: string[] }[] = [
  {
    id: 'about', title: 'About these terms',
    body: ['These terms cover your use of Dressmate, the app by AURA Studios for designing clothes, trying them on with AI and ordering custom stitching from boutiques. By creating an account you agree to them and to our Privacy Policy.'],
  },
  {
    id: 'account', title: 'Your account',
    body: [
      'You sign in with your phone number or email. Keep your device and sign-in codes to yourself; you are responsible for what happens in your account.',
      'Uploading photos of people is only for people aged 18 or over. Only upload photos of yourself, or of someone who has given you permission.',
    ],
  },
  {
    id: 'ai', title: 'AI try-ons and designs',
    body: [
      'Try-on and design images are made by AI. They show how a garment may look; colours, fit and fabric in real life can differ.',
      'You can report a result that looks wrong with "Report this result" on the result screen, and a person will look at it.',
      'Do not upload photos or designs that are illegal, sexual, hateful, or that copy someone else\'s work without permission.',
    ],
  },
  {
    id: 'pay', title: 'Prices, wallet and payments',
    body: [
      'Each AI job shows its price before you start it. You pay from your Dressmate wallet or directly through Razorpay.',
      'Wallet top-ups may include a bonus amount, shown before you pay. Wallet money is used for Dressmate jobs and orders.',
      'Razorpay handles card and UPI payments; we never see your card number.',
    ],
  },
  {
    id: 'refunds', title: 'Refunds',
    body: [
      'If an AI job fails or takes too long, the price is returned automatically: to your wallet if you paid from the wallet, or to your card or UPI through Razorpay if you paid directly. Each job is refunded only once.',
      'If our first AI engine fails, Dressmate tries a backup engine at no extra cost before refunding.',
      'You can cancel a job that has not started yet and get the full price back.',
      'A finished result that you are unhappy with can be reported with "Report this result"; we review each report.',
    ],
  },
  {
    id: 'custom', title: 'Custom orders from boutiques',
    body: [
      'The boutique you choose sees your design, measurements and notes, and sends you a quote. You can cancel before you pay.',
      'Once a custom order is paid, cancellations go through "Report a problem", because the boutique may already have started work.',
    ],
  },
  {
    id: 'yours', title: 'Your designs',
    body: ['Your sketches and designs stay yours. You let us store and process them only to run the features you ask for. You can delete them, or your whole account, at any time.'],
  },
  {
    id: 'changes', title: 'Changes and contact',
    body: ['If we change these terms we will update the date below and, for important changes, tell you in the app. Questions go through "Report a problem" in Profile.'],
  },
];

export default function Terms() {
  return (
    <Screen header={<BackHeader title="Terms of Use" sub={`Last updated ${UPDATED}`} />}>
      {SECTIONS.map((s) => (
        <Card key={s.id} style={{ marginTop: 12 }}>
          <T v="titleSm">{s.title}</T>
          <View style={{ gap: 8, marginTop: 8 }}>
            {s.body.map((p, i) => <T key={i} v="bodyMd" color={colors.onSurfaceVariant}>{p}</T>)}
          </View>
        </Card>
      ))}
      <Button title="Read the privacy policy" kind="ghost" style={{ marginTop: 16 }} onPress={() => router.push('/privacy' as never)} />
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 12, marginBottom: 24 }}>Last updated {UPDATED}.</T>
    </Screen>
  );
}
