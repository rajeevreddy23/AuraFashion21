/**
 * Demo data so every screen works before the backend is connected.
 * services/api.ts returns this data when EXPO_PUBLIC_API_URL is not set.
 */

export type Category =
  // traditional collection
  | 'Sarees' | 'Lehenga' | 'Kurtis' | 'Blouses' | 'Gowns' | 'Anarkali'
  // modern collection
  | 'Co-ords' | 'Crop Tops' | 'Bodycon' | 'Jumpsuits' | 'Party Dresses' | 'Streetwear';

/** The two collections a shopper can switch between. */
export type StyleLine = 'traditional' | 'modern';
export const TRAD_CATS: Category[] = ['Sarees', 'Lehenga', 'Kurtis', 'Blouses', 'Gowns', 'Anarkali'];
export const MODERN_CATS: Category[] = ['Co-ords', 'Crop Tops', 'Bodycon', 'Jumpsuits', 'Party Dresses', 'Streetwear'];
export const lineOf = (p: { category: Category }): StyleLine => (MODERN_CATS.includes(p.category) ? 'modern' : 'traditional');

/** One design option of a boutique dress (colour / embroidery / neckline). Up to 8 per dress. */
export interface Variant {
  id: string;
  name: string;
  color: string; // swatch
  image: string; // registry key or url — used for the try-on garment image
  extra: number; // ₹ added to the base price
  note?: string; // e.g. "Mirror work instead of zari"
  stock: number;
}

export interface Product {
  id: string;
  title: string;
  boutique: string;
  boutiqueId: string;
  price: number;
  mrp?: number;
  category: Category;
  fabric: string;
  color: string;
  tags: string[];
  rating: number;
  reviews: number;
  image: string; // key in IMAGES or https url
  sizes: string[];
  tryOnReady: boolean;
  approvalRequired?: boolean;
  description: string;
  variants: Variant[];
  customizable: boolean; // shopper can add small designs and request stitching
  /** main colour (hex) — used to draw the dress until real photos are uploaded */
  hex?: string;
}

const v = (id: string, name: string, color: string, extra = 0, note?: string, stock = 5): Variant => ({ id, name, color, image: `${id}`, extra, note, stock });

