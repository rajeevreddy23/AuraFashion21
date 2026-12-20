/**
 * AI Fashion Studio catalog: the two worlds (Gen Z and Classic) with their own categories, templates, default
 * fabrics and recommendations, plus the visual-builder options and the fabric library.
 * Gen Z never recommends sarees, salwar suits, bridal or traditional blouses unless the user asks for fusion.
 */
export type World = 'genz' | 'classic';

export interface Aesthetic { id: string; name: string; blurb: string; subs: string[]; colours: string[]; fabrics: string[] }

export const GENZ_AESTHETICS: Aesthetic[] = [
  { id: 'y2k', name: 'Y2K Fashion', blurb: 'Shine, butterflies, low-rise and mesh', subs: ['Butterfly tops', 'Asymmetric crop tops', 'Low-rise skirts', 'Cut-out dresses', 'Metallic mini dresses', 'Layered mesh outfits'], colours: ['baby pink', 'silver', 'lilac', 'baby blue'], fabrics: ['Satin', 'Mesh', 'Sequined fabric'] },
  { id: 'korean', name: 'Korean Fashion', blurb: 'Soft layers, ribbons and clean co-ords', subs: ['Oversized layered shirts', 'Ribbon-detail dresses', 'Pleated mini skirts', 'Cropped jackets', 'Modern Korean co-ord sets'], colours: ['cream', 'powder blue', 'sage', 'charcoal'], fabrics: ['Cotton', 'Linen', 'Chiffon'] },
  { id: 'street', name: 'Streetwear', blurb: 'Oversized, utility and graphic', subs: ['Oversized graphic tops', 'Cargo skirts', 'Layered hoodies', 'Utility dresses', 'Deconstructed denim outfits'], colours: ['black', 'olive', 'grey marl', 'orange'], fabrics: ['Denim', 'Cotton', 'Mesh'] },
  { id: 'coquette', name: 'Coquette Aesthetic', blurb: 'Bows, lace and soft pastels', subs: ['Ribbon corset tops', 'Lace mini dresses', 'Layered skirts', 'Bow-detail blouses', 'Soft pastel outfits'], colours: ['blush pink', 'ivory', 'cherry red', 'baby blue'], fabrics: ['Lace', 'Satin', 'Organza'] },
  { id: 'oldmoney', name: 'Old Money Modern', blurb: 'Quiet luxury, tailored and timeless', subs: ['Cable-knit vests', 'Pleated midi skirts', 'Tailored shirt dresses', 'Cropped blazers', 'Polo knit dresses'], colours: ['camel', 'navy', 'cream', 'forest green'], fabrics: ['Linen', 'Silk', 'Cotton'] },
  { id: 'darkfem', name: 'Dark Feminine', blurb: 'Deep tones, corsetry and drama', subs: ['Corset midi dresses', 'Velvet slip dresses', 'Lace-up tops', 'Thigh-slit skirts', 'Sheer sleeve blouses'], colours: ['black', 'wine', 'deep plum', 'emerald'], fabrics: ['Velvet', 'Satin', 'Lace'] },
  { id: 'softgirl', name: 'Soft Girl Aesthetic', blurb: 'Pastels, knits and cute details', subs: ['Puff-sleeve tops', 'Cardigan sets', 'Tennis skirts', 'Heart-print dresses', 'Fluffy knit tops'], colours: ['lavender', 'peach', 'mint', 'baby pink'], fabrics: ['Cotton', 'Chiffon', 'Georgette'] },
  { id: 'grunge', name: 'Grunge Fashion', blurb: 'Plaid, distressed and layered', subs: ['Plaid mini skirts', 'Ripped mesh tops', 'Layered slip dresses', 'Oversized flannels', 'Chain-belt looks'], colours: ['black', 'oxblood', 'tartan red', 'charcoal'], fabrics: ['Denim', 'Mesh', 'Cotton'] },
  { id: 'cyber', name: 'Cyberpunk Fashion', blurb: 'Neon, techwear and metallics', subs: ['Holographic crop tops', 'Techwear cargo sets', 'Neon-trim bodysuits', 'Vinyl mini skirts', 'Strap-harness tops'], colours: ['neon green', 'electric blue', 'silver', 'black'], fabrics: ['Sequined fabric', 'Mesh', 'Satin'] },
  { id: 'indie', name: 'Indie Fashion', blurb: 'Thrifted, playful and colourful', subs: ['Patchwork dresses', 'Graphic baby tees', 'Corduroy minis', 'Crochet tops', 'Mismatched co-ords'], colours: ['mustard', 'teal', 'rust', 'lilac'], fabrics: ['Cotton', 'Denim', 'Linen'] },
  { id: 'minimal', name: 'Minimalist Contemporary', blurb: 'Clean lines and calm colours', subs: ['Column dresses', 'Boxy tees', 'Wide-leg co-ords', 'Bias-cut skirts', 'Sleeveless shell tops'], colours: ['white', 'stone', 'black', 'taupe'], fabrics: ['Linen', 'Cotton', 'Silk'] },
  { id: 'oversized', name: 'Oversized Fashion', blurb: 'Big shapes, slouchy comfort', subs: ['Oversized shirt dresses', 'Boyfriend blazers', 'Balloon-sleeve tops', 'Baggy cargo sets', 'Dropped-shoulder sweats'], colours: ['grey', 'beige', 'washed black', 'sky blue'], fabrics: ['Cotton', 'Denim', 'Linen'] },
  { id: 'pinterest', name: 'Pinterest Trending Outfits', blurb: 'Saveable, styled-up looks', subs: ['Milkmaid tops', 'Satin slip skirts', 'Sheer layered blouses', 'Ruched mini dresses', 'Scarf tops'], colours: ['butter yellow', 'chocolate', 'cream', 'cherry'], fabrics: ['Satin', 'Chiffon', 'Cotton'] },
  { id: 'festival', name: 'Festival Fashion', blurb: 'Fringe, crochet and colour', subs: ['Crochet co-ords', 'Fringe tops', 'Mirror-work crop tops', 'Tiered maxi skirts', 'Bandana tops'], colours: ['tangerine', 'turquoise', 'sunflower', 'hot pink'], fabrics: ['Cotton', 'Mesh', 'Linen'] },
  { id: 'party', name: 'Partywear', blurb: 'Night-out shine and cut-outs', subs: ['Sequin mini dresses', 'One-shoulder dresses', 'Corset party tops', 'Backless satin dresses', 'Draped bodycon dresses'], colours: ['black', 'silver', 'red', 'emerald'], fabrics: ['Sequined fabric', 'Satin', 'Velvet'] },
  { id: 'couture', name: 'Experimental Couture', blurb: 'Sculpted, unusual silhouettes', subs: ['Sculpted bubble dresses', 'Asymmetric draped gowns', 'Origami-pleat tops', 'Cage-skirt minis', 'Deconstructed corsets'], colours: ['chrome', 'pure white', 'cobalt', 'black'], fabrics: ['Organza', 'Satin', 'Mesh'] },
  { id: 'athleisure', name: 'Athleisure', blurb: 'Sporty sets that go out too', subs: ['Ribbed active sets', 'Tennis dresses', 'Zip-up crop jackets', 'Flared leggings sets', 'Sporty mini skirts'], colours: ['sage', 'navy', 'lilac', 'white'], fabrics: ['Cotton', 'Mesh', 'Linen'] },
  { id: 'hybrid', name: 'Custom Hybrid Fashion', blurb: 'Mix any looks into your own', subs: ['Two-aesthetic mixes', 'Street + couture', 'Korean + Y2K', 'Grunge + coquette', 'Your own rules'], colours: ['your pick'], fabrics: ['Satin', 'Denim', 'Mesh'] },
];

