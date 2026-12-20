/** AI Fashion Studio routes. A crash in one screen shows a friendly message with a way back instead of a blank page. */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';

export default function CreateLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#FFFFFF', gap: 12 }}>
      <Text style={{ fontSize: 20, fontWeight: '700', color: '#14121F' }}>Something went wrong in the studio</Text>
      <Text style={{ fontSize: 13, color: '#5B5870', textAlign: 'center' }}>Your designs are safe on this device. {String(error?.message ?? '').slice(0, 200)}</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable onPress={retry} style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: '#5B2EFF' }}><Text style={{ color: '#fff', fontWeight: '600' }}>Try again</Text></Pressable>
        <Pressable onPress={() => router.replace('/create')} style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: '#14121F' }}><Text style={{ fontWeight: '600' }}>Studio home</Text></Pressable>
      </View>
    </View>
  );
}
