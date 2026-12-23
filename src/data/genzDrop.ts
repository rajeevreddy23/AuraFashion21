import type { Category, Product } from './mock';

/**
 * The Gen-Z dress drop: outfits from the DressMate garment design dataset.
 * Names, colours and fabrics follow each design's photos and tech pack. Photos are
 * assets/images/genz-drop/drop-<set>-<view>.webp, registered in images.drop.ts.
 *
 * PRICES ARE PLACEHOLDERS: the dataset has none, so every style of one type has the same price.
 * Set the real ones in TYPES (or per dress with `price`) before these go on sale.
 * `rating: 0` means "not rated yet": the app shows "New" instead of stars.
 */
type DropType = 'sequin' | 'active' | 'festival' | 'grunge' | 'academia' | 'y2k' | 'saree' | 'fusion';

const TYPES: Record<DropType, { category: Category; price: number; fabric: string; tags: string[] }> = {
  sequin: { category: 'Bodycon', price: 3499, fabric: 'Sequin & Satin', tags: ['Sequin', 'Corset', 'Party Wear'] },
  active: { category: 'Activewear', price: 2999, fabric: 'Nylon & Elastane', tags: ['Athleisure', '4-piece Set', 'Matching Set'] },
  festival: { category: 'Festival Sets', price: 3699, fabric: 'Cotton, Mesh & Twill', tags: ['Festival', 'Bandana', 'Cargo'] },
  grunge: { category: 'Grunge Layers', price: 4499, fabric: 'Leather-look, Flannel & Denim', tags: ['Grunge', 'Layered', 'Unisex'] },
  academia: { category: 'Dark Academia', price: 4999, fabric: 'Wool Tweed & Knit', tags: ['Dark Academia', 'Tailored', 'Tartan'] },
  y2k: { category: 'Co-ords', price: 2999, fabric: 'Jersey & Denim', tags: ['Y2K Street', 'Two-piece'] },
  saree: { category: 'Sarees', price: 4999, fabric: 'Organza', tags: ['Embroidered', 'Festive'] },
  fusion: { category: 'Co-ords', price: 4999, fabric: 'Embroidered Set', tags: ['Indo-western', 'Festive'] },
};

/** set number, title, colour, swatch, description, and anything that differs from the type */
type Row = [set: number, title: string, color: string, swatch: string, description: string, more?: Partial<Pick<Product, 'category' | 'fabric' | 'price' | 'tags'>>];

const SEQUIN: Row[] = [
  [1, 'Rose-Copper & Turquoise Corset Mini', 'Rose Gold', '#B97A63', 'Rose-copper sequin corset mini with turquoise satin binding, double straps, a keyhole front and side cut-outs.'],
  [12, 'Charcoal & Emerald Halter Mini', 'Charcoal', '#3B3B40', 'High-neck halter mini in charcoal sequins with emerald satin panels and a curved chest cut-out.'],
  [24, 'Midnight Plum Cross-Halter Mini', 'Plum', '#43213F', 'Aubergine sequin mini with an ice-aqua satin cross-over halter, centre cut-out and contrast hip panels.'],
  [32, 'Ruby & Lavender Halter Mini', 'Red', '#8E1B2E', 'Ruby sequin halter mini framed in iced-lavender satin, with a curved chest cut-out and contrast skirt panels.'],
  [33, 'Sapphire & Bronze Corset Mini', 'Blue', '#1D3FA5', 'Cobalt sequin corset mini with antique-bronze satin straps, a keyhole front and a curved side slit.'],
  [34, 'Magenta Off-Shoulder Cut-out Mini', 'Magenta', '#A81E7B', 'Magenta sequin mini with champagne-gold satin off-shoulder sleeves, cut-outs and a hem slit.'],
  [44, 'Scarlet Strapless Corset Mini', 'Red', '#C5281C', 'Strapless scarlet sequin corset mini with chocolate satin binding and bust cut-outs.'],
  [59, 'Ivory & Burgundy Double-Strap Mini', 'Ivory', '#EDE4D3', 'Ivory sequin corset mini with fine double straps, burgundy satin boning lines and a centre panel.'],
  [60, 'Iced Silver & Merlot Cold-Shoulder Mini', 'Silver', '#BFC2C7', 'Silver sequin corset mini with merlot satin cold-shoulder sleeves and contrast seams.'],
  [62, 'Iced Silver & Navy Draped Mini', 'Silver', '#BFC2C7', 'Off-shoulder silver sequin mini with midnight-navy satin trim and a draped wrap skirt.'],
  [67, 'Gunmetal & Fuchsia Strappy Mini', 'Gunmetal', '#55565C', 'Strappy halter mini in gunmetal sequins with fuchsia satin binding and side cut-outs.'],
  [74, 'Champagne & Forest One-Shoulder Dress', 'Champagne', '#E3D3B8', 'One-shoulder A-line party dress in champagne sequins with a draped emerald satin shoulder and godet skirt.', { category: 'Dresses', tags: ['Sequin', 'A-line', 'Party Wear'] }],
  [76, 'Peacock Teal One-Sleeve Mini', 'Teal', '#0F5E6B', 'One long sleeve and one bare shoulder: teal sequin corset mini with rose-gold satin trim.'],
  [83, 'Lavender & Plum Tulip-Wrap Mini', 'Lavender', '#A99BD6', 'Lavender sequin corset mini with plum satin straps and a tulip-wrap skirt.'],
  [104, 'Sunset Coral & Black Strapless Mini', 'Coral', '#E8633A', 'Strapless coral-amber sequin corset mini with sharp black satin binding.'],
  [107, 'Champagne & Sapphire Notch-Neck Mini', 'Champagne', '#D9BE8E', 'Champagne-gold sequin corset mini with a notched square neck, cobalt satin straps and side cut-outs.'],
];

