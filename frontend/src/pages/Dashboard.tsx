import React, { useState, useEffect } from 'react';
import { Box, Typography, Grid, Paper, CircularProgress, Alert } from '@mui/material';
import { useAppTheme } from '../hooks/useAppTheme';
import api from '../api';
import * as dashSession from '../auth/session';
import { Link as RouterLink } from 'react-router-dom';
import ActionButton from '@mui/material/Button';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import StatusChip from '../components/StatusChip';
import { t, fmtDate, fmtNumber } from '../i18n';
import { Button as UiButton, Chip as UiChip, Table as UiTable, TableBody as UiTableBody, TableCell as UiTableCell, TableHead as UiTableHead, TableRow as UiTableRow } from '@mui/material';
import { useNavigate as useDashNavigate } from 'react-router-dom';
import { appLocale, statusLabel } from '../i18n';
import D_AddIcon from '@mui/icons-material/Add';
import D_ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import D_ChatIcon from '@mui/icons-material/Chat';
import D_ChevronRightIcon from '@mui/icons-material/ChevronRight';
import D_EventIcon from '@mui/icons-material/Event';
import D_GridViewIcon from '@mui/icons-material/GridView';
import D_HealthAndSafetyIcon from '@mui/icons-material/HealthAndSafety';
import D_ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import D_TrendingUpIcon from '@mui/icons-material/TrendingUp';
import D_ViewModuleIcon from '@mui/icons-material/ViewModule';
import D_WarningAmberIcon from '@mui/icons-material/WarningAmber';

// The shared look: the app theme's own values (hooks/useAppTheme returns a
// constant, so it can be read here), so My Home and the dashboard wear the
// colours the sidebar and the preview wear (LabConnect AI, 2026-11-27: these
// were fixed teal values while the rest of the app took the idea's colours).
const _UT = useAppTheme() as any;
const _uhex = (c: unknown, fb: string): string => (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c : fb);
const UI = {
  primary: _uhex(_UT.primary, '#4F46E5'), primaryLight: _uhex(_UT.primaryLight, '#EEF2FF'),
  accent: _uhex(_UT.secondary, '#0EA5E9'), bg: _uhex(_UT.background, '#F8FAFC'), card: _uhex(_UT.surface, '#FFFFFF'),
  border: _uhex(_UT.border, '#EAECF0'), text: _uhex(_UT.text, '#101828'), muted: _uhex(_UT.textSecondary, '#667085'), radius: '12px',
  font: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
};
// Icon tiles: one quiet pastel pair per item, in turn, the brand's first.
const TONES = [
  { bg: UI.primaryLight, fg: UI.primary }, { bg: '#EFF8FF', fg: '#175CD3' }, { bg: '#ECFDF3', fg: '#067647' },
  { bg: '#FEF6EE', fg: '#B93815' }, { bg: '#F4F3FF', fg: '#5925DC' },
];
const CARD_SX = { p: { xs: 2, md: 2.5 }, bgcolor: UI.card, border: `1px solid ${UI.border}`, borderRadius: UI.radius, boxShadow: 'none', minWidth: 0 };
// What a row is, in words: its first short text that is not an id, a date or a link,
// and its other short fields as its values.
const dashEntry = (row: any): { title: string; values: string } => {
  const skip = /(^id$|_id$|status$|state$|stage$|url|link|date|time|_at$|email|phone|password|token)/i;
  const shown = Object.entries(row || {}).filter(([k, v]) => (typeof v === 'string' || typeof v === 'number')
    && String(v).trim() !== '' && String(v).length <= 80 && !skip.test(k) && !/^\d{4}-\d{2}-\d{2}/.test(String(v)));
  const first = shown.find(([, v]) => typeof v === 'string');
  const title = first ? String(first[1]) : (row?.id !== undefined ? '#' + String(row.id) : '—');
  return { title, values: shown.filter(e => e !== first).slice(0, 3).map(([, v]) => String(v)).join(' · ') };
};
// A row's own date: the first field named like one, else when it was created.
const dashWhen = (row: any): any => {
  const k = Object.keys(row || {}).find(k => /(^date$|_date$|_time$|_at$|^when$)/i.test(k) && k !== 'updated_at' && row[k]);
  return k ? row[k] : row?.created_at;
};
const dashDay = (v: any): string => {
  if (!v) return '';
  const s = String(v);
  const d = new Date(s.length === 10 ? s + 'T00:00' : s);
  return isNaN(d.getTime()) ? s : d.toLocaleDateString(appLocale(), { weekday: 'short', month: 'short', day: 'numeric' });
};
const dashState = (row: any): string => {
  const k = Object.keys(row || {}).find(k => /(^|_)(status|state|stage|priority|severity|triage_level)$/i.test(k));
  return k && row[k] != null ? String(row[k]) : '';
};
// States that ask for someone now.
const DASH_URGENT = /urgent|critical|emergenc|overdue|abnormal|escalat|high|alert|fail|denied/i;

