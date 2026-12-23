/** The outline of a cusped palace-window arch inside a w × h box. */
export function archPath(w: number, h: number, inset = 0) {
  // the scallops bulge out past their points, so keep that much room inside the box
  const room = inset + w * 0.052;
  const l = room, r = w - room, top = room, spring = Math.min(h * 0.46, w * 0.62) + room;
  const n = 4, cx = w / 2;
  const at = (i: number) => { const a = (Math.PI / 2) * (i / n); return [cx - (cx - l) * Math.cos(a), spring - (spring - top) * Math.sin(a) ** 0.92]; };
  const pts = Array.from({ length: n + 1 }, (_, i) => at(i));
  const right = pts.slice(0, n).reverse().map(([x, y]) => [w - x, y]);
  let d = `M${l} ${h} L${pts[0][0]} ${pts[0][1]}`, prev = pts[0];
  for (const p of [...pts.slice(1), ...right]) { const q = Math.hypot(p[0] - prev[0], p[1] - prev[1]) / 1.55; d += ` A${q} ${q} 0 0 1 ${p[0].toFixed(2)} ${p[1].toFixed(2)}`; prev = p; }
  return `${d} L${r} ${h} Z`;
}
