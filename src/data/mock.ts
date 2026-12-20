import { IMAGES } from './images';
import { PRODUCT_PHOTOS, unsplash } from './photos';
import { GENZ_DROP, GENZ_DROP_SWATCH } from './genzDrop';
/**
 * Demo data so every screen works before the backend is connected.
 * services/api.ts returns this data when EXPO_PUBLIC_API_URL is not set.
 */

export type Category =
  | 'Sarees' | 'Lehenga' | 'Kurtis' | 'Blouses' | 'Gowns' | 'Anarkali' | 'Salwar'
  | 'Co-ords' | 'Pant Sets' | 'Crop Tops' | 'Bodycon' | 'Jumpsuits' | 'Dresses'
  | 'Activewear' | 'Festival Sets' | 'Grunge Layers' | 'Dark Academia';

/** Which app look a product is shown in: 'genz' = modern mix, 'classic' = regular collection, 'both' = everywhere. */
export type Collection = 'genz' | 'classic' | 'both';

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
  collection?: Collection; // missing = shown in both looks (e.g. products from the live API)
  /** extra photos shown on the product page after the main one */
  gallery?: string[];
  series?: string;
}

const v = (id: string, name: string, color: string, extra = 0, note?: string, stock = 5): Variant => ({ id, name, color, image: `${id}`, extra, note, stock });