// One figure at the top: an icon, what it counts, the number, its newest entry.
const DashKpi: React.FC<{ tone: number; Icon: any; label: string; value: string; note?: string; onOpen?: () => void }> = ({ tone, Icon, label, value, note, onOpen }) => {
  const c = TONES[tone % TONES.length];
  return (
    <Paper elevation={0} sx={{ ...CARD_SX, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
        <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: c.bg, color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon fontSize="small" /></Box>
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: '0.85rem', fontWeight: 600, color: UI.muted }}>{label}</Typography>
      </Box>
      <Typography sx={{ fontSize: '1.75rem', fontWeight: 700, color: UI.text, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
      {note && <Typography noWrap sx={{ fontSize: '0.8rem', color: UI.muted }}>{note}</Typography>}
      {onOpen && (
        <Box component="button" type="button" onClick={onOpen}
          sx={{ mt: 'auto', alignSelf: 'flex-start', p: 0, border: 0, background: 'none', cursor: 'pointer', font: 'inherit',
                fontSize: '0.82rem', fontWeight: 600, color: UI.primary, '&:hover': { textDecoration: 'underline' } }}>{t('home.open_label', { label }) + ' →'}</Box>
      )}
    </Paper>
  );
};
// Stage 10.17 (DermaCare v2): states that wait for someone, and states that went well.
const DASH_WAIT = /wait|pending|due|requested|open|new|booked|scheduled/i;
const DASH_GOOD = /complet|resolved|improv|recover|normal|done|met$/i;
// A list's name for one of its entries: "Dental Patients" -> "Dental Patient".
const dashOne = (s: string): string => String(s || '').trim().replace(/ies$/i, 'y').replace(/([^s])s$/i, '$1');
// The thing a "New" button adds: "Dental Patient Hub" -> "Dental Patient", "Skin Lesion Tracking" -> "Skin Lesion".
const dashNewWord = (s: string): string => dashOne(String(s || '').trim()
  .replace(/\s+(hub|management|board|registry|tracking|tracker|list|centre|center|overview|log)$/i, '') || String(s || ''));
// States that are running: a calm blue, not the brand's tint (low contrast on light brands).
const DASH_ON = /activ|confirm|approv|progress|ongoing|enrolled|assigned/i;
// Two letters for a row's tile: "Riya Shah" -> "RS".
const dashInitials = (s: string): string => {
  const w = String(s || '').split(/[\s_\-·.,]+/).filter(x => /[A-Za-z0-9]/.test(x));
  return ((w[0]?.[0] || '') + (w.length > 1 ? w[w.length - 1][0] : (w[0]?.[1] || ''))).toUpperCase() || '#';
};
// A state's colours: red needs someone, amber waits, green went well, else the brand.
const dashTone = (s: string): { bg: string; fg: string } => DASH_URGENT.test(s) ? { bg: '#FEF3F2', fg: '#B42318' }
  : DASH_GOOD.test(s) ? { bg: '#ECFDF3', fg: '#067647' } : DASH_WAIT.test(s) ? { bg: '#FFFAEB', fg: '#B54708' }
  : DASH_ON.test(s) ? { bg: '#EFF8FF', fg: '#175CD3' } : { bg: '#F2F4F7', fg: '#344054' };
const DashChip: React.FC<{ state: string }> = ({ state }) => {
  const c = dashTone(state);
  return <UiChip size="small" label={statusLabel(state)} sx={{ height: 24, fontSize: '0.75rem', fontWeight: 600, bgcolor: c.bg, color: c.fg, borderRadius: '6px' }} />;
};
const DashAvatar: React.FC<{ text: string; tone: number; square?: boolean }> = ({ text, tone, square }) => {
  const c = TONES[tone % TONES.length];
  return (
    <Box sx={{ width: square ? 44 : 34, height: square ? 44 : 34, borderRadius: square ? '12px' : '50%', bgcolor: c.bg, color: c.fg, flexShrink: 0,
               fontSize: square ? '0.85rem' : '0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{dashInitials(text)}</Box>
  );
};
// A card's heading, with "See all ->" to its list.
const DashCardHead: React.FC<{ title: string; onAll?: () => void }> = ({ title, onAll }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.5, minWidth: 0 }}>
    <Typography component="h2" noWrap sx={{ fontSize: '1.08rem', fontWeight: 700, color: UI.text, minWidth: 0 }}>{title}</Typography>
    {onAll && (
      <Box component="button" type="button" onClick={onAll}
        sx={{ p: 0, border: 0, background: 'none', cursor: 'pointer', font: 'inherit', fontSize: '0.86rem', fontWeight: 600, color: UI.primary,
              display: 'inline-flex', alignItems: 'center', gap: 0.5, flexShrink: 0, '&:hover': { textDecoration: 'underline' } }}>
        {t('home.see_all')}<D_ArrowForwardIcon sx={{ fontSize: 16 }} />
      </Box>
    )}
  </Box>
);
const DASH_CARD = { borderRadius: '16px', p: { xs: 2, md: 2.75 }, boxShadow: '0 1px 2px rgba(16,24,40,0.04)' };
// One figure at the top: icon and name, a big number, how its entries stand.
const DashFigure: React.FC<{ tone: number; Icon: any; label: string; value: string; note?: string; onOpen?: () => void }> = ({ tone, Icon, label, value, note, onOpen }) => {
  const c = TONES[tone % TONES.length];
  return (
    <Paper elevation={0} role={onOpen ? 'link' : undefined} tabIndex={onOpen ? 0 : undefined} onClick={onOpen}
      onKeyDown={e => { if (onOpen && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(); } }}
      sx={{ ...CARD_SX, ...DASH_CARD, display: 'flex', flexDirection: 'column', gap: 1.25, cursor: onOpen ? 'pointer' : 'default',
            transition: 'box-shadow 0.15s, transform 0.15s', '&:hover': onOpen ? { boxShadow: '0 8px 24px rgba(16,24,40,0.08)', transform: 'translateY(-1px)' } : {},
            '&:focus-visible': { outline: `2px solid ${UI.primary}`, outlineOffset: 2 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        <Box sx={{ width: 40, height: 40, borderRadius: '12px', bgcolor: c.bg, color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon fontSize="small" /></Box>
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: '0.95rem', fontWeight: 600, color: UI.text }}>{label}</Typography>
      </Box>
      <Typography sx={{ fontSize: '2.1rem', fontWeight: 700, color: UI.text, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
      <Typography noWrap sx={{ fontSize: '0.86rem', color: UI.muted, minHeight: '1.3em' }}>{note || ''}</Typography>
    </Paper>
  );
};
// How a list's entries stand: "2 Active · 1 Pending".
const dashBreakdown = (rows: any[]): string => {
  const n = new Map<string, number>();
  rows.forEach(r => { const s = dashState(r); if (s) n.set(s, (n.get(s) || 0) + 1); });
  return Array.from(n.entries()).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([s, c]) => `${c} ${statusLabel(s)}`).join(' · ');
};

const Dashboard: React.FC = () => {
  const theme = useAppTheme();
  const goTo = useDashNavigate();
  const [loading, setLoading] = useState(true);
  const [patients_count, setPatientsCount] = useState<number | null>(null);
  const [dental_records_count, setDentalRecordsCount] = useState<number | null>(null);
  const [dental_images_count, setDentalImagesCount] = useState<number | null>(null);
  const [prescriptions_count, setPrescriptionsCount] = useState<number | null>(null);
  const [invoices_count, setInvoicesCount] = useState<number | null>(null);
  const [follow_ups_count, setFollowUpsCount] = useState<number | null>(null);
  const [messages_count, setMessagesCount] = useState<number | null>(null);
  // Which figures could not be loaded. Rendered under the tiles, so a dash
  // on a card is explained instead of just sitting there.
  const [failedMetrics, setFailedMetrics] = useState<string[]>([]);
  // Each figure's rows, by its place in kpiDefs: newest entries and alerts.
  const [dashRows, setDashRows] = useState<Record<number, any[]>>({});
  const [dashMe, setDashMe] = useState<any>(null);
  useEffect(() => { api.get('/api/auth/me').then(r => setDashMe(r?.data?.user ?? r?.data)).catch(() => {}); }, []);

  // 10.18: each role's own default page. Only the screens this role's menu
  // shows (session hiddenFor); the server still decides what it may read.
  const [dashHidden, setDashHidden] = useState<string[] | null>(null);
  const [dashRole, setDashRole] = useState('');
  useEffect(() => {
    dashSession.loadSession()
      .then((s: any) => {
        const hf = (dashSession as any).hiddenFor;
        setDashRole(String(s?.role || ''));
        setDashHidden(typeof hf === 'function' ? (hf(s?.role) || []) : []);
      })
      .catch(() => setDashHidden([]));
  }, []);
  const dashMine = (k: { path?: string }) => !k.path || !(dashHidden || []).includes(k.path);
  const kpiAll = [{ label: "Dental Patients", value: (patients_count !== null ? String(patients_count) : "—"), icon: "chart", idx: 0, path: '/patients', Icon: D_ViewModuleIcon }, { label: "Dental Records", value: (dental_records_count !== null ? String(dental_records_count) : "—"), icon: "chart", idx: 1, path: '/dental-records', Icon: D_HealthAndSafetyIcon }, { label: "Dental Images", value: (dental_images_count !== null ? String(dental_images_count) : "—"), icon: "chart", idx: 2, path: '/dental-images', Icon: D_HealthAndSafetyIcon }, { label: "Prescriptions", value: (prescriptions_count !== null ? String(prescriptions_count) : "—"), icon: "chart", idx: 3, path: '/prescriptions', Icon: D_GridViewIcon }, { label: "Billing & Invoices", value: (invoices_count !== null ? String(invoices_count) : "—"), icon: "chart", idx: 4, path: '/invoices', Icon: D_ReceiptLongIcon }, { label: "Follow-Ups", value: (follow_ups_count !== null ? String(follow_ups_count) : "—"), icon: "chart", idx: 5, path: '/follow-ups', Icon: D_ViewModuleIcon }, { label: "Messages", value: (messages_count !== null ? String(messages_count) : "—"), icon: "chart", idx: 6, path: '/messages', Icon: D_ChatIcon }];
  const dashWants = (i: number) => !!kpiAll[i] && dashMine(kpiAll[i]);
  const kpiDefs = kpiAll.filter(dashMine);
  const DASH_SCREENS: { label: string; path: string }[] = [{"label": "Dental Patients", "path": "/patients"}, {"label": "Dental Records", "path": "/dental-records"}, {"label": "Dental Images", "path": "/dental-images"}, {"label": "Prescriptions", "path": "/prescriptions"}, {"label": "Billing & Invoices", "path": "/invoices"}, {"label": "Follow-Ups", "path": "/follow-ups"}, {"label": "Messages", "path": "/messages"}, {"label": "My Profile", "path": "/profile"}, {"label": "Settings", "path": "/settings"}];
  const dashShortcuts = DASH_SCREENS.filter(dashMine).slice(0, 8);
  const dashRoleName = dashRole.replace(/_/g, ' ').replace(/(^|\s)\S/g, c => c.toUpperCase());

  useEffect(() => {
    setLoading(true);
    if (dashHidden === null) return;   // the role first: its screens decide the fetches
    Promise.all([
    (dashWants(0) ? api.get('/api/patients').then(r => {      const d = r?.data;      const arr = Array.isArray(d) ? d        : Array.isArray(d?.items) ? d.items        : Array.isArray(d?.results) ? d.results        : Array.isArray(d?.data) ? d.data        : null;      setPatientsCount(arr === null ? null : arr.length); if (arr) setDashRows(prev => ({ ...prev, [0]: arr }));    }).catch(err => { console.error('[KPI] /api/patients failed:', err?.response?.status, err?.message); setPatientsCount(null); setFailedMetrics(prev => prev.includes('Dental Patients') ? prev : [...prev, 'Dental Patients']); }) : Promise.resolve()),
    (dashWants(1) ? api.get('/api/dental-records').then(r => {      const d = r?.data;      const arr = Array.isArray(d) ? d        : Array.isArray(d?.items) ? d.items        : Array.isArray(d?.results) ? d.results        : Array.isArray(d?.data) ? d.data        : null;      setDentalRecordsCount(arr === null ? null : arr.length); if (arr) setDashRows(prev => ({ ...prev, [1]: arr }));    }).catch(err => { console.error('[KPI] /api/dental-records failed:', err?.response?.status, err?.message); setDentalRecordsCount(null); setFailedMetrics(prev => prev.includes('Dental Records') ? prev : [...prev, 'Dental Records']); }) : Promise.resolve()),
    (dashWants(2) ? api.get('/api/dental-images').then(r => {      const d = r?.data;      const arr = Array.isArray(d) ? d        : Array.isArray(d?.items) ? d.items        : Array.isArray(d?.results) ? d.results        : Array.isArray(d?.data) ? d.data        : null;      setDentalImagesCount(arr === null ? null : arr.length); if (arr) setDashRows(prev => ({ ...prev, [2]: arr }));    }).catch(err => { console.error('[KPI] /api/dental-images failed:', err?.response?.status, err?.message); setDentalImagesCount(null); setFailedMetrics(prev => prev.includes('Dental Images') ? prev : [...prev, 'Dental Images']); }) : Promise.resolve()),
    (dashWants(3) ? api.get('/api/prescriptions').then(r => {      const d = r?.data;      const arr = Array.isArray(d) ? d        : Array.isArray(d?.items) ? d.items        : Array.isArray(d?.results) ? d.results        : Array.isArray(d?.data) ? d.data        : null;      setPrescriptionsCount(arr === null ? null : arr.length); if (arr) setDashRows(prev => ({ ...prev, [3]: arr }));    }).catch(err => { console.error('[KPI] /api/prescriptions failed:', err?.response?.status, err?.message); setPrescriptionsCount(null); setFailedMetrics(prev => prev.includes('Prescriptions') ? prev : [...prev, 'Prescriptions']); }) : Promise.resolve()),
    (dashWants(4) ? api.get('/api/invoices').then(r => {      const d = r?.data;      const arr = Array.isArray(d) ? d        : Array.isArray(d?.items) ? d.items        : Array.isArray(d?.results) ? d.results        : Array.isArray(d?.data) ? d.data        : null;      setInvoicesCount(arr === null ? null : arr.length); if (arr) setDashRows(prev => ({ ...prev, [4]: arr }));    }).catch(err => { console.error('[KPI] /api/invoices failed:', err?.response?.status, err?.message); setInvoicesCount(null); setFailedMetrics(prev => prev.includes('Billing & Invoices') ? prev : [...prev, 'Billing & Invoices']); }) : Promise.resolve()),
    (dashWants(5) ? api.get('/api/follow-ups').then(r => {      const d = r?.data;      const arr = Array.isArray(d) ? d        : Array.isArray(d?.items) ? d.items        : Array.isArray(d?.results) ? d.results        : Array.isArray(d?.data) ? d.data        : null;      setFollowUpsCount(arr === null ? null : arr.length); if (arr) setDashRows(prev => ({ ...prev, [5]: arr }));    }).catch(err => { console.error('[KPI] /api/follow-ups failed:', err?.response?.status, err?.message); setFollowUpsCount(null); setFailedMetrics(prev => prev.includes('Follow-Ups') ? prev : [...prev, 'Follow-Ups']); }) : Promise.resolve()),
    (dashWants(6) ? api.get('/api/messages').then(r => {      const d = r?.data;      const arr = Array.isArray(d) ? d        : Array.isArray(d?.items) ? d.items        : Array.isArray(d?.results) ? d.results        : Array.isArray(d?.data) ? d.data        : null;      setMessagesCount(arr === null ? null : arr.length); if (arr) setDashRows(prev => ({ ...prev, [6]: arr }));    }).catch(err => { console.error('[KPI] /api/messages failed:', err?.response?.status, err?.message); setMessagesCount(null); setFailedMetrics(prev => prev.includes('Messages') ? prev : [...prev, 'Messages']); }) : Promise.resolve())
    ]).finally(() => setLoading(false));
  }, [dashHidden]);

  // The screens this person works in (a staff role: its own first).
  const quickDefs = kpiDefs;
  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8, bgcolor: UI.bg }}><CircularProgress sx={{ color: UI.primary }} /></Box>;
  const dashFirst = String(dashMe?.first_name ?? dashMe?.full_name ?? dashMe?.name ?? '').split(' ')[0];
  const dashToday = new Date().toLocaleDateString(appLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  // Every screen's entries, newest first; the ones whose state says so need attention.
  const dashRecent = quickDefs.flatMap((k, i) => (dashRows[k.idx] || []).map(row => ({ k, i, row })))
    .sort((a, b) => String(dashWhen(b.row) ?? '').localeCompare(String(dashWhen(a.row) ?? '')));
  const dashAlerts = dashRecent.filter(x => DASH_URGENT.test(dashState(x.row)));
  const dashNewest = (idx: number): string => {
    const rows = [...(dashRows[idx] || [])].sort((a, b) => String(dashWhen(b) ?? '').localeCompare(String(dashWhen(a) ?? '')));
    return rows[0] ? t('home.latest') + ': ' + dashEntry(rows[0]).title : '';
  };
  const dashPrimary = quickDefs.find(k => k.path);
  // The header's "New" buttons, the first list as a table, the next two as
  // row cards, notes, each list's share and the last seven days.
  const dashNew = quickDefs.filter(k => k.path).slice(0, 3);
  const dashMain = quickDefs.find(k => (dashRows[k.idx] || []).length > 0) || quickDefs[0];
  const dashMainRows: any[] = dashMain ? (dashRows[dashMain.idx] || []).slice(0, 6) : [];
  const dashLead = dashMainRows.findIndex(r => DASH_WAIT.test(dashState(r)));
  const dashSide = quickDefs.filter(k => k !== dashMain && (dashRows[k.idx] || []).length > 0).slice(0, 2);
  const dashNotes = [...dashAlerts.slice(0, 2), ...dashRecent.filter(x => DASH_GOOD.test(dashState(x.row))).slice(0, dashAlerts.length ? 1 : 2)];
  const dashTotal = quickDefs.reduce((n, k) => n + (dashRows[k.idx] || []).length, 0);
  const dashShare = quickDefs.map(k => ({ k, n: (dashRows[k.idx] || []).length })).filter(x => x.n > 0)
    .sort((a, b) => b.n - a.n).slice(0, 4).map(x => ({ ...x, pct: Math.round((x.n / Math.max(1, dashTotal)) * 100) }));
  const dashWeek = Array.from({ length: 7 }, (_, j) => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - j));
    const key = d.toDateString();
    const n = dashRecent.filter(x => {
      const w = dashWhen(x.row);
      if (!w) return false;
      const s = String(w);
      const v = new Date(s.length === 10 ? s + 'T00:00' : s);
      return !isNaN(v.getTime()) && v.toDateString() === key;
    }).length;
    return { n, label: d.toLocaleDateString(appLocale(), { weekday: 'short' }) };
  });
  const dashWeekMax = Math.max(0, ...dashWeek.map(d => d.n));

  return (
    <Box sx={{ p: { xs: 0, sm: 1, md: 3 }, bgcolor: UI.bg, color: UI.text, minHeight: '100vh', fontFamily: UI.font }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', md: 'flex-end' }, justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', mb: 3 }}>
        <Box sx={{ minWidth: 0, flex: '1 1 320px' }}>
          <Typography sx={{ fontSize: '0.9rem', fontWeight: 500, color: UI.muted }}>{dashToday}{dashRoleName ? ' · ' + dashRoleName : ''}</Typography>
          <Typography component="h1" variant="h4" sx={{ fontSize: { xs: '1.6rem', md: '2.1rem' }, fontWeight: 800, color: UI.text, lineHeight: 1.15, mt: 0.5, letterSpacing: '-0.01em' }}>
            {dashFirst ? t('home.welcome_name', { name: dashFirst }) : t('auth.welcome_back')}
          </Typography>
          <Typography component="p" sx={{ color: UI.muted, mt: 0.75, fontSize: '1rem' }}>{t('home.staff_line')}</Typography>
        </Box>
        {dashNew.length > 0 && (
          <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', flex: { xs: '1 1 100%', md: '0 0 auto' } }}>
            {dashNew.map(k => (
              <UiButton key={k.path} variant="outlined" startIcon={<D_AddIcon />} onClick={() => goTo(k.path)}
                sx={{ flex: { xs: '1 1 auto', md: '0 0 auto' }, bgcolor: UI.card, color: UI.text, borderColor: UI.border, textTransform: 'none', fontWeight: 600,
                      borderRadius: '12px', px: 2, py: 1, boxShadow: '0 1px 2px rgba(16,24,40,0.04)',
                      '&:hover': { borderColor: UI.primary, bgcolor: UI.card, color: UI.primary } }}>
                {t('common.new') + ' ' + dashNewWord(k.label)}
              </UiButton>
            ))}
          </Box>
        )}
      </Box>

      <StaffWork />

      {/* 10.18: a role whose menu keeps no list still opens on its own screens */}
      {kpiDefs.length === 0 && dashShortcuts.length > 0 && (
        <Box sx={{ display: 'grid', gap: 2, mb: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
          {dashShortcuts.map((s, i) => (
            <Paper key={s.path} elevation={0} role="link" tabIndex={0} onClick={() => goTo(s.path)}
              onKeyDown={e => { if (e.key === 'Enter') goTo(s.path); }}
              sx={{ ...CARD_SX, ...DASH_CARD, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1.5,
                    '&:hover': { borderColor: UI.primary } }}>
              <Box aria-hidden sx={{ width: 40, height: 40, borderRadius: '12px', flexShrink: 0, display: 'flex', alignItems: 'center',
                                     justifyContent: 'center', bgcolor: UI.primary + '14', color: UI.primary }}><D_ViewModuleIcon fontSize="small" /></Box>
              <Typography sx={{ fontWeight: 600, color: UI.text, flex: 1, minWidth: 0 }}>{s.label}</Typography>
              <D_ArrowForwardIcon fontSize="small" sx={{ color: UI.muted }} />
            </Paper>
          ))}
        </Box>
      )}
      {/* KPI Cards */}
      <Box sx={{ display: 'grid', gap: 2.5, mb: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
        {kpiDefs.map((kpi, i) => (
          i >= 4 ? null : <DashFigure key={i} tone={i} Icon={kpi.Icon} label={kpi.label} value={kpi.value}
            note={dashBreakdown(dashRows[kpi.idx] || []) || dashNewest(kpi.idx)} onOpen={kpi.path ? () => goTo(kpi.path) : undefined} />
        ))}
      </Box>
      {/* End KPI Cards */}

      {failedMetrics.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2, borderRadius: UI.radius }}>
          {failedMetrics.length} of {kpiDefs.length} figure{kpiDefs.length === 1 ? '' : 's'} could not be loaded
          ({failedMetrics.join(', ')}). The cards below show a dash rather than a count.
        </Alert>
      )}

      {/* Recent Activity */}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: dashSide.length ? 'minmax(0, 3fr) minmax(0, 2fr)' : 'minmax(0, 1fr)' }, alignItems: 'stretch', mb: 2.5 }}>
        {/* The first list, as a table: when, who or what, its details, its state */}
        <Paper elevation={0} sx={{ ...CARD_SX, ...DASH_CARD }}>
          <DashCardHead title={dashMain ? dashMain.label : t('home.recent_activity')} onAll={dashMain?.path ? () => goTo(dashMain.path) : undefined} />
          {dashMainRows.length === 0
            ? <Typography sx={{ color: UI.muted, fontSize: '0.9rem' }}>{t('home.recent_empty')}</Typography>
            : (<Box sx={{ overflowX: 'auto', mx: { xs: -1, md: 0 } }}>
              <UiTable size="small" sx={{ minWidth: { xs: 520, md: 0 }, '& th, & td': { borderColor: UI.border, px: 1.25 } }}>
                <UiTableHead>
                  <UiTableRow>
                    {[t('home.col_date'), t('home.entry'), t('home.col_values'), t('common.status'), ''].map((h, j) => (
                      <UiTableCell key={j} sx={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: UI.muted, whiteSpace: 'nowrap', py: 1.25 }}>{h}</UiTableCell>
                    ))}
                  </UiTableRow>
                </UiTableHead>
                <UiTableBody>
                  {dashMainRows.map((row, j) => {
                    const e = dashEntry(row);
                    const s = dashState(row);
                    const lead = j === dashLead;
                    return (
                      <UiTableRow key={row?.id ?? j}
                        sx={{ bgcolor: lead ? `${UI.primary}0D` : 'transparent', '& td': { py: 1.6 },
                              '& td:first-of-type': { boxShadow: lead ? `inset 3px 0 0 ${UI.primary}` : 'none' }, '&:last-child td': { borderBottom: 0 } }}>
                        <UiTableCell sx={{ whiteSpace: 'nowrap', color: UI.text, fontWeight: 700, fontSize: '0.88rem' }}>{dashDay(dashWhen(row)) || '—'}</UiTableCell>
                        <UiTableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                            <DashAvatar text={e.title} tone={0} />
                            <Typography noWrap sx={{ fontWeight: 600, color: UI.text, fontSize: '0.9rem', maxWidth: 220 }}>{e.title}</Typography>
                          </Box>
                        </UiTableCell>
                        <UiTableCell sx={{ color: UI.text, fontSize: '0.88rem', maxWidth: { xs: 240, md: 160, lg: 240 }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.values || '—'}</UiTableCell>
                        <UiTableCell>{s ? <DashChip state={s} /> : <Typography component="span" sx={{ color: UI.muted }}>—</Typography>}</UiTableCell>
                        <UiTableCell align="right">
                          {dashMain?.path && (
                            <UiButton size="small" variant={lead ? 'contained' : 'outlined'} onClick={() => goTo(dashMain.path)}
                              sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px', minWidth: 64, boxShadow: 'none',
                                    ...(lead ? { bgcolor: UI.primary, color: '#FFFFFF', '&:hover': { bgcolor: UI.primary, opacity: 0.9, boxShadow: 'none' } }
                                             : { color: UI.text, borderColor: UI.border, '&:hover': { borderColor: UI.primary, color: UI.primary } }) }}>
                              {t('home.open')}
                            </UiButton>
                          )}
                        </UiTableCell>
                      </UiTableRow>
                    );
                  })}
                </UiTableBody>
              </UiTable>
            </Box>)}
        </Paper>
        {/* The next two lists, as rows: a tile, its name and details, its state or an action */}
        {dashSide.length > 0 && <Box sx={{ display: 'grid', gap: 2.5, minWidth: 0, alignContent: 'start' }}>
          {dashSide.map((k, n) => (
            <Paper key={k.idx} elevation={0} sx={{ ...CARD_SX, ...DASH_CARD }}>
              <DashCardHead title={k.label} onAll={k.path ? () => goTo(k.path) : undefined} />
              {(dashRows[k.idx] || []).slice(0, 3).map((row, j) => {
                const e = dashEntry(row);
                const s = dashState(row);
                const day = dashDay(dashWhen(row));
                return (
                  <Box key={row?.id ?? j} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.4, borderTop: j ? `1px solid ${UI.border}` : 'none', minWidth: 0 }}>
                    {n === 0 && <DashAvatar text={e.title} tone={j + 1} square />}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontWeight: 700, fontSize: '0.92rem', color: UI.text }}>{e.title}</Typography>
                      <Typography noWrap sx={{ fontSize: '0.8rem', color: UI.muted }}>{[e.values.split(' · ')[0], day].filter(Boolean).join(' · ') || '—'}</Typography>
                    </Box>
                    {n === 0
                      ? (s ? <DashChip state={s} /> : null)
                      : (k.path && (
                        <UiButton size="small" variant="outlined" onClick={() => goTo(k.path)}
                          sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px', minWidth: 56, color: UI.text, borderColor: UI.border, flexShrink: 0,
                                '&:hover': { borderColor: UI.primary, color: UI.primary } }}>{t('home.open')}</UiButton>
                      ))}
                  </Box>
                );
              })}
            </Paper>
          ))}
        </Box>}
      </Box>

      {/* What needs someone, where the work is, and the last seven days */}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' }, alignItems: 'stretch' }}>
        <Paper elevation={0} sx={{ ...CARD_SX, ...DASH_CARD }}>
          <DashCardHead title={t('home.needs_attention')} />
          {dashNotes.length === 0
            ? (<Box sx={{ border: `1.5px dashed ${UI.border}`, borderRadius: UI.radius, px: 2, py: 2.5, textAlign: 'center' }}>
                <Typography sx={{ fontSize: '0.88rem', color: UI.muted }}>{t('home.all_clear')}</Typography>
              </Box>)
            : dashNotes.map((x, j) => {
              const bad = DASH_URGENT.test(dashState(x.row));
              const c = bad ? { bg: '#FEF3F2', fg: '#B42318', line: '#FECDCA' } : { bg: '#F0FDF4', fg: '#067647', line: '#ABEFC6' };
              const NoteIcon = bad ? D_WarningAmberIcon : D_TrendingUpIcon;
              return (
                <Box key={j} role={x.k.path ? 'link' : undefined} tabIndex={x.k.path ? 0 : undefined} onClick={x.k.path ? () => goTo(x.k.path) : undefined}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, mt: j ? 1.25 : 0, bgcolor: c.bg, border: `1px solid ${c.line}`, borderRadius: '12px',
                        cursor: x.k.path ? 'pointer' : 'default', minWidth: 0 }}>
                  <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: '#FFFFFF', color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><NoteIcon fontSize="small" /></Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 700, fontSize: '0.9rem', color: UI.text }}>{dashEntry(x.row).title + ': ' + statusLabel(dashState(x.row))}</Typography>
                    <Typography noWrap sx={{ fontSize: '0.8rem', color: UI.muted }}>{x.k.label}{dashWhen(x.row) ? ' · ' + dashDay(dashWhen(x.row)) : ''}</Typography>
                  </Box>
                </Box>
              );
            })}
        </Paper>
        <Paper elevation={0} sx={{ ...CARD_SX, ...DASH_CARD }}>
          <DashCardHead title={t('home.overview')} />
          {dashShare.length === 0
            ? <Typography sx={{ color: UI.muted, fontSize: '0.88rem' }}>{t('home.nothing_yet')}</Typography>
            : dashShare.map(x => (
              <Box key={x.k.idx} role={x.k.path ? 'link' : undefined} onClick={x.k.path ? () => goTo(x.k.path) : undefined}
                sx={{ mb: 1.75, cursor: x.k.path ? 'pointer' : 'default', '&:last-child': { mb: 0 } }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.75 }}>
                  <Typography noWrap sx={{ fontSize: '0.9rem', color: UI.text, minWidth: 0 }}>{x.k.label}</Typography>
                  <Typography sx={{ fontSize: '0.9rem', fontWeight: 700, color: UI.text, fontVariantNumeric: 'tabular-nums' }}>{x.pct}%</Typography>
                </Box>
                <Box sx={{ height: 8, borderRadius: 999, bgcolor: UI.primaryLight, overflow: 'hidden' }}>
                  <Box sx={{ width: `${Math.max(4, x.pct)}%`, height: '100%', borderRadius: 999, bgcolor: UI.primary, opacity: 0.85 }} />
                </Box>
              </Box>
            ))}
        </Paper>
        <Paper elevation={0} sx={{ ...CARD_SX, ...DASH_CARD }}>
          <DashCardHead title={t('home.last_7_days')} />
          {dashWeekMax === 0
            ? <Typography sx={{ color: UI.muted, fontSize: '0.88rem' }}>{t('home.nothing_yet')}</Typography>
            : (<Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1.25, height: 170, pt: 2 }}>
              {dashWeek.map((d, j) => (
                <Box key={j} sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', gap: 0.5 }}>
                  <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: UI.text, fontVariantNumeric: 'tabular-nums' }}>{d.n || ''}</Typography>
                  <Box sx={{ width: '100%', maxWidth: 40, height: `${Math.max(4, Math.round((d.n / dashWeekMax) * 110))}px`, borderRadius: '8px 8px 4px 4px',
                             bgcolor: UI.primary, opacity: j === dashWeek.length - 1 ? 0.95 : 0.45 }} />
                  <Typography noWrap sx={{ fontSize: '0.75rem', color: UI.muted }}>{d.label}</Typography>
                </Box>
              ))}
            </Box>)}
        </Paper>
      </Box>
      {/* End Recent Activity */}
    </Box>
  );
};

