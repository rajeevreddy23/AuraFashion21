/**
 * Receives dresses shared INTO the app from other apps (Instagram, Myntra, Ajio, Photos…) via the OS share sheet
 * and opens "Try Any Dress" with the link or image. Works in a development/production build (expo-share-intent);
 * in Expo Go and on web the native module is absent and this does nothing.
 */
import { useEffect } from 'react';
import { router } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';

export function ShareIntentRouter() {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  useEffect(() => {
    if (!hasShareIntent) return;
    const file = shareIntent.files?.find((f) => f.mimeType?.startsWith('image/'));
    const url = shareIntent.webUrl || (shareIntent.text?.match(/https?:\/\/[^\s"'<>]+/) || [])[0];
    if (file) router.push({ pathname: '/tryon/share', params: { image: file.path } });
    else if (url) router.push({ pathname: '/tryon/share', params: { url } });
    else if (shareIntent.text) router.push({ pathname: '/tryon/share', params: { text: shareIntent.text.slice(0, 2000) } });
    resetShareIntent();
  }, [hasShareIntent, shareIntent, resetShareIntent]);
  return null;
}
