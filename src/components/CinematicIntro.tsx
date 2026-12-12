/**
 * Dressmate grand-opening intro (≈9.8 s: light, silk, embroidery, three garments, sketch to garment, the name, a bloom into home). Fills any screen size or shape. Renders the scene from introFilm.ts every frame
 * with react-native-svg. Plays once per launch, then hands over to the app. Tap anywhere skips.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, Ellipse, ClipPath, Defs, G, Image, LinearGradient, Mask, Path, Polygon, Polyline, RadialGradient, Rect, Stop, Text, TSpan } from 'react-native-svg';
import { GENZ, colors } from '@/theme';
import { DURATION, El, IntroPhotos, fitView, scene } from './introFilm';

const THEME = GENZ ? 'genz' : 'classic';
const START = 0;
// garments on dress forms and fabric close-ups only, all bundled with the app (no photos of people)
const PHOTOS: IntroPhotos = {
  embroidery: require('../../assets/images/blossom/sw-006.jpg'),
  looks: [
    require('../../assets/images/blossom/aur-006.jpg'),
    require('../../assets/images/blossom/aur-007.jpg'),
    require('../../assets/images/blossom/aur-005.jpg'),
  ],
  garment: require('../../assets/images/blossom/view-front.jpg'),
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const TAGS: Record<string, React.ComponentType<any>> = {
  defs: Defs, linearGradient: LinearGradient, radialGradient: RadialGradient, stop: Stop, clipPath: ClipPath,
  mask: Mask, ellipse: Ellipse, polygon: Polygon, rect: Rect, circle: Circle, image: Image, path: Path, polyline: Polyline, g: G, text: Text, tspan: TSpan,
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
  try { if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('dm.intro.v5')) return true; } catch { /* private mode */ }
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
    try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('dm.intro.v5', '1'); } catch { /* ignore */ }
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
        {scene(t, THEME, view, PHOTOS, colors.surface).map(render)}
      </Svg>
    </Pressable>
  );
}

const st = StyleSheet.create({ root: { flex: 1, backgroundColor: GENZ ? '#07040C' : '#000000' } });
