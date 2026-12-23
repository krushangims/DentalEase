/**
 * The sidebar menu as collapsible groups: Dashboard, Clinical, ... each opens
 * and closes on a click, its pages indented under it, the current page
 * highlighted. A group with a single page is drawn as that page, without a
 * dropdown that would hide one link behind another click.
 *
 * Shared by the sidebar layouts, and copied next to them into every generated
 * app (backend/preview_design.frame_files), so the app's menu is this one.
 * Keep its imports to './navUtils' and React/MUI: nothing else is copied.
 */
import React, { useEffect, useState } from 'react';
import { Box, Collapse, Typography } from '@mui/material';
import { contrastRatio, getNavIcon, navWash, sidebarInk } from './navUtils';

export interface NavGroupItem {
  id: string;
  label: string;
  page: string;
  icon: any;
}

export interface NavGroup {
  name: string;
  items: NavGroupItem[];
}

// The preview's catalogue calls its first section "Core"; to a user it is the dashboard.
// The groups by the job their pages do, as the generated app's menu names
// them (config/navNaming.json): "Clinical" offered a patient nothing clinical.
const GROUP_LABELS: Record<string, string> = {
  Core: 'Overview', Clinical: 'Care', Content: 'Health Data', AI: 'AI Tools',
  Analytics: 'Reports', Administration: 'Admin & Compliance',
};
export const groupLabel = (name: string) => GROUP_LABELS[name] || name;

interface Props {
  groups: NavGroup[];
  activePage: string;
  onPageChange: (page: string) => void;
  theme: any;
  /** Open this group (and scroll to it), e.g. after a click on the icon rail. */
  focusGroup?: string | null;
  /** Bumped on every rail click, so a second click re-opens a group the user closed. */
  focusKey?: number;
}

/** Menu items grouped by their category, groups in the order the menu first meets them. */
export function groupNav(items: { category?: string; id: string; label: string; page: string; icon: any }[]): NavGroup[] {
  const groups: NavGroup[] = [];
  for (const item of items) {
    const name = item.category || 'General';
    let g = groups.find(x => x.name === name);
    if (!g) groups.push(g = { name, items: [] });
    g.items.push(item);
  }
  return groups;
}

const Chevron: React.FC<{ open: boolean; color: string }> = ({ open, color }) => (
  <Box component="svg" viewBox="0 0 24 24" sx={{ width: 16, height: 16, flexShrink: 0, fill: color, opacity: 0.7,
                                                 transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'none' }}>
    <path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
  </Box>
);

