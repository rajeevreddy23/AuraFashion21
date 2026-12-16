/**
 * Dressmate intro (≈13 s: the DP mark flies toward the screen, then the film title: letterbox, spotlight, a silver thread pulls taut, the DP mark animates in a halo, the name rises with its reflection, fade into home). Fills any screen size or shape. Renders the scene from introFilm.ts every frame
 * with react-native-svg. Plays once per launch, then hands over to the app. Tap anywhere skips.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, Ellipse, ClipPath, Defs, G, Image, LinearGradient, Mask, Path, Polygon, Polyline, RadialGradient, Rect, Stop, Text, TSpan } from 'react-native-svg';
import { GENZ, colors } from '@/theme';
import { DURATION, El, filmOpacity, fitView, scene } from './introFilm';

const THEME = GENZ ? 'genz' : 'classic';
const START = 0;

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

/** the page's own loading mark (public/index.html), shown until the first frame of the film replaces it */
export function removeBoot() {
  try { if (typeof document !== 'undefined') document.getElementById('dm-boot')?.remove(); } catch { /* not web */ }
}

let shown = false;
export function introAlreadyShown(): boolean {
  if (shown) return true;
  try { if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('dm.intro.v15')) return true; } catch { /* private mode */ }
  return false;
}

/** overlay: lies over the login page and fades away to show it; otherwise fades into the app colour */
export default function CinematicIntro({ onDone, overlay = false }: { onDone: () => void; overlay?: boolean }) {
  // fill the whole screen at any size or shape; the story itself stays centred and uncut
  const win = useWindowDimensions();
  const view = fitView(win.width, win.height);
  const [t, setT] = useState(START);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    shown = true;
    try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('dm.intro.v15', '1'); } catch { /* ignore */ }
    onDone();
  };
  useEffect(() => {
    let raf = 0;
    let t0 = 0;
    const tick = (now: number) => {
      if (!t0) t0 = now;
      const s = START + (now - t0) / 1000;
      setT(s);
      removeBoot();
      if (s >= DURATION) finish();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Pressable onPress={finish} style={[overlay ? st.over : st.root, overlay && { opacity: filmOpacity(t) }]} accessibilityLabel="Dressmate intro, tap to skip">
      <Svg width="100%" height="100%" viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid meet">
        {scene(t, THEME, view, overlay ? 'none' : colors.surface).map(render)}
      </Svg>
    </Pressable>
  );
}

const BG = GENZ ? '#07040C' : '#000000';
const st = StyleSheet.create({ root: { flex: 1, backgroundColor: BG }, over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: BG, zIndex: 10 } });
