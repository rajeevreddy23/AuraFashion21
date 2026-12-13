/** Every professional studio tool, grouped. Shown on the Pro Studio hub and in the 3D studio's All tools panel. */
export type Tool = { icon: string; title: string; sub: string; href: string; badge?: string };
export const GROUPS: { title: string; sub: string; tools: Tool[] }[] = [
  {
    title: 'Pattern & CAD', sub: '2D pattern making, grading and embellishment',
    tools: [
      { icon: 'architecture', title: 'Pattern editor', sub: 'mm-precise pieces, darts, pleats, seam allowance, grading', href: '/studio/pattern' },
      { icon: 'polyline', title: 'Pattern CAD', sub: 'Draw your own pieces: points, curves, notches, lines, sewing with length check', href: '/studio/cad', badge: 'New' },
      { icon: 'add_a_photo', title: 'Photo to pattern', sub: 'Dress photo → skirt shape, panels, lengths and colours', href: '/studio/photo?mode=pattern', badge: 'New' },
      { icon: 'draw', title: '2D sketch studio', sub: 'Draw on a figure, style every component', href: '/studio/sketch' },
      { icon: 'brush', title: 'Motifs & embroidery', sub: 'Zari, sequin, mirror, resham, prints, hand-placed buttis', href: '/studio/motifs' },
      { icon: 'collections', title: 'Heritage library', sub: 'Traditional borders and motifs to place on any part', href: '/studio/heritage' },
    ],
  },
  {
    title: '3D simulation', sub: 'Cloth physics, avatars and materials',
    tools: [
      { icon: 'dashboard_customize', title: 'Production workspace', sub: 'All production tools side by side, with live seam/fit stats', href: '/studio/workspace' },
      { icon: 'view_in_ar', title: '3D drape studio', sub: 'Live cloth sim, motion timeline, layers, exports', href: '/studio/drape' },
      { icon: 'accessibility_new', title: 'Avatar', sub: 'Measurements, body shapes, skin, pose', href: '/studio/avatar' },
      { icon: 'texture', title: 'Fabric lab', sub: '20 physical fabrics: gsm, stretch, bending, sheen', href: '/studio/fabric' },
      { icon: 'document_scanner', title: 'Fabric scan', sub: 'Photo of a real swatch → fabric, print and real weave relief in 3D', href: '/studio/fabricscan', badge: 'New' },
      { icon: 'accessibility_new', title: 'Body from photo', sub: 'Front and side photo + height → avatar measurements', href: '/studio/photo?mode=body', badge: 'New' },
    ],
  },
  {
    title: 'Fit & production', sub: 'Fit sessions, size runs and factory documents',
    tools: [
      { icon: 'thermostat', title: 'Fit & strain map', sub: 'Pressure and strain heatmap in motion', href: '/studio/strain' },
      { icon: 'straighten', title: '3D tape measure', sub: 'Girths on the draped garment and body, ease, length', href: '/studio/measure', badge: 'New' },
      { icon: 'linear_scale', title: 'Construction', sub: 'Topstitch, piping, metal or invisible zip, hooks — in 3D and the tech pack', href: '/studio/construction', badge: 'New' },
      { icon: 'directions_walk', title: 'Pose studio', sub: 'Pose library and keyframe timeline; the cloth follows every move', href: '/studio/pose', badge: 'New' },
      { icon: 'rule', title: 'Seam check', sub: 'Every sewn pair measured along the curve', href: '/studio/workspace?panel=seams' },
      { icon: 'accessibility', title: 'Fit zones & size chart', sub: 'Ease by body zone, chart size for the body', href: '/studio/workspace?panel=fit' },
      { icon: 'content_cut', title: 'Marker making', sub: 'Nest all sizes on the roll, fabric use and cost', href: '/studio/workspace?panel=marker' },
      { icon: 'straighten', title: 'Size run fit', sub: 'Every size on any body, ease per point, best size', href: '/studio/sizerun', badge: 'New' },
      { icon: 'auto_awesome', title: 'Stylist notes', sub: 'Colour story, proportion, fabric, jewellery, hair and shoes, with one-tap fixes', href: '/studio/stylist', badge: 'New' },
      { icon: 'layers', title: 'Layer a look', sub: 'Top, bottom and dupatta from different designs, draped together in 3D', href: '/studio/layers', badge: 'New' },
      { icon: 'checkroom', title: 'Outfit fit check', sub: 'Up to 3 pieces on one body: fit, hem lengths, colour and weight balance', href: '/studio/outfit', badge: 'New' },
      { icon: 'compare', title: 'Compare versions', sub: 'Two versions or designs side by side: flats, cost, fabric, carbon and fit', href: '/studio/compare', badge: 'New' },
      { icon: 'eco', title: 'Impact report', sub: 'Carbon, water and care label from the real fabric use, with greener swaps', href: '/studio/impact', badge: 'New' },
      { icon: 'view_module', title: 'Collection planner', sub: 'Line sheet: cost, retail, size split, fabric buy plan and carbon for a season', href: '/studio/collection', badge: 'New' },
      { icon: 'assignment', title: 'Tech pack', sub: 'Points of measure, BOM, fabric metres, cost, PDF/CSV', href: '/studio/techpack', badge: 'New' },
    ],
  },
  {
    title: 'Presentation', sub: 'Colour stories and studio-quality images',
    tools: [
      { icon: 'dashboard', title: 'Mood board', sub: 'Reference photos, colour story and notes; dress the design in the palette', href: '/studio/moodboard', badge: 'New' },
      { icon: 'palette', title: 'Colorways & print placement', sub: 'Colour stories, harmonies, festive sets; scale, turn and move prints', href: '/studio/colorways', badge: 'New' },
      { icon: 'camera', title: 'Render studio', sub: 'Lighting rigs, camera shots, turntable, stills, photoreal', href: '/studio/render', badge: 'New' },
    ],
  },
  {
    title: 'AI & try-on', sub: 'Engines that run on the server',
    tools: [
      { icon: 'auto_fix_high', title: 'Make it real', sub: 'Sketch → realistic garment photo', href: '/studio/generate' },
      { icon: 'checkroom', title: 'Wear my design', sub: 'Try your design on your photo', href: '/studio/wear' },
      { icon: 'science', title: 'AI lab', sub: 'AI prints, scene renders, cut-outs, photo → 3D, AI designer', href: '/studio/workspace?panel=ai' },
      { icon: 'hub', title: 'API connections', sub: 'Which engines are live and what switches them on', href: '/studio/connections', badge: 'New' },
    ],
  },
];

