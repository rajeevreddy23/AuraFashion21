/** The order pieces are shown in. Real reviews lead once there are any; until then the shop's own order (`rank`) decides, and is never shown as a score. */
interface Ranked { reviews: number; rank?: number }
export const standing = (p: Ranked) => p.reviews || p.rank || 0;
export const byRank = (a: Ranked, b: Ranked) => standing(b) - standing(a);
