import React from 'react';
import { Outlet, useNavigate, useLocation, Link as RouterLink } from 'react-router-dom';
import { Box, Button, Drawer, Divider, List, ListItemButton, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip, Typography, Toolbar, IconButton, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useAppTheme } from '../hooks/useAppTheme';
import { AccessTime, AccountCircle, Add, AdminPanelSettings, AutoAwesome, CalendarMonth, CalendarViewWeek, CardMembership, Chat, Dashboard, Description, Event, EventAvailable, ExpandLess, ExpandMore, GridView, Group, HealthAndSafety, Help, Home, Image, KeyboardArrowDown, Logout, MarkEmailRead, MedicalServices, Medication, Notifications, NotificationsActive, NotificationsNone, People, Person, PrivacyTip, ReceiptLong, Search, Settings, TrackChanges, VideoCall, ViewModule, Menu as MenuIcon } from '@mui/icons-material';
import api from '../api';
import Breadcrumbs from '../components/Breadcrumbs';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { useT } from '../i18n';
import { loadSession, isStaff, isAdmin, hiddenFor } from '../auth/session';
import { Avatar, InputBase } from '@mui/material';
import { landingGlow, landingGlows } from '../shared/glassLook';

const DRAWER_WIDTH = 240;

const navGroups = [
  { group: 'Overview', items: [
      { label: 'My Home', path: '/my-home', icon: <Home />, customerOnly: true },
      { label: 'Dashboard', path: '/dashboard', icon: <Dashboard />, staffOnly: true },
    ] },
  { group: 'General', items: [
      { label: 'My subscription', path: '/my-subscription', icon: <CardMembership />, customerOnly: true },
      { label: 'Notices sent', path: '/notices-sent', icon: <MarkEmailRead />, staffOnly: true },
    ] },
  { group: 'Care', items: [
      { label: 'Care plans', path: '/care-plans', icon: <TrackChanges />, staffOnly: true },
      { label: 'Tooth chart', path: '/tooth-chart', icon: <MedicalServices />, staffOnly: true },
      { label: 'Imaging', path: '/imaging', icon: <Image />, staffOnly: true },
      { label: 'Plans & subscribers', path: '/member-plans', icon: <CardMembership />, staffOnly: true },
      { label: 'My scans', path: '/my-imaging', icon: <Image />, customerOnly: true },
      { label: 'My plan', path: '/my-plan', icon: <TrackChanges />, customerOnly: true },
      { label: 'My teeth', path: '/my-teeth', icon: <MedicalServices />, customerOnly: true },
      { label: 'My video visits', path: '/my-video-visits', icon: <VideoCall />, customerOnly: true },
      { label: 'Video visits', path: '/video-visits', icon: <VideoCall />, staffOnly: true },
    ] },
  { group: 'AI Tools', items: [
      { label: 'Assistant', path: '/assistant', icon: <AutoAwesome />, staffOnly: true },
    ] },
  { group: 'Clinical', items: [
      { label: 'Dental Images', path: '/dental-images', icon: <HealthAndSafety />, staffOnly: true },
      { label: 'Dental Records', path: '/dental-records', icon: <HealthAndSafety />, staffOnly: true },
      { label: 'Follow-Ups', path: '/follow-ups', icon: <ViewModule /> },
      { label: 'Dental Patients', path: '/patients', icon: <People />, staffOnly: true },
      { label: 'Prescriptions', path: '/prescriptions', icon: <Medication />, staffOnly: true },
    ] },
  { group: 'Billing', items: [
      { label: 'Billing & Invoices', path: '/invoices', icon: <ReceiptLong /> },
    ] },
  { group: 'Communication', items: [
      { label: 'Messages', path: '/messages', icon: <Chat /> },
    ] },
  { group: 'Workflows', items: [
      { label: 'Appointment Booking', path: '/appointment-workflow', icon: <Event /> },
      { label: 'AI Clinical Documentation', path: '/documentation', icon: <Description />, staffOnly: true },
      { label: 'Follow-ups & Reminders', path: '/followup', icon: <ViewModule /> },
      { label: 'Dental Patient Registration', path: '/patient-workflow', icon: <People /> },
      { label: 'Prescription & Billing', path: '/prescription-workflow', icon: <GridView />, staffOnly: true },
      { label: 'Dental Treatment Planning', path: '/treatment-plan-workflow', icon: <TrackChanges />, staffOnly: true },
    ] },
  { group: 'Appointments', items: [
      { label: 'Book a visit', path: '/book-visit', icon: <EventAvailable />, customerOnly: true },
      { label: 'My reminders', path: '/my-reminders', icon: <NotificationsActive />, customerOnly: true },
      { label: 'Reminders', path: '/reminders-board', icon: <NotificationsActive />, staffOnly: true },
      { label: 'Schedule', path: '/schedule-board', icon: <CalendarMonth />, staffOnly: true },
      { label: 'Working hours', path: '/working-hours', icon: <AccessTime />, staffOnly: true },
    ] },
  { group: 'Access & Roles', items: [
      { label: 'Staff Roles', path: '/staff-roles', icon: <AdminPanelSettings />, staffOnly: true, adminOnly: true },
    ] },
  { group: 'Operations', items: [
      { label: 'Roster', path: '/roster', icon: <CalendarViewWeek />, staffOnly: true },
    ] },
  { group: 'Account', items: [
      { label: 'Help', path: '/help', icon: <Help /> },
      { label: 'Notifications', path: '/notifications', icon: <Notifications /> },
      { label: 'Profile', path: '/profile', icon: <Person /> },
      { label: 'Settings', path: '/settings', icon: <Settings /> },
      { label: 'Users & Staff', path: '/users', icon: <Group />, staffOnly: true, adminOnly: true },
    ] },
  { group: 'Privacy', items: [
      { label: 'Privacy & my data', path: '/privacy', icon: <PrivacyTip /> },
      { label: 'Privacy requests', path: '/privacy-requests', icon: <AdminPanelSettings />, staffOnly: true, adminOnly: true },
    ] },
];

