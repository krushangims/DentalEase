/**
 * A figure on a tile, as the approved design draws it: the list's name and
 * its icon on top, the number large, and under it how the list moved this
 * week. Used by the home's figures and above every list page.
 */
import React from 'react';
import { Box, Typography } from '@mui/material';
import { tx } from '../i18n';
import { TYPE, SPACE } from './tokens';
import { recordCardSx } from './recordStyles';
import type { Trend, SvgIconComponent } from './recordInsights';

/** "▲ 4 this week · 1 the week before"; a plain dash when the records say no dates. */
export const TrendLine: React.FC<{ theme: any; trend: Trend | null; muted?: string }> = ({ theme, trend, muted }) => {
  const quiet = muted || theme.textSecondary;
  if (!trend) {
    return <Typography sx={{ fontSize: TYPE.small, fontWeight: 600, color: quiet, fontFamily: theme.fontFamily }}>&mdash; {tx('no trend yet')}</Typography>;
  }
  const up = trend.now > trend.before;
  const down = trend.now < trend.before;
  return (
    <Typography sx={{ fontSize: TYPE.small, fontWeight: 600, fontFamily: theme.fontFamily,
                      color: up ? theme.success : down ? theme.warning : quiet }}>
      {up ? '\u25B2' : down ? '\u25BC' : '\u2014'} {trend.now} {tx('this week')} &middot; {trend.before} {tx('the week before')}
    </Typography>
  );
};

export interface KpiTileProps {
  theme: any;
  label: string;
  value: React.ReactNode;
  icon?: SvgIconComponent;
  /** the tile's colour, one of the theme's */
  accent?: string;
  /** undefined: no trend line; null: the line says there is none to show */
  trend?: Trend | null;
  size?: 'big' | 'normal' | 'compact';
  onClick?: () => void;
}

const KpiTile: React.FC<KpiTileProps> = ({ theme, label, value, icon: Icon, accent, trend, size = 'normal', onClick }) => {
  const tone = accent || theme.primary;
  return (
    <Box onClick={onClick} role={onClick ? 'button' : undefined}
      sx={{ ...recordCardSx(theme), p: size === 'compact' ? 1.75 : SPACE.card, display: 'flex', flexDirection: 'column',
            gap: 0.75, cursor: onClick ? 'pointer' : 'default', position: 'relative',
            // a faint wash of the tile's colour at the top, as the designed pages' tiles
            backgroundImage: `linear-gradient(180deg, ${tone}0D 0%, transparent 55%)`,
            transition: 'transform .15s ease, box-shadow .15s ease',
            '&:hover': onClick ? { transform: 'translateY(-1px)' } : undefined }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: TYPE.label, fontWeight: 600, color: theme.textSecondary, fontFamily: theme.fontFamily }}>
          {label}
        </Typography>
        {Icon && (
          <Box aria-hidden sx={{ width: 36, height: 36, borderRadius: '10px', flexShrink: 0, display: 'flex',
                                 alignItems: 'center', justifyContent: 'center', backgroundColor: `${tone}1A`, color: tone }}>
            <Icon sx={{ fontSize: 20 }} />
          </Box>
        )}
      </Box>
      <Typography sx={{ fontSize: size === 'big' ? '2.25rem' : size === 'compact' ? '1.5rem' : TYPE.figure, fontWeight: 700,
                        lineHeight: 1.1, color: theme.text, fontFamily: theme.numberFont, fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </Typography>
      {trend !== undefined && <TrendLine theme={theme} trend={trend} />}
    </Box>
  );
};

export default KpiTile;
