/**
 * Bounding box of SVG path data (M L H V C S Q T A Z, absolute and relative).
 * Control points are included, so the box can be a little generous; that is fine for framing a part.
 */
export type Box = { x: number; y: number; w: number; h: number };

export function pathBox(d: string): Box | null {
  const toks = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);
  if (!toks) return null;
  let x = 0, y = 0, sx = 0, sy = 0, cmd = '', i = 0;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const add = (px: number, py: number) => {
    if (px < minX) minX = px; if (px > maxX) maxX = px;
    if (py < minY) minY = py; if (py > maxY) maxY = py;
  };
  const num = () => parseFloat(toks[i++]);
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
    if (!cmd) { i++; continue; }
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === 'Z') { x = sx; y = sy; continue; }
    if (i >= toks.length || /[a-zA-Z]/.test(toks[i])) continue;
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'M' || C === 'L' || C === 'T') {
      x = ox + num(); y = oy + num(); add(x, y);
      if (C === 'M') { sx = x; sy = y; cmd = rel ? 'l' : 'L'; }
    } else if (C === 'H') { x = ox + num(); add(x, y); }
    else if (C === 'V') { y = oy + num(); add(x, y); }
    else if (C === 'C') {
      for (let k = 0; k < 2; k++) add(ox + num(), oy + num());
      x = ox + num(); y = oy + num(); add(x, y);
    } else if (C === 'S' || C === 'Q') {
      add(ox + num(), oy + num());
      x = ox + num(); y = oy + num(); add(x, y);
    } else if (C === 'A') {
      const rx = Math.abs(num()), ry = Math.abs(num());
      i += 3; // rotation, large-arc and sweep flags
      const ex = ox + num(), ey = oy + num();
      // the arc stays within its radii of both end points
      add(Math.min(x, ex) - rx, Math.min(y, ey) - ry);
      add(Math.max(x, ex) + rx, Math.max(y, ey) + ry);
      x = ex; y = ey;
    } else i++;
  }
  if (!isFinite(minX)) return null;
  return { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
}

export function unionBox(boxes: (Box | null)[]): Box | null {
  const b = boxes.filter(Boolean) as Box[];
  if (!b.length) return null;
  const x = Math.min(...b.map((q) => q.x)), y = Math.min(...b.map((q) => q.y));
  const r = Math.max(...b.map((q) => q.x + q.w)), btm = Math.max(...b.map((q) => q.y + q.h));
  return { x, y, w: r - x, h: btm - y };
}

/** Pad a box and grow it to the given aspect ratio (w / h), so a part fills its frame without distortion. */
export function frameBox(b: Box, aspect: number, pad = 0.12): Box {
  let w = b.w * (1 + pad * 2), h = b.h * (1 + pad * 2);
  if (w / h < aspect) w = h * aspect; else h = w / aspect;
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
}
