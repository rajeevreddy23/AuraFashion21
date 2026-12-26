/**
 * Social: designs that people share with their own price, and the likes they get.
 * Posts made on this device and the likes given here are kept on the device. When the Dressmate server is
 * switched on (EXPO_PUBLIC_API_URL), the feed also reads and writes /social/posts so everyone sees each other's posts.
 */
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export type SocialCategory = 'Sarees' | 'Lehenga' | 'Suits & Kurtis' | 'Gowns' | 'Blouses' | 'Other';
export const SOCIAL_CATEGORIES: SocialCategory[] = ['Sarees', 'Lehenga', 'Suits & Kurtis', 'Gowns', 'Blouses', 'Other'];

export interface SocialPost {
  id: string;
  title: string;
  /** ₹, set by the person who shared it */
  price?: number;
  category: SocialCategory;
  /** a photo (data: or https: link) or a key of a photo that ships with the app */
  image: string;
  note?: string;
  author: string;
  /** made on this device */
  mine?: boolean;
  createdAt: number;
  /** likes counted by the server (other people's); this device's own like is added on top */
  likes?: number;
  /** set for pieces from the Dressmate shop */
  productId?: string;
  boutique?: string;
}

const mem = new Map<string, string>();
const safeStorage: StateStorage = {
  getItem: async (k) => { try { return (await AsyncStorage.getItem(k)) ?? mem.get(k) ?? null; } catch { return mem.get(k) ?? null; } },
  setItem: async (k, v) => { mem.set(k, v); try { await AsyncStorage.setItem(k, v); } catch { /* memory only, e.g. storage full */ } },
  removeItem: async (k) => { mem.delete(k); try { await AsyncStorage.removeItem(k); } catch { /* ignore */ } },
};

interface SocialState {
  posts: SocialPost[];
  liked: string[];
  share: (p: Omit<SocialPost, 'id' | 'createdAt' | 'mine'>) => SocialPost;
  remove: (id: string) => void;
  toggleLike: (id: string) => void;
}

const rid = () => 'u' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

export const useSocial = create<SocialState>()(
  persist(
    (set) => ({
      posts: [],
      liked: [],
      share: (p) => {
        const post: SocialPost = { ...p, id: rid(), createdAt: Date.now(), mine: true };
        set((s) => ({ posts: [post, ...s.posts].slice(0, 40) }));
        return post;
      },
      remove: (id) => set((s) => ({ posts: s.posts.filter((x) => x.id !== id), liked: s.liked.filter((x) => x !== id) })),
      toggleLike: (id) => set((s) => ({ liked: s.liked.includes(id) ? s.liked.filter((x) => x !== id) : [id, ...s.liked].slice(0, 500) })),
    }),
    { name: 'dressmate-social-v1', storage: createJSONStorage(() => safeStorage) },
  ),
);

/** Likes shown on a post: the server's count plus this device's own like. */
export const likeCount = (p: SocialPost, liked: boolean) => (p.likes ?? 0) + (liked ? 1 : 0);

/**
 * Turns a picked photo into a small JPEG kept inside the post, so it still shows after a reload
 * (on the web a picked photo is only a temporary blob: link).
 */
export async function photoForPost(uri: string): Promise<string> {
  try {
    const ctx = ImageManipulator.manipulate(uri);
    ctx.resize({ width: 720 });
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ compress: 0.72, format: SaveFormat.JPEG, base64: true });
    if (out.base64) return `data:image/jpeg;base64,${out.base64}`;
    return out.uri;
  } catch {
    if (Platform.OS === 'web' && uri.startsWith('blob:')) {
      const blob = await (await fetch(uri)).blob();
      return await new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => bad(new Error('Could not read that photo')); r.readAsDataURL(blob); });
    }
    return uri;
  }
}