const active = (set: number, title: string, color: string, swatch: string, seams: string, knit: string): Row =>
  [set, `${title} 4-piece Active Set`, color, swatch, `Zip jacket, sports bra, high-waist leggings and biker shorts in ${title.toLowerCase()} ${knit}, with ${seams}.`];
const RIB = 'micro-rib stretch knit';
const RIB2 = '2x2 rib stretch knit';
const LOCK = 'interlock stretch knit';
const ACTIVE: Row[] = [
  active(2, 'Forest Olive', 'Olive', '#3D4E3B', 'tangerine contrast seams', RIB),
  active(19, 'Midnight Navy', 'Navy', '#192338', 'lavender contrast seams', LOCK),
  active(22, 'Steel Blue', 'Blue', '#7C98B3', 'white contrast seams', RIB),
  active(26, 'Pine Green', 'Green', '#1F352E', 'acid-mint contrast seams', RIB),
  active(41, 'Coral Papaya', 'Coral', '#E05A52', 'tonal seams', LOCK),
  active(47, 'Silver Mist', 'Silver', '#C4C9CE', 'berry contrast seams', RIB2),
  active(48, 'Indigo', 'Navy', '#343E59', 'coral contrast seams', RIB),
  active(52, 'Sand Ivory', 'Ivory', '#E6DAC6', 'cobalt contrast seams', RIB),
  active(53, 'Burnt Sienna', 'Rust', '#B55B38', 'charcoal details', LOCK),
  active(57, 'Crimson Garnet', 'Maroon', '#6E1B2B', 'silver contrast seams', LOCK),
  active(66, 'Frosted Mint', 'Mint', '#B5D6C8', 'cobalt contrast seams', LOCK),
  active(78, 'Espresso', 'Brown', '#2B211E', 'pistachio-lime contrast seams', RIB2),
  active(80, 'Smoky Violet', 'Purple', '#6D627A', 'cream contrast seams', RIB2),
  active(84, 'Stone', 'Beige', '#C4BCB0', 'blue contrast seams', LOCK),
  active(85, 'Electric Turquoise', 'Turquoise', '#2B9EB3', 'white contrast seams', LOCK),
  active(93, 'Apricot', 'Peach', '#E89B78', 'midnight-navy contrast seams', RIB2),
  active(101, 'Honey Mustard', 'Mustard', '#C78D3B', 'ivory contrast seams', RIB2),
];

