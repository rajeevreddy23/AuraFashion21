/**
 * Family & group theme outfits: everyone in one colour story, stitched together by one boutique.
 * Occasions, colour themes, who can be in the group, what each person can wear, and the group discount.
 */
export type AgeGroup = 'woman' | 'man' | 'girl' | 'boy' | 'baby';
export type Outfit =
  | 'saree' | 'lehenga' | 'anarkali' | 'kurti_set' | 'gown'
  | 'kurta_pyjama' | 'sherwani' | 'nehru_set' | 'shirt_trouser'
  | 'kids_lehenga' | 'frock' | 'kids_kurta' | 'romper';

export const OCCASIONS = [
  { id: 'wedding', label: 'Wedding', icon: 'favorite' },
  { id: 'haldi', label: 'Haldi', icon: 'wb_sunny' },
  { id: 'mehendi', label: 'Mehendi', icon: 'spa' },
  { id: 'sangeet', label: 'Sangeet', icon: 'music_note' },
  { id: 'festival', label: 'Festival', icon: 'celebration' },
  { id: 'pooja', label: 'Pooja', icon: 'local_florist' },
  { id: 'birthday', label: 'Birthday', icon: 'cake' },
  { id: 'photoshoot', label: 'Family photoshoot', icon: 'photo_camera' },
  { id: 'friends', label: 'Friends & trips', icon: 'groups' },
  { id: 'team', label: 'Office / team day', icon: 'work' },
] as const;
export type OccasionId = (typeof OCCASIONS)[number]['id'];

export interface Theme { id: string; name: string; main: string; accent: string; light: string; for: OccasionId[] }
/** main = the base fabric, accent = borders / dupatta / pocket square, light = a soft third tone */
export const THEMES: Theme[] = [
  { id: 'royal', name: 'Royal Maroon & Gold', main: '#7A1E3A', accent: '#D8B060', light: '#F3E3C4', for: ['wedding', 'sangeet', 'festival', 'pooja'] },
  { id: 'haldi', name: 'Haldi Yellow & Green', main: '#F2B705', accent: '#2E8B57', light: '#FFF3C4', for: ['haldi', 'pooja', 'festival'] },
  { id: 'mehendi', name: 'Mehendi Green & Pink', main: '#4C8C4A', accent: '#E85D9C', light: '#E6F2DC', for: ['mehendi', 'sangeet'] },
  { id: 'pastel', name: 'Peach & Ivory', main: '#F4B9A0', accent: '#FFF6E8', light: '#FCE5D9', for: ['wedding', 'photoshoot', 'birthday'] },
  { id: 'navy', name: 'Navy & Silver', main: '#1F2A55', accent: '#C9CED8', light: '#DDE3EF', for: ['sangeet', 'team', 'friends', 'festival'] },
  { id: 'ivory', name: 'Ivory & Gold', main: '#F4EEDF', accent: '#C9A24C', light: '#FFFFFF', for: ['pooja', 'wedding', 'photoshoot'] },
  { id: 'lilac', name: 'Lilac & Mint', main: '#BBA4E8', accent: '#8FDDC2', light: '#EEE7FB', for: ['birthday', 'friends', 'photoshoot'] },
  { id: 'red', name: 'Red & White', main: '#C8102E', accent: '#FFFFFF', light: '#FBE3E6', for: ['festival', 'pooja', 'team'] },
];

export const AGE_GROUPS: { id: AgeGroup; label: string; icon: string; outfits: Outfit[] }[] = [
  { id: 'woman', label: 'Woman', icon: 'woman', outfits: ['saree', 'lehenga', 'anarkali', 'kurti_set', 'gown'] },
  { id: 'man', label: 'Man', icon: 'man', outfits: ['kurta_pyjama', 'sherwani', 'nehru_set', 'shirt_trouser'] },
  { id: 'girl', label: 'Girl', icon: 'girl', outfits: ['kids_lehenga', 'frock', 'anarkali'] },
  { id: 'boy', label: 'Boy', icon: 'boy', outfits: ['kids_kurta', 'nehru_set', 'shirt_trouser'] },
  { id: 'baby', label: 'Baby', icon: 'child_care', outfits: ['romper', 'frock', 'kids_kurta'] },
];

/** typical stitching price per outfit (₹), before the group discount; boutiques quote the real price */
export const OUTFITS: Record<Outfit, { label: string; price: number }> = {
  saree: { label: 'Saree + blouse', price: 2200 },
  lehenga: { label: 'Lehenga', price: 6500 },
  anarkali: { label: 'Anarkali', price: 3200 },
  kurti_set: { label: 'Kurti set', price: 1800 },
  gown: { label: 'Gown', price: 3800 },
  kurta_pyjama: { label: 'Kurta pyjama', price: 1800 },
  sherwani: { label: 'Sherwani', price: 7500 },
  nehru_set: { label: 'Kurta + Nehru jacket', price: 3200 },
  shirt_trouser: { label: 'Shirt + trousers', price: 2000 },
  kids_lehenga: { label: 'Kids lehenga', price: 2600 },
  frock: { label: 'Frock', price: 1400 },
  kids_kurta: { label: 'Kids kurta set', price: 1200 },
  romper: { label: 'Romper', price: 900 },
};

export interface Member { id: string; name: string; age: AgeGroup; outfit: Outfit }

/** bigger groups get more off: 3–4 people 5%, 5–7 people 10%, 8 or more 15% */
export function groupDiscount(n: number): number {
  return n >= 8 ? 0.15 : n >= 5 ? 0.1 : n >= 3 ? 0.05 : 0;
}

export function groupPrice(members: Member[]) {
  const subtotal = members.reduce((s, m) => s + OUTFITS[m.outfit].price, 0);
  const pct = groupDiscount(members.length);
  const discount = Math.round((subtotal * pct) / 100) * 100;
  return { subtotal, pct, discount, total: subtotal - discount };
}

/** quick-start families */
export const PRESETS: { label: string; members: Omit<Member, 'id'>[] }[] = [
  { label: 'Couple', members: [{ name: 'Me', age: 'woman', outfit: 'lehenga' }, { name: 'Partner', age: 'man', outfit: 'sherwani' }] },
  { label: 'Family of 4', members: [
    { name: 'Mom', age: 'woman', outfit: 'saree' }, { name: 'Dad', age: 'man', outfit: 'kurta_pyjama' },
    { name: 'Daughter', age: 'girl', outfit: 'kids_lehenga' }, { name: 'Son', age: 'boy', outfit: 'kids_kurta' },
  ] },
  { label: 'Bride squad', members: [
    { name: 'Bride', age: 'woman', outfit: 'lehenga' }, { name: 'Friend 1', age: 'woman', outfit: 'anarkali' },
    { name: 'Friend 2', age: 'woman', outfit: 'anarkali' }, { name: 'Friend 3', age: 'woman', outfit: 'anarkali' },
  ] },
  { label: 'Brothers', members: [
    { name: 'Brother 1', age: 'man', outfit: 'nehru_set' }, { name: 'Brother 2', age: 'man', outfit: 'nehru_set' }, { name: 'Brother 3', age: 'man', outfit: 'nehru_set' },
  ] },
];