export const CLASSIC_CATEGORIES: Aesthetic[] = [
  { id: 'saree', name: 'Sarees & blouses', blurb: 'Drapes, borders and blouse designs', subs: ['Silk saree with contrast blouse', 'Organza saree', 'Pre-draped saree', 'Designer blouse back', 'Half saree'], colours: ['maroon', 'mustard', 'emerald', 'royal blue'], fabrics: ['Silk', 'Organza', 'Georgette'] },
  { id: 'lehenga', name: 'Lehengas', blurb: 'Flared skirts, cholis and dupattas', subs: ['Kalidar lehenga', 'Mirror-work lehenga', 'Pastel reception lehenga', 'Panelled lehenga', 'Lehenga with cape'], colours: ['ruby red', 'blush', 'ivory', 'teal'], fabrics: ['Silk', 'Velvet', 'Organza'] },
  { id: 'anarkali', name: 'Anarkalis', blurb: 'Floor-length flare', subs: ['Floor-length anarkali', 'Angrakha anarkali', 'Jacket anarkali', 'Tiered anarkali'], colours: ['wine', 'peach', 'bottle green', 'gold'], fabrics: ['Georgette', 'Chiffon', 'Silk'] },
  { id: 'kurti', name: 'Kurtis', blurb: 'Everyday and festive tunics', subs: ['A-line kurti', 'Straight kurti', 'Short kurti', 'High-low kurti'], colours: ['indigo', 'mustard', 'white', 'rose'], fabrics: ['Cotton', 'Linen', 'Georgette'] },
  { id: 'salwar', name: 'Salwar suits', blurb: 'Suits with dupatta', subs: ['Patiala suit', 'Straight suit with pants', 'Sharara set', 'Palazzo suit'], colours: ['peach', 'lime', 'magenta', 'sky blue'], fabrics: ['Cotton', 'Chiffon', 'Georgette'] },
  { id: 'traditional', name: 'Traditional dresses', blurb: 'Regional classics', subs: ['Pattu pavadai', 'Ghagra choli', 'Mekhela chador', 'Kasavu set'], colours: ['gold', 'red', 'cream', 'green'], fabrics: ['Silk', 'Cotton', 'Organza'] },
  { id: 'bridal', name: 'Bridal wear', blurb: 'Heirloom, heavy craft', subs: ['Bridal lehenga', 'Bridal saree', 'Reception gown', 'Mehendi outfit'], colours: ['bridal red', 'blush', 'gold', 'wine'], fabrics: ['Velvet', 'Silk', 'Organza'] },
  { id: 'indowestern', name: 'Indo-Western outfits', blurb: 'Drape meets tailoring', subs: ['Dhoti-pant set', 'Cape co-ord', 'Saree gown', 'Jacket lehenga'], colours: ['ivory', 'navy', 'sage', 'plum'], fabrics: ['Georgette', 'Silk', 'Satin'] },
  { id: 'fusion', name: 'Ethnic fusion', blurb: 'Modern with a craft touch', subs: ['Kurta dress', 'Embroidered co-ord', 'Block-print midi', 'Mirror-work jacket'], colours: ['rust', 'indigo', 'teal', 'cream'], fabrics: ['Cotton', 'Linen', 'Silk'] },
  { id: 'formal', name: 'Formal dresses', blurb: 'Office and events', subs: ['Sheath dress', 'Wrap dress', 'Pleated midi dress', 'Shirt dress'], colours: ['navy', 'black', 'burgundy', 'grey'], fabrics: ['Cotton', 'Silk', 'Linen'] },
  { id: 'gown', name: 'Elegant gowns', blurb: 'Evening and reception', subs: ['Ball gown', 'Mermaid gown', 'Off-shoulder gown', 'Cape gown'], colours: ['champagne', 'midnight blue', 'blush', 'emerald'], fabrics: ['Satin', 'Organza', 'Velvet'] },
  { id: 'skirts', name: 'Traditional skirts', blurb: 'Ghagras and lehenga skirts', subs: ['Ghagra skirt', 'Kalamkari skirt', 'Bandhani skirt', 'Tiered skirt'], colours: ['red', 'yellow', 'indigo', 'pink'], fabrics: ['Cotton', 'Silk', 'Georgette'] },
  { id: 'boutique', name: 'Boutique collections', blurb: 'Made-to-order signature pieces', subs: ['Festive collection', 'Wedding guest edit', 'Pastel summer', 'Handloom edit'], colours: ['pastel mint', 'ivory', 'coral', 'gold'], fabrics: ['Silk', 'Chiffon', 'Organza'] },
];

