import React from 'react';
import { Platform, View } from 'react-native';
import { T } from '@/components/ui';
import { Icon } from '@/components/Icon';

/** true when this browser can draw WebGL (always true on native, where expo-gl provides it) */
export function canDraw3D(): boolean {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return true;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** a mid grey that reads on both the dark studio stage and the light pages */
const MUTED = '#8E8E93';

function Fallback({ reason }: { reason: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8, backgroundColor: 'transparent' }}>
      <Icon name="view_in_ar" size={32} color={MUTED} />
      <T v="titleSm" color={MUTED} style={{ textAlign: 'center' }}>3D view can't start here</T>
      <T v="bodySm" color={MUTED} style={{ textAlign: 'center', maxWidth: 320 }}>{reason}</T>
    </View>
  );
}

/**
 * Keeps the rest of a studio screen working when the 3D view can't run: no WebGL in this browser, or the
 * 3D scene throws. Without this one failure would blank the whole page.
 */
export class Safe3D extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { if (typeof console !== 'undefined') console.warn('3D view stopped:', e); }
  render() {
    if (!canDraw3D()) return <Fallback reason="This browser has WebGL turned off. Turn on hardware acceleration in the browser settings, or open Dressmate in Chrome, Edge or Safari." />;
    if (this.state.failed) return <Fallback reason="The 3D scene hit a problem. Every other tool on this screen still works; reopen the page to try again." />;
    return this.props.children;
  }
}
