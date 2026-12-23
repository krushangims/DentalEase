/**
 * The look of the app's list pages, as the approved design draws them: the
 * card, the toolbar, the table head and rows. Sizes and spacing come from
 * ./tokens, colours from the theme.
 */
import { TYPE, SPACE, cardRadius, softShadow } from './tokens';

export const recordCardSx = (theme: any) => ({
  backgroundColor: theme.surface,
  // a hairline on every card, so a white card on a pale page keeps its edge (premium look, 2026-12-07)
  border: theme.cardStyle === 'bordered' || theme.cardStyle === 'flat' ? `1px solid ${theme.border}` : `1px solid ${theme.border}99`,
  borderRadius: cardRadius(theme),
  boxShadow: theme.cardStyle === 'flat' ? 'none'
    : theme.cardStyle === 'elevated' && theme.cardShadow && theme.cardShadow !== 'none' ? theme.cardShadow
    : theme.cardStyle === 'soft' ? `0 2px 8px ${theme.primary}10, ${softShadow(theme)}` : softShadow(theme),
  overflow: 'hidden',
  minWidth: 0,
});

export const recordHeadingSx = (theme: any) => ({
  fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily, fontSize: TYPE.page, lineHeight: 1.25,
  letterSpacing: '-0.01em',
});

/** The one muted line under a page's heading, as the dashboard draws it. */
export const recordSubtitleSx = (theme: any) => ({
  color: theme.textSecondary, fontFamily: theme.fontFamily, fontSize: TYPE.body, mt: 0.5,
});

/** A page's header: heading and subtitle on the left, its main actions on the right. */
export const recordHeaderSx = {
  display: 'flex', alignItems: { xs: 'flex-start', sm: 'flex-end' }, justifyContent: 'space-between',
  flexDirection: { xs: 'column', sm: 'row' }, gap: 2, mb: SPACE.block,
} as const;

export const recordToolbarSx = (theme: any) => ({
  px: SPACE.card, py: 1.75, display: 'flex', gap: 1.25, alignItems: 'center', flexWrap: 'wrap',
  borderBottom: `1px solid ${theme.border}`,
  '& .MuiOutlinedInput-root': { borderRadius: '8px', fontSize: TYPE.body, fontFamily: theme.fontFamily,
                                backgroundColor: theme.surface },
});

export const recordAddSx = (theme: any) => ({
  textTransform: 'none', fontSize: TYPE.button, fontWeight: 600, minHeight: 40, px: 2.25, bgcolor: theme.primary,
  color: '#FFFFFF', borderRadius: '10px', boxShadow: `0 6px 16px ${theme.primary}33`,
  '&:hover': { bgcolor: theme.primaryDark || theme.primary, boxShadow: `0 8px 20px ${theme.primary}40` },
});

/** The table's frame: it scrolls inside the card, never the page, and keeps its head in view. */
export const recordTableWrapSx = (theme: any) => ({
  borderRadius: 0, bgcolor: theme.surface, overflowX: 'auto', maxHeight: { md: '70vh' },
});

export const recordTableSx = (theme: any) => ({
  '& thead th': {
    position: 'sticky', top: 0, zIndex: 1, backgroundColor: theme.surface,
    color: theme.textSecondary, fontSize: TYPE.small, fontWeight: 600, textTransform: 'uppercase',
    letterSpacing: '0.04em', whiteSpace: 'nowrap', borderBottom: `1px solid ${theme.border}`,
    fontFamily: theme.fontFamily, py: 1.25, px: SPACE.cellX,
  },
  '& tbody td': {
    fontSize: TYPE.cell, color: theme.textSecondary, borderBottom: `1px solid ${theme.border}`, fontFamily: theme.fontFamily,
    py: SPACE.cellY, px: SPACE.cellX, height: 56, whiteSpace: 'nowrap', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis',
  },
  '& tbody td:first-of-type': { color: theme.text, fontWeight: 600 },
  '& tbody tr': { transition: 'background-color 0.15s ease' },
  '& tbody tr:hover > td': { backgroundColor: `${theme.primary}0F` },
});