const ACCOUNT_PATHS: string[] = ["/help", "/notifications", "/profile", "/settings", "/users", "/privacy", "/privacy-requests"];

const MainLayout: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useT();
  // Who is signed in. Until the answer arrives — and if it never does —
  // the role is unknown and the menu fails closed (no admin screens).
  const [role, setRole] = React.useState<string | null>(null);
  React.useEffect(() => {
    let alive = true;
    loadSession().then(s => { if (alive) setRole(s.role); });
    return () => { alive = false; };
  }, []);
  const staff = isStaff(role);
  const admin = isAdmin(role);
  // this staff role's menu: the screens only other roles' actions use are left off
  const hidden = hiddenFor(role);
  const visibleGroups = React.useMemo(
    () => navGroups
      .map(g => ({ ...g, items: g.items.filter((i: any) => staff ? (!i.customerOnly && (!i.adminOnly || admin) && !hidden.includes(i.path)) : !i.staffOnly && !i.adminOnly && !hidden.includes(i.path)) }))
      .filter(g => g.items.length > 0),
    [staff, admin, role]);
  const location = useLocation();
  const theme = useTheme();
  const appTheme = useAppTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>(
    () => Object.fromEntries(navGroups.map(g => [g.group, true]))
  );
  const toggleGroup = (group: string) => setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }));

  const handleLogout = () => {
    api.post('/api/auth/logout').finally(() => {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      window.location.href = '/login';
    });
  };

  const drawerContent = (
    <>
      <Toolbar>
        {/* sidebarText, not primary: in the themes whose sidebar IS the
            primary colour the app name was drawn purple on purple and the
            top of the sidebar looked empty. */}
        <Typography variant="h6" noWrap sx={{ color: appTheme.sidebarText, fontWeight: 700, letterSpacing: 0.5, fontFamily: appTheme.fontFamily, minWidth: 0 }}>
          DentalEase
        </Typography>
      </Toolbar>
      {/* The nav scrolls, the drawer does not. With fifteen items and
          five group headers the sidebar needed 1031px and a laptop
          gives it 768 or 900, so Logout — the one control that must
          always be reachable — sat below the fold on every page. */}
      <List component="nav" sx={{ px: 0.5, flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
        {visibleGroups.map((group, gi) => (
          <React.Fragment key={group.group}>
            {/* Group header — clickable to collapse */}
            <ListItemButton onClick={() => toggleGroup(group.group)}
              sx={{ py: 0.5, px: 1.5, mt: gi > 0 ? 1 : 0 }}>
              <ListItemText primary={group.group}
                primaryTypographyProps={{ fontSize: '0.7rem', fontWeight: 700, color: appTheme.sidebarText, textTransform: 'uppercase', letterSpacing: '0.08em', sx: { opacity: 0.72 } }} />
              {/* textSecondary is the PAGE's grey; on a coloured sidebar it
                  rendered olive-on-purple and could not be read. */}
              {openGroups[group.group] ? <ExpandLess sx={{ color: appTheme.sidebarText, opacity: 0.72, fontSize: 16 }} /> : <ExpandMore sx={{ color: appTheme.sidebarText, opacity: 0.72, fontSize: 16 }} />}
            </ListItemButton>
            {/* Group items — collapsible */}
            {openGroups[group.group] && group.items.map(item => (
              <ListItemButton key={item.path}
                component={RouterLink} to={item.path}
                onClick={() => isMobile && setMobileOpen(false)}
                selected={location.pathname === item.path}
                sx={{
                  color: appTheme.sidebarText,
                  fontWeight: location.pathname === item.path ? 600 : 400,
                  backgroundColor: location.pathname === item.path ? appTheme.sidebarActive : 'transparent',
                  textDecoration: 'none',
                  '&:hover': { backgroundColor: 'rgba(255,255,255,0.05)' },
                  borderRadius: 1, mx: 1, mb: 0.3, pl: 3,
                }}>
                <ListItemIcon sx={{ color: 'inherit', minWidth: 32 }}>{item.icon}</ListItemIcon>
                <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: '0.82rem' }} />
              </ListItemButton>
            ))}
          </React.Fragment>
        ))}
      </List>
      <Box sx={{ mt: 'auto', p: 1, flexShrink: 0 }}>
        <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)', mb: 1 }} />
        <Box sx={{ px: 1, pb: 1, '&:empty': { display: 'none' } }}><LanguageSwitcher color={appTheme.sidebarText} /></Box>
        <ListItemButton onClick={handleLogout} sx={{ color: appTheme.sidebarText, borderRadius: 1, '&:hover': { backgroundColor: 'rgba(239,68,68,0.1)', color: appTheme.error } }}>
          <ListItemIcon sx={{ color: 'inherit', minWidth: 36 }}><Logout /></ListItemIcon>
          <ListItemText primary={t('auth.sign_out')} />
        </ListItemButton>
      </Box>
    </>
  );

  // ── The workspace shell ──────────────────────────────────────────────
  // The app theme's colours (APP_LOOK, or the idea's: LabConnect AI's forest
  // sidebar), so the shell is what the preview drew; the look's own values
  // stand in for any the theme leaves empty.
  const _hex = (c: unknown, fb: string): string => (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c : fb);
  // A light sidebar (the default look) takes dark words and faint grey
  // washes; a dark one (an idea's own colour) white words and white washes.
  const _sb = _hex(appTheme.sidebar, '#FFFFFF');
  // The preview's own rule (DualPanelLayout.isLightHex): relative luminance > 0.6.
  const _lin = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const _sbN = parseInt(_sb.slice(1), 16);
  const _lightSide = 0.2126 * _lin(_sbN >> 16) + 0.7152 * _lin((_sbN >> 8) & 255) + 0.0722 * _lin(_sbN & 255) > 0.6;
  const WS = {
    sidebar: _sb, sidebarText: _hex(appTheme.sidebarText, _lightSide ? '#475467' : '#D7E6E3'),
    label: _lightSide ? '#98A2B3' : '#8FB3AD', strong: _lightSide ? '#101828' : '#FFFFFF',
    active: _hex(appTheme.sidebarActive, _hex(appTheme.primary, '#4F46E5')),
    hover: _lightSide ? 'rgba(16,24,40,0.04)' : 'rgba(255,255,255,0.06)',
    well: _lightSide ? 'rgba(16,24,40,0.03)' : 'rgba(255,255,255,0.06)',
    wellHover: _lightSide ? 'rgba(16,24,40,0.06)' : 'rgba(255,255,255,0.1)',
    primary: _hex(appTheme.primary, '#4F46E5'), primaryLight: _hex(appTheme.primaryLight, '#EEF2FF'),
    secondary: _hex(appTheme.secondary, _hex(appTheme.primary, '#4F46E5')),
    page: _hex(appTheme.background, '#EEF3F2'), card: _hex(appTheme.surface, '#FFFFFF'), border: _hex(appTheme.border, '#E2E8E7'),
    text: _hex(appTheme.text, '#10201F'), muted: _hex(appTheme.textSecondary, '#5B6B69'),
    font: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  };
  // The landing's glass look inside the app (§16 2.4-2.7, as the preview's
  // DualPanelLayout): on a light sidebar, faint brand glows behind the page,
  // the sidebar and top bar as light glass, the logo tile a brand gradient.
  // A dark sidebar (an idea's own colour) keeps its solid look.
  const GLASS = _lightSide;
  // the landing this app shows (welcome variant 5): its glow colours
  const PAGE_GLOWS = landingGlows(5);
  const glow = (c: string, a: string) => ({ position: 'fixed' as const, borderRadius: '50%', filter: 'blur(60px)', pointerEvents: 'none' as const,
                                            zIndex: 0, background: `radial-gradient(circle, ${c}${a}, transparent 70%)` });
  const SIDEBAR_WIDTH = 264;
  // The signed-in user's name, for the card at the foot of the sidebar.
  const [me, setMe] = React.useState<string>('');
  React.useEffect(() => {
    let alive = true;
    api.get('/api/auth/me').then((r: any) => {
      const d: any = r?.data ?? {};
      const u: any = d.user ?? d;
      const full = [u?.first_name, u?.last_name].filter(Boolean).join(' ');
      const name = u?.full_name || u?.name || full || u?.username || String(u?.email || '').split('@')[0];
      if (alive && name) setMe(String(name));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const [userMenu, setUserMenu] = React.useState<HTMLElement | null>(null);
  const [query, setQuery] = React.useState('');
  const roleLabel = role ? role.replace(/[_-]+/g, ' ').replace(/(^|\s)\S/g, s => s.toUpperCase()) : '';
  // customers get their own role's workspace, staff and admins the staff one
  const workspace = !role ? 'Workspace' : staff ? 'Staff workspace' : roleLabel + ' workspace';
  const shownName = me || roleLabel || 'Account';
  const menuItems = visibleGroups.flatMap(g => g.items) as any[];
  const homeItem = menuItems[0];
  const current = menuItems.find(i => location.pathname === i.path)
    || menuItems.find(i => i.path !== '/' && location.pathname.startsWith(i.path + '/'));
  const lastSeg = location.pathname.split('/').filter(Boolean).pop() || '';
  const pageTitle = current?.label || lastSeg.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const searchWords = menuItems.slice(1, 4).map(i => String(i.label).toLowerCase());
  const searchHint = searchWords.length ? 'Search ' + searchWords.join(', ') + '…' : 'Search…';
  const runSearch = () => {
    const q = query.trim().toLowerCase();
    if (!q) return;
    const hit = menuItems.find(i => String(i.label).toLowerCase().includes(q));
    if (hit) { navigate(hit.path); setQuery(''); if (isMobile) setMobileOpen(false); }
  };
  const navLink = (item: any) => {
    const on = !!current && current.path === item.path;
    return (
      <ListItemButton key={item.path} component={RouterLink} to={item.path}
        onClick={() => isMobile && setMobileOpen(false)}
        aria-current={on ? 'page' : undefined}
        sx={{ color: on ? '#FFFFFF' : WS.sidebarText, bgcolor: on ? WS.active : 'transparent',
              borderRadius: '10px', mx: 1.5, mb: 0.25, py: 0.9, px: 1.5,
              '&:hover': { bgcolor: on ? WS.active : WS.hover } }}>
        <ListItemIcon sx={{ color: 'inherit', minWidth: 32, '& svg': { fontSize: 20 } }}>{item.icon}</ListItemIcon>
        <ListItemText primary={item.label}
          primaryTypographyProps={{ fontSize: 14, fontWeight: on ? 600 : 500, lineHeight: 1.3, fontFamily: WS.font }} />
      </ListItemButton>
    );
  };
  const workspaceNav = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', bgcolor: WS.sidebar, color: WS.sidebarText, fontFamily: WS.font }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2.5, pt: 2.5, pb: 2, flexShrink: 0 }}>
        <Box sx={{ width: 40, height: 40, borderRadius: '12px', color: '#FFFFFF', flexShrink: 0,
                   ...(GLASS ? { background: `linear-gradient(135deg, ${WS.primary}, ${WS.secondary})`, boxShadow: `0 8px 20px ${WS.primary}40` }
                             : { bgcolor: WS.active }),
                   display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Add />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ color: WS.strong, fontWeight: 700, fontSize: 16, lineHeight: 1.25, fontFamily: WS.font }}>{'DentalEase'}</Typography>
          <Typography noWrap sx={{ color: WS.label, fontSize: 12.5, fontFamily: WS.font }}>{workspace}</Typography>
        </Box>
      </Box>
      <Box component="nav" sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', pb: 2,
        // Thin sidebar scrollbar, as in the app preview (DualPanelLayout): a
        // 6px pill in the sidebar text colour, shown on hover, no track and
        // no arrow buttons -- not the browser's grey bar on the dark sidebar.
        scrollbarWidth: 'thin',
        scrollbarColor: 'transparent transparent',
        '&:hover': { scrollbarColor: `color-mix(in srgb, ${WS.sidebarText} 28%, transparent) transparent` },
        '&::-webkit-scrollbar': { width: 6, height: 6 },
        '&::-webkit-scrollbar-track': { background: 'transparent', margin: '4px 0' },
        '&::-webkit-scrollbar-button': { display: 'none', width: 0, height: 0 },
        '&::-webkit-scrollbar-thumb': { background: 'transparent', borderRadius: 999 },
        '&:hover::-webkit-scrollbar-thumb': { background: `color-mix(in srgb, ${WS.sidebarText} 28%, transparent)` },
        '&::-webkit-scrollbar-thumb:hover': { background: `color-mix(in srgb, ${WS.sidebarText} 50%, transparent)` } }}>
        {visibleGroups.map((group, gi) => {
          // a lone item named like its section needs no label above it
          const lone = group.items.length === 1 && String(group.items[0].label).toLowerCase() === String(group.group).toLowerCase();
          const open = lone || openGroups[group.group] !== false;
          return (
            <React.Fragment key={group.group}>
              {lone ? (gi > 0 ? <Box sx={{ height: 8 }} /> : null) : (
                <Box component="button" type="button" onClick={() => toggleGroup(group.group)} aria-expanded={open}
                  sx={{ all: 'unset', boxSizing: 'border-box', width: '100%', display: 'flex', alignItems: 'center', cursor: 'pointer',
                        px: 3, pt: gi > 0 ? 2.5 : 1, pb: 1, color: WS.label, fontFamily: WS.font, fontSize: 11, fontWeight: 600,
                        letterSpacing: '0.08em', textTransform: 'uppercase',
                        '&:focus-visible': { outline: `2px solid ${WS.active}`, outlineOffset: -2 } }}>
                  <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{group.group}</Box>
                  {open ? null : <ExpandMore sx={{ fontSize: 16 }} />}
                </Box>
              )}
              {open && group.items.map(navLink)}
            </React.Fragment>
          );
        })}
      </Box>
      <Box sx={{ p: 1.5, flexShrink: 0 }}>
        <Box component="button" type="button" aria-label="Account" onClick={(e: React.MouseEvent<HTMLElement>) => setUserMenu(e.currentTarget)}
          sx={{ all: 'unset', boxSizing: 'border-box', width: '100%', display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25,
                borderRadius: '12px', bgcolor: WS.well, cursor: 'pointer',
                '&:hover': { bgcolor: WS.wellHover } }}>
          <Avatar sx={{ width: 36, height: 36, bgcolor: WS.primaryLight, color: WS.primary, fontSize: 15, fontWeight: 700 }}>
            {shownName.charAt(0).toUpperCase()}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ color: WS.strong, fontSize: 14, fontWeight: 600, fontFamily: WS.font }}>{shownName}</Typography>
            <Typography noWrap sx={{ color: WS.label, fontSize: 12, fontFamily: WS.font }}>{roleLabel || 'Signed in'}</Typography>
          </Box>
          <KeyboardArrowDown sx={{ fontSize: 18, color: WS.label }} />
        </Box>
      </Box>
    </Box>
  );
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: WS.page, fontFamily: WS.font, overflowX: 'hidden', position: 'relative' }}>
      {/* the landing's own pastel glows (shared/glassLook landingGlows), so inside pages share its light */}
      {GLASS && <Box aria-hidden sx={{ ...landingGlow(PAGE_GLOWS[0]), position: 'fixed', top: -180, left: 220, width: 560, height: 560 }} />}
      {GLASS && <Box aria-hidden sx={{ ...landingGlow(PAGE_GLOWS[1], 0.26), position: 'fixed', bottom: -200, right: -140, width: 600, height: 600 }} />}
      {GLASS && <Box aria-hidden sx={{ ...landingGlow(PAGE_GLOWS[2], 0.18), position: 'fixed', top: '38%', right: '22%', width: 380, height: 380 }} />}
      {GLASS && <Box aria-hidden sx={{ ...glow(WS.primary, '14'), bottom: -160, left: 180, width: 420, height: 420 }} />}
      <Drawer
        variant={isMobile ? 'temporary' : 'permanent'}
        open={isMobile ? mobileOpen : true}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{ width: isMobile ? 0 : SIDEBAR_WIDTH, flexShrink: 0,
              '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH, boxSizing: 'border-box', border: 0,
                                      borderRight: _lightSide ? `1px solid ${WS.border}` : 0, bgcolor: WS.sidebar, overflow: 'hidden',
                                      ...(GLASS ? { bgcolor: 'rgba(255,255,255,.72)', backdropFilter: 'blur(18px) saturate(160%)',
                                                    WebkitBackdropFilter: 'blur(18px) saturate(160%)' } : {}) } }}>
        {workspaceNav}
      </Drawer>
      <Menu anchorEl={userMenu} open={!!userMenu} onClose={() => setUserMenu(null)}
            anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Box sx={{ px: 2, py: 1, '&:empty': { display: 'none' } }}><LanguageSwitcher /></Box>
        <MenuItem onClick={handleLogout}>
          <ListItemIcon><Logout /></ListItemIcon>
          <ListItemText primary={t('auth.sign_out')} />
        </MenuItem>
      </Menu>
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', position: 'relative', zIndex: 1 }}>
        <Box component="header" sx={{ position: 'sticky', top: 0, zIndex: 1100, height: 64, flexShrink: 0,
                                      px: { xs: 1.5, md: 3 }, display: 'flex', alignItems: 'center', gap: 1.5,
                                      bgcolor: WS.card, borderBottom: `1px solid ${WS.border}`,
                                      ...(GLASS ? { bgcolor: 'rgba(255,255,255,.62)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
                                                    borderBottom: '1px solid rgba(15,23,42,.06)' } : {}) }}>
          {isMobile && (
            <IconButton aria-label={t('nav.open_menu')} onClick={() => setMobileOpen(true)} sx={{ color: WS.text }}>
              <MenuIcon />
            </IconButton>
          )}
          <Box component="nav" aria-label="Breadcrumb"
               sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 1, fontSize: 14, fontFamily: WS.font }}>
            <Box component={RouterLink} to={homeItem ? homeItem.path : '/'}
                 sx={{ color: WS.muted, textDecoration: 'none', flexShrink: 0, '&:hover': { color: WS.text } }}>Home</Box>
            {pageTitle && <Box component="span" sx={{ color: WS.muted, flexShrink: 0 }}>/</Box>}
            {pageTitle && (
              <Box component="span" sx={{ color: WS.text, fontWeight: 600, minWidth: 0, overflow: 'hidden',
                                          textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pageTitle}</Box>
            )}
          </Box>
          <Box component="form" role="search" onSubmit={(e: React.FormEvent) => { e.preventDefault(); runSearch(); }}
               sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 1, width: { sm: 220, md: 300 }, height: 40,
                     px: 1.5, border: `1px solid ${WS.border}`, borderRadius: '10px', bgcolor: WS.page }}>
            <Search sx={{ fontSize: 20, color: WS.muted }} />
            <InputBase value={query} onChange={e => setQuery(e.target.value)} placeholder={searchHint}
                       inputProps={{ 'aria-label': 'Search' }}
                       sx={{ flex: 1, minWidth: 0, fontSize: 14, fontFamily: WS.font, color: WS.text }} />
          </Box>
          <IconButton aria-label="Notifications" onClick={() => navigate('/notifications')}
                      sx={{ width: 40, height: 40, flexShrink: 0, border: `1px solid ${WS.border}`, borderRadius: '10px', color: WS.text }}>
            <NotificationsNone sx={{ fontSize: 20 }} />
          </IconButton>
        </Box>
        <Box component="main" sx={{ flex: 1, minWidth: 0, overflowX: 'hidden', bgcolor: GLASS ? 'transparent' : WS.page, p: { xs: 2, md: 3 } }}>
          {/* page notice */}
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
};

export default MainLayout;
