/**
 * A screen with nothing in it yet, as the designed pages draw it: the icon on a
 * tinted circle over a soft tinted panel, the words in the text colour. The
 * layer screens' grey icon and grey line become this (page_assembler.
 * _premium_empties, owner 2026-12-07); the words and when it shows are theirs.
 */
import React from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { useTheme, alpha, Theme } from '@mui/material/styles';
import { iconFor } from './recordInsights';

export const emptyPanelSx = (t: Theme) => ({
  p: { xs: 3, md: 5 }, textAlign: 'center' as const, borderRadius: '16px', borderStyle: 'dashed',
  borderColor: t.palette.divider, boxShadow: 'none',
  background: `linear-gradient(180deg, ${alpha(t.palette.primary.main, 0.05)} 0%, ${t.palette.background.paper} 70%)`,
});

export const emptyTextSx = { fontWeight: 600, color: 'text.primary', maxWidth: 420, mx: 'auto' };

export const EmptyIcon: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const c = useTheme().palette.primary.main;
  return (
    <Box aria-hidden sx={{ width: 64, height: 64, mx: 'auto', mb: 1.5, borderRadius: '50%', display: 'flex',
                           alignItems: 'center', justifyContent: 'center', color: c,
                           background: `linear-gradient(135deg, ${alpha(c, 0.16)}, ${alpha(c, 0.05)})`,
                           border: `1px solid ${alpha(c, 0.14)}`, '& svg': { fontSize: 30, color: c } }}>
      {children}
    </Box>
  );
};

/** The whole panel, for a screen whose empty words stood alone. */
export const EmptyState: React.FC<{ hint?: string; children: React.ReactNode }> = ({ hint, children }) => {
  const Icon = iconFor(hint || '');
  return (
    <Paper variant="outlined" sx={emptyPanelSx}>
      <EmptyIcon><Icon /></EmptyIcon>
      <Typography sx={emptyTextSx}>{children}</Typography>
    </Paper>
  );
};
