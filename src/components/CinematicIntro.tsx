/**
 * Dressmate launch intro (≈6.8 s, portrait, "lookbook"). Renders the scene from introFilm.ts every frame
 * with react-native-svg. Plays once per launch, then hands over to the app. Tap anywhere skips.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Image, LinearGradient, Mask, Path, Polyline, RadialGradient, Rect, Stop, Text, TSpan } from 'react-native-svg';
import { INTRO_IMAGES } from '@/data/images';
import { GENZ } from '@/theme';
import { DURATION, El, H, scene, W } from './introFilm';

const THEME = GENZ ? 'genz' : 'classic';
// the boutique's own photos, bundled with the app (no download, no network wait)
const PHOTOS = INTRO_IMAGES[THEME];
// start just as the light opens (skips the empty dark first beat): about 6.5 s in all
const START = 0;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const TAGS: Record<string, React.ComponentType<any>> = {
  defs: Defs, linearGradient: LinearGradient, radialGradient: RadialGradient, stop: Stop, clipPath: ClipPath,
  mask: Mask, rect: Rect, circle: Circle, image: Image, path: Path, polyline: Polyline, g: G, text: Text, tspan: TSpan,
};

function render(e: El | string, key: number): React.ReactNode {
  if (typeof e === 'string') return e;
  const C = TAGS[e.tag];
  if (!C) return null;
  return <C key={key} {...e.props}>{e.children?.map(render)}</C>;
}

let shown = false;
export function introAlreadyShown(): boolean {
  if (shown) return true;
  try { if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('dm.intro')) return true; } catch { /* private mode */ }
  return false;
}

export default function CinematicIntro({ onDone }: { onDone: () => void }) {
  const [t, setT] = useState(START);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    shown = true;
    try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('dm.intro', '1'); } catch { /* ignore */ }
    onDone();
  };
  useEffect(() => {
    let raf = 0;
    let t0 = 0;
    const tick = (now: number) => {
      if (!t0) t0 = now;
      const s = START + (now - t0) / 1000;
      setT(s);
      if (s >= DURATION) finish();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Pressable onPress={finish} style={st.root} accessibilityLabel="Dressmate intro, tap to skip">
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        {scene(t, THEME, PHOTOS).map(render)}
      </Svg>
    </Pressable>
  );
}

const st = StyleSheet.create({ root: { flex: 1, backgroundColor: GENZ ? '#14082A' : '#050505' } });
