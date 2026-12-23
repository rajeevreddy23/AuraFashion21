/** Share a page of the site: the phone's share sheet where there is one, otherwise the link is copied. */
import { Platform, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { toast } from '@/components/ui';

export const SITE = 'https://aura-fashion-hazel.vercel.app';
export async function shareLink(title: string, path: string, text = title) {
  const url = (Platform.OS === 'web' ? window.location.origin : SITE) + path;
  try {
    if (Platform.OS !== 'web') { await Share.share({ title, message: `${text}\n${url}` }); return; }
    const nav = navigator as Navigator & { share?: (d: object) => Promise<void> };
    if (nav.share && window.matchMedia('(pointer: coarse)').matches) { await nav.share({ title, text, url }); return; }
    await Clipboard.setStringAsync(text === title ? url : `${text}\n${url}`);
    toast('Link copied');
  } catch (e) {
    if ((e as Error)?.name !== 'AbortError') toast('Could not share this. Copy the address from your browser instead.');
  }
}
