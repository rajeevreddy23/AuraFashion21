/** Colour families: groups the catalogue's many shade names, and gives styling advice for each. Pure logic, unit-tested. */
export type Family = 'red' | 'pink' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'brown' | 'black' | 'white' | 'metallic' | 'multi';

/** Shade words → family. Longer names come first, so "rose gold" is metallic, not pink. */
const WORDS: [Family, string[]][] = [
  ['metallic', ['rose gold', 'champagne', 'silver', 'gold', 'golden', 'copper', 'metallic']],
  ['multi', ['multicolour', 'multicolor', 'floral', 'print', 'printed']],
  ['red', ['bridal red', 'maroon', 'oxblood', 'burgundy', 'wine', 'crimson', 'red']],
  ['pink', ['dusty rose', 'blush pink', 'blush', 'pink', 'rani', 'magenta', 'rose']],
  ['orange', ['peach', 'coral', 'orange', 'rust', 'terracotta', 'apricot']],
  ['yellow', ['mustard', 'yellow', 'haldi']],
  ['green', ['sage green', 'emerald', 'olive', 'sage', 'mint', 'green']],
  ['blue', ['teal blue', 'sky blue', 'turquoise', 'navy', 'teal', 'cyan', 'denim', 'blue', 'indigo', 'sapphire']],
  ['purple', ['lavender', 'lilac', 'purple', 'plum', 'violet']],
  ['black', ['black', 'charcoal', 'grey', 'gray']],
  ['white', ['off white', 'ivory', 'cream', 'white', 'beige', 'pearl']],
  ['brown', ['brown', 'tan', 'chocolate', 'espresso']],
];

/** Every shade word, longest first, so a phrase wins over the word inside it. */
export const SHADES: { word: string; family: Family }[] = WORDS.flatMap(([family, ws]) => ws.map((word) => ({ word, family }))).sort((a, b) => b.word.length - a.word.length);

export function familyOf(colour: string): Family {
  const c = colour.toLowerCase();
  return SHADES.find((s) => new RegExp(`\\b${s.word}\\b`).test(c))?.family ?? 'multi';
}

export const FAMILY_INFO: Record<Family, { name: string; swatch: string }> = {
  red: { name: 'Reds & maroons', swatch: '#8E1B2E' }, pink: { name: 'Pinks', swatch: '#E08BA5' }, orange: { name: 'Peach & coral', swatch: '#E8815F' },
  yellow: { name: 'Yellows', swatch: '#E3B437' }, green: { name: 'Greens', swatch: '#1F6B4F' }, blue: { name: 'Blues & teals', swatch: '#235E86' },
  purple: { name: 'Purples', swatch: '#7B5AA6' }, brown: { name: 'Browns', swatch: '#6A4A38' }, black: { name: 'Blacks', swatch: '#1B1B1F' },
  white: { name: 'Ivories', swatch: '#EFE7D8' }, metallic: { name: 'Metallics', swatch: '#C9A98A' }, multi: { name: 'Prints', swatch: '#B98FB0' },
};

/** Families that sit well next to each other in one wardrobe or one group photo. */
export const GOES_WITH: Record<Family, Family[]> = {
  red: ['metallic', 'white', 'green'], pink: ['green', 'white', 'purple'], orange: ['blue', 'white', 'pink'], yellow: ['pink', 'green', 'white'],
  green: ['pink', 'metallic', 'red'], blue: ['metallic', 'orange', 'white'], purple: ['metallic', 'yellow', 'pink'], brown: ['white', 'red', 'green'],
  black: ['metallic', 'red', 'white'], white: ['red', 'green', 'metallic'], metallic: ['black', 'red', 'blue'], multi: ['white', 'black', 'metallic'],
};
