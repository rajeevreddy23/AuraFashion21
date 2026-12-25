/** Keeps one broken drawing from blanking the whole studio: shows a calm card with a way back instead. */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, fonts } from '@/theme';
import { T } from '@/components/ui';

export class StudioBoundary extends React.Component<{ children: React.ReactNode; label?: string; onReset?: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { if (__DEV__) console.warn('studio view failed', e); }
  reset = () => { this.props.onReset?.(); this.setState({ failed: false }); };
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={st.box}>
        <T style={st.title}>{this.props.label ?? 'This view could not be drawn'}</T>
        <T style={st.sub}>Your design is still saved on this device.</T>
        <Pressable onPress={this.reset} style={st.btn} accessibilityRole="button"><T style={st.btnText}>Try again</T></Pressable>
      </View>
    );
  }
}

const st = StyleSheet.create({
  box: { flex: 1, minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 20, backgroundColor: colors.surfaceLow },
  title: { color: colors.onSurface, fontFamily: fonts.bodyBold, fontSize: 15, textAlign: 'center' },
  sub: { color: colors.onSurfaceVariant, fontFamily: fonts.body, fontSize: 13, textAlign: 'center' },
  btn: { marginTop: 8, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.primary },
  btnText: { color: colors.onPrimary, fontFamily: fonts.bodySemi, fontSize: 13 },
});
