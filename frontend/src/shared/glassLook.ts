/**
 * The light glass look, in one place: the landing (WelcomePreview), the sign-in
 * and sign-up pages (authGlass) and, from stage 2.3 on, the signed-in pages
 * read these values instead of their own copies.
 *
 * Every colour that carries the brand comes from the theme (primary /
 * secondary) at the call site; these are the look's neutral parts: the pale
 * page, the white glass, its border, blur and shadows, the radii, the ink.
 * The build draws the same look from the same numbers (page_assembler, 2.7).
 */

/** The page behind the glass when the theme's own page is plain white. */
export const GLASS_PAGE = '#F5F6FD';

export const GLASS_INK = { ink: '#101828', body: '#344054', muted: '#475467', faint: '#98A2B3', line: '#D0D5DD' };

export const GLASS_RADIUS = { chip: '999px', control: '12px', button: '14px', tile: '16px', card: '24px', panel: '28px' };

/** A glass card: white, see-through, blurred behind, a hairline and a soft shadow. */
export const GLASS_CARD = {
  background: 'linear-gradient(135deg, rgba(255,255,255,.78), rgba(255,255,255,.48))',
  border: '1px solid rgba(255,255,255,.85)',
  backdropFilter: 'blur(18px) saturate(160%)', WebkitBackdropFilter: 'blur(18px) saturate(160%)',
  boxShadow: '0 10px 30px rgba(31,41,90,.08), 0 0 0 1px rgba(79,70,229,.05), inset 0 1px 0 #fff',
  // without backdrop blur a see-through card over glows would read poorly
  '@supports not (backdrop-filter: blur(1px))': { background: 'rgba(255,255,255,.92)' },
};

/** The hero's and the sign-in form's stronger glass. */
export const GLASS_CARD_STRONG = {
  ...GLASS_CARD,
  background: 'linear-gradient(160deg, rgba(255,255,255,.85), rgba(255,255,255,.55))',
  border: '1px solid rgba(255,255,255,.9)',
  backdropFilter: 'blur(24px) saturate(170%)', WebkitBackdropFilter: 'blur(24px) saturate(170%)',
  boxShadow: '0 24px 60px rgba(31,41,90,.12), 0 0 0 1px rgba(79,70,229,.06), inset 0 1px 0 #fff',
};

/** A glass bar (top bar, footer). */
export const GLASS_BAR = {
  backgroundColor: 'rgba(255,255,255,.62)',
  backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
};

/** Card shadow for solid white cards on the glass page (tables, KPI cards). */
export const GLASS_SOLID_SHADOW = '0 10px 30px rgba(31,41,90,.06), 0 0 0 1px rgba(15,23,42,.04)';

/** A soft colour glow behind the content: `colour` is a #RRGGBB, `alpha` 00–FF. */
export const glassGlow = (colour: string, alpha = '40') => ({
  position: 'absolute' as const, borderRadius: '50%', filter: 'blur(60px)', pointerEvents: 'none' as const,
  background: `radial-gradient(circle, ${colour}${alpha}, transparent 70%)`,
});

/**
 * The landing's own glow colours, per landing (config.welcomeVariant, 0–11):
 * the same pastels WelcomePreview's COMPACT_LOOKS draws behind its hero, so the
 * signed-in pages sit on the landing's light rather than a grey page.
 * "r,g,b" strings; 10 Premium White and 11 Glass Bento keep indigo / pink / sky.
 */
const LG = { indigo: '129,140,248', lilac: '216,180,254', sky: '125,211,252', pink: '249,168,212', mint: '110,231,183', butter: '253,224,71' };
const LANDING_GLOWS: [string, string, string][] = [
  [LG.indigo, LG.lilac, LG.butter], [LG.sky, LG.mint, LG.lilac], [LG.pink, LG.lilac, LG.sky],
  [LG.indigo, LG.sky, LG.mint], [LG.lilac, LG.pink, LG.butter], [LG.mint, LG.sky, LG.indigo],
  [LG.butter, LG.pink, LG.indigo], [LG.sky, LG.indigo, LG.pink], [LG.mint, LG.butter, LG.lilac],
  [LG.pink, LG.indigo, LG.mint], [LG.indigo, LG.pink, LG.sky], [LG.indigo, LG.lilac, LG.sky],
];
export const landingGlows = (variant?: number): [string, string, string] =>
  LANDING_GLOWS[Math.abs(Math.trunc(Number(variant) || 0)) % LANDING_GLOWS.length];

/** One of the landing's glows behind a signed-in page: lighter than the hero's .45. */
export const landingGlow = (rgb: string, alpha = 0.3) => ({
  position: 'absolute' as const, borderRadius: '50%', filter: 'blur(70px)', pointerEvents: 'none' as const, zIndex: 0,
  background: `radial-gradient(circle, rgba(${rgb},${alpha}), transparent 70%)`,
});

/** The brand's filled button: radius 14, bold, a soft shadow in the brand colour. */
export const glassPrimaryShadow = (primary: string) => `0 12px 30px ${primary}59`;