const DENIM = { fabric: 'Cotton, Mesh & Denim' };
const FESTIVAL: Row[] = [
  [7, 'Cactus Tank & Pink Bandana Flares Set', 'White', '#F2EFEA', 'White cactus-print tank over a sheer mesh layer, a pink bandana skirt, glitter belt and maroon cargo flares.'],
  [8, 'Cyan Sun Tee & Parachute Cargo Set', 'Cyan', '#1FA6C4', 'Cyan sun-graphic crop tee with purple mesh sleeves, a patchwork bandana overlay and black parachute cargos.'],
  [13, 'Lilac Botanical Tee & Denim Cargo Set', 'Lilac', '#C9B6E4', 'Lilac pop-art botanical crop tee with mesh sleeves, a tied bandana and wide denim cargos trimmed in lime.', DENIM],
  [17, 'Voltage Raglan & Denim Cargo Set', 'Yellow', '#F2C12E', 'Yellow and navy "VOLTAGE" raglan crop tee with pink mesh sleeves, a fringed bandana and denim cargos.', DENIM],
  [27, 'Plum Butterfly Lace-up Fringe Set', 'Plum', '#5E2A45', 'Plum lace-up butterfly crop tee with mesh sleeves, a blue fringed bandana and wide plum cargos.'],
  [28, 'Orange Poppy Top & Teal Cargo Set', 'Orange', '#E8744A', 'Asymmetric orange poppy-print top with mesh sleeves, a teal bandana wrap and deep-teal cargos.'],
  [30, 'Euphoria Lace-up & Green Flare Set', 'Yellow', '#F1E08A', 'Pale-yellow "EUPHORIA" lace-up tank over a mesh layer, with a bandana wrap and bottle-green flare cargos.'],
  [36, 'Rhythm Tee & Navy Cargo Set', 'Mustard', '#EBA92B', 'Mustard "RHYTHM" crop tee with mesh sleeves, a tiered bandana skirt, glitter belt and navy cargos.'],
  [49, 'Butterfly Half-zip & Purple Flare Set', 'Mint', '#BFE0D0', 'Mint and purple butterfly-lily half-zip with orange sleeves, a pointed bandana wrap and purple flare cargos.'],
  [63, 'Celestial Boho Top & Plum Flare Set', 'Sage', '#8FA37F', 'Sage celestial top with billowing sheer sleeves, a tied bandana and plum carpenter flares.', DENIM],
  [65, 'Sun-eye Polo & Denim Flare Set', 'Mint', '#A9D8B8', 'Mint sun-eye polo with a red collar and mesh sleeves, a red and navy bandana and patch-pocket denim flares.', DENIM],
  [69, 'Celestial Compass Henley Cargo Set', 'White', '#EEEDEB', 'White compass-print henley with mesh sleeves, a bandana wrap and burgundy cargos.'],
  [82, 'Neon Mesh & Turquoise Bandana Set', 'Black', '#23242B', 'Black sun-graphic crop tee with neon-lime mesh sleeves, a turquoise bandana wrap and black cargos.'],
  [88, 'Mirage Raglan & Parachute Cargo Set', 'Lilac', '#C3B1DE', 'Lilac "MIRAGE" raglan crop tee with mesh sleeves, a lime bandana and charcoal parachute cargos.'],
  [91, 'Sun, Moon & Rose Baby Tee Set', 'Black', '#1E1E22', 'Black sun-moon-rose baby tee with purple mesh sleeves, an orange and turquoise bandana and black parachute cargos.'],
  [98, 'Stardust Zip Top & Maroon Cargo Set', 'Blue', '#7C97D6', 'Blue "STARDUST" zip crop top with mesh sleeves, a ruffled bandana skirt and maroon cargos.'],
];

const grunge = (set: number, title: string, color: string, swatch: string, jacket: string, flannel: string, tee: string, jeans = 'distressed jeans'): Row =>
  [set, title, color, swatch, `A ${jacket}, ${flannel} flannel shirt, ${tee} tee and ${jeans}. Relaxed, boxy unisex fit.`];