export const PRODUCTS: Product[] = ([
  { id: 'p1', title: 'Peach Organza Saree', boutique: 'Kashi Heritage Loom', boutiqueId: 'b2', price: 3499, mrp: 5200, category: 'Sarees', fabric: 'Organza', color: 'Peach', tags: ['Organza', 'Handcrafted Zari', 'Party Wear'], rating: 4.9, reviews: 412, image: 'peach-organza-saree', sizes: ['Free'], tryOnReady: true, description: 'Lightweight organza saree with hand-finished zari border and scalloped pallu.' },
  { id: 'p2', title: 'Emerald Bridal Lehenga', boutique: 'Shree Boutique Studio', boutiqueId: 'b1', price: 6999, mrp: 11500, category: 'Lehenga', fabric: 'Velvet', color: 'Emerald', tags: ['Velvet', 'Zardozi', 'Bridal'], rating: 5.0, reviews: 188, image: 'emerald-bridal-lehenga', sizes: ['S', 'M', 'L', 'XL', 'XXL'], tryOnReady: true, description: 'Deep emerald velvet lehenga with antique zardozi and a double dupatta.' },
  { id: 'p3', title: 'Ivory Anarkali Set', boutique: 'Naina Luxe', boutiqueId: 'b3', price: 2899, mrp: 3999, category: 'Anarkali', fabric: 'Chanderi', color: 'Ivory', tags: ['Chanderi', 'Festive'], rating: 4.7, reviews: 96, image: 'ivory-anarkali-set', sizes: ['S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Flowing ivory chanderi anarkali with gota patti yoke and organza dupatta.' },
  { id: 'p4', title: 'Designer Saree', boutique: 'Riya Couture', boutiqueId: 'b4', price: 2499, category: 'Sarees', fabric: 'Georgette', color: 'Rani Pink', tags: ['Georgette', 'Sequins'], rating: 4.6, reviews: 241, image: 'designer-saree', sizes: ['Free'], tryOnReady: true, description: 'Georgette saree with sequin jaal and ready blouse piece.' },
  { id: 'p5', title: 'Designer Lehenga Set', boutique: 'Shree Boutique Studio', boutiqueId: 'b1', price: 5999, mrp: 7999, category: 'Lehenga', fabric: 'Silk', color: 'Dusty Rose', tags: ['Silk Fabric', 'Embroidered', 'Party Wear'], rating: 4.8, reviews: 1200, image: 'dusty-rose-lehenga', sizes: ['S', 'M', 'L', 'XL', 'XXL'], tryOnReady: true, description: 'Dusty rose raw-silk lehenga with micro-pleated flare and antique zari.' },
  { id: 'p6', title: 'Party Gown', boutique: 'Naina Luxe', boutiqueId: 'b3', price: 3299, category: 'Gowns', fabric: 'Net', color: 'Champagne', tags: ['Net', 'Party Wear'], rating: 4.5, reviews: 77, image: 'party-gown', sizes: ['S', 'M', 'L'], tryOnReady: true, description: 'Champagne net gown with cut-dana bodice.' },
  { id: 'p7', title: 'Silk Saree', boutique: 'Kashi Heritage Loom', boutiqueId: 'b2', price: 2799, category: 'Sarees', fabric: 'Banarasi Silk', color: 'Maroon', tags: ['Banarasi', 'Handwoven'], rating: 4.8, reviews: 530, image: 'silk-saree', sizes: ['Free'], tryOnReady: true, description: 'Handwoven Banarasi silk with kadhua buta.' },
  { id: 'p8', title: 'Embroidered Lehenga', boutique: 'Ananya Atelier', boutiqueId: 'b5', price: 4999, category: 'Lehenga', fabric: 'Georgette', color: 'Sage', tags: ['Georgette', 'Mirror Work'], rating: 4.7, reviews: 143, image: 'embroidered-lehenga', sizes: ['S', 'M', 'L', 'XL'], tryOnReady: true, approvalRequired: true, description: 'Sage georgette lehenga with abhla mirror work.' },
  { id: 'p9', title: 'Anarkali Suit', boutique: 'Kavya Drapes', boutiqueId: 'b6', price: 1899, category: 'Kurtis', fabric: 'Cotton Silk', color: 'Teal', tags: ['Cotton Silk', 'Daily Wear'], rating: 4.4, reviews: 61, image: 'ivory-anarkali-set', sizes: ['S', 'M', 'L', 'XL', 'XXL'], tryOnReady: true, description: 'Everyday cotton-silk anarkali with block print.' },
  { id: 'p10', title: 'Royal Zari Bridal Lehenga Set', boutique: 'Shree Boutique Studio', boutiqueId: 'b1', price: 5999, mrp: 7999, category: 'Lehenga', fabric: 'Raw Silk', color: 'Dusty Rose', tags: ['Pure Raw Silk', 'Antique Zari', 'Custom Tailored', 'Dry Clean Only'], rating: 4.8, reviews: 1200, image: 'royal-zari-lehenga', sizes: ['S', 'M', 'L', 'XL', 'XXL', 'Custom'], tryOnReady: true, description: 'Royal zari bridal set with 8-kali skirt, sweetheart blouse and 2.6 m dupatta.' },
  // ---- modern collection
  { id: 'm1', title: 'Lilac Satin Co-ord Set', boutique: 'Studio Nine', boutiqueId: 'b7', price: 2199, mrp: 3299, category: 'Co-ords', fabric: 'Satin', color: 'Lilac', hex: '#B9A3E3', tags: ['Satin', 'Co-ord', 'Brunch'], rating: 4.8, reviews: 620, image: 'm1', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Fluid satin shirt and wide-leg trouser co-ord with a relaxed drop shoulder.' },
  { id: 'm2', title: 'Black Corset Bodycon Dress', boutique: 'Noir Lab', boutiqueId: 'b8', price: 2599, mrp: 3999, category: 'Bodycon', fabric: 'Stretch Crepe', color: 'Black', hex: '#1A1A1A', tags: ['Corset', 'Night Out'], rating: 4.9, reviews: 880, image: 'm2', sizes: ['XS', 'S', 'M', 'L'], tryOnReady: true, description: 'Sculpted corset bodycon with boning, sweetheart neck and midi hem.' },
  { id: 'm3', title: 'Neon Pink Ruched Crop Top', boutique: 'Studio Nine', boutiqueId: 'b7', price: 899, mrp: 1299, category: 'Crop Tops', fabric: 'Jersey', color: 'Neon Pink', hex: '#FF4F9A', tags: ['Ruched', 'Y2K'], rating: 4.6, reviews: 1040, image: 'm3', sizes: ['XS', 'S', 'M', 'L'], tryOnReady: true, description: 'Ruched jersey crop with puff sleeves — pair it with cargos or a mini.' },
  { id: 'm4', title: 'Olive Utility Jumpsuit', boutique: 'Urban Thread Co.', boutiqueId: 'b9', price: 2799, category: 'Jumpsuits', fabric: 'Cotton Twill', color: 'Olive', hex: '#6B7A3A', tags: ['Utility', 'Belted'], rating: 4.7, reviews: 310, image: 'm4', sizes: ['S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Belted cotton-twill boiler jumpsuit with cargo pockets.' },
  { id: 'm5', title: 'Lavender Sequin Party Mini', boutique: 'Noir Lab', boutiqueId: 'b8', price: 3499, mrp: 4999, category: 'Party Dresses', fabric: 'Sequin', color: 'Lavender', hex: '#C9B6E4', tags: ['Sequin', 'Party Wear'], rating: 4.8, reviews: 455, image: 'm5', sizes: ['XS', 'S', 'M', 'L'], tryOnReady: true, description: 'All-over sequin mini with a flared skirt and thin straps.' },
  { id: 'm6', title: 'Oversized Denim Street Set', boutique: 'Urban Thread Co.', boutiqueId: 'b9', price: 2999, category: 'Streetwear', fabric: 'Denim', color: 'Indigo', hex: '#3E5C8A', tags: ['Denim', 'Oversized'], rating: 4.6, reviews: 270, image: 'm6', sizes: ['S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Boxy denim jacket-shirt and baggy jeans — the full denim-on-denim fit.' },
  { id: 'm7', title: 'Butter Yellow Linen Co-ord', boutique: 'Studio Nine', boutiqueId: 'b7', price: 1999, mrp: 2799, category: 'Co-ords', fabric: 'Linen', color: 'Butter Yellow', hex: '#F4D35E', tags: ['Linen', 'Summer'], rating: 4.7, reviews: 388, image: 'm7', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Breezy linen crop shirt with a matching pleated mini skirt.' },
  { id: 'm8', title: 'Cherry Red Slip Dress', boutique: 'Noir Lab', boutiqueId: 'b8', price: 2299, category: 'Party Dresses', fabric: 'Satin', color: 'Cherry Red', hex: '#B3122E', tags: ['Satin', 'Date Night'], rating: 4.8, reviews: 512, image: 'm8', sizes: ['XS', 'S', 'M', 'L'], tryOnReady: true, description: 'Bias-cut satin slip dress with a cowl neck.' },
  { id: 'm9', title: 'Cargo Pants & Tank Set', boutique: 'Urban Thread Co.', boutiqueId: 'b9', price: 1799, mrp: 2499, category: 'Streetwear', fabric: 'Cotton', color: 'Charcoal', hex: '#2F3B2F', tags: ['Cargo', 'Street'], rating: 4.5, reviews: 640, image: 'm9', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Ribbed tank with parachute cargo pants and toggle hems.' },
  { id: 'm10', title: 'Sage Ribbed Bodycon', boutique: 'Studio Nine', boutiqueId: 'b7', price: 1499, category: 'Bodycon', fabric: 'Rib Knit', color: 'Sage', hex: '#8FA98F', tags: ['Rib Knit', 'Everyday'], rating: 4.6, reviews: 720, image: 'm10', sizes: ['XS', 'S', 'M', 'L'], tryOnReady: true, description: 'Soft rib-knit midi bodycon with a square neck.' },
  { id: 'm11', title: 'Indo-Western Cape Jumpsuit', boutique: 'Ananya Atelier', boutiqueId: 'b5', price: 4299, mrp: 5999, category: 'Jumpsuits', fabric: 'Crepe', color: 'Plum', hex: '#4B1D52', tags: ['Fusion', 'Cape', 'Festive'], rating: 4.9, reviews: 205, image: 'm11', sizes: ['S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Crepe jumpsuit with a sheer embroidered cape — fusion for sangeet nights.' },
  { id: 'm12', title: 'Corset Crop & Mini Skirt Set', boutique: 'Noir Lab', boutiqueId: 'b8', price: 2699, category: 'Co-ords', fabric: 'Brocade', color: 'Blush', hex: '#E8B4B8', tags: ['Corset', 'Brocade'], rating: 4.7, reviews: 333, image: 'm12', sizes: ['XS', 'S', 'M', 'L'], tryOnReady: true, description: 'Brocade corset crop with a matching pleated mini — modern take on a lehenga set.' },
] as Omit<Product, 'variants' | 'customizable'>[]) as Product[];

/** Hex for the traditional pieces' colour names (modern pieces carry their own). */
const NAMED: Record<string, string> = { Peach: '#F2B8A0', Emerald: '#0B5D3F', Ivory: '#EFE6D2', 'Rani Pink': '#D6246E', 'Dusty Rose': '#C98C8F', Champagne: '#E7D3A8', Maroon: '#7A1F2B', Sage: '#9DB59A', Teal: '#0F5E6B' };

const VARIANTS: Record<string, Variant[]> = {
  p1: [v('p1-peach', 'Peach • Zari', '#F2B8A0'), v('p1-mint', 'Mint • Zari', '#A9D8C2'), v('p1-lilac', 'Lilac • Silver', '#C9B6E4', 0, 'Silver zari border')],
  p2: [v('p2-emerald', 'Emerald • Zardozi', '#0B5D3F'), v('p2-wine', 'Wine • Zardozi', '#6E1E2E', 0), v('p2-navy', 'Navy • Gold Mirror', '#1F2F5C', 1200, 'Mirror work added'), v('p2-ivory', 'Ivory • Pearl', '#F3EEE2', 1800, 'Pearl & sequin jaal')],
  p3: [v('p3-ivory', 'Ivory • Gota', '#F3EEE2'), v('p3-blush', 'Blush • Gota', '#F4C6C9')],
  p5: [v('p5-rose', 'Dusty Rose', '#C98C8F'), v('p5-crimson', 'Crimson', '#9E1B32'), v('p5-teal', 'Peacock Teal', '#0F5E6B', 500, 'Peacock motif border'), v('p5-gold', 'Antique Gold', '#B08A3E', 900, 'Full zari jaal')],
  p8: [v('p8-sage', 'Sage • Mirror', '#9DB39A'), v('p8-rani', 'Rani • Mirror', '#C2185B'), v('p8-mustard', 'Mustard • Mirror', '#D4A017')],
  p10: [v('p10-rose', 'Dusty Rose • Antique Zari', '#C98C8F'), v('p10-red', 'Bridal Red • Antique Zari', '#9E1B32'), v('p10-green', 'Emerald • Gold Zari', '#0B5D3F'), v('p10-peach', 'Peach • Pearl', '#F2B8A0', 1500, 'Pearl buttis'), v('p10-wine', 'Wine • Zardozi', '#6E1E2E', 2200, 'Heavy zardozi')],
};
PRODUCTS.forEach((p) => {
  p.hex = p.hex ?? NAMED[p.color] ?? '#C98C8F';
  p.variants = VARIANTS[p.id] ?? [v(p.id + '-base', p.color, p.hex)];
  p.customizable = ['Lehenga', 'Blouses', 'Gowns', 'Anarkali', 'Sarees', 'Co-ords', 'Crop Tops', 'Bodycon', 'Party Dresses'].includes(p.category);
});

export const CATEGORIES: { name: Category; image: string }[] = [
  { name: 'Sarees', image: 'cat-sarees' },
  { name: 'Lehenga', image: 'cat-lehenga' },
  { name: 'Kurtis', image: 'cat-kurtis' },
  { name: 'Blouses', image: 'cat-blouses' },
  { name: 'Gowns', image: 'cat-gowns' },
];

export const SAMPLE_MODELS = [
  { id: 'aanya', name: 'Aanya', size: 'S', image: 'sample-aanya' },
  { id: 'meera', name: 'Meera', size: 'M', image: 'sample-meera' },
  { id: 'tara', name: 'Tara', size: 'L', image: 'sample-tara' },
  { id: 'rhea', name: 'Rhea', size: 'XL', image: 'sample-rhea' },
];

export const TEMPLATES = [
  { id: 'lehenga', name: 'Lehenga', meta: '12 silhouettes', image: 'tpl-lehenga', threeD: true },
  { id: 'saree', name: 'Saree', meta: '8 drapes', image: 'tpl-saree', threeD: false },
  { id: 'blouse', name: 'Blouse', meta: '16 necklines', image: 'tpl-blouse', threeD: false },
  { id: 'gown', name: 'Gown', meta: '6 cuts', image: 'tpl-gown', threeD: true },
];

export const POSTS = [
  { id: 'c1', title: 'Rose Zari Lehenga', user: '@meera_styles', likes: '1.2k', kind: 'AI Try-On', image: 'post-1', tall: true },
  { id: 'c2', title: 'Emerald Banarasi', user: '@riya_couture', likes: '856', kind: 'Custom 3D', image: 'post-2', tall: false },
  { id: 'c3', title: 'Ivory Chanderi Suit', user: '@kavya_drapes', likes: '3.1k', kind: 'AI Try-On', image: 'post-3', tall: false },
  { id: 'c4', title: 'Maroon Velvet Set', user: '@arjun_studio', likes: '742', kind: 'Custom 3D', image: 'post-4', tall: true },
  { id: 'c5', title: 'Sage Organza Saree', user: '@tara_weaves', likes: '528', kind: 'AI Try-On', image: 'post-5', tall: true },
  { id: 'c6', title: 'Champagne Sharara', user: '@naina_luxe', likes: '964', kind: 'AI Try-On', image: 'post-6', tall: false },
];

export interface Lead {
  id: string;
  title: string;
  client: string;
  area: string;
  rating: number;
  done: number;
  budget: [number, number];
  bids: number;
  lowest: number;
  closesIn: string;
  tags: string[];
  category: 'Bridal' | 'Blouse & Saree' | 'Fast Delivery';
  deliveryBy: string;
}

export const LEADS: Lead[] = [
  { id: 'l1', title: 'Handcrafted Bridal Lehenga with Double Dupatta', client: 'Ananya Sen', area: 'Bandra, Mumbai', rating: 4.9, done: 3, budget: [12000, 15000], bids: 4, lowest: 11500, closesIn: '4h 20m', tags: ['Client Provides Fabric', 'Tech Pack Ready', 'Drape Simulation Done'], category: 'Bridal', deliveryBy: '24 Dec' },
  { id: 'l2', title: 'Deep-U Back Silk Blouse (2 pcs)', client: 'Priya Nair', area: 'Andheri, Mumbai', rating: 4.7, done: 6, budget: [1800, 2600], bids: 7, lowest: 1750, closesIn: '9h 05m', tags: ['Tech Pack Ready'], category: 'Blouse & Saree', deliveryBy: '12 Dec' },
  { id: 'l3', title: 'Sangeet Sharara with Mirror Work', client: 'Kavya R.', area: 'Powai, Mumbai', rating: 4.8, done: 2, budget: [6000, 8500], bids: 2, lowest: 7200, closesIn: '1d 2h', tags: ['Drape Simulation Done'], category: 'Fast Delivery', deliveryBy: '08 Dec' },
];

export interface Order {
  id: string;
  title: string;
  boutique: string;
  customer: string;
  total: number;
  kind: 'ready' | 'custom';
  stage: number; // 0..3 for custom escrow, 0..2 for ready
  image: string;
  targetDispatch: string;
}

export const ORDERS: Order[] = [
  { id: 'AF-8942', title: 'Royal Zari Bridal Lehenga Set', boutique: 'Shree Boutique Studio', customer: 'Meera Sengupta', total: 13500, kind: 'custom', stage: 1, image: 'royal-zari-lehenga', targetDispatch: 'Dec 20, 2026' },
  { id: 'AF-9017', title: 'Peach Organza Saree', boutique: 'Kashi Heritage Loom', customer: 'Meera Sengupta', total: 3499, kind: 'ready', stage: 2, image: 'peach-organza-saree', targetDispatch: 'Delivered' },
];

export const KANBAN = [
  { key: 'intake', label: 'Fabric Intake', icon: 'qr-code-scanner', jobs: [{ id: 'AF-9101', title: 'Mirror Sharara', who: 'Kavya R.', due: '3d', urgent: false }] },
  { key: 'cut', label: 'CAD & Cut', icon: 'architecture', jobs: [{ id: 'AF-8942', title: 'Royal Zari Lehenga', who: 'Meera S.', due: '18d', urgent: true }, { id: 'AF-9088', title: 'Silk Blouse x2', who: 'Priya N.', due: '6d', urgent: false }] },
  { key: 'embroidery', label: 'Hand Embroidery', icon: 'palette', jobs: [{ id: 'AF-9020', title: 'Velvet Choli', who: 'Riya S.', due: '9d', urgent: false }] },
  { key: 'trial', label: 'Trial & Fit', icon: 'checkroom', jobs: [{ id: 'AF-8990', title: 'Anarkali Set', who: 'Tara M.', due: '2d', urgent: true }] },
  { key: 'qa', label: 'QA & Courier', icon: 'verified', jobs: [{ id: 'AF-8871', title: 'Banarasi Saree Fall-Pico', who: 'Naina K.', due: 'Today', urgent: false }] },
];
