/**
 * A page's heading as the designed pages draw it: the page's own icon on a
 * tint of the theme's colour, then the heading. Every screen of the app that
 * is not a list page uses it (page_assembler._premium_titles), so a layer
 * screen opens like the list pages do (owner 2026-12-07: premium look on all
 * pages). Colours from the app's MUI theme.
 */
import React from 'react';
import { Box, Typography } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import { iconFor } from './recordInsights';

const textOf = (n: React.ReactNode): string =>
  typeof n === 'string' || typeof n === 'number' ? String(n)
    : Array.isArray(n) ? n.map(textOf).join(' ')
    : React.isValidElement(n) ? textOf((n.props as any)?.children) : '';

const PageTitle: React.FC<{ children: React.ReactNode; hint?: string }> = ({ children, hint }) => {
  const theme = useTheme();
  const c = theme.palette.primary.main;
  const Icon = iconFor(`${hint || ''} ${textOf(children)}`);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.75, minWidth: 0 }}>
      <Box aria-hidden sx={{ width: 44, height: 44, borderRadius: '13px', flexShrink: 0, display: 'flex',
                             alignItems: 'center', justifyContent: 'center', color: c,
                             background: `linear-gradient(135deg, ${alpha(c, 0.16)}, ${alpha(c, 0.05)})`,
                             border: `1px solid ${alpha(c, 0.14)}` }}>
        <Icon sx={{ fontSize: 24 }} />
      </Box>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.01em', minWidth: 0 }}>
        {children}
      </Typography>
    </Box>
  );
};

export default PageTitle;