export const WORLD_INFO: Record<World, { name: string; tagline: string; defaultFabric: string; garments: string[]; prompts: string[] }> = {
  genz: {
    name: 'Gen Z Fashion Studio', tagline: 'Bold, trend-led, mix-and-match. Make something nobody else has.', defaultFabric: 'Satin',
    garments: ['Crop top', 'Top', 'Mini dress', 'Midi dress', 'Skirt', 'Co-ord set', 'Jacket', 'Shirt', 'Maxi dress', 'Custom outfit'],
    prompts: [
      'A black Gen Z party dress with an asymmetric neckline, one long sleeve, a fitted waist, a short layered skirt and silver chain details',
      'Korean-inspired Y2K outfit with a corset top, asymmetric skirt, silver chains and black mesh sleeves',
      'Lilac coquette mini dress with lace trims, bow straps and a sweetheart neckline',
      'Oversized streetwear co-ord in olive with cargo pockets and a cropped jacket',
    ],
  },
  classic: {
    name: 'Classic Fashion Studio', tagline: 'Elegant, timeless and beautifully finished.', defaultFabric: 'Silk',
    garments: ['Saree', 'Blouse', 'Lehenga', 'Anarkali', 'Kurti', 'Salwar suit', 'Gown', 'Midi dress', 'Maxi dress', 'Custom outfit'],
    prompts: [
      'A maroon silk lehenga with a gold zari border, a sweetheart choli and a sheer organza dupatta',
      'Ivory floor-length anarkali with pastel thread embroidery and full sleeves',
      'Emerald silk saree with a contrast gold border and a deep-back blouse with tassels',
      'Champagne off-shoulder evening gown with a sweep train',
    ],
  },
};

