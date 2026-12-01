/**
 * Launch intro: a needle stitches a dress outline (dashed thread), the dress fills with colour,
 * then the Dressmate wordmark appears. ~2.8 s, tap to skip. Themed for Gen-Z and Classic.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline } from 'react-native-svg';
import { GENZ, fonts, pal } from '@/theme';

const PTS: [number, number][] = [
  [85, 40], [60, 56], [70, 96], [80, 132], [28, 272], [172, 272], [120, 132], [130, 96], [140, 56], [115, 40], [100, 64], [85, 40],
];
const SEG = PTS.slice(1).map((p, i) => Math.hypot(p[0] - PTS[i][0], p[1] - PTS[i][1]));
const TOTAL = SEG.reduce((a, b) => a + b, 0);

function at(frac: number): { pts: [number, number][]; tip: [number, number] } {
  let left = frac * TOTAL;
  const out: [number, number][] = [PTS[0]];
  let tip = PTS[0];
  for (let i = 0; i < SEG.length; i++) {
    if (left >= SEG[i]) { out.push(PTS[i + 1]); left -= SEG[i]; tip = PTS[i + 1]; continue; }
    const t = left / SEG[i];
    tip = [PTS[i][0] + (PTS[i + 1][0] - PTS[i][0]) * t, PTS[i][1] + (PTS[i + 1][1] - PTS[i][1]) * t];
    out.push(tip);
    return { pts: out, tip };
  }
  return { pts: out, tip };
}

const T = GENZ
  ? { bg: '#FFF0A3', thread: pal.hot, fill: pal.bubble, ink: '#1B1B1B', word: 'dressmate', tag: 'your fashion mate ✦' }
  : { bg: '#2A1230', thread: '#EBCB9E', fill: '#4B1D52', ink: '#EBCB9E', word: 'Dressmate', tag: 'your fashion mate ✦' };
const DURATION = 2800;

let shown = false;
export function splashAlreadyShown(): boolean {
  if (shown) return true;
  try { if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('dm.splash')) return true; } catch { /* ignore */ }
  return false;
}

export default function StitchSplash({ onDone }: { onDone: () => void }) {
  const [p, setP] = useState(0);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    shown = true;
    try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('dm.splash', '1'); } catch { /* ignore */ }
    onDone();
  };
  useEffect(() => {
    const t0 = Date.now();
    let raf = 0;
    const tick = () => {
      const v = Math.min(1, (Date.now() - t0) / DURATION);
      setP(v);
      if (v >= 1) finish();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stitch = Math.min(1, p / 0.64);
  const fillA = Math.max(0, Math.min(1, (p - 0.62) / 0.16));
  const wordA = Math.max(0, Math.min(1, (p - 0.78) / 0.16));
  const { pts, tip } = at(stitch);
  const needle = stitch < 1;
  return (
    <Pressable onPress={finish} style={[st.root, { backgroundColor: T.bg }]} accessibilityLabel="Skip intro">
      <View style={{ opacity: 1 }}>
        <Svg width={200} height={300} viewBox="0 0 200 300">
          <Polygon points={PTS.map((q) => q.join(',')).join(' ')} fill={T.fill} opacity={fillA} />
          <Polyline points={pts.map((q) => q.join(',')).join(' ')} fill="none" stroke={T.thread} strokeWidth={3} strokeDasharray="9 6" strokeLinecap="round" strokeLinejoin="round" />
          {needle && (
            <G transform={`translate(${tip[0]} ${tip[1]}) rotate(-35)`}>
              <Line x1={0} y1={0} x2={0} y2={-34} stroke={T.ink} strokeWidth={2.4} strokeLinecap="round" />
              <Circle cx={0} cy={-30} r={2.2} fill="none" stroke={T.ink} strokeWidth={1.2} />
            </G>
          )}
        </Svg>
      </View>
      <Text style={[st.word, { color: T.ink, opacity: wordA, fontFamily: fonts.serif, transform: [{ translateY: (1 - wordA) * 10 }] }]}>{T.word}</Text>
      <Text style={[st.tag, { color: T.ink, opacity: wordA }]}>{T.tag}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  word: { fontSize: 40, marginTop: 8, letterSpacing: 0.5 },
  tag: { fontSize: 14, marginTop: 6, letterSpacing: 1 },
});