type WorkQueue = { key: string; label: string; path?: string; status: string; name?: string; value?: string; order: string[] };
const WORK_QUEUES: WorkQueue[] = [
  { key: 'patients', label: 'Dental Patients', path: '/patients', status: 'status', name: 'first_name', value: 'date_of_birth', order: [] },
  { key: 'dental-records', label: 'Dental Records', path: '/dental-records', status: 'status', name: 'chief_complaint', value: 'visit_date', order: [] },
  { key: 'dental-images', label: 'Dental Images', path: '/dental-images', status: 'status', name: 'image_type', value: 'upload_date', order: [] },
  { key: 'prescriptions', label: 'Prescriptions', path: '/prescriptions', status: 'status', name: 'medications', value: 'date_issued', order: [] },
  { key: 'invoices', label: 'Billing & Invoices', path: '/invoices', status: 'payment_status', name: 'services_rendered', value: 'date_issued', order: [] },
  { key: 'follow-ups', label: 'Follow-Ups', path: '/follow-ups', status: 'status', name: 'notes', value: 'scheduled_date', order: [] },
];
const WORK_SHOWN = 5;
const WORK_FETCHED = 100;
// States that need nothing more from anyone: counted, not listed.
const WORK_FINISHED = /(complet|closed|cancel|done|resolved|discharg|archiv|reject|denied|declin|fulfil|deliver|paid|signed|no.?show|finish|expired|void)/i;
const workRows = (d: any): any[] => Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items
  : Array.isArray(d?.results) ? d.results : Array.isArray(d?.data) ? d.data : [];
