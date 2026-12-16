/**
 * Paid-only downloads: design and try-on images can be saved only by paid members (the one-time Advanced Studio
 * unlock, a Creator or Pro plan, or a boutique / staff account). Free users still see everything on screen.
 */
import { router } from 'expo-router';
import { toast } from '@/components/ui';
import { useApp } from '@/store/useApp';
import { PREMIUM_FREE, rupee, STUDIO_UNLOCK_PRICE } from '@/config/pricing';

export function isPaidMember() {
  const s = useApp.getState();
  return PREMIUM_FREE || s.studioUnlocked || s.plan !== 'free' || s.roles.includes('boutique') || s.roles.includes('admin');
}

/** Call before saving an image. Returns true if allowed; otherwise explains and opens the unlock page. */
export function canDownload() {
  if (isPaidMember()) return true;
  toast(`Downloading images is for paid members. Unlock once for ${rupee(STUDIO_UNLOCK_PRICE)}.`);
  router.push('/wallet');
  return false;
}

/** Raster images (PNG / JPG) count as design images; patterns, 3D files and documents are not gated here. */
export const isImageMime = (mime: string) => /^image\/(png|jpe?g|webp)$/i.test(mime);
