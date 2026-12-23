/**
 * Dual Panel Layout — a 272px sidebar (brand, every section as a collapsible
 * group, the signed-in user) that folds into a 56px icon rail; content beside it.
 * An icon on the rail opens the sidebar at its group.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Avatar, Box, Typography, IconButton, Tooltip } from '@mui/material';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import CloseIcon from '@mui/icons-material/Close';
import { LayoutProps, NavCategory, CategorizedNavItem } from './types';
import { getNavIcon, navWash, sidebarInk } from './navUtils';
import PreviewBrandMark from '../../shared/PreviewBrandMark';
import NavGroupList, { groupLabel } from './NavGroupList';
import { glassGlow, landingGlow, landingGlows } from '../../shared/glassLook';

/** A #RRGGBB light enough for dark words (relative luminance > 0.6). */
function isLightHex(c: string): boolean {
  const m = /^#([0-9a-fA-F]{6})$/.exec(String(c || ''));
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const lin = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255) > 0.6;
}


const DualPanelLayout: React.FC<LayoutProps> = ({
  config,
  theme,
  isDark,
  activePage,
  isPublicPage,
  onPageChange,
  navigation,
  categorizedNavigation,
  renderPage,
  designSwitcher,
  renderActionBar,
  selectedPatient,
  isDialog,
  onClose,
  onExpandFullscreen,
  onOpenNewWindow,
}) => {
  // the app's own menu sections, in the order the menu has them
  const CATEGORY_ORDER: NavCategory[] = Array.from(new Set(categorizedNavigation.map(i => i.category)));
  const [expandedCategory, setExpandedCategory] = useState<NavCategory | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [collapsed, setCollapsed] = useState(false);

  // The narrow side panel shows the app exactly as the new window does: the
  // same sidebar layout drawn on a desktop-wide canvas and scaled down to fit.
  // It used to swap the sidebar for a row of tabs, so the panel and the window
  // looked like two different apps once signed in.
  // 1024 rather than the window's 1280: the same layout, with text about a
  // quarter larger in a ~470px panel. The reader can zoom from there.
  const DESKTOP_WIDTH = 1024;
  const ZOOM_MIN = 0.3;
  const ZOOM_MAX = 1;
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [host, setHost] = useState({ width: 0, height: 0 });
  /** null = fit the panel's width; a number = the reader's own zoom. */
  const [zoom, setZoom] = useState<number | null>(null);
  const fitCanvas = !isDialog && !isPublicPage;
  useEffect(() => {
    const el = canvasHostRef.current;
    if (!fitCanvas || !el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      setHost({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitCanvas]);
  const fitScale = host.width ? Math.min(1, host.width / DESKTOP_WIDTH) : 1;
  const scale = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom ?? fitScale));
  const zoomBy = (step: number) => setZoom(z => Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, (z ?? fitScale) + step)) * 100) / 100);
  // Ctrl / Cmd + wheel zooms the app inside the panel, not the whole page.
  useEffect(() => {
    const el = canvasHostRef.current;
    if (!fitCanvas || !el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 0.05 : -0.05);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitCanvas, fitScale]);

  const publicPages = ([] as { id: string; label: string; page: string; icon: string }[]);

  // Group nav by category
  const groupedNav: Record<NavCategory, CategorizedNavItem[]> = Object.fromEntries(
    CATEGORY_ORDER.map(c => [c, [] as CategorizedNavItem[]]));
  categorizedNavigation.forEach(item => {
    if (groupedNav[item.category]) groupedNav[item.category].push(item);
  });

  // Find which category the active page belongs to
  const activeCategory = categorizedNavigation.find(i => i.page === activePage)?.category as NavCategory | undefined;

  // The landing's glass look inside the app (§16 2.4–2.5): a pale page with
  // soft glows in the brand colours behind everything, and the sidebar and top
  // bar as light glass over it. Only on a light sidebar; an idea's own dark
  // sidebar keeps its solid colour.
  const glassy = !isDark && isLightHex(theme.sidebar);
  const brandTile = glassy
    ? { background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary || theme.primary})`, boxShadow: `0 8px 20px ${theme.primary}40` }
    : { background: theme.headerGradient };
  const sideGlass = glassy
    ? { backgroundColor: 'rgba(255,255,255,.72)', backdropFilter: 'blur(18px) saturate(160%)', WebkitBackdropFilter: 'blur(18px) saturate(160%)',
        borderRight: '1px solid rgba(255,255,255,.85)', boxShadow: '1px 0 0 rgba(15,23,42,.05)' }
    : { backgroundColor: theme.sidebar, borderRight: `1px solid ${theme.border}` };

  // Thin sidebar scrollbar: a 6px pill in the sidebar's text colour, shown on hover,
  // no track and no arrow buttons, so it matches any sidebar theme.
  const sidebarThumb = `color-mix(in srgb, ${theme.sidebarText} 28%, transparent)`;
  const sidebarThumbHover = `color-mix(in srgb, ${theme.sidebarText} 50%, transparent)`;
  const sidebarScrollSx = {
    scrollbarWidth: 'thin',
    scrollbarColor: 'transparent transparent',
    '&:hover': { scrollbarColor: `${sidebarThumb} transparent` },
    '&::-webkit-scrollbar': { width: 6, height: 6 },
    '&::-webkit-scrollbar-track': { background: 'transparent', margin: '4px 0' },
    '&::-webkit-scrollbar-button': { display: 'none', width: 0, height: 0 },
    '&::-webkit-scrollbar-thumb': { background: 'transparent', borderRadius: 999 },
    '&:hover::-webkit-scrollbar-thumb': { background: sidebarThumb },
    '&::-webkit-scrollbar-thumb:hover': { background: sidebarThumbHover },
  } as const;

  const renderHeader = () => {
    if (isDialog) {
      return (
        null
      );
    }
    return (
      <Box sx={{ backgroundColor: isDark ? '#1a1a2e' : '#f8f8f8', borderBottom: `1px solid ${isDark ? '#333' : '#e0e0e0'}`, px: 1.5, py: 0.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, color: isDark ? '#e2e8f0' : '#333', fontFamily: theme.fontFamily, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', mr: 1 }}>{config.appName}</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          {designSwitcher}
          {onOpenNewWindow && <Tooltip title="Open in new window"><IconButton size="small" onClick={onOpenNewWindow} sx={{ color: isDark ? '#94A3B8' : '#666' }}><OpenInNewIcon fontSize="small" /></IconButton></Tooltip>}
          {onExpandFullscreen && <Tooltip title="Full screen preview"><IconButton size="small" onClick={onExpandFullscreen} sx={{ color: isDark ? '#94A3B8' : '#666' }}><FullscreenIcon fontSize="small" /></IconButton></Tooltip>}
        </Box>
      </Box>
    );
  };

  // Icon rail (always visible)
  const renderIconRail = () => {
    if (isPublicPage || !collapsed) return null;
    return (
      <Box sx={{ width: 56, ...sideGlass, position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0, py: 1 }}>
        {/* Logo */}
        <PreviewBrandMark logoUrl={config.logoUrl} logoMark={config.logoMark} alt={config.appName} sx={{ width: 32, height: 32, borderRadius: `${theme.borderRadius / 2}px`, ...brandTile, display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1.5, flexShrink: 0 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM10 4h4v2h-4V4zm6 11h-3v3h-2v-3H8v-2h3v-3h2v3h3v2z" fill="#fff"/></svg>
        </PreviewBrandMark>

        <Tooltip title="Expand menu" placement="right" arrow>
          <IconButton size="small" aria-label="Expand menu" onClick={() => setCollapsed(false)} sx={{ color: theme.sidebarText, mb: 1 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M5.59 7.41 10.18 12l-4.59 4.59L7 18l6-6-6-6zM12.59 7.41 17.18 12l-4.59 4.59L14 18l6-6-6-6z"/></svg>
          </IconButton>
        </Tooltip>

        {/* Category icons */}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, overflow: 'auto', width: '100%', ...sidebarScrollSx }}>
          {CATEGORY_ORDER.map(cat => {
            const items = groupedNav[cat];
            if (items.length === 0) return null;
            const isActive = activeCategory === cat;
            const firstItem = items[0];
            return (
              <Tooltip key={cat} title={groupLabel(cat)} placement="right" arrow>
                <Box
                  onClick={() => { setExpandedCategory(cat); setFocusKey(k => k + 1); setCollapsed(false); }}
                  sx={{
                    width: 36, height: 36, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                    backgroundColor: isActive ? navWash(theme) : 'transparent',
                    transition: 'all 0.15s',
                    '&:hover': { backgroundColor: navWash(theme) },
                  }}
                >
                  {getNavIcon(firstItem.icon, isActive ? sidebarInk(theme).active : theme.sidebarText, 18)}
                </Box>
              </Tooltip>
            );
          })}

          <Box sx={{ width: 28, height: '1px', flexShrink: 0, backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : theme.border, my: 0.5 }} />

          {/* Public page icons */}
          {publicPages.map(pub => {
            const isActive = activePage === pub.id;
            return (
              <Tooltip key={pub.id} title={pub.label} placement="right" arrow>
                <Box
                  onClick={() => onPageChange(pub.id)}
                  sx={{
                    width: 36, height: 36, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                    backgroundColor: isActive ? navWash(theme) : 'transparent',
                    '&:hover': { backgroundColor: navWash(theme) },
                  }}
                >
                  {getNavIcon(pub.icon, isActive ? sidebarInk(theme).active : theme.sidebarText, 16)}
                </Box>
              </Tooltip>
            );
          })}
        </Box>

        {/* User avatar */}
        <Box role="button" aria-label="Account" onClick={(e: React.MouseEvent<HTMLElement>) => config.onAccount?.(e.currentTarget)} sx={{ width: 28, height: 28, borderRadius: '50%', background: theme.headerGradient, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '0.6rem', fontWeight: 600, flexShrink: 0, mt: 1, cursor: 'pointer' }}>
          {config.userDisplayName.split(' ').map(n => n[0]).join('')}
        </Box>
      </Box>
    );
  };

  // The open sidebar: brand, every section as a collapsible group, the user
  const renderDetailPanel = () => {
    if (isPublicPage || collapsed) return null;
    const groups = CATEGORY_ORDER.map(cat => ({ name: cat, items: groupedNav[cat] || [] }));
    const line = isDark ? 'rgba(255,255,255,0.08)' : theme.border;
    return (
      <Box sx={{
        width: 272, ...sideGlass, position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', flexShrink: 0,
        overflow: 'hidden',
      }}>
        {/* Brand */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, pt: 2, pb: 1.5, flexShrink: 0 }}>
          <PreviewBrandMark logoUrl={config.logoUrl} logoMark={config.logoMark} alt={config.appName} sx={{ width: 42, height: 42, borderRadius: `${Math.max(10, theme.borderRadius)}px`, ...brandTile, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM10 4h4v2h-4V4zm6 11h-3v3h-2v-3H8v-2h3v-3h2v3h3v2z" fill="#fff"/></svg>
          </PreviewBrandMark>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: '1.08rem', fontWeight: 700, lineHeight: 1.2, color: theme.sidebarText, fontFamily: theme.fontFamily, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {config.appName}
            </Typography>
            {config.tagline && (
              <Typography sx={{ fontSize: '0.72rem', color: theme.sidebarText, opacity: 0.7, fontFamily: theme.fontFamily, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {config.tagline}
              </Typography>
            )}
          </Box>
          <Tooltip title="Collapse menu" arrow>
            <IconButton size="small" aria-label="Collapse menu" onClick={() => setCollapsed(true)}
                        sx={{ color: theme.sidebarText, backgroundColor: navWash(theme), borderRadius: '8px', '&:hover': { backgroundColor: navWash(theme), opacity: 0.85 } }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.41 16.59 13.82 12l4.59-4.59L17 6l-6 6 6 6zM11.41 16.59 6.82 12l4.59-4.59L10 6l-6 6 6 6z"/></svg>
            </IconButton>
          </Tooltip>
        </Box>

        {/* Menu */}
        <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', py: 0.5, ...sidebarScrollSx }}>
          <NavGroupList groups={groups} activePage={activePage} onPageChange={onPageChange} theme={theme} focusGroup={expandedCategory} focusKey={focusKey} />
        </Box>

        {/* Signed-in user */}
        <Box sx={{ p: 1.5, borderTop: `1px solid ${line}`, flexShrink: 0 }}>
          <Box role="button" aria-label="Account" onClick={(e: React.MouseEvent<HTMLElement>) => config.onAccount?.(e.currentTarget)} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, borderRadius: `${Math.max(10, theme.borderRadius)}px`, cursor: 'pointer', border: `1px solid ${line}`, '&:hover': { backgroundColor: navWash(theme) } }}>
            <Avatar sx={{ width: 38, height: 38, fontSize: '0.8rem', fontWeight: 700, background: theme.headerGradient, color: '#fff' }}>
              {config.userDisplayName.split(' ').map(n => n[0]).join('')}
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.86rem', fontWeight: 600, color: theme.sidebarText, fontFamily: theme.fontFamily, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{config.userDisplayName}</Typography>
              <Typography sx={{ fontSize: '0.72rem', color: theme.sidebarText, opacity: 0.7, fontFamily: theme.fontFamily, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{config.userRole}</Typography>
            </Box>
            <svg width="18" height="18" viewBox="0 0 24 24" fill={theme.sidebarText} style={{ opacity: 0.6, flexShrink: 0 }}><path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z"/></svg>
          </Box>
        </Box>
      </Box>
    );
  };

  // Inline tabs for non-dialog mode
  const renderInlineTabs = () => {
    if (isPublicPage || isDialog) return null;
    const allItems = [...navigation, ...publicPages];
    return (
      <Box sx={{ display: 'flex', overflowX: 'auto', borderBottom: `1px solid ${theme.border}`, backgroundColor: theme.surface, flexShrink: 0, '&::-webkit-scrollbar': { height: 3 }, '&::-webkit-scrollbar-thumb': { backgroundColor: '#ccc', borderRadius: 2 } }}>
        {allItems.map(item => {
          const isActive = activePage === item.page;
          return (
            <Box key={item.id} onClick={() => onPageChange(item.page)} sx={{ px: 1.5, py: 0.8, display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer', whiteSpace: 'nowrap', borderBottom: isActive ? `2px solid ${theme.primary}` : '2px solid transparent', color: isActive ? theme.primary : theme.textSecondary, fontSize: '0.72rem', fontWeight: isActive ? 600 : 400, fontFamily: theme.fontFamily, transition: 'all 0.15s', '&:hover': { color: theme.primary, backgroundColor: navWash(theme) } }}>
              {getNavIcon(item.icon, isActive ? theme.primary : theme.textSecondary, 14)}
              {item.label}
            </Box>
          );
        })}
      </Box>
    );
  };

  // Top bar with breadcrumb
  const renderTopBar = () => {
    if (isPublicPage) return null;
    const pageLabel = navigation.find(n => n.page === activePage)?.label || 'Dashboard';
    return (
      <Box sx={{ px: 2.5, py: 1.2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0, position: 'relative', zIndex: 1,
                 ...(glassy
                   ? { backgroundColor: 'rgba(255,255,255,.62)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderBottom: '1px solid rgba(15,23,42,.06)' }
                   : { backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}` }) }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: theme.text, fontFamily: theme.fontFamily }}>{pageLabel}</Typography>
          {selectedPatient && (
            <>
              <Typography sx={{ fontSize: '0.72rem', color: theme.textSecondary }}>/</Typography>
              <Typography sx={{ fontSize: '0.72rem', color: theme.text, fontWeight: 500, fontFamily: theme.fontFamily }}>{selectedPatient.fullName}</Typography>
            </>
          )}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          {config.complianceBadges.slice(0, 2).map(badge => (
            <Box key={badge} sx={{ px: 1, py: 0.2, borderRadius: '10px', backgroundColor: `${theme.success}15`, fontSize: '0.62rem', fontWeight: 600, color: theme.success, fontFamily: theme.fontFamily }}>{badge}</Box>
          ))}
          <Box sx={{ cursor: 'pointer', color: theme.textSecondary, position: 'relative' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>
          </Box>
        </Box>
      </Box>
    );
  };

  // The signed-in app: sidebar (or rail), top bar, page.
  const pageGlows = landingGlows((config as any)?.welcomeVariant);
  const renderAppBody = () => (
    <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden', height: '100%', position: 'relative', backgroundColor: theme.background }}>
      {glassy && (
        // soft brand glows behind the glass; faint (~15 %) so words on the page keep their contrast
        <>
          {/* the landing's own pastel glows (glassLook.landingGlows), so inside pages share its light */}
          <Box aria-hidden sx={{ ...landingGlow(pageGlows[0]), top: -180, left: 140, width: 560, height: 560 }} />
          <Box aria-hidden sx={{ ...landingGlow(pageGlows[1], 0.26), bottom: -200, right: -140, width: 600, height: 600 }} />
          <Box aria-hidden sx={{ ...landingGlow(pageGlows[2], 0.18), top: '38%', right: '22%', width: 380, height: 380 }} />
          <Box aria-hidden sx={{ ...glassGlow(theme.primary, '14'), bottom: -160, left: 60, width: 420, height: 420 }} />
        </>
      )}
      {renderIconRail()}
      {renderDetailPanel()}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative', zIndex: 1 }}>
        {renderTopBar()}
        <Box sx={{ flex: 1, overflow: 'auto', backgroundColor: glassy ? 'transparent' : theme.background }}>{renderPage()}</Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {renderHeader()}
      {fitCanvas ? (
        <Box sx={{ flex: 1, position: 'relative', minHeight: 0 }}>
          <Box ref={canvasHostRef} sx={{ position: 'absolute', inset: 0, overflow: 'auto', backgroundColor: theme.background, ...sidebarScrollSx }}>
            {host.height > 0 && (
              // Sized to the scaled canvas, so zooming in past the panel scrolls.
              <Box sx={{ position: 'relative', width: Math.max(host.width, DESKTOP_WIDTH * scale), height: host.height - 1 }}>
                <Box sx={{
                  position: 'absolute', top: 0, left: 0,
                  width: DESKTOP_WIDTH, height: (host.height - 1) / scale,
                  transform: `scale(${scale})`, transformOrigin: 'top left',
                  display: 'flex',
                }}>
                  {renderAppBody()}
                </Box>
              </Box>
            )}
          </Box>
          {/* Zoom control */}
          <Box sx={{
            position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: 12, zIndex: 5,
            display: 'flex', alignItems: 'center', gap: 0.25, px: 0.5, py: 0.25,
            borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.95)',
            border: '1px solid rgba(0,0,0,0.08)', boxShadow: '0 4px 14px rgba(0,0,0,0.12)',
          }}>
            <Tooltip title="Zoom out"><span>
              <IconButton size="small" aria-label="Zoom out" disabled={scale <= ZOOM_MIN} onClick={() => zoomBy(-0.1)} sx={{ width: 26, height: 26, fontSize: '1rem', fontWeight: 700 }}>−</IconButton>
            </span></Tooltip>
            <Typography sx={{ minWidth: 38, textAlign: 'center', fontSize: '0.72rem', fontWeight: 600, color: '#333' }}>{Math.round(scale * 100)}%</Typography>
            <Tooltip title="Zoom in"><span>
              <IconButton size="small" aria-label="Zoom in" disabled={scale >= ZOOM_MAX} onClick={() => zoomBy(0.1)} sx={{ width: 26, height: 26, fontSize: '1rem', fontWeight: 700 }}>+</IconButton>
            </span></Tooltip>
            <Tooltip title="Fit to panel (Ctrl + scroll also zooms)">
              <Box component="button" type="button" onClick={() => setZoom(null)}
                   sx={{ ml: 0.25, px: 1, py: 0.25, border: 0, borderRadius: '999px', cursor: 'pointer', fontSize: '0.68rem', fontWeight: 600,
                         backgroundColor: zoom === null ? theme.primary : 'transparent', color: zoom === null ? '#fff' : '#333' }}>
                Fit
              </Box>
            </Tooltip>
          </Box>
        </Box>
      ) : (
        <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {isDialog ? renderAppBody() : (
            <Box sx={{ flex: 1, overflow: 'auto', backgroundColor: theme.background }}>{renderPage()}</Box>
          )}
        </Box>
      )}
      {renderActionBar()}
    </Box>
  );
};

export default DualPanelLayout;