// What a row is, in words, when the record names no field for it.
const workWords = (row: any): string => {
  for (const [k, v] of Object.entries(row || {})) {
    if (typeof v !== 'string' || !v.trim() || v.length > 80) continue;
    if (/(^id$|_id$|status$|state$|stage$|url|link|date|time|_at$|email|phone)/i.test(k) || /^\d{4}-\d{2}-\d{2}/.test(v)) continue;
    return v;
  }
  return t('home.entry');
};
const dayKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const WorkCard: React.FC<{ Icon: any; heading: string; path?: string; children: React.ReactNode }> = ({ Icon, heading, path, children }) => {
  const theme = useAppTheme();
  return (
    <Paper elevation={0} sx={{ p: { xs: 2, md: 2.5 }, minWidth: 0, bgcolor: theme.surface, border: `1px solid ${theme.border}`, borderRadius: theme.borderRadius + 'px' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
        <Icon fontSize="small" sx={{ color: theme.primary, flexShrink: 0 }} />
        <Typography component="h2" noWrap sx={{ fontWeight: 700, fontSize: '1rem', color: theme.text, flex: 1, minWidth: 0 }}>{heading}</Typography>
        {path && (
          <ActionButton size="small" component={RouterLink} to={path} endIcon={<ChevronRightIcon fontSize="small" />}
            sx={{ textTransform: 'none', fontWeight: 600, color: theme.primary, flexShrink: 0 }}>{t('home.see_all')}</ActionButton>
        )}
      </Box>
      {children}
    </Paper>
  );
};

const WorkNote: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const theme = useAppTheme();
  return <Typography sx={{ fontSize: '0.875rem', color: theme.textSecondary }}>{children}</Typography>;
};

const WorkRow: React.FC<{ path?: string; lead?: string; words: string; sub?: string; status?: string }> = ({ path, lead, words, sub, status }) => {
  const theme = useAppTheme();
  const Row: any = path ? RouterLink : 'div';
  return (
    <Box component={Row} {...(path ? { to: path } : {})}
      sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1, minWidth: 0, flexWrap: { xs: 'wrap', sm: 'nowrap' }, color: 'inherit', textDecoration: 'none',
            borderTop: `1px solid ${theme.border}`, '&:hover': path ? { bgcolor: theme.background } : {},
            '&:focus-visible': { outline: `2px solid ${theme.primary}`, outlineOffset: 1 } }}>
      {lead !== undefined && <Typography sx={{ width: 72, flexShrink: 0, fontWeight: 600, fontSize: '0.875rem', fontVariantNumeric: 'tabular-nums', color: theme.text }}>{lead}</Typography>}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.9rem', color: theme.text }}>{words}</Typography>
        {sub && <Typography noWrap sx={{ fontSize: '0.8rem', color: theme.textSecondary, fontVariantNumeric: 'tabular-nums' }}>{sub}</Typography>}
      </Box>
      {status && <StatusChip status={status} />}
    </Box>
  );
};