const BLACK = '#23211F';
const BROWN = '#3A2F2A';
const GRUNGE: Row[] = [
  grunge(6, 'Sound-wave Tee & Blue Flannel Layers', 'Black', BLACK, 'black leather-look trucker jacket', 'blue and rust', 'sound-wave graphic', 'distressed patchwork jeans'),
  grunge(20, 'Crescent Moon Field Jacket Layers', 'Black', BLACK, 'black leather-look field jacket', 'tan', 'crescent-moon', 'distressed jeans with rust patches'),
  grunge(21, 'Web Graphic Moto Layers', 'Brown', BROWN, 'dark brown leather-look moto jacket', 'red and blue plaid', 'web-graphic'),
  grunge(23, 'Green Plaid & Patchwork Moto Layers', 'Brown', BROWN, 'dark brown leather-look moto jacket', 'green, cream and rose', 'graphic', 'distressed jeans with green patches'),
  grunge(31, 'Compass Tee Bomber Layers', 'Black', BLACK, 'black leather-look bomber', 'rust and navy', 'compass-print', 'distressed jeans with red and blue patches'),
  grunge(40, 'Ribcage Tee & Grey Tartan Moto Layers', 'Black', BLACK, 'black leather-look moto jacket', 'grey-green tartan', 'ribcage-style graphic'),
  grunge(45, 'Vinyl Record Western Trucker Layers', 'Black', BLACK, 'dark leather-look western trucker', 'teal and cream', 'vinyl-record'),
  grunge(46, 'Emblem Tee & Cream Flannel Bomber Layers', 'Black', BLACK, 'black leather-look bomber', 'cream and navy', 'emblem-print'),
  grunge(50, 'Star Graphic Aviator Layers', 'Black', BLACK, 'leather-look aviator bomber', 'orange and green', 'star-graphic'),
  grunge(56, 'Hourglass Tee & Plum Flannel Moto Layers', 'Olive', '#3C382C', 'dark olive-brown leather-look moto jacket', 'plum and cream', 'hourglass-print'),
  grunge(58, 'Geometric Tee Racing Jacket Layers', 'Black', BLACK, 'black leather-look racing jacket', 'teal and rust', 'geometric-print'),
  grunge(61, 'Plum Plaid Utility Jacket Layers', 'Black', BLACK, 'cropped black leather-look utility jacket', 'plum and olive', 'graphic', 'distressed patchwork jeans'),
  grunge(72, 'DNA Helix Café-racer Layers', 'Black', BLACK, 'black leather-look café-racer', 'grey and blue', 'DNA-helix'),
  grunge(87, 'Sunburst Quilted Bomber Layers', 'Black', BLACK, 'leather-look bomber with quilted shoulders', 'orange and teal', 'sunburst-print'),
  grunge(97, 'Belted Moto & Red Tartan Layers', 'Brown', BROWN, 'belted dark brown leather-look moto jacket', 'red tartan', 'graphic'),
  grunge(103, 'Heartbeat Tee Café-racer Layers', 'Brown', BROWN, 'dark brown leather-look café-racer', 'red and cream', 'heartbeat-print', 'distressed jeans with red patches'),
  grunge(105, 'Oxblood Moto & Lilac Flannel Layers', 'Oxblood', '#3B2226', 'dark oxblood-brown leather-look moto jacket', 'lilac-grey', 'crescent-moon', 'distressed jeans with purple patches'),
];

const TWEED = '#5A4232';
const WINE = '#5B1F2A';
const ACADEMIA: Row[] = [
  [11, 'Herringbone Blazer & Box-pleat Tartan Set', 'Brown', TWEED, 'Brown two-button herringbone blazer, burgundy rib turtleneck and a box-pleated tartan skirt.'],
  [16, 'Cropped Houndstooth & Burgundy Pleats Set', 'Brown', TWEED, 'Cropped houndstooth blazer, brown turtleneck and a burgundy tartan skirt in fine accordion pleats.'],
  [35, 'Double-breasted Houndstooth & Green Tartan Set', 'Brown', TWEED, 'Double-breasted houndstooth blazer, burgundy cable-knit turtleneck and a green tartan pleated skirt.'],
  [42, 'Houndstooth Blazer & Long Tartan Set', 'Brown', TWEED, 'Brown houndstooth blazer, forest-green turtleneck and a long burgundy tartan pleated skirt.'],
  [43, 'Rope-shoulder Windowpane Set', 'Brown', TWEED, 'Single-button tweed blazer with roped shoulders, a forest-green rib turtleneck and a box-pleated tartan skirt.'],
  [51, 'Burgundy Tweed & Mini Kilt Set', 'Burgundy', WINE, 'Three-button burgundy tweed blazer, dark turtleneck and a pleated mini kilt.'],
  [70, 'Diamond Knit & Brown Tartan Set', 'Brown', TWEED, 'Brown tweed blazer over a burgundy diamond-knit turtleneck, with a brown tartan pleated skirt.'],
  [71, 'Burgundy Check Double-breasted Set', 'Burgundy', WINE, 'Burgundy check double-breasted blazer, charcoal turtleneck and a tan and red tartan pleated skirt.'],
  [73, 'Velvet-collar Tweed & Check Skirt Set', 'Brown', '#4A3329', 'Double-breasted striped-tweed blazer with a velvet collar, burgundy turtleneck and box-pleated check skirt.'],
  [75, 'Donegal Blazer & Fisherman Knit Set', 'Burgundy', WINE, 'Burgundy donegal blazer, oatmeal fisherman-rib turtleneck and a dark green and red tartan mini skirt.'],
  [77, 'Herringbone & Glen-tartan Kilt Set', 'Burgundy', WINE, 'Burgundy-brown herringbone double-breasted blazer, rust moss-stitch turtleneck and a glen-tartan kilt.'],
  [79, 'Houndstooth & Midi Tartan Set', 'Brown', TWEED, 'Double-breasted houndstooth blazer, espresso turtleneck and a burgundy tartan pleated midi.'],
  [90, 'Multi-check Blazer & Green Tartan Midi Set', 'Brown', TWEED, 'Multi-check double-breasted blazer, tobacco cable-knit turtleneck and a green tartan pleated midi.'],
  [96, 'Cropped Double-breasted & Olive Tartan Set', 'Brown', TWEED, 'Cropped brown double-breasted blazer, burgundy turtleneck and an olive and burgundy tartan pleated skirt.'],
  [99, 'Bouclé-check Blazer & Long Tartan Set', 'Burgundy', WINE, 'Burgundy and olive bouclé-check blazer, oatmeal turtleneck and a long burgundy tartan skirt.'],
  [100, 'Donegal Double-breasted & Long Tartan Set', 'Brown', TWEED, 'Brown donegal double-breasted blazer, forest-green turtleneck and a long burgundy tartan skirt.'],
  [108, 'Windowpane Blazer & Dark Tartan Set', 'Brown', TWEED, 'Brown windowpane two-button blazer, burgundy turtleneck and a black and burgundy tartan pleated skirt.'],
];

