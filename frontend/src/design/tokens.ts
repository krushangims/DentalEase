/**
 * The type scale and spacing every screen of this app shares.
 *
 * The preview draws the app inside a panel, at panel sizes; these are the
 * sizes of the approved full-screen design. Sizes and spacing only: every
 * colour stays the theme's (hooks/useAppTheme).
 */
export const TYPE = {
  /** body text */
  body: '0.9375rem',     // 15px
  /** a table cell, a row's title */
  cell: '0.875rem',      // 14px
  /** buttons */
  button: '0.875rem',    // 14px
  /** labels, secondary lines */
  label: '0.8125rem',    // 13px
  /** table heads, pills, trend lines */
  small: '0.75rem',      // 12px
  /** a card's own heading */
  section: '1.0625rem',  // 17px
  /** a block's heading, a picked record's name */
  heading: '1.25rem',    // 20px
  /** the page heading */
  page: '1.625rem',      // 26px
  /** a figure on a tile */
  figure: '1.875rem',    // 30px
} as const;

/** Spacing in theme units (8px): one rhythm for the page, its cards and its rows. */
export const SPACE = {
  /** between the page's blocks */
  block: 2.5,
  /** between cards side by side */
  gap: 2,
  /** inside a card */
  card: 2.25,
  /** a table cell, sideways and up and down */
  cellX: 2.25,
  cellY: 1.5,
} as const;

/** A card's corner: the theme's own radius (12px in the shared dashboard look). */
export const cardRadius = (theme: any): string => `${Number(theme?.borderRadius) || 0}px`;

/** A soft shadow, made from the theme's own text colour. */
export const softShadow = (theme: any): string => `0 1px 2px ${theme.text}0F, 0 6px 20px ${theme.text}0F`;