// One record with a status: how many in each state, then what is still open,
// the longest waiting first.
const QueueCard: React.FC<{ q: WorkQueue }> = ({ q }) => {
  const theme = useAppTheme();
  const [rows, setRows] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api.get('/api/' + q.key, { params: { limit: WORK_FETCHED, sort: 'id', order: 'desc' } })
      .then(r => setRows(workRows(r?.data)))
      .catch(() => setFailed(true));
  }, [q.key]);
  const stateOf = (row: any): string => String(row?.[q.status] ?? '').trim();
  const held = new Map<string, number>();
  (rows || []).forEach(row => held.set(stateOf(row), (held.get(stateOf(row)) || 0) + 1));
  const states = [...q.order.filter(s => held.has(s)), ...Array.from(held.keys()).filter(s => !q.order.includes(s))];
  const waiting = (rows || []).filter(row => !WORK_FINISHED.test(stateOf(row))).reverse();
  return (
    <WorkCard Icon={AssignmentOutlinedIcon} heading={q.label} path={q.path}>
      {failed ? <WorkNote>{t('work.load_failed')}</WorkNote>
        : rows === null ? <CircularProgress size={20} sx={{ color: theme.primary }} />
        : rows.length === 0 ? (
          <>
            <WorkNote>{t('work.queue_empty')}</WorkNote>
            {q.path && (
              <ActionButton variant="outlined" size="small" component={RouterLink} to={q.path}
                sx={{ mt: 1.5, textTransform: 'none', fontWeight: 600, color: theme.primary, borderColor: theme.border }}>{t('work.open_screen', { label: q.label })}</ActionButton>
            )}
          </>
        ) : (
          <>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, mb: 1.5 }}>
              {states.map(s => (
                <Box key={s} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                  {s ? <StatusChip status={s} /> : <WorkNote>{t('work.no_status')}</WorkNote>}
                  <Typography component="span" sx={{ fontWeight: 700, fontSize: '0.875rem', fontVariantNumeric: 'tabular-nums', color: theme.text }}>{fmtNumber(held.get(s) || 0)}</Typography>
                </Box>
              ))}
            </Box>
            {waiting.length === 0 ? <WorkNote>{t('work.queue_clear')}</WorkNote>
              : waiting.slice(0, WORK_SHOWN).map((row, i) => (
                <WorkRow key={row?.id ?? i} path={q.path} words={String((q.name && row?.[q.name]) ?? '') || workWords(row)}
                  sub={q.value && row?.[q.value] ? fmtDate(row[q.value]) : undefined} status={stateOf(row) || undefined} />
              ))}
            {rows.length >= WORK_FETCHED && <Box sx={{ mt: 1 }}><WorkNote>{t('work.latest_only', { shown: WORK_FETCHED })}</WorkNote></Box>}
          </>
        )}
    </WorkCard>
  );
};

// What this person has to do comes first; the counts follow. A staff role with
// screens of its own sees those; the server still decides what each list holds.
const StaffWork: React.FC<{ mine?: { path: string }[] }> = ({ mine }) => {
  const own = WORK_QUEUES.filter(q => (mine || []).some(m => m.path === q.path));
  const queues = (own.length ? own : WORK_QUEUES).slice(0, 3);
  const schedule = false;
  if (!queues.length && !schedule) return null;
  return (
    <Box component="section" aria-label={t('work.section')}
      sx={{ display: 'grid', gap: 2, mb: 3, alignItems: 'start',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: queues.length + (schedule ? 1 : 0) > 1 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)' } }}>
      {queues.map(q => <QueueCard key={q.key} q={q} />)}
      
    </Box>
  );
};

export default Dashboard;