const Y2K: Row[] = [
  [4, 'Rust Sun Henley & Cargo Mini Skirt', 'Rust', '#B5532F', 'Cropped rust henley with sun embroidery and an olive pleated cargo mini skirt.'],
  [9, 'Raspberry Butterfly Top & Denim Capri', 'Pink', '#C42A63', 'Raspberry butterfly crop top with rolled dark-denim capris.', { fabric: 'Cotton-Spandex Jersey & Denim' }],
  [10, 'Varsity Raglan Tee & White Flares', 'Green', '#1F8A57', 'Green and white varsity raglan baby tee with white flared jeans.'],
  [18, 'Winged-heart Halter & Wrap Mini', 'Coral', '#F06A5B', 'Coral winged-heart halter top with a washed taupe wrap mini skirt.'],
  [25, 'Orange Lace Cami & Cargo Jeans', 'Orange', '#F07A1E', 'Orange slip cami edged in black lace, with black baggy cargo jeans.', { fabric: 'Satin, Lace & Denim' }],
  [29, 'Cherry Halter & White Cargo Bermudas', 'Red', '#C41E2E', 'Red cherry halter top with contrast stitching and white cargo bermudas.'],
  [37, 'Navy Lace-up & Gold Cargo Set', 'Navy', '#1F2B4D', 'Navy ribbed lace-up top with flared cuffs and gold metallic cargos.', { fabric: 'Rib Knit & Metallic Twill' }],
  [38, 'Pink Wrap Cardigan & Cargo Flares', 'Pink', '#EDB9BF', 'Off-shoulder pink wrap cardigan with a tie waist and olive cargo flares.', { fabric: 'Rib Knit & Twill' }],
  [39, 'One-shoulder Top & Denim Cargo Mini', 'Black', '#1E1E22', 'Ruched black one-shoulder top with a starburst motif and a grey denim cargo mini skirt.'],
  [54, 'Strapless Zip Denim Cargo Dress', 'Denim', '#3F5F8A', 'Strapless zip-front denim mini dress with cargo pockets and a matching belt.', { category: 'Dresses', fabric: 'Denim', tags: ['Y2K Street', 'Denim', 'Cargo'] }],
  [55, 'Waffle Polo & Chocolate Cargo Skort', 'Cream', '#EFE4CC', 'Cream waffle-knit half-zip polo with a chocolate cargo skort.', { fabric: 'Waffle Knit & Twill' }],
  [89, 'Plum Velour & Rose-copper Flares', 'Plum', '#3A2140', 'Cropped plum velour jacket with moon embroidery and rose-copper metallic flares.', { fabric: 'Velour & Metallic Twill' }],
  [92, 'Lilac Zip Top & Silver Parachute Cargos', 'Lilac', '#B79AD8', 'Sleeveless lilac high-neck top with an O-ring zip and silver parachute cargos.', { fabric: 'Jersey & Metallic Nylon' }],
  [94, 'Teal Mesh Top & Gunmetal Trousers', 'Teal', '#1F6E78', 'Asymmetric teal mesh top with a winged motif and flared cuffs, and gunmetal metallic trousers.', { fabric: 'Mesh & Metallic Twill' }],
  [102, 'Red Satin Corset & Embroidered Cargos', 'Red', '#8E1526', 'Red satin corset top with light-wash cargo jeans embroidered on the pocket.', { fabric: 'Satin & Denim' }],
];