/* ------------------------------------------------------------------ visual builder options */
export interface Option { id: string; name: string }
const o = (names: string[]): Option[] => names.map((n) => ({ id: n.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: n }));

export const GARMENT_TYPES = o(['Top', 'Crop top', 'Blouse', 'Shirt', 'Skirt', 'Mini dress', 'Midi dress', 'Maxi dress', 'Gown', 'Co-ord set', 'Jacket', 'Saree', 'Lehenga', 'Anarkali', 'Kurti', 'Salwar suit', 'Custom outfit']);
export const NECKLINES = o(['V-neck', 'Square neck', 'Sweetheart', 'Halter', 'Off-shoulder', 'Asymmetric', 'High neck', 'Boat neck', 'Round neck', 'Custom neckline']);
export const SLEEVES = o(['Sleeveless', 'Full sleeve', 'Puff sleeve', 'Bell sleeve', 'One-shoulder', 'Off-shoulder', 'Mesh sleeve', 'Balloon sleeve', 'Cap sleeve', 'One long sleeve', 'Custom sleeve']);
export const SILHOUETTES = o(['Bodycon', 'A-line', 'Fit and flare', 'Oversized', 'Mermaid', 'Corset fit', 'Asymmetric', 'Layered', 'Pleated', 'Draped']);
export const LENGTHS = o(['Cropped', 'Micro mini', 'Mini', 'Above knee', 'Midi', 'Ankle', 'Floor length']);
export const DETAILS = o(['Zippers', 'Buttons', 'Ribbons', 'Bows', 'Lace', 'Frills', 'Pleats', 'Ruffles', 'Embroidery', 'Beads', 'Sequins', 'Piping', 'Pockets', 'Cut-outs', 'Chains', 'Decorative straps']);
export const PRINTS = o(['Solid', 'Gradient', 'Floral', 'Abstract', 'Geometric', 'Animal print', 'Stripes', 'Custom uploaded print', 'AI-generated print']);
export const BACKS = o(['Closed back', 'Backless', 'Low back', 'Lace-up back', 'Keyhole back', 'Zip back', 'Bow back', 'Cross straps']);

