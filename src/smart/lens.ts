/** Links that look a dress up on Google, so a shopper can see where the same or a similar piece is sold. */
export const lensUrl = (photoUrl: string) => `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(photoUrl)}`;
export const shoppingUrl = (words: string) => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(words)}`;

/** Google fetches the photo itself, so it needs a public address. The site's own photos are resolved against the live site. */
export function publicPhoto(url: string | undefined, site: string): string | undefined {
  if (!url) return undefined;
  if (/^https:\/\//.test(url)) return url;
  return url.startsWith('/') && !url.startsWith('//') ? site + encodeURI(url) : undefined;
}

/** Google Lens for a public photo, otherwise a Google Shopping search in words. */
export const findSimilarUrl = (photo: string | undefined, words: string, site: string) => {
  const open = publicPhoto(photo, site);
  return open ? lensUrl(open) : shoppingUrl(words);
};
