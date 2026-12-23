/**
 * The preview's navUtils for the app: a menu item carries its own icon
 * element, drawn in the colour and size the layout asks for.
 */
import React from 'react';

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio of two #rrggbb colours; null when either is not one. */
export function contrastRatio(a: string, b: string): number | null {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) return null;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** The active item's wash: a light tint of the brand colour when the theme's
 *  active colour is the brand itself (the preview's navUtils.navWash; the
 *  ported DualPanelLayout imports it and the build failed without it). */
export function navWash(theme: any): string {
  const p = String(theme.primary || '');
  return /^#[0-9a-fA-F]{6}$/.test(p) && String(theme.sidebarActive || '').toLowerCase() === p.toLowerCase()
    ? `${p}1A` : theme.sidebarActive;
}

/** The colours words take on the sidebar: each keeps its own where it reads (3:1). */
export function sidebarInk(theme: any): { active: string; muted: string } {
  const reads = (c: string) => {
    const r = contrastRatio(c, theme.sidebar);
    return r === null || r >= 3;
  };
  return {
    active: reads(theme.primary) ? theme.primary : theme.sidebarText,
    muted: reads(theme.textSecondary) ? theme.textSecondary : theme.sidebarText,
  };
}

export function getNavIcon(icon: any, color: string, size: number = 18): React.ReactNode {
  if (React.isValidElement(icon)) {
    return React.cloneElement(icon as React.ReactElement<any>, { sx: { color, fontSize: size } });
  }
  return React.createElement('span', {
    style: { display: 'inline-block', width: size * 0.5, height: size * 0.5, borderRadius: '50%', background: color },
  });
}