export const COLOURS: { name: string; hex: string }[] = [
  { name: 'black', hex: '#141414' }, { name: 'white', hex: '#F7F5F0' }, { name: 'ivory', hex: '#F1E9D8' }, { name: 'silver', hex: '#BFC3C9' },
  { name: 'baby pink', hex: '#F4C2CF' }, { name: 'blush pink', hex: '#E9B3BE' }, { name: 'hot pink', hex: '#E2378B' }, { name: 'cherry red', hex: '#B3122E' },
  { name: 'wine', hex: '#5E1426' }, { name: 'maroon', hex: '#7A1B27' }, { name: 'coral', hex: '#F0604A' }, { name: 'tangerine', hex: '#F28C28' },
  { name: 'mustard', hex: '#D4A021' }, { name: 'butter yellow', hex: '#F4E3A1' }, { name: 'gold', hex: '#C9A24B' }, { name: 'sage', hex: '#A9C7A1' },
  { name: 'olive', hex: '#5B6236' }, { name: 'emerald', hex: '#1F6B4A' }, { name: 'teal', hex: '#0F5E6B' }, { name: 'baby blue', hex: '#AFCBEA' },
  { name: 'cobalt', hex: '#1D3FA5' }, { name: 'navy', hex: '#1C2340' }, { name: 'lilac', hex: '#C3B1E1' }, { name: 'lavender', hex: '#A99BD6' },
  { name: 'deep plum', hex: '#43213F' }, { name: 'chocolate', hex: '#4A2C21' }, { name: 'camel', hex: '#B98A5A' }, { name: 'grey', hex: '#8E9095' },
];
export const hexOf = (name?: string) => COLOURS.find((c) => c.name === name?.toLowerCase())?.hex ?? (name && /^#[0-9a-f]{6}$/i.test(name) ? name : '#141414');

/* ------------------------------------------------------------------ fabric library */
export interface Fabric { id: string; name: string; texture: string; look: string; colours: string[]; suits: string[]; metres?: string; drape: 'fluid' | 'soft' | 'crisp' | 'structured' }
export const FABRICS: Fabric[] = [
  { id: 'satin', name: 'Satin', texture: 'Smooth, glossy face', look: 'Liquid shine that catches light', colours: ['black', 'champagne', 'wine', 'emerald'], suits: ['Slip dresses', 'Party dresses', 'Blouses'], metres: '2.0–2.5 m for a mini dress (44" width)', drape: 'fluid' },
  { id: 'silk', name: 'Silk', texture: 'Fine, soft and lustrous', look: 'Rich sheen, deep colour', colours: ['maroon', 'mustard', 'royal blue', 'ivory'], suits: ['Sarees', 'Lehengas', 'Gowns'], metres: '5.5–6.3 m for a saree', drape: 'soft' },
  { id: 'cotton', name: 'Cotton', texture: 'Matte, breathable weave', look: 'Fresh and casual', colours: ['white', 'indigo', 'mustard', 'sage'], suits: ['Kurtis', 'Tops', 'Shirt dresses'], metres: '2.5 m for a kurti', drape: 'crisp' },
  { id: 'denim', name: 'Denim', texture: 'Twill weave, sturdy', look: 'Washed blue, visible stitching', colours: ['indigo', 'washed black', 'light blue'], suits: ['Jackets', 'Skirts', 'Utility dresses'], metres: '1.5–2 m for a skirt', drape: 'structured' },
  { id: 'velvet', name: 'Velvet', texture: 'Dense, soft pile', look: 'Deep, rich and warm', colours: ['wine', 'emerald', 'black', 'royal blue'], suits: ['Bridal', 'Corset dresses', 'Blouses'], drape: 'soft' },
  { id: 'chiffon', name: 'Chiffon', texture: 'Light, sheer and airy', look: 'Floaty, soft layers', colours: ['blush', 'peach', 'mint', 'lavender'], suits: ['Dupattas', 'Anarkalis', 'Layered skirts'], drape: 'fluid' },
  { id: 'organza', name: 'Organza', texture: 'Sheer and crisp', look: 'Holds volume, glassy sheen', colours: ['ivory', 'blush', 'gold', 'lilac'], suits: ['Sarees', 'Puff sleeves', 'Gowns'], drape: 'crisp' },
  { id: 'lace', name: 'Lace', texture: 'Open floral mesh', look: 'Romantic, see-through pattern', colours: ['ivory', 'black', 'blush'], suits: ['Coquette dresses', 'Trims', 'Bridal'], drape: 'soft' },
  { id: 'mesh', name: 'Mesh', texture: 'Fine open net', look: 'Sheer, sporty or edgy', colours: ['black', 'silver', 'neon green'], suits: ['Sleeves', 'Layered tops', 'Y2K outfits'], drape: 'soft' },
  { id: 'georgette', name: 'Georgette', texture: 'Grainy, light crepe', look: 'Flowing with a matte finish', colours: ['peach', 'wine', 'teal'], suits: ['Sarees', 'Anarkalis', 'Salwar suits'], drape: 'fluid' },
  { id: 'linen', name: 'Linen', texture: 'Slubby natural weave', look: 'Relaxed, softly creased', colours: ['stone', 'white', 'sage', 'camel'], suits: ['Co-ords', 'Shirts', 'Minimal dresses'], metres: '2.5 m for a midi dress', drape: 'crisp' },
  { id: 'sequin', name: 'Sequined fabric', texture: 'Sewn-on sequins', look: 'Full sparkle', colours: ['silver', 'gold', 'black', 'rose gold'], suits: ['Party minis', 'Sarees', 'Gowns'], drape: 'structured' },
];
export const fabricById = (id?: string) => FABRICS.find((f) => f.id === id || f.name.toLowerCase() === id?.toLowerCase());

/* ------------------------------------------------------------------ AI model choices (try-on) */
export const MODEL_CHOICES = {
  gender: ['female', 'male'],
  body: ['slim', 'average', 'curvy', 'plus-size', 'athletic', 'petite', 'tall'],
  skin: ['fair', 'light', 'medium', 'wheatish', 'tan', 'brown', 'deep'],
  hair: ['long straight', 'long wavy', 'curly', 'short bob', 'pixie', 'braided', 'high bun', 'short crop', 'shoulder-length'],
  pose: ['standing straight', 'walking', 'hand on hip', 'relaxed', 'editorial'],
  background: ['clean studio', 'city street', 'rooftop at golden hour', 'garden', 'runway', 'neon night', 'palace courtyard', 'beach'],
} as const;
export const SKIN_HEX: Record<string, string> = { fair: '#F3D9C6', light: '#E8C1A0', medium: '#C99A73', wheatish: '#C08A5D', tan: '#A66E45', brown: '#7D4B2A', deep: '#4E2D1A' };

export type ViewKey = 'front' | 'back' | 'left' | 'right' | 'three_quarter_front' | 'three_quarter_back' | 'closeup';
export const VIEW_LABEL: Record<ViewKey, string> = {
  front: 'Front', back: 'Back', left: 'Left side', right: 'Right side', three_quarter_front: '¾ front', three_quarter_back: '¾ back', closeup: 'Close-up',
};
export const ALL_VIEWS: ViewKey[] = ['front', 'back', 'left', 'right', 'three_quarter_front', 'three_quarter_back'];