const SAREE: Row[] = [
  [106, 'Coral Embroidered Saree', 'Coral', '#F0604A', 'Coral saree with a floral embroidered border and a matching blouse.', { fabric: 'Embroidered Drape' }],
  [64, 'Yellow Organza Saree', 'Yellow', '#E8D25A', 'Sheer yellow organza saree with an embroidered scalloped border and a matching blouse.'],
];
const FUSION: Row[] = [
  [81, 'Navy Cape & Dhoti-pants Set', 'Navy', '#252C4A', 'Navy embroidered crop top with a matching cape, dhoti pants and a blush dupatta.'],
];

/**
 * More dresses from the same dataset (sets 201+). Most of these photos are only 240px previews, so they look
 * soft when shown large. They have no price yet, so the shop shows "Price coming soon" and does not sell them;
 * add `price` to a row (or to its type) when the real one is known. To sharpen one, save the full-size photo over the same file name.
 */
type MoreType = DropType | 'dress' | 'gown' | 'tailored';
const MORE_TYPES: Record<MoreType, Omit<(typeof TYPES)[DropType], 'price'>> = {
  ...TYPES,
  dress: { category: 'Dresses', fabric: 'Woven Fabric', tags: ['Soft Girl', 'Romantic'] },
  gown: { category: 'Gowns', fabric: 'Satin Drape', tags: ['Indo-western', 'Festive', 'Drape'] },
  tailored: { category: 'Pant Sets', fabric: 'Tailored Suiting', tags: ['Tailored', 'Old Money'] },
};
const knit = (set: number, title: string, color: string, swatch: string, seams: string): Row =>
  [set, `${title} 4-piece Active Set`, color, swatch, `Zip jacket, sports bra, high-waist leggings and biker shorts in ${title.toLowerCase()} stretch knit, with ${seams}.`, { fabric: 'Stretch Knit' }];
