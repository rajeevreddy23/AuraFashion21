import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { BackHeader, Button, Card, Screen, T } from '@/components/ui';

/**
 * Privacy policy. Public page (no sign-in), so it can be linked from the store listings.
 * Every statement here describes what the code actually does; keep it in step with the server when that changes.
 */
const UPDATED = '18 December 2026';

const SECTIONS: { id: string; title: string; body: string[] }[] = [
  {
    id: 'who', title: 'Who we are',
    body: ['Dressmate is an app by AURA Studios for designing clothes, trying them on with AI and ordering custom stitching from boutiques. This policy explains what we collect, why, who else handles it, and how you delete it.'],
  },
  {
    id: 'collect', title: 'What we collect',
    body: [
      'Account: your phone number, or your email address once you have verified it, and your name. Sign-in is handled by Google Firebase Authentication.',
      'Photos you upload for a try-on, model photos you save in My Models, dress pictures you import, and your sketches and designs.',
      'Measurements you send with a custom dress order. They are stored encrypted.',
      'Payments and wallet: the amount, status and Razorpay reference of each payment, and your wallet history. Razorpay handles card and UPI details; we never see or store your card number.',
      'Messages you send through "Report a problem", reports on AI results, and app error reports (the screen and the error text, with anything that looks like a card number or password removed).',
      'Technical data: your IP address, used to stop abuse and to keep the service secure.',
    ],
  },
  {
    id: 'photos', title: 'Your photos and outside AI services',
    body: [
      'To make a try-on or turn a sketch into a realistic image, your photo or sketch is sent to an outside AI service that creates the image for us (currently fal.ai or FASHN, depending on the mode you choose). They process it under their own privacy terms.',
      'Before a photo leaves your phone, location (GPS) and camera details are removed and the picture is made smaller.',
      'Dressmate deletes its copy of your try-on photo as soon as the image is ready. A photo you upload but don\'t use is deleted after 24 hours. Results are kept for 24 hours unless you save them.',
      'We don\'t use your photos to train AI models and we don\'t keep face data.',
      'Model photos you save in My Models stay until you delete them, and you must have the person\'s permission to upload them. Uploading photos is only for people aged 18 or over.',
    ],
  },
  {
    id: 'use', title: 'How we use it',
    body: [
      'To run the features you ask for: sign-in, try-ons, designs, payments, your wallet and custom orders.',
      'When you send a custom dress order, the boutique you choose sees a copy of that design, your measurements and your notes. No other boutique sees them.',
      'To keep the service working and safe: finding errors, stopping abuse and answering your messages. A person reads every message you send us.',
      'We don\'t sell your data and we don\'t show ads.',
    ],
  },
  {
    id: 'where', title: 'Where it is stored',
    body: ['Our servers and database are run for us by Render and Neon, images are stored with Cloudflare, the web app is served by Vercel and sign-in uses Google Firebase. Your data may be stored and processed outside India, including in the United States.'],
  },
  {
    id: 'keep', title: 'How long we keep it',
    body: [
      'Try-on photos and results: as described above. Designs, saved models and your account: until you delete them.',
      'Payment and wallet records are kept for tax and accounting even after an account is deleted, but they no longer show your name, phone number or email.',
    ],
  },
  {
    id: 'delete', title: 'Deleting your account',
    body: [
      'In the app, open Profile and tap "Delete my account and data", or open the Delete account page on our website and sign in. You will see what will be deleted, and you confirm by typing DELETE.',
      'We delete your photos, saved models, sketches, AI results, designs, measurements, group request details and messages, remove your phone number, email and sign-in link, and sign you out on every device.',
      'If your wallet still holds money or a boutique is working on your order, we ask you to settle that first through "Report a problem", so you don\'t lose money.',
    ],
  },
  {
    id: 'rights', title: 'Your choices',
    body: ['You can see and change your details in the app, delete single designs and model photos at any time, and ask us a question or for a copy of your data through "Report a problem" in Profile.'],
  },
  {
    id: 'changes', title: 'Changes',
    body: ['If we change this policy we will update the date below and, for important changes, tell you in the app.'],
  },
];

export default function Privacy() {
  return (
    <Screen header={<BackHeader title="Privacy Policy" sub={`Last updated ${UPDATED}`} />}>
      {SECTIONS.map((s) => (
        <Card key={s.id} style={{ marginTop: 12 }}>
          <T v="titleSm">{s.title}</T>
          <View style={{ gap: 8, marginTop: 8 }}>
            {s.body.map((p, i) => <T key={i} v="bodyMd" color={colors.onSurfaceVariant}>{p}</T>)}
          </View>
        </Card>
      ))}
      <Button title="Delete my account" icon="delete_forever" kind="outline" style={{ marginTop: 16 }} onPress={() => router.push('/delete-account' as never)} />
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 12, marginBottom: 24 }}>Last updated {UPDATED}.</T>
    </Screen>
  );
}