const NavGroupList: React.FC<Props> = ({ groups, activePage, onPageChange, theme, focusGroup, focusKey }) => {
  const shown = groups.filter(g => g.items.length > 0);
  const groupOf = (page: string) => shown.find(g => g.items.some(i => i.page === page))?.name;
  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    const first = shown.find(g => g.items.length > 1)?.name;
    const current = groupOf(activePage);
    return Object.fromEntries([first, current].filter(Boolean).map(n => [n as string, true]));
  });

  // Moving to a page opens its group, so the highlighted page is never hidden.
  // Keyed on the group too: the menu can fill in after the first paint (the
  // signed-in role arrives and staff pages appear), moving the page into a group.
  const activeGroup = groupOf(activePage);
  useEffect(() => {
    if (activeGroup) setOpen(prev => (prev[activeGroup] ? prev : { ...prev, [activeGroup]: true }));
  }, [activePage, activeGroup]);

  useEffect(() => {
    if (!focusGroup) return;
    setOpen(prev => ({ ...prev, [focusGroup]: true }));
    if (typeof document !== 'undefined') {
      const el = document.querySelector(`[data-nav-group="${CSS.escape(focusGroup)}"]`);
      if (el && 'scrollIntoView' in el) (el as HTMLElement).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [focusGroup, focusKey]);

  const ink = sidebarInk(theme);
  const radius = `${Math.max(8, (theme.borderRadius ?? 12) * 0.75)}px`;
  // The current page is filled with the brand colour, the way the design shows it.
  const onPrimary = contrastRatio('#ffffff', theme.primary) !== null && (contrastRatio('#ffffff', theme.primary) as number) < 3
    ? '#111827' : '#ffffff';
  const focusRing = { '&:focus-visible': { outline: `2px solid ${theme.primary}`, outlineOffset: 1 } };
  // An idea that names its own selected/hover colour (a solid one, e.g. a
  // light lavender on a navy menu): the current page and the hover take it,
  // with words that read on it. The designs' own translucent tints keep the
  // brand-filled current page.
  // The look's light sidebar sets sidebarActive to the brand colour itself
  // (PreviewConfig.lightSidebar, page_assembler._light_sidebar) for the current
  // page's pill. Used as the open group's fill and the hover too it drew solid
  // brand blocks (§14.2); those take a ~10 % brand tint with brand words, as the
  // build's workspace menu keeps its group headers light.
  const brandSolid = String(theme.sidebarActive || '').toLowerCase() === String(theme.primary || '').toLowerCase()
    && /^#[0-9a-fA-F]{6}$/.test(String(theme.primary || ''));
  const solidActive = !brandSolid && /^#[0-9a-fA-F]{6}$/.test(String(theme.sidebarActive || ''));
  const wash = navWash(theme);
  const onActive = (() => {
    if (!solidActive) return theme.sidebarText;
    const cands = [theme.sidebarText, theme.sidebar, '#0F172A', '#FFFFFF'];
    let best = cands[0], score = -1;
    for (const c of cands) {
      const r = contrastRatio(c, theme.sidebarActive);
      if (r !== null && r > score) { best = c; score = r; }
    }
    return best;
  })();
  const selectedBg = solidActive ? theme.sidebarActive : theme.primary;
  const onSelected = solidActive ? onActive : onPrimary;
  const hoverInk = solidActive ? { '& .MuiTypography-root': { color: onActive }, '& svg path': { fill: onActive } } : {};

  const row = (item: NavGroupItem, nested: boolean) => {
    const active = activePage === item.page;
    const ink2 = active ? onSelected : theme.sidebarText;
    return (
      <Box key={item.id} role="link" tabIndex={0} aria-current={active ? 'page' : undefined}
           onClick={() => onPageChange(item.page)}
           onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPageChange(item.page); } }}
           sx={{ mx: 1.25, mb: 0.4, py: nested ? 0.9 : 1, pr: 1.5, pl: nested ? 2 : 1.5,
                 display: 'flex', alignItems: 'center', gap: 1.4, cursor: 'pointer', borderRadius: radius,
                 backgroundColor: active ? selectedBg : 'transparent',
                 boxShadow: active ? `0 4px 12px ${selectedBg}40` : 'none',
                 transition: 'background-color 0.15s, box-shadow 0.15s',
                 '&:hover': { backgroundColor: active ? selectedBg : wash, ...hoverInk }, ...focusRing }}>
        {getNavIcon(item.icon as any, ink2, nested ? 18 : 20)}
        <Typography sx={{ fontSize: nested ? '0.86rem' : '0.92rem', fontWeight: active ? 600 : (nested ? 450 : 600),
                          fontFamily: theme.fontFamily, color: ink2, opacity: active ? 1 : 0.92, whiteSpace: 'nowrap',
                          overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
          {item.label}
        </Typography>
      </Box>
    );
  };

  let seenGroup = false;
  let dividerDone = false;
  return (
    <Box component="nav" aria-label="Main menu" sx={{ display: 'flex', flexDirection: 'column', py: 0.5 }}>
      {shown.map(group => {
        if (group.items.length === 1) {
          // Single links sit below the dropdowns, after a rule, as in the design.
          const rule = seenGroup && !dividerDone;
          if (rule) dividerDone = true;
          return (
            <Box key={group.name} data-nav-group={group.name}>
              {rule && <Box sx={{ height: '1px', mx: 2.5, my: 1.25, backgroundColor: theme.sidebarText, opacity: 0.14 }} />}
              {row(group.items[0], false)}
            </Box>
          );
        }
        seenGroup = true;
        const isOpen = !!open[group.name];
        const holdsActive = group.items.some(i => i.page === activePage);
        const toggle = () => setOpen(prev => ({ ...prev, [group.name]: !prev[group.name] }));
        return (
          <Box key={group.name} data-nav-group={group.name} sx={{ mb: 0.75 }}>
            <Box role="button" tabIndex={0} aria-expanded={isOpen} onClick={toggle}
                 onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }}
                 sx={{ mx: 1.25, mb: 0.5, py: 1.1, px: 1.5, display: 'flex', alignItems: 'center', gap: 1.4, cursor: 'pointer',
                       borderRadius: radius, transition: 'background-color 0.15s',
                       backgroundColor: holdsActive ? wash : 'transparent',
                       '&:hover': { backgroundColor: wash, ...hoverInk }, ...focusRing }}>
              {getNavIcon(group.items[0].icon as any, holdsActive ? (solidActive ? onActive : ink.active) : theme.sidebarText, 20)}
              <Typography sx={{ flex: 1, minWidth: 0, fontSize: '0.95rem', fontWeight: 700, fontFamily: theme.fontFamily,
                                color: holdsActive ? (solidActive ? onActive : ink.active) : theme.sidebarText, whiteSpace: 'nowrap',
                                overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {groupLabel(group.name)}
              </Typography>
              <Chevron open={isOpen} color={theme.sidebarText} />
            </Box>
            <Collapse in={isOpen} timeout={180} unmountOnExit>
              <Box sx={{ pl: 1.5 }}>
                {group.items.map(item => row(item, true))}
              </Box>
            </Collapse>
          </Box>
        );
      })}
    </Box>
  );
};

export default NavGroupList;
