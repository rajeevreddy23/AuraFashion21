/**
 * Real fashion photography (Unsplash License — free to use, no permission needed).
 * Served from Unsplash's CDN, cropped to the size each place needs.
 * Swap any id for your own boutique photos later via data/images.ts.
 */
export const unsplash = (id: string, w = 720, h = Math.round(w * 4 / 3)) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&crop=top&w=${w}&h=${h}&q=72`;

/** product id → photo id */
export const PRODUCT_PHOTOS: Record<string, string> = {
  p1: '1617627143750-d86bc21e42bb', // pink & orange sari, gold jewellery
  p2: '1619715613791-89d35b51ff81', // green lehenga
  p3: '1601432093209-8af1fd74b054', // white & gold long-sleeve anarkali
  p4: '1641699862936-be9f49b1c38d', // purple & gold sari
  p5: '1794893552686-6dcb717f20df', // pink embroidered lehenga, studio
  p6: '1547697933-66bcb20f114a', // silver glitter gown
  p7: '1610030469983-98e550d6193c', // red & brown silk sari
  p8: '1767955694884-d4bf352c23c2', // yellow & maroon ornate lehenga
  p9: '1597983073750-16f5ded1321f', // green & white suit
  p10: '1759906760638-eeffcb471e53', // red bridal lehenga with veil
  p11: '1763719161838-da20920db2de', // pink floral co-ord
  p12: '1763558990091-bdc2dc084fb6', // floral print co-ord, straw bag
  p13: '1627577279497-4b24bf1021b6', // black shirt + black pants
  p14: '1687825515654-23620796760c', // white top + green wide-leg pants
  p15: '1673999707565-8bb553c9765b', // white crop top
  p16: '1788200588280-f555fa735722', // black crop top + jeans
  p17: '1779400203195-8906eec4b645', // black cut-out dress
  p18: '1765560219935-78059ba95336', // orange midi dress
  p19: '1780387477222-730504564368', // beige jumpsuit
  p20: '1768982596945-97c5aa2be5d0', // printed jumpsuit
  p21: '1783881210991-fe3c3c5759cd', // red flowing maxi
  p22: '1676327478489-ae4f973d0bbe', // yellow & blue floral sundress
  p23: '1759840278381-bf7d5e332050', // red kurta with floral dupatta
  p24: '1760287363878-1a09af715b80', // yellow tiered kurti, embroidered neck
  p25: '1760287364219-160c234ded00', // dark blue paisley kurti
  p26: '1745313452052-0e4e341f326c', // white floral kurta set
  p27: '1685703203919-0c2cfc893c60', // long green anarkali-style dress
  p28: '1769275061202-cf3ef67d7279', // colourful silk sari
  p29: '1729146768775-3662af38016e', // white sari
  p30: '1733937140732-2cc70a1d7017', // pink bridal lehenga, doorway
};

/** design-template → reference photos (several per style so tiles vary) */
export const STYLE_PHOTOS: Record<string, string[]> = {
  lehenga: ['1794893552686-6dcb717f20df', '1759906760638-eeffcb471e53', '1733937140732-2cc70a1d7017', '1619715613791-89d35b51ff81', '1767955694884-d4bf352c23c2', '1654764746225-e63f5e90facd'],
  saree: ['1641699862936-be9f49b1c38d', '1617627143750-d86bc21e42bb', '1610030469983-98e550d6193c', '1769275061202-cf3ef67d7279', '1729146768775-3662af38016e', '1679006831648-7c9ea12e5807', '1617633150878-7df1d12a9a57'],
  anarkali: ['1601432093209-8af1fd74b054', '1685703203919-0c2cfc893c60', '1597983073750-16f5ded1321f'],
  kurti: ['1745313452052-0e4e341f326c', '1741847639057-b51a25d42892', '1760287363878-1a09af715b80', '1760287364219-160c234ded00', '1762777777819-4d9aa5529368'],
  salwar: ['1759840278381-bf7d5e332050', '1790499401365-24d8268efe7f', '1759840278862-ef629e9b0f64', '1780504863283-3157e6d141e1'],
  gown: ['1760893107461-baee57948240', '1765871421513-452fe03d15cc', '1547697933-66bcb20f114a', '1763959952596-1512ebea8eb1', '1765229277457-dd2f9f259f17'],
  western: ['1783881210991-fe3c3c5759cd', '1676327478489-ae4f973d0bbe', '1685703203919-0c2cfc893c60', '1609357605129-26f69add5d6e'],
  bodycon: ['1779400203195-8906eec4b645', '1765560219935-78059ba95336', '1765229276405-4136eb5f8555', '1779153617516-5bc9c25fc3b7'],
  coord: ['1763719161838-da20920db2de', '1763558990091-bdc2dc084fb6', '1763818104121-7d63caa456f1', '1763558983896-71c620874ac1'],
  coord_pants: ['1687825515654-23620796760c', '1627577279497-4b24bf1021b6', '1763818103448-8edffd43c252', '1765436607846-d98f3989bb46'],
  crop_top: ['1673999707565-8bb553c9765b', '1788200588280-f555fa735722', '1779400023755-0654458ae64a'],
  skirt: ['1574847872646-abff244bbd87', '1763558990091-bdc2dc084fb6'],
  trousers: ['1687825515654-23620796760c', '1789110520755-058df30bf9cb', '1768289222386-93b3e854cf31'],
  jumpsuit: ['1780387477222-730504564368', '1768982596945-97c5aa2be5d0', '1768803968246-5b8c7d04b722', '1766193230360-e946bf2f785c'],
  shirt: ['1580651214613-f4692d6d138f', '1627577279497-4b24bf1021b6'],
  custom: ['1724856604254-f7cf4e9c8f72'],
};
export const stylePhoto = (template: string, i = 0) => {
  const list = STYLE_PHOTOS[template] ?? STYLE_PHOTOS.lehenga;
  return unsplash(list[i % list.length], 480);
};

/** other places in the app */
export const PLACE_PHOTOS: Record<string, string> = {
  'hero-bridal': '1600685890506-593fdf55949b',
  'cat-sarees': '1610030469983-98e550d6193c',
  'cat-lehenga': '1794893552686-6dcb717f20df',
  'cat-kurtis': '1745313452052-0e4e341f326c',
  'cat-blouses': '1724856604403-60304b28906c',
  'cat-gowns': '1760893107461-baee57948240',
  'sample-aanya': '1793363953729-fc79753f8bf2',
  'sample-meera': '1779400205156-e21b3d8d1e4f',
  'sample-tara': '1780566758193-cd5c36e2373f',
  'sample-rhea': '1715541448446-3369e1cc0ee9',
  'tryon-result': '1794893552686-6dcb717f20df',
  'tpl-lehenga': '1724856604254-f7cf4e9c8f72',
  'tpl-saree': '1617633150878-7df1d12a9a57',
  'tpl-blouse': '1724856604403-60304b28906c',
  'tpl-gown': '1774009501393-bac5a0a11afc',
  'post-1': '1746372283841-dbb3838f9935',
  'post-2': '1668371679302-a8ec781e876e',
  'post-3': '1649930055986-ca57250a7fd4',
  'post-4': '1763818104121-7d63caa456f1',
  'post-5': '1765229276405-4136eb5f8555',
  'post-6': '1610173827043-9db50e0d8ef9',
  'creator-ananya': '1727430228383-aa1fb59db8bf',
};

/** intro films: the sketch becomes these real looks */
export const INTRO_PHOTOS = {
  classic: ['1794893552686-6dcb717f20df', '1641699862936-be9f49b1c38d', '1601432093209-8af1fd74b054', '1760893107461-baee57948240'].map((id) => unsplash(id, 600)),
  genz: ['1779153617516-5bc9c25fc3b7', '1763719161838-da20920db2de', '1788200588280-f555fa735722', '1765229276405-4136eb5f8555'].map((id) => unsplash(id, 600)),
};
