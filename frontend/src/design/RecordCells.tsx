/**
 * The cells of a list that are more than text (fix #3): who or what the row
 * is, with the person's initials and a second line, and a 0-10 score as a
 * bar. The list page decides from the blueprint's fields which column gets
 * which; these only draw, in the theme's colours.
 */
import React from 'react';
import { Box, Typography } from '@mui/material';
import { TYPE } from './tokens';

const asText = (v: any): string => (v === null || v === undefined || v === '' ? ''
  : typeof v === 'object' ? String(v.full_name ?? v.name ?? v.title ?? '') : String(v));

/** "Ayesha Verma" -> "AV". */
export const initialsOf = (v: any): string =>
  asText(v).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

/** One of the theme's accents for a row, the same one each time for the same name. */
const tintOf = (theme: any, key: string): string => {
  const pool = [theme.primary, theme.info, theme.success, theme.warning, theme.secondary]
    .filter((c: any) => /^#[0-9a-fA-F]{6}$/.test(String(c || '')));
  if (!pool.length) return theme.primary;
  let h = 0;
  for (const ch of String(key || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
};

/** The row's first cell: its title, bold, with a second line when the record has one. */
export const TitleCell: React.FC<{ theme: any; title: any; subtitle?: any; avatar?: boolean }> = ({ theme, title, subtitle, avatar }) => {
  const main = asText(title);
  const sub = asText(subtitle);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
      {/* a person: round initials; anything else: a rounded tile with its first letter, so no row is bare text */}
      {main && (
        <Box aria-hidden sx={{ width: 34, height: 34, borderRadius: avatar ? '50%' : '10px', flexShrink: 0, display: 'flex', alignItems: 'center',
                               justifyContent: 'center', backgroundColor: `${tintOf(theme, main)}1A`, color: tintOf(theme, main),
                               fontSize: TYPE.small, fontWeight: 700, fontFamily: theme.fontFamily }}>
          {(avatar ? initialsOf(main) : main.trim().charAt(0).toUpperCase()) || '\u2014'}
        </Box>
      )}
      <Box sx={{ minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: TYPE.cell, fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily, maxWidth: 280 }}>
          {main || '\u2014'}
        </Typography>
        {sub && (
          <Typography noWrap sx={{ fontSize: TYPE.small, color: theme.textSecondary, fontFamily: theme.fontFamily, maxWidth: 280 }}>
            {sub}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

/** A score on a 0-to-max scale as a bar and its number. A value off the
 * scale is shown as it is: a bar would claim a place on it. */
export const ScoreBar: React.FC<{ theme: any; value: any; max?: number; higherIsWorse?: boolean }> = ({ theme, value, max = 10, higherIsWorse }) => {
  const blank = value === null || value === undefined || value === '';
  const n = blank ? NaN : Number(value);
  if (!isFinite(n) || n < 0 || n > max) return <>{blank ? '\u2014' : String(value)}</>;
  const share = n / max;
  const good = higherIsWorse ? 1 - share : share;
  const color = good > 0.6 ? theme.success : good > 0.4 ? theme.warning : theme.error;
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
      <Box component="span" sx={{ display: 'block', width: 90, height: 6, borderRadius: '6px', overflow: 'hidden',
                                  backgroundColor: `${theme.border}40` }}>
        <Box component="span" sx={{ display: 'block', width: `${share * 100}%`, height: '100%', borderRadius: '6px', backgroundColor: color }} />
      </Box>
      <Box component="span" sx={{ fontFamily: theme.numberFont, fontVariantNumeric: 'tabular-nums', fontSize: TYPE.label, color: theme.text }}>
        {n}/{max}
      </Box>
    </Box>
  );
};