const MORE: [MoreType, Row[]][] = [
  ['y2k', [
    [225, 'Racer Zip Vest & White Cargo Set', 'Blue', '#1F8FCB', 'Cropped blue and white zip vest with a varsity patch and white drawstring cargos.'],
    [203, 'Red Moto Vest & Flame Denim Mini', 'Red', '#8E1F2A', 'Cropped red leather-look moto vest with a charcoal denim mini skirt embroidered with flames.', { fabric: 'Leather-look & Denim' }],
    [212, 'Violet Cowl Halter & Light-wash Jeans', 'Purple', '#6E3A9E', 'Violet satin halter with a chain neck and pointed hem, with light-wash baggy jeans.', { fabric: 'Satin & Denim' }],
    [213, 'Moon & Star Off-shoulder & Denim Mini', 'Periwinkle', '#7E86BE', 'Periwinkle off-shoulder top with a rhinestone moon and star, a lace edge and a black wrap denim mini.'],
    [219, 'Turquoise Crochet Halter & Khaki Cargos', 'Turquoise', '#3FB3B5', 'Turquoise crochet halter with a tie front and khaki cargo trousers.', { fabric: 'Crochet & Twill' }],
    [223, 'Sage Lace-up Top & Bronze Cargo Mini', 'Sage', '#7C9484', 'Sage ribbed long-sleeve top with a lace-up keyhole and a belted bronze cargo mini skirt.', { fabric: 'Rib Knit & Metallic Twill' }],
    [224, 'Crown Zip Polo & White Cargo Mini', 'Lilac', '#A868C4', 'Lilac cropped zip polo with a rhinestone crown and white piping, with a white cargo mini skirt.'],
    [231, 'Chartreuse Star Hoodie & Black Cargos', 'Lime', '#C6CC35', 'Cropped chartreuse zip hoodie with a star patch and black cargos with contrast side piping.', { fabric: 'Fleece & Twill' }],
    [233, 'Cortland 48 Hoodie & Khaki Carpenter Set', 'Grey', '#55565B', 'Charcoal and maroon "CORTLAND 48" varsity hoodie with relaxed khaki carpenter trousers.', { fabric: 'Fleece & Canvas' }],
    [238, 'Pink Bell-sleeve Top & Chocolate Flares', 'Pink', '#EDAFB6', 'Off-shoulder pink top with lace-trimmed bell sleeves and a butterfly motif, with chocolate chain-detail flares.'],
  ]],
  ['sequin', [
    [201, 'Emerald & Silver Corset Skater Dress', 'Emerald', '#0F4F45', 'Strapless emerald sequin corset dress with silver satin binding, waist cut-outs and a godet skirt.', { category: 'Dresses', tags: ['Sequin', 'A-line', 'Party Wear'] }],
    [202, 'Emerald & Black Strappy Mini', 'Emerald', '#12463C', 'Emerald sequin mini with black satin double straps, a keyhole front and one side cut-out.'],
    [205, 'Ruby & Silver Keyhole Corset Mini', 'Red', '#A31C2B', 'Ruby sequin corset mini with silver satin straps, a keyhole front and contrast skirt panels.'],
    [206, 'Violet One-Sleeve Cut-out Mini', 'Purple', '#55256F', 'Violet sequin mini with one long sleeve, a side cut-out and a hem slit.'],
    [207, 'Cobalt & Black Halter Mini', 'Blue', '#1B3FA0', 'Cobalt sequin halter mini framed in black satin, with side cut-outs and a front slit.'],
    [215, 'Iridescent Tuxedo Corset Mini', 'Iridescent', '#E3DCE8', 'Iridescent sequin corset mini with a black satin tuxedo collar and a waist cut-out.'],
    [220, 'Gunmetal & Emerald Corset Mini', 'Gunmetal', '#6A6B6C', 'Gunmetal sequin corset mini with emerald satin straps, cut-outs and curved hip panels.'],
    [222, 'Champagne & Plum One-Shoulder Mini', 'Champagne', '#BE9577', 'One-shoulder champagne sequin mini with plum satin boning lines, a side cut-out and a hem slit.'],
    [226, 'Midnight Strapless Skater Dress', 'Navy', '#1C2547', 'Strapless navy sequin dress with satin cups, waist cut-outs and a flared skirt.', { category: 'Dresses', tags: ['Sequin', 'A-line', 'Party Wear'] }],
    [240, 'Plum & Lilac Choker Corset Mini', 'Plum', '#4D1F3D', 'Plum sequin corset mini with lilac satin binding, a matching choker and strappy side detail.'],
  ]],
  ['dress', [
    [204, 'Aqua Lace-trim Trench Dress', 'Aqua', '#A5D6DA', 'Double-breasted aqua trench dress with lace-trimmed lapels and hem, pearl-look buttons and a tie belt.'],
    [218, 'Rosebud Ruffle-strap Midi', 'Cream', '#F1E0D6', 'Cream rosebud-print midi with ruffled straps, pink ribbon bows and a lace hem.'],
    [221, 'Peach Satin Slip Midi', 'Peach', '#F2BC8C', 'Peach satin slip midi with a lace neckline, a lace-trimmed slit and small bows.', { fabric: 'Satin & Lace' }],
    [234, 'Bluebell Wrap Midi', 'Ivory', '#DEDACB', 'Ivory bluebell-print wrap midi with puff sleeves, a waist tie and a ruffled hem.'],
    [235, 'Blush One-shoulder Flutter Midi', 'Blush Pink', '#DDB3B5', 'Blush one-shoulder midi with a flutter sleeve, a draped tie waist and a lace-trimmed hem.', { fabric: 'Satin & Lace' }],
    [236, 'Mint Garden Tiered Dress', 'Mint', '#A3CDCB', 'Mint tiered dress with lace bands, ruffled sleeves and a hem of embroidered flowers.'],
    [239, 'Peach Bow Corset Mini', 'Peach', '#F3C5B2', 'Strapless peach corset mini with a lace edge, satin bows and a pleated full skirt.'],
  ]],
  ['active', [
    knit(208, 'Moss Green', 'Olive', '#8A9A3C', 'dark contrast seams'),
    knit(210, 'Cobalt Blue', 'Blue', '#2459A8', 'white contrast seams'),
    knit(217, 'Deep Plum', 'Plum', '#3F2540', 'pale contrast seams'),
    knit(241, 'Powder Blue', 'Blue', '#A5C8E8', 'navy contrast seams'),
  ]],
  ['tailored', [
    [214, 'Bow Blouse & Camel Culotte Set', 'Navy', '#22263A', 'Navy single-breasted blazer, ivory bow-neck blouse and camel wide-leg culottes.'],
    [228, 'Oatmeal Cardigan & Pleated Trouser Set', 'Beige', '#D9C9AE', 'Oatmeal button cardigan over an ivory shirt, with matching pleated trousers.', { fabric: 'Knit & Suiting' }],
    [229, 'Gold-button Blazer & Cream Culotte Set', 'Navy', '#1F2540', 'Double-breasted navy blazer with gold-tone buttons, a camel blouse and cream culottes.'],
    [232, 'Ivory One-button Trouser Suit', 'Ivory', '#EADFC9', 'Ivory one-button blazer with matching straight trousers and a soft camisole.'],
    [216, 'Camel Cardigan & Cream Midi Skirt Set', 'Camel', '#C09A78', 'Camel rib cardigan over an ivory shirt, with a pleated cream midi skirt.', { category: 'Co-ords', fabric: 'Knit & Cotton' }],
    [237, 'Garnet Waistcoat & Pleated Skirt Set', 'Burgundy', '#7E1C2A', 'Cropped garnet double-breasted waistcoat and a pleated midi skirt, both edged in contrast piping.', { category: 'Co-ords' }],
  ]],
  ['gown', [
    [209, 'Sapphire Draped Saree Gown', 'Royal Blue', '#22399A', 'Sapphire pre-draped saree gown with a cowl neck and an embellished border.'],
    [227, 'Aubergine Cape-sleeve Gown', 'Aubergine', '#432338', 'Aubergine high-neck gown with one cape sleeve, an embellished belt and a front slit.'],
    [230, 'Rose Ruffle Saree Gown', 'Rose Pink', '#DFA3A2', 'Rose pre-draped saree gown with sheer sleeves, an embroidered belt and a ruffled front.'],
  ]],
  ['fusion', [
    [211, 'Olive Cape-sleeve & Dhoti-pants Set', 'Olive', '#525430', 'Olive crop top with one cape sleeve, gold-tone embroidery and a sheer drape, with dhoti pants.'],
  ]],
];

