/**
 * Dressmate launch intro (≈12 s: gold thread opens the frame, fabric → atelier → try-on collage → occasion in real photos, then the monogram and name). Fills any screen size or shape. Renders the scene from introFilm.ts every frame
 * with react-native-svg. Plays once per launch, then hands over to the app. Tap anywhere skips.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Image, LinearGradient, Mask, Path, Polygon, Polyline, RadialGradient, Rect, Stop, Text, TSpan } from 'react-native-svg';
import { GENZ } from '@/theme';
import { DURATION, El, fitView, scene } from './introFilm';
import { INTRO_IMAGES } from '@/data/images';

const THEME = GENZ ? 'genz' : 'classic';
// the real photographs of the film (bundled with the app, no download)
const PHOTOS = INTRO_IMAGES[THEME];
const START = 0;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const TAGS: Record<string, React.ComponentType<any>> = {
  defs: Defs, linearGradient: LinearGradient, radialGradient: RadialGradient, stop: Stop, clipPath: ClipPath,
  mask: Mask, polygon: Polygon, rect: Rect, circle: Circle, image: Image, path: Path, polyline: Polyline, g: G, text: Text, tspan: TSpan,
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
  // fill the whole screen at any size or shape; the story itself stays centred and uncut
  const win = useWindowDimensions();
  const view = fitView(win.width, win.height);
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
      <Svg width="100%" height="100%" viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid meet">
        {scene(t, THEME, PHOTOS, view).map(render)}
      </Svg>
    </Pressable>
  );
}

const st = StyleSheet.create({ root: { flex: 1, backgroundColor: GENZ ? '#0D0716' : '#0A0A0A' } });
