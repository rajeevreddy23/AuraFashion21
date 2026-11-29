/** Share-sheet launches arrive as aurafashion://dataUrl=…; send them to Try Any Dress instead of a 404. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes('dataUrl=')) return '/tryon/share';
    return path;
  } catch {
    return '/';
  }
}
