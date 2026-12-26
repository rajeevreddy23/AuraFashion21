/**
 * New-in photo drop: real Unsplash photos (Unsplash License: free for commercial use, no permission needed;
 * photographers credited in docs/THIRD_PARTY_NOTICES.md). Served from Unsplash's CDN like data/photos.ts.
 * PRICES ARE PLACEHOLDERS, one per type (see TYPE below). Ratings start at 0 ("New").
 */
import type { Category, Collection, Product } from './mock';
import { unsplash } from './photos';

type Kind = 'sharara' | 'kurta' | 'salwar' | 'anarkali' | 'lehenga' | 'saree' | 'men' | 'fusion' | 'gown' | 'dress' | 'street' | 'winter';
const TYPE: Record<Kind, { category: Category; fabric: string; collection: Collection; tags: string[]; price: number; mrp: number; boutiqueId: string; boutique: string }> = {
  sharara: { category: 'Sharara', fabric: 'Georgette', collection: 'classic', tags: ['Sharara', 'Festive', 'Dupatta'], price: 3999, mrp: 5499, boutiqueId: 'b3', boutique: 'Naina Luxe' },
  kurta: { category: 'Kurtis', fabric: 'Cotton', collection: 'both', tags: ['Kurta Set', 'Daily Wear'], price: 1799, mrp: 2499, boutiqueId: 'b6', boutique: 'Kavya Drapes' },
  salwar: { category: 'Salwar', fabric: 'Cotton Silk', collection: 'classic', tags: ['Salwar Suit', 'Dupatta'], price: 2299, mrp: 2999, boutiqueId: 'b6', boutique: 'Kavya Drapes' },
  anarkali: { category: 'Anarkali', fabric: 'Georgette', collection: 'classic', tags: ['Anarkali', 'Festive'], price: 3299, mrp: 4499, boutiqueId: 'b3', boutique: 'Naina Luxe' },
  lehenga: { category: 'Lehenga', fabric: 'Silk', collection: 'classic', tags: ['Lehenga', 'Wedding'], price: 7999, mrp: 10999, boutiqueId: 'b1', boutique: 'Shree Boutique Studio' },
  saree: { category: 'Sarees', fabric: 'Silk', collection: 'classic', tags: ['Saree', 'Handpicked'], price: 3999, mrp: 5299, boutiqueId: 'b2', boutique: 'Kashi Heritage Loom' },
  men: { category: 'Menswear', fabric: 'Silk Blend', collection: 'both', tags: ['Menswear', 'Wedding Guest'], price: 4499, mrp: 5999, boutiqueId: 'b5', boutique: 'Ananya Atelier' },
  fusion: { category: 'Indo-western', fabric: 'Crepe', collection: 'both', tags: ['Indo-western', 'Fusion'], price: 3499, mrp: 4699, boutiqueId: 'b4', boutique: 'Riya Couture' },
  gown: { category: 'Gowns', fabric: 'Satin', collection: 'both', tags: ['Evening', 'Party Wear'], price: 4299, mrp: 5799, boutiqueId: 'b3', boutique: 'Naina Luxe' },
  dress: { category: 'Dresses', fabric: 'Crepe', collection: 'genz', tags: ['Party Wear', 'Dress'], price: 2299, mrp: 2999, boutiqueId: 'b4', boutique: 'Riya Couture' },
  street: { category: 'Streetwear', fabric: 'Cotton & Denim', collection: 'genz', tags: ['Streetwear', 'Oversized'], price: 1999, mrp: 2799, boutiqueId: 'b4', boutique: 'Riya Couture' },
  winter: { category: 'Winter Wear', fabric: 'Wool Blend', collection: 'both', tags: ['Winter', 'Layering'], price: 4999, mrp: 6999, boutiqueId: 'b5', boutique: 'Ananya Atelier' },
};
const SIZES: Record<'w' | 'm', string[]> = { w: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], m: ['S', 'M', 'L', 'XL', 'XXL'] };
/** photo id, kind, title, w/m, photographer */
const ROWS: [string, Kind, string, 'w' | 'm', string][] = [
  ['1603124552871-7b1e01bca126', 'sharara', 'Hot Pink Embroidered Sharara Set', 'w', 'Dollar Gill'],
  ['1583391734039-1c611b6d9bd0', 'sharara', 'Mint Sharara Set with Long Dupatta', 'w', 'Dollar Gill'],
  ['1603124552328-a43fb49ee4ff', 'sharara', 'Pink Sharara Set, Floral Dupatta', 'w', 'Dollar Gill'],
  ['1583391733981-8b530b760347', 'sharara', 'Grey-Mint Sleeveless Sharara Suit', 'w', 'Dollar Gill'],
  ['1597983073512-90bd150e19f6', 'sharara', 'Green Sharara with Red Dupatta', 'w', 'Dollar Gill'],
  ['1756483527592-0b715e5bd08c', 'sharara', 'Teal & Gold Bridal Gharara', 'w', 'iKshana Productions'],
  ['1743015294522-591080d01bfb', 'sharara', 'Red Bridal Gharara', 'w', 'Ahsaan Ahmed'],
  ['1764928947261-f5687e0faa4a', 'kurta', 'Floral Kurta & Pant Set', 'w', 'IMANA'],
  ['1768033976371-0e4ef195dfa2', 'kurta', 'Pink Floral Kurta Set', 'w', 'IMANA'],
  ['1767785829347-cc13bd969514', 'kurta', 'Floral Print Kurta Set', 'w', 'IMANA'],
  ['1790601118775-41de130c5f95', 'kurta', 'Red Embroidered Kurti with Black Pants', 'w', 'Mr Catographer'],
  ['1773439878503-1e96ace29e1b', 'salwar', 'Purple Salwar Suit with Beige Shawl', 'w', 'Muneeb Malhotra'],
  ['1773439877245-79b5ac3244a8', 'salwar', 'Light Green Salwar Suit, White Dupatta', 'w', 'Muneeb Malhotra'],
  ['1768651925876-637f68cd64f6', 'kurta', 'Blue Floral Kurta & Pants', 'w', 'IMANA'],
  ['1667665970118-f55705003914', 'kurta', 'Ivory Festive Kurta Set', 'w', 'Sahil Shettigar'],
  ['1667665970124-2273c6ef3489', 'kurta', 'White Embroidered Diwali Kurta Set', 'w', 'Sahil Shettigar'],
  ['1756483488645-5973a1a92e33', 'lehenga', 'Maroon Bridal Lehenga', 'w', 'iKshana Productions'],
  ['1640745690917-41cacbf557c3', 'lehenga', 'Blue & Red Lehenga', 'w', 'PRATEEK JAISWAL'],
  ['1645856048928-ceba2c740855', 'lehenga', 'Red & Pink Lehenga', 'w', 'Mohammed Sultan Farooqui'],
  ['1676285789557-3bb4450bb67f', 'lehenga', 'Orange Festive Lehenga', 'w', 'manish_ jadhav_photography05'],
  ['1762708595603-3b06c63dce9c', 'lehenga', 'Red & Gold Bridal Lehenga', 'w', 'AL Kaium'],
  ['1641382158662-b6ef03d53f53', 'lehenga', 'Pastel Green Lehenga', 'w', 'Bulbul Ahmed'],
  ['1612273882937-44c5313400e5', 'saree', 'Yellow & Purple Saree', 'w', 'Sabesh Photography LTD'],
  ['1572470176170-98fa8abcb741', 'saree', 'Black & White Saree', 'w', 'Srinivas JD'],
  ['1796715244805-ce85fc17d58f', 'saree', 'Pink & Orange Saree', 'w', 'manish_ jadhav_photography05'],
  ['1761125135351-268e72e39158', 'saree', 'Black & Red Saree', 'w', 'Sunil Chandra Sharma'],
  ['1794684375505-8336da147b90', 'saree', 'Yellow & Red Saree', 'w', 'Navyatha Buchala'],
  ['1769275061721-bb6439d24ebc', 'saree', 'Patterned Silk Saree', 'w', 'Unsplash'],
  ['1610030469668-8e9f641aaf27', 'saree', 'Black & Grey Saree', 'w', 'Unsplash'],
  ['1551854716-8b811be39e7e', 'saree', 'Green, Gold & Red Silk Saree', 'w', 'Unsplash'],
  ['1610047614301-13c63f00c032', 'saree', 'Red & Gold Bridal Saree', 'w', 'Unsplash'],
  ['1619516388835-2b60acc4049e', 'saree', 'Red & White Saree', 'w', 'Unsplash'],
  ['1684868268327-7e5590bcfbd6', 'lehenga', 'Red & Gold Bridal Outfit', 'w', 'Unsplash'],
  ['1724856605022-106d6dd6e842', 'lehenga', 'Red & Gold Zari Bridal Lehenga', 'w', 'Unsplash'],
  ['1618901185975-d59f7091bcfe', 'anarkali', 'Red Long-Sleeve Anarkali', 'w', 'Unsplash'],
  ['1602210901882-071c6b9e239d', 'anarkali', 'White Long-Sleeve Anarkali', 'w', 'Unsplash'],
  ['1601571115502-83ca3095735b', 'anarkali', 'Ivory Anarkali Gown', 'w', 'Unsplash'],
  ['1609748340041-f5d61e061ebc', 'anarkali', 'Green & White Anarkali', 'w', 'Unsplash'],
  ['1744804298516-991bf12847c8', 'men', 'Groom Wedding Sherwani', 'm', 'iKshana Productions'],
  ['1785613590152-63d713bc94b4', 'men', 'Blue Sherwani', 'm', 'MOHAMMAD AL JANNAT RAKIN'],
  ['1781106699930-a692cfe30226', 'men', 'Red & Gold Groom Sherwani', 'm', 'MOHAMMAD AL JANNAT RAKIN'],
  ['1785651524267-211a77e7d0c1', 'men', 'Cream Sherwani', 'm', 'MOHAMMAD AL JANNAT RAKIN'],
  ['1729347917808-e3e35a462fec', 'men', 'White Kurta Set', 'm', 'Yogesh Shinde'],
  ['1727835523545-70ee992b5763', 'men', 'Green Kurta', 'm', 'Firangi Yarn'],
  ['1734418040900-e964f84e8abb', 'men', 'White Kurta Shalwar', 'm', 'Muhammad Numan'],
  ['1785612160009-7b32a5afe875', 'men', 'Patterned Nehru Jacket & Kurta', 'm', 'MOHAMMAD AL JANNAT RAKIN'],
  ['1770359993283-a2c2f386584e', 'men', 'Blue Kurta & Pants', 'm', 'Unsplash'],
  ['1783923134331-bbc138b3d706', 'fusion', 'Tailored Ethnic Jacket', 'm', 'Aron Thiwanka'],
  ['1783923134306-45ca9b7d747e', 'fusion', 'Patterned Bandhgala Jacket', 'm', 'Aron Thiwanka'],
  ['1771978603999-94656a3ecacf', 'fusion', 'White & Green Fusion Set', 'w', 'Fanueal Mengistu'],
  ['1763559046515-1b98e82bc6d4', 'fusion', 'Maroon Bell-Sleeve Print Dress', 'w', 'IMANA'],
  ['1789698476035-d75cab50c906', 'fusion', 'Cream Ruffle Gown', 'w', 'Version Lens'],
  ['1767428827759-39faebb8b03d', 'fusion', 'Ethnic Print Co-ord', 'w', 'IMANA'],
  ['1568252542512-9fe8fe9c87bb', 'gown', 'Maroon Evening Gown', 'w', 'Khaled Ghareeb'],
  ['1623580674393-edf6eb7090f8', 'gown', 'Black Sleeveless Evening Dress', 'w', 'Knight Duong'],
  ['1583039949165-96ee24b0d8de', 'dress', 'Red Party Dress', 'w', 'Happy Face Emoji'],
  ['1610209740880-6ecc4b20ea78', 'dress', 'Black & Gold Party Dress', 'w', 'Alexander Jawfox'],
  ['1682183948920-16d882bd786d', 'gown', 'Long Garden Gown', 'w', 'Elijah Garza'],
  ['1617258856138-402b60da4e2a', 'dress', 'Blue Floral Maxi Dress', 'w', 'SKG Photography'],
  ['1523398002811-999ca8dec234', 'street', 'Streetwear Jacket Look', 'm', 'MARK ADRIANE'],
  ['1508216310976-c518daae0cdc', 'street', 'Oversized Hoodie', 'w', 'Oladimeji Odunsi'],
  ['1787682912838-4d0edf47cfbe', 'street', 'Graphic Tee & Distressed Jeans', 'w', 'Jackson Sylvester'],
  ['1766575696324-5b65330f23c2', 'street', 'Jacket & Cargo Pants', 'm', 'sammy swae'],
  ['1784850227110-3881c78279b7', 'street', 'Black Crop Top & Brown Cargos', 'w', 'Inc inductgroup'],
  ['1515886657613-9f3515b0c78f', 'street', 'Yellow Tracksuit', 'w', 'Dom Hill'],
  ['1761979680036-38a7f85b2f0b', 'street', 'Y2K Top & Plaid Mini Skirt', 'w', 'Good Faces'],
  ['1761637460995-b29b51a79a34', 'street', 'Patchwork Pants Street Look', 'w', 'Christian Agbede'],
  ['1792631699569-200e79a359b4', 'street', 'Long Denim Skirt Look', 'w', 'Yilmaz Akin'],
  ['1676716105765-e19fe6a01851', 'winter', 'Classic Trench Coat', 'w', 'Amir Asghari'],
  ['1617391258031-f8d80b22fb35', 'winter', 'Brown Winter Coat', 'w', 'Alexandra Iva'],
  ['1737508945707-ebdccee97cc5', 'winter', "Men's Trench Coat", 'm', 'GlassesShop'],
  ['1544246108-14b45872b02d', 'winter', 'Brown Trench Coat', 'w', 'Shamim Nakhaei'],
  ['1775871666430-75fe9ee803fd', 'winter', 'Red Trench Coat', 'w', 'Rashmi Kalburgie'],
  ['1792775223518-1e55ff9e2959', 'winter', 'Green Leather Trench Coat', 'w', 'Christian Agbede'],
  ['1792873494576-83ddde24df72', 'winter', 'Beige Trench Coat', 'w', 'Konara Bandara'],
];

const colourOf = (t: string) => (['Pink', 'Mint', 'Green', 'Teal', 'Red', 'Blue', 'Purple', 'Ivory', 'White', 'Maroon', 'Orange', 'Yellow', 'Black', 'Grey', 'Cream', 'Brown', 'Beige', 'Gold'].find((c) => t.includes(c)) ?? 'Multicolour');

export const PHOTO_DROP: (Omit<Product, 'variants' | 'customizable' | 'collection'> & { collection: Collection; credit: string })[] = ROWS.map(([photo, kind, title, who, credit], i) => {
  const t = TYPE[kind];
  return {
    id: `nd${String(i + 1).padStart(3, '0')}`,
    title, boutique: t.boutique, boutiqueId: t.boutiqueId, price: t.price, mrp: t.mrp, category: t.category, fabric: t.fabric,
    color: colourOf(title), tags: [...t.tags, 'New In', who === 'm' ? 'Men' : 'Women'], rank: 300 - i, rating: 0, reviews: 0,
    image: unsplash(photo), sizes: SIZES[who], tryOnReady: true, collection: t.collection, credit,
    description: `${title}. ${t.fabric} finish, made to order by ${t.boutique} in your size.`,
  };
});