const pad = (set: number) => String(set).padStart(3, '0');
const key = (set: number, view: string) => `drop-${pad(set)}-${view}`;
/** Dresses that came with only some of the photos. */
const PARTIAL: Record<number, string[]> = { 42: [], 96: ['detail1', 'detail2'], 106: ['detail1'], 64: [], 81: [],
  201: ['views', 'detail1', 'detail2'], 204: ['views', 'detail1', 'detail2'], 205: ['views', 'detail1', 'detail2'], 207: ['views', 'detail1', 'detail2'],
  208: ['detail1'], 209: ['back', 'views', 'detail1'], 210: ['detail1'], 217: ['views'], 222: ['views', 'detail1', 'detail2'], 226: ['views', 'detail1', 'detail2'],
  227: ['views', 'detail1', 'detail2'], 231: ['back'], 233: ['views'], 238: ['back', 'detail1'], 241: ['views'],
};
const galleryOf = (set: number) => (PARTIAL[set] ?? (set > 200 ? ['views', 'detail1'] : ['back', 'views', 'detail1', 'detail2'])).map((x) => key(set, x));

const ALL: [DropType, Row[]][] = [
  ['y2k', Y2K], ['sequin', SEQUIN], ['festival', FESTIVAL], ['active', ACTIVE], ['academia', ACADEMIA], ['grunge', GRUNGE], ['saree', SAREE], ['fusion', FUSION],
];
const build = (list: [MoreType, Row[]][]) => list.map(([type, rows]) =>
  rows.map(([set, title, color, , description, more]) => ({
    id: `gd${pad(set)}`,
    title,
    boutique: 'Aura Studios',
    boutiqueId: 'aura',
    ...MORE_TYPES[type],
    price: set > 200 ? undefined : TYPES[type as DropType].price,
    ...more,
    color,
    rating: 0,
    reviews: 0,
    image: key(set, 'front'),
    sizes: type === 'saree' ? ['Free Size'] : ['XS', 'S', 'M', 'L', 'XL'],
    tryOnReady: true,
    gallery: galleryOf(set),
    description,
  })));

/** One of each type in turn, so the first rows of the shop show the whole range. */
const mix = <T,>(lists: T[][]) => Array.from({ length: Math.max(...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => l.slice(i, i + 1))).flat();
/** The newer sets come last, because most of their photos are small. */
export const GENZ_DROP = [...mix(build(ALL)), ...mix(build(MORE))];
export const GENZ_DROP_SWATCH: Record<string, string> = Object.fromEntries([...ALL, ...MORE].flatMap(([, rows]) => rows.map((r) => [`gd${pad(r[0])}`, r[3]])));
