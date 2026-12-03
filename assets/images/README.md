## Adding your own photos

**Easiest way:** put the photo in `assets/images/slots/`, named after its slot, then run:

```
npm run images
```

For example, `slots/cat-sarees.jpg` replaces the Sarees category tile, and `slots/sample-aanya.jpg` replaces try-on model Aanya. Every slot, where it shows and whether it is filled is listed in `slots/SLOTS.md`, which the command rewrites each time.

**New products:** put the photos in `collection/`, register them in `src/data/images.ts`, and add the product in `src/data/mock.ts`.

**Intro film:** the four photos per look are `INTRO_IMAGES` in `src/data/images.ts`.

Recommended sizes
- Product / try-on images: 3:4 portrait, at least 900 × 1200 px (jpg or webp)
- Category tiles, swatches, avatars: square, 400 × 400 px
- Hero banner image: 3:4 portrait, 800 × 1066 px
- Logo: square PNG with transparent background, 512 × 512 px
- Intro photos: tall full-length shots (about 1 : 2.3)

Only use photos you own or hold a commercial licence for.