export const PRODUCTS: Product[] = ([
  { id: 'p1', title: 'Peach Organza Saree', boutique: 'Kashi Heritage Loom', boutiqueId: 'b2', price: 3499, mrp: 5200, category: 'Sarees', fabric: 'Organza', color: 'Peach', tags: ['Organza', 'Handcrafted Zari', 'Party Wear'], rating: 4.9, reviews: 412, image: 'peach-organza-saree', sizes: ['Free'], tryOnReady: true, description: 'Lightweight organza saree with hand-finished zari border and scalloped pallu.' },
  { id: 'p2', title: 'Emerald Bridal Lehenga', boutique: 'Shree Boutique Studio', boutiqueId: 'b1', price: 6999, mrp: 11500, category: 'Lehenga', fabric: 'Velvet', color: 'Emerald', tags: ['Velvet', 'Zardozi', 'Bridal'], rating: 5.0, reviews: 188, image: 'emerald-bridal-lehenga', sizes: ['S', 'M', 'L', 'XL', 'XXL'], tryOnReady: true, description: 'Deep emerald velvet lehenga with antique zardozi and a double dupatta.' },
  { id: 'p3', title: 'Ivory Anarkali Set', boutique: 'Naina Luxe', boutiqueId: 'b3', price: 2899, mrp: 3999, category: 'Anarkali', fabric: 'Chanderi', color: 'Ivory', tags: ['Chanderi', 'Festive'], rating: 4.7, reviews: 96, image: 'ivory-anarkali-set', sizes: ['S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Flowing ivory chanderi anarkali with gota patti yoke and organza dupatta.' },
  { id: 'p4', title: 'Purple Zari Designer Saree', boutique: 'Riya Couture', boutiqueId: 'b4', price: 2499, category: 'Sarees', fabric: 'Georgette', color: 'Purple', tags: ['Georgette', 'Sequins'], rating: 4.6, reviews: 241, image: 'designer-saree', sizes: ['Free'], tryOnReady: true, description: 'Georgette saree with sequin jaal and ready blouse piece.' },
  { id: 'p5', title: 'Designer Lehenga Set', boutique: 'Shree Boutique Studio', boutiqueId: 'b1', price: 5999, mrp: 7999, category: 'Lehenga', fabric: 'Silk', color: 'Dusty Rose', tags: ['Silk Fabric', 'Embroidered', 'Party Wear'], rating: 4.8, reviews: 1200, image: 'dusty-rose-lehenga', sizes: ['S', 'M', 'L', 'XL', 'XXL'], tryOnReady: true, description: 'Dusty rose raw-silk lehenga with micro-pleated flare and antique zari.' },
  { id: 'p6', title: 'Silver Glitter Party Gown', boutique: 'Naina Luxe', boutiqueId: 'b3', price: 3299, category: 'Gowns', fabric: 'Net', color: 'Silver', tags: ['Net', 'Party Wear'], rating: 4.5, reviews: 77, image: 'party-gown', sizes: ['S', 'M', 'L'], tryOnReady: true, description: 'Champagne net gown with cut-dana bodice.' },
  { id: 'p7', title: 'Silk Saree', boutique: 'Kashi Heritage Loom', boutiqueId: 'b2', price: 2799, category: 'Sarees', fabric: 'Banarasi Silk', color: 'Maroon', tags: ['Banarasi', 'Handwoven'], rating: 4.8, reviews: 530, image: 'silk-saree', sizes: ['Free'], tryOnReady: true, description: 'Handwoven Banarasi silk with kadhua buta.' },
  { id: 'p8', title: 'Mustard Mirror-work Lehenga', boutique: 'Ananya Atelier', boutiqueId: 'b5', price: 4999, category: 'Lehenga', fabric: 'Georgette', color: 'Mustard', tags: ['Georgette', 'Mirror Work'], rating: 4.7, reviews: 143, image: 'embroidered-lehenga', sizes: ['S', 'M', 'L', 'XL'], tryOnReady: true, approvalRequired: true, description: 'Sage georgette lehenga with abhla mirror work.' },
  { id: 'p9', title: 'Green Cotton Suit Set', boutique: 'Kavya Drapes', boutiqueId: 'b6', price: 1899, category: 'Kurtis', fabric: 'Cotton Silk', color: 'Green', tags: ['Cotton Silk', 'Daily Wear'], rating: 4.4, reviews: 61, image: 'ivory-anarkali-set', sizes: ['S', 'M', 'L', 'XL', 'XXL'], tryOnReady: true, description: 'Everyday cotton-silk anarkali with block print.' },
  { id: 'p10', title: 'Royal Red Bridal Lehenga Set', boutique: 'Shree Boutique Studio', boutiqueId: 'b1', price: 5999, mrp: 7999, category: 'Lehenga', fabric: 'Raw Silk', color: 'Bridal Red', tags: ['Pure Raw Silk', 'Antique Zari', 'Custom Tailored', 'Dry Clean Only'], rating: 4.8, reviews: 1200, image: 'royal-zari-lehenga', sizes: ['S', 'M', 'L', 'XL', 'XXL', 'Custom'], tryOnReady: true, description: 'Royal zari bridal set with 8-kali skirt, sweetheart blouse and 2.6 m dupatta.' },
  { id: 'p11', title: 'Pink Floral Co-ord Set', boutique: 'Riya Couture', boutiqueId: 'b4', price: 1899, mrp: 2599, category: 'Co-ords', fabric: 'Cotton', color: 'Pink', tags: ['Co-ord', 'Cotton', 'Brunch'], rating: 4.7, reviews: 318, image: 'art-p11', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Matching crop top and A-line midi skirt in a soft polka print.' },
  { id: 'p12', title: 'Tropical Print Co-ord', boutique: 'Naina Luxe', boutiqueId: 'b3', price: 2199, category: 'Co-ords', fabric: 'Georgette', color: 'Floral', tags: ['Co-ord', 'Pleated', 'Party Wear'], rating: 4.6, reviews: 142, image: 'art-p12', sizes: ['XS', 'S', 'M', 'L'], tryOnReady: true, description: 'Pleated georgette skirt with a cropped square-neck top.' },
  { id: 'p13', title: 'Black Wide-leg Pant Set', boutique: 'Ananya Atelier', boutiqueId: 'b5', price: 2499, mrp: 3299, category: 'Pant Sets', fabric: 'Linen', color: 'Black', tags: ['Pant Set', 'Linen', 'Office to Evening'], rating: 4.8, reviews: 264, image: 'art-p13', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Relaxed linen top with matching palazzo pants.' },
  { id: 'p14', title: 'White & Olive Wide-leg Set', boutique: 'Riya Couture', boutiqueId: 'b4', price: 2299, category: 'Pant Sets', fabric: 'Linen', color: 'Olive', tags: ['Pant Set', 'Summer'], rating: 4.5, reviews: 89, image: 'art-p14', sizes: ['S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Breezy v-neck top and straight pants in soft peach linen.' },
  { id: 'p15', title: 'White Crop Top', boutique: 'Kavya Drapes', boutiqueId: 'b6', price: 899, mrp: 1299, category: 'Crop Tops', fabric: 'Cotton', color: 'White', tags: ['Crop Top', 'Halter', 'Street'], rating: 4.4, reviews: 410, image: 'art-p15', sizes: ['XS', 'S', 'M', 'L'], tryOnReady: true, description: 'Tie-back halter crop top in stretch cotton.' },
  { id: 'p16', title: 'Black Crop Top', boutique: 'Kavya Drapes', boutiqueId: 'b6', price: 799, category: 'Crop Tops', fabric: 'Cotton', color: 'Black', tags: ['Crop Top', 'Floral'], rating: 4.3, reviews: 203, image: 'art-p16', sizes: ['XS', 'S', 'M', 'L'], tryOnReady: true, description: 'Square-neck cap-sleeve crop top with a small floral print.' },
  { id: 'p17', title: 'Black Cut-out Bodycon Dress', boutique: 'Naina Luxe', boutiqueId: 'b3', price: 1799, mrp: 2499, category: 'Bodycon', fabric: 'Stretch Crepe', color: 'Black', tags: ['Bodycon', 'Party Wear', 'Night Out'], rating: 4.7, reviews: 522, image: 'art-p17', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Knee-length stretch crepe bodycon with a square neckline.' },
  { id: 'p18', title: 'Orange Midi Bodycon', boutique: 'Riya Couture', boutiqueId: 'b4', price: 1999, category: 'Bodycon', fabric: 'Cotton Blend', color: 'Orange', tags: ['Bodycon', 'Midi'], rating: 4.5, reviews: 117, image: 'art-p18', sizes: ['XS', 'S', 'M', 'L'], tryOnReady: true, description: 'Midi-length ribbed bodycon in deep wine.' },
  { id: 'p19', title: 'Beige Linen Jumpsuit', boutique: 'Ananya Atelier', boutiqueId: 'b5', price: 2699, mrp: 3499, category: 'Jumpsuits', fabric: 'Linen', color: 'Beige', tags: ['Jumpsuit', 'Linen', 'Casual'], rating: 4.6, reviews: 176, image: 'art-p19', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, description: 'V-neck jumpsuit with wide legs and a tie waist.' },
  { id: 'p20', title: 'Printed Wide-leg Jumpsuit', boutique: 'Kavya Drapes', boutiqueId: 'b6', price: 2899, category: 'Jumpsuits', fabric: 'Denim', color: 'Print', tags: ['Jumpsuit', 'Denim', 'Street'], rating: 4.4, reviews: 95, image: 'art-p20', sizes: ['S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Utility denim jumpsuit with cap sleeves.' },
  { id: 'p21', title: 'Red Flowing Maxi Dress', boutique: 'Naina Luxe', boutiqueId: 'b3', price: 2399, mrp: 3199, category: 'Dresses', fabric: 'Georgette', color: 'Red', tags: ['Maxi', 'Tiered', 'Party Wear'], rating: 4.6, reviews: 231, image: 'art-p21', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Three-tier georgette maxi with short sleeves.' },
  { id: 'p22', title: 'Yellow Floral Sundress', boutique: 'Riya Couture', boutiqueId: 'b4', price: 1599, category: 'Dresses', fabric: 'Cotton', color: 'Yellow', tags: ['Sundress', 'Floral', 'Daily Wear'], rating: 4.5, reviews: 340, image: 'art-p22', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Sweetheart-neck cotton sundress with a floral print.' },
  { id: 'p23', title: 'Red Salwar Suit with Dupatta', boutique: 'Kavya Drapes', boutiqueId: 'b6', price: 2199, mrp: 2899, category: 'Salwar', fabric: 'Cotton', color: 'Red', tags: ['Salwar', 'Cotton', 'Daily Wear'], rating: 4.6, reviews: 288, image: 'art-p23', sizes: ['S', 'M', 'L', 'XL', 'XXL'], tryOnReady: true, description: 'Floral cotton salwar suit with dupatta.' },
  { id: 'p24', title: 'Yellow Tiered Kurti', boutique: 'Kavya Drapes', boutiqueId: 'b6', price: 1299, category: 'Kurtis', fabric: 'Cotton', color: 'Yellow', tags: ['Kurti', 'Cotton', 'Daily Wear'], rating: 4.4, reviews: 612, image: 'art-p24', sizes: ['S', 'M', 'L', 'XL', 'XXL'], tryOnReady: true, description: 'Straight-cut cotton kurti with three-quarter sleeves.' },
  { id: 'p25', title: 'Navy Paisley Kurti', boutique: 'Ananya Atelier', boutiqueId: 'b5', price: 1699, mrp: 2199, category: 'Kurtis', fabric: 'Cotton', color: 'Navy', tags: ['Kurti', 'Block Print', 'Palazzo'], rating: 4.7, reviews: 197, image: 'art-p25', sizes: ['S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Hand block-print kurti with matching palazzo.' },
  { id: 'p26', title: 'White Floral Kurta Set', boutique: 'Naina Luxe', boutiqueId: 'b3', price: 1999, category: 'Kurtis', fabric: 'Georgette', color: 'White', tags: ['Chikankari', 'Festive'], rating: 4.8, reviews: 154, image: 'art-p26', sizes: ['S', 'M', 'L', 'XL'], tryOnReady: true, description: 'Mandarin-collar kurti with chikankari yoke.' },
  { id: 'p27', title: 'Emerald Festive Anarkali', boutique: 'Shree Boutique Studio', boutiqueId: 'b1', price: 3499, mrp: 4599, category: 'Anarkali', fabric: 'Silk', color: 'Emerald', tags: ['Anarkali', 'Silk', 'Festive'], rating: 4.8, reviews: 233, image: 'art-p27', sizes: ['S', 'M', 'L', 'XL', 'XXL'], tryOnReady: true, description: 'Floor-length silk anarkali with embroidered yoke and dupatta.' },
  { id: 'p28', title: 'Multicolour Silk Saree', boutique: 'Kashi Heritage Loom', boutiqueId: 'b2', price: 4999, mrp: 6500, category: 'Sarees', fabric: 'Brocade', color: 'Multicolour', tags: ['Paithani', 'Handwoven', 'Wedding'], rating: 4.9, reviews: 121, image: 'art-p28', sizes: ['Free'], tryOnReady: true, description: 'Peacock-blue paithani-style silk with a double border.' },
  { id: 'p29', title: 'White Handloom Saree', boutique: 'Kashi Heritage Loom', boutiqueId: 'b2', price: 1499, category: 'Sarees', fabric: 'Cotton', color: 'White', tags: ['Handloom', 'Daily Wear'], rating: 4.5, reviews: 376, image: 'art-p29', sizes: ['Free'], tryOnReady: true, description: 'Soft handloom cotton saree with a thin striped border.' },
  { id: 'p30', title: 'Rose Pink Bridal Lehenga', boutique: 'Shree Boutique Studio', boutiqueId: 'b1', price: 8999, mrp: 12999, category: 'Lehenga', fabric: 'Velvet', color: 'Pink', tags: ['Bridal', 'Velvet', 'Zardozi'], rating: 4.9, reviews: 64, image: 'art-p30', sizes: ['S', 'M', 'L', 'XL', 'XXL', 'Custom'], tryOnReady: true, description: 'Rose pink bridal lehenga with all-over zardozi and a sheer veil dupatta.' },
  { id: 'aur001', title: 'Royal Maroon Organza Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 10999, mrp: 14999, category: 'Sarees', fabric: 'Organza', color: 'Maroon', tags: ['Blossom Collection', 'Organza', 'Floral Embroidery'], rating: 4.9, reviews: 137, image: 'blossom-aur-001', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'AUR-001', gallery: ['blossom-view-side', 'blossom-view-back', 'blossom-view-34', 'blossom-sw-001', 'blossom-detail-neckline', 'blossom-detail-sleeve', 'blossom-detail-border', 'blossom-detail-pallu', 'blossom-seasons'], description: 'Deep maroon organza saree with gold zardozi florals, a scalloped embroidered border and a sheer floral pallu.' },
  { id: 'aur002', title: 'Blush Blossom Organza Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 9499, mrp: 12999, category: 'Sarees', fabric: 'Organza', color: 'Blush Pink', tags: ['Blossom Collection', 'Organza', 'Floral Embroidery'], rating: 4.9, reviews: 154, image: 'blossom-aur-002', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'AUR-002', gallery: ['blossom-sw-002', 'blossom-detail-neckline', 'blossom-detail-sleeve', 'blossom-detail-border', 'blossom-detail-pallu', 'blossom-seasons'], description: 'Soft blush organza with 3D thread-work roses, pastel sequins and a delicate gold border.' },
  { id: 'aur003', title: 'Midnight Grace Organza Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 10499, mrp: 13999, category: 'Sarees', fabric: 'Organza', color: 'Navy', tags: ['Blossom Collection', 'Organza', 'Floral Embroidery'], rating: 4.9, reviews: 171, image: 'blossom-aur-003', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'AUR-003', gallery: ['blossom-sw-003', 'blossom-detail-neckline', 'blossom-detail-sleeve', 'blossom-detail-border', 'blossom-detail-pallu', 'blossom-seasons'], description: 'Midnight navy organza with ivory and silver floral embroidery and a shimmering zari border.' },
  { id: 'aur004', title: 'Verdant Dream Organza Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 9999, mrp: 13499, category: 'Sarees', fabric: 'Organza', color: 'Sage Green', tags: ['Blossom Collection', 'Organza', 'Floral Embroidery'], rating: 4.9, reviews: 188, image: 'blossom-aur-004', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'AUR-004', gallery: ['blossom-sw-004', 'blossom-detail-neckline', 'blossom-detail-sleeve', 'blossom-detail-border', 'blossom-detail-pallu', 'blossom-seasons'], description: 'Sage green organza scattered with pink blossoms, gold leaf vines and a fine scalloped hem.' },
  { id: 'aur005', title: 'Lavender Luxe Organza Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 9999, mrp: 13499, category: 'Sarees', fabric: 'Organza', color: 'Lavender', tags: ['Blossom Collection', 'Organza', 'Floral Embroidery'], rating: 4.9, reviews: 205, image: 'blossom-aur-005', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'AUR-005', gallery: ['blossom-sw-005', 'blossom-detail-neckline', 'blossom-detail-sleeve', 'blossom-detail-border', 'blossom-detail-pallu', 'blossom-seasons'], description: 'Lavender organza with pearl-centred flowers, gold tendrils and a lightweight sheer pallu.' },
  { id: 'aur006', title: 'Eternal Black Organza Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 11499, mrp: 15499, category: 'Sarees', fabric: 'Organza', color: 'Black', tags: ['Blossom Collection', 'Organza', 'Floral Embroidery'], rating: 4.9, reviews: 222, image: 'blossom-aur-006', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'AUR-006', gallery: ['blossom-sw-006', 'blossom-detail-neckline', 'blossom-detail-sleeve', 'blossom-detail-border', 'blossom-detail-pallu', 'blossom-seasons'], description: 'Classic black organza with antique-gold florals, sequin buttis and a rich embroidered border.' },
  { id: 'aur007', title: 'Classic Ivory Organza Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 9499, mrp: 12999, category: 'Sarees', fabric: 'Organza', color: 'Ivory', tags: ['Blossom Collection', 'Organza', 'Floral Embroidery'], rating: 4.9, reviews: 239, image: 'blossom-aur-007', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'AUR-007', gallery: ['blossom-detail-neckline', 'blossom-detail-sleeve', 'blossom-detail-border', 'blossom-detail-pallu', 'blossom-seasons'], description: 'Ivory organza with pastel floral embroidery and a champagne zari border — timeless for day events.' },
  { id: 'aur008', title: 'Ocean Breeze Organza Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 9499, mrp: 12999, category: 'Sarees', fabric: 'Organza', color: 'Teal Blue', tags: ['Blossom Collection', 'Organza', 'Floral Embroidery'], rating: 4.9, reviews: 256, image: 'blossom-aur-008', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'AUR-008', gallery: ['blossom-detail-neckline', 'blossom-detail-sleeve', 'blossom-detail-border', 'blossom-detail-pallu', 'blossom-seasons'], description: 'Ocean teal organza with silver-gold florals and a breezy, lightweight drape.' },
  { id: 'aur009', title: 'Sunset Glow Organza Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 8999, mrp: 11999, category: 'Sarees', fabric: 'Organza', color: 'Peach', tags: ['Blossom Collection', 'Organza', 'Floral Embroidery'], rating: 4.9, reviews: 273, image: 'blossom-aur-009', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'AUR-009', gallery: ['blossom-detail-neckline', 'blossom-detail-sleeve', 'blossom-detail-border', 'blossom-detail-pallu', 'blossom-seasons'], description: 'Sunset peach organza with tonal blossoms and a soft gold border.' },
  { id: 'aur010', title: 'Emerald Charm Organza Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 10499, mrp: 13999, category: 'Sarees', fabric: 'Organza', color: 'Emerald', tags: ['Blossom Collection', 'Organza', 'Floral Embroidery'], rating: 4.9, reviews: 290, image: 'blossom-aur-010', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'AUR-010', gallery: ['blossom-detail-neckline', 'blossom-detail-sleeve', 'blossom-detail-border', 'blossom-detail-pallu', 'blossom-seasons'], description: 'Emerald green organza with gold floral embroidery and a regal embroidered pallu.' },
  // Ruffle sarees (Gen-Z modern)
  { id: 'rf001', title: 'Lilac Mirror Ruffle Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 4999, mrp: 6999, category: 'Sarees', fabric: 'Organza', color: 'Lilac', tags: ['Ruffle', 'Mirror Work', 'Pre-draped'], rating: 4.8, reviews: 0, image: 'ruffle-lilac-front', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'RF-001', gallery: ['ruffle-lilac-side', 'ruffle-lilac-back', 'ruffle-lilac-34', 'ruffle-lilac-pallu'], description: 'Powder lavender ruffle saree with a crystal border, diagonal ruffles and mirror motifs on the blouse.' },
  { id: 'rf002', title: 'Champagne Rose Ruffle Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 5499, mrp: 7499, category: 'Sarees', fabric: 'Satin', color: 'Champagne', tags: ['Ruffle', 'Sequin', 'Pre-draped'], rating: 4.8, reviews: 0, image: 'ruffle-champagne-front', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'RF-002', gallery: ['ruffle-champagne-side', 'ruffle-champagne-back', 'ruffle-champagne-34', 'ruffle-champagne-pallu'], description: 'Champagne gold ruffle saree with sequin work on the blouse, spiral rose appliqués and a beaded trim.' },
  { id: 'rf003', title: 'Ivory Pearl Ruffle Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 3999, mrp: 5499, category: 'Sarees', fabric: 'Georgette', color: 'Ivory', tags: ['Ruffle', 'Minimal', 'Pre-draped'], rating: 4.8, reviews: 0, image: 'ruffle-ivory-front', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'RF-003', gallery: ['ruffle-ivory-side', 'ruffle-ivory-back', 'ruffle-ivory-34', 'ruffle-ivory-pallu'], description: 'Ivory georgette ruffle saree with a single pleated ruffle and a clean hem. Minimal and graceful.' },
  { id: 'rf004', title: 'Dusty Sky Ruffle Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 3999, mrp: 5499, category: 'Sarees', fabric: 'Georgette', color: 'Sky Blue', tags: ['Ruffle', 'Minimal', 'Pre-draped'], rating: 4.8, reviews: 0, image: 'ruffle-blue-front', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'RF-004', gallery: ['ruffle-blue-side', 'ruffle-blue-back', 'ruffle-blue-34', 'ruffle-blue-pallu'], description: 'Dusty sky blue ruffle saree with ivory rolled-edge piping and a V-neck blouse.' },
  // Gen-Z Y2K Street (original designs; colours and details from the streetwear references)
  { id: 'gz001', title: 'Oxblood Patent Corset & Studded Cargo', boutique: 'Aura Studios', boutiqueId: 'aura', price: 3299, mrp: 4499, category: 'Co-ords', fabric: 'Patent PU & Denim', color: 'Oxblood', tags: ['Y2K Street', 'Corset', 'Cargo', 'Studded'], rating: 4.8, reviews: 0, image: 'drop-095-front', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, series: 'DM-GZ-01', gallery: ['drop-095-back', 'drop-095-views', 'drop-095-detail1', 'drop-095-detail2'], description: 'Glossy oxblood patent bustier with a lace-up front, silver eyelets and a rhinestone winged heart, over washed grey baggy cargo jeans with studded front pockets.' },
  { id: 'gz002', title: 'Sun Halter, Bandana Wrap & Flare Cargo', boutique: 'Aura Studios', boutiqueId: 'aura', price: 3699, mrp: 4999, category: 'Co-ords', fabric: 'Rib Jersey, Mesh & Canvas', color: 'Sage', tags: ['Y2K Street', 'Halter', 'Bandana', 'Festival'], rating: 4.8, reviews: 0, image: 'drop-003-front', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, series: 'DM-GZ-02', gallery: ['drop-003-back', 'drop-003-views', 'drop-003-detail1', 'drop-003-detail2'], description: 'Sage keyhole halter with a sunset print and chocolate piping over a sheer oat mesh top with lettuce-edge cuffs, a paisley bandana wrap, glitter belt and chocolate flare cargos with bandana inserts.' },
  { id: 'gz003', title: 'Rust Square-neck Sports Set', boutique: 'Aura Studios', boutiqueId: 'aura', price: 2199, mrp: 2899, category: 'Pant Sets', fabric: 'Recycled Nylon', color: 'Rust', tags: ['Y2K Street', 'Athleisure', 'Matching Set'], rating: 4.7, reviews: 0, image: 'gz-rust-front', sizes: ['XS', 'S', 'M', 'L', 'XL'], tryOnReady: true, series: 'DM-GZ-03', gallery: ['gz-rust-detail', 'gz-rust-techpack'], description: 'Rust square-neck longline sports bra and V-waist high-rise leggings with tonal binding and flatlock seams.' },
  { id: 'gz004', title: 'Oxblood Patent Bustier', boutique: 'Aura Studios', boutiqueId: 'aura', price: 1799, mrp: 2399, category: 'Crop Tops', fabric: 'Patent PU', color: 'Oxblood', tags: ['Y2K Street', 'Corset', 'Night Out'], rating: 4.7, reviews: 0, image: 'gz-bustier-front', sizes: ['XS', 'S', 'M', 'L'], tryOnReady: true, series: 'DM-GZ-04', gallery: ['gz-bustier-detail', 'gz-bustier-techpack'], description: 'Cropped oxblood patent bustier with sweetheart cups, a silver-eyelet lace-up front and a rhinestone winged heart.' },
  // Classic sarees
  { id: 'sr001', title: 'Emerald Zardozi Georgette Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 11999, mrp: 15999, category: 'Sarees', fabric: 'Georgette', color: 'Emerald', tags: ['Zardozi', 'Mirror Work', 'Party Wear'], rating: 4.8, reviews: 0, image: 'emerald-zardozi-front', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'SR-001', gallery: ['emerald-zardozi-side', 'emerald-zardozi-back', 'emerald-zardozi-34', 'emerald-zardozi-pallu'], description: 'Rich emerald georgette with antique gold motifs, mirror accents and an embroidered border.' },
  { id: 'sr002', title: 'Black Silver Sequin Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 12499, mrp: 16999, category: 'Sarees', fabric: 'Georgette', color: 'Black', tags: ['Sequin', 'Crystal Border', 'Party Wear'], rating: 4.8, reviews: 0, image: 'black-sequin-front', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'SR-002', gallery: ['black-sequin-side', 'black-sequin-back', 'black-sequin-34', 'black-sequin-pallu'], description: 'Midnight black georgette with silver sequin work, a crystal border and a shimmer pallu.' },
  { id: 'sr003', title: 'Rose Gold Crystal Tissue Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 10999, mrp: 14999, category: 'Sarees', fabric: 'Tissue', color: 'Rose Gold', tags: ['Crystal Work', 'Scalloped Border', 'Party Wear'], rating: 4.8, reviews: 0, image: 'rosegold-crystal-front', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'SR-003', gallery: ['rosegold-crystal-side', 'rosegold-crystal-back', 'rosegold-crystal-34', 'rosegold-crystal-pallu'], description: 'Rose gold tissue saree with champagne crystal vines, a scalloped border and metallic shimmer.' },
  { id: 'sr004', title: 'Royal Purple Zari Silk Saree', boutique: 'Aura Studios', boutiqueId: 'aura', price: 9999, mrp: 13999, category: 'Sarees', fabric: 'Silk', color: 'Purple', tags: ['Zari', 'Silk', 'Traditional'], rating: 4.8, reviews: 0, image: 'purple-silk-front', sizes: ['Free', 'Custom'], tryOnReady: true, series: 'SR-004', gallery: ['purple-silk-side', 'purple-silk-back', 'purple-silk-34', 'purple-silk-pallu'], description: 'Royal purple silk saree with gold zari buttas, a floral border and a jaal pallu.' },
  // Gen-Z dress drop: Y2K, sequin minis, festival, activewear, dark academia, grunge and sarees
  ...GENZ_DROP,
] as Omit<Product, 'variants' | 'customizable' | 'collection'>[]) as Product[];

const VARIANTS: Record<string, Variant[]> = {
  p1: [v('p1-peach', 'Peach • Zari', '#F2B8A0'), v('p1-mint', 'Mint • Zari', '#A9D8C2'), v('p1-lilac', 'Lilac • Silver', '#C9B6E4', 0, 'Silver zari border')],
  p2: [v('p2-emerald', 'Emerald • Zardozi', '#0B5D3F'), v('p2-wine', 'Wine • Zardozi', '#6E1E2E', 0), v('p2-navy', 'Navy • Gold Mirror', '#1F2F5C', 1200, 'Mirror work added'), v('p2-ivory', 'Ivory • Pearl', '#F3EEE2', 1800, 'Pearl & sequin jaal')],
  p3: [v('p3-ivory', 'Ivory • Gota', '#F3EEE2'), v('p3-blush', 'Blush • Gota', '#F4C6C9')],
  p5: [v('p5-rose', 'Dusty Rose', '#C98C8F'), v('p5-crimson', 'Crimson', '#9E1B32'), v('p5-teal', 'Peacock Teal', '#0F5E6B', 500, 'Peacock motif border'), v('p5-gold', 'Antique Gold', '#B08A3E', 900, 'Full zari jaal')],
  p8: [v('p8-sage', 'Sage • Mirror', '#9DB39A'), v('p8-rani', 'Rani • Mirror', '#C2185B'), v('p8-mustard', 'Mustard • Mirror', '#D4A017')],
  p10: [v('p10-rose', 'Dusty Rose • Antique Zari', '#C98C8F'), v('p10-red', 'Bridal Red • Antique Zari', '#9E1B32'), v('p10-green', 'Emerald • Gold Zari', '#0B5D3F'), v('p10-peach', 'Peach • Pearl', '#F2B8A0', 1500, 'Pearl buttis'), v('p10-wine', 'Wine • Zardozi', '#6E1E2E', 2200, 'Heavy zardozi')],
};
/** Gen-Z look = modern mix (+ a few fusion pieces); Classic look = the regular traditional collection. */
const SWATCH: Record<string, string> = { gz001: '#7A1B27', gz002: '#A9C7A1', gz003: '#B5582F', gz004: '#7A1B27', aur001: '#7A1430', aur002: '#E8A0B4', aur003: '#1F2B57', aur004: '#9DB48C', aur005: '#A98BC9', aur006: '#141414', aur007: '#EFE6D2', aur008: '#2E8FA3', aur009: '#F2A98A', aur010: '#0F5A47', ...GENZ_DROP_SWATCH };
const GENZ_ONLY = new Set(['p11', 'p12', 'p13', 'p14', 'p15', 'p16', 'p17', 'p18', 'p19', 'p20', 'p21', 'p22', 'rf001', 'rf002', 'rf003', 'rf004', 'gz001', 'gz002', 'gz003', 'gz004', ...GENZ_DROP.map((p) => p.id)]);
const BOTH = new Set(['p1', 'p3', 'p4', 'p6', 'p8', 'aur002', 'aur005', 'aur008', 'aur009']);
PRODUCTS.forEach((p) => {
  p.variants = VARIANTS[p.id] ?? [v(p.id + '-base', p.color, SWATCH[p.id] ?? '#C98C8F')];
  // real product photography (data/photos.ts); a boutique's own photo in data/images.ts still wins
  const photo = PRODUCT_PHOTOS[p.id];
  if (photo && !IMAGES[p.image]) {
    p.image = unsplash(photo);
    p.variants.forEach((x) => { if (!IMAGES[x.image]) x.image = p.image; });
  }
  // a variant without its own photo shows the product photo
  p.variants.forEach((x) => { if (!IMAGES[x.image] && !/^https?:/.test(x.image)) x.image = p.image; });
  p.customizable = ['Lehenga', 'Blouses', 'Gowns', 'Anarkali', 'Sarees', 'Co-ords', 'Pant Sets', 'Crop Tops', 'Bodycon', 'Jumpsuits', 'Dresses', 'Kurtis', 'Salwar'].includes(p.category);
  p.collection = GENZ_ONLY.has(p.id) ? 'genz' : BOTH.has(p.id) ? 'both' : 'classic';
});

/** Is this product part of the collection shown in the current look? */
export const inMode = (p: Product, genz: boolean) => {
  const c = p.collection ?? 'both';
  return c === 'both' || c === (genz ? 'genz' : 'classic');
};

/** Shop filter chips for each look. */
export const SHOP_CATS: Record<'genz' | 'classic', string[]> = {
  genz: ['All', 'Co-ords', 'Festival Sets', 'Activewear', 'Dark Academia', 'Grunge Layers', 'Pant Sets', 'Crop Tops', 'Bodycon', 'Jumpsuits', 'Dresses', 'Gowns', 'Lehenga', 'Sarees', 'Kurtis'],
  classic: ['All', 'Sarees', 'Lehenga', 'Kurtis', 'Anarkali', 'Salwar', 'Gowns', 'Blouses'],
};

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

// newest collection first (stable: everything else keeps its order)
PRODUCTS.sort((a, b) => Number(b.tags.includes('Blossom Collection')) - Number(a.tags.includes('Blossom Collection')));
