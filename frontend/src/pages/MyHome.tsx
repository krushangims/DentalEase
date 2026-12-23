import { tx } from '../i18n';
import React, { useEffect, useState } from 'react';
import { Box, Typography, Button, Paper, CircularProgress, Chip, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useAppTheme } from '../hooks/useAppTheme';
import StatusChip from '../components/StatusChip';
import api from '../api';
import { t, appLocale } from '../i18n';
import ChatIcon from '@mui/icons-material/Chat';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import EventIcon from '@mui/icons-material/Event';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import TimelineIcon from '@mui/icons-material/Timeline';
import ViewModuleIcon from '@mui/icons-material/ViewModule';

const listOf = (d: any): any[] => Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items
  : Array.isArray(d?.results) ? d.results : Array.isArray(d?.data) ? d.data : [];
const nameOf = (o: any): string => String(o?.full_name ?? ([o?.first_name, o?.last_name].filter(Boolean).join(' ') || undefined)
  ?? o?.name ?? o?.title ?? o?.email ?? o?.id ?? '');
const fmtDate = (v: any): string => {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v)
    : d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};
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
const TILES = [
    { label: 'Follow-Ups', route: '/follow-ups', res: 'follow-ups', Icon: ViewModuleIcon },
    { label: 'Billing & Invoices', route: '/invoices', res: 'invoices', Icon: ReceiptLongIcon },
    { label: 'Messages', route: '/messages', res: 'messages', Icon: ChatIcon },
    { label: 'Appointment Booking', route: '/appointment-workflow', res: '', Icon: EventIcon },
    { label: 'Book a visit', route: '/book-visit', res: '', Icon: ViewModuleIcon },
    { label: 'Follow-ups & Reminders', route: '/followup', res: '', Icon: ViewModuleIcon },
    { label: 'My scans', route: '/my-imaging', res: '', Icon: ViewModuleIcon },
    { label: 'My plan', route: '/my-plan', res: '', Icon: ViewModuleIcon }
];
const ACCENTS = ["#2563EB", "#7C3AED", "#0D9488", "#EA580C", "#DB2777", "#16A34A", "#0891B2", "#CA8A04"];
// What a row is, in words: its first short text that is not an id, a date or a link.
const summaryOf = (row: any): string => {
  for (const [k, v] of Object.entries(row || {})) {
    if (typeof v !== 'string' || !v.trim() || v.length > 80) continue;
    if (/(^id$|_id$|^status$|url|link|date|time|_at$|email|phone)/i.test(k) || /^\d{4}-\d{2}-\d{2}/.test(v)) continue;
    return v;
  }
  return t('home.entry');
};
// A row's own date: the first field named like one, else when it was created.
const whenOf = (row: any): any => {
  const k = Object.keys(row || {}).find(k => /(^date$|_date$|_time$|_at$|^when$)/i.test(k) && k !== 'updated_at' && row[k]);
  return k ? row[k] : row?.created_at;
};
const fmtDay = (v: any): string => {
  if (!v) return '';
  const s = String(v);
  const d = new Date(s.length === 10 ? s + 'T00:00' : s);
  return isNaN(d.getTime()) ? s : d.toLocaleDateString(appLocale(), { weekday: 'short', month: 'short', day: 'numeric' });
};
// An entry as a title and its values: "Weight: 81, 80, 79 kg" is the title
// "Weight" and the values "81, 80, 79 kg"; otherwise the row's other short fields.
const entryOf = (row: any): { title: string; values: string } => {
  const title = summaryOf(row);
  const rest = Object.entries(row || {})
    .filter(([k, v]) => (typeof v === 'string' || typeof v === 'number') && String(v).trim() !== '' && String(v) !== title
      && String(v).length <= 80 && !/(^id$|_id$|^status$|url|link|date|time|_at$|email|phone)/i.test(k)
      && !/^\d{4}-\d{2}-\d{2}/.test(String(v)))
    .slice(0, 3).map(([, v]) => String(v)).join(' · ');
  const split = /^([^:]{2,48}):\s*(.+)$/.exec(title);
  return split ? { title: split[1], values: [split[2], rest].filter(Boolean).join(' · ') } : { title, values: rest };
};
// The numbers an entry's values hold, in the order written, and the unit after the last one.
const readingOf = (values: string): { nums: number[]; unit: string } => {
  const re = /-?\d+(?:\.\d+)?/g;
  const nums: number[] = [];
  let m: RegExpExecArray | null;
  let end = 0;
  while ((m = re.exec(values)) !== null) { nums.push(Number(m[0])); end = m.index + m[0].length; }
  const unit = nums.length ? (values.slice(end).replace(/^[\s·,;:]+/, '').split(/[\s·,;]+/)[0] || '').slice(0, 10) : '';
  return { nums, unit };
};
const fmtNum = (n: number): string => new Intl.NumberFormat(appLocale(), { maximumFractionDigits: 2 }).format(n);

// One figure at the top: an icon, what it counts, the number, a line under it.
const Kpi: React.FC<{ tone: number; Icon: any; label: string; chip?: string; value: string; unit?: string; big?: boolean;
                      note?: string; link?: string; onLink?: () => void }> = ({ tone, Icon, label, chip, value, unit, big = true, note, link, onLink }) => {
  const c = TONES[tone % TONES.length];
  return (
    <Paper elevation={0} sx={{ ...CARD_SX, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
        <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: c.bg, color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon fontSize="small" /></Box>
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: '0.85rem', fontWeight: 600, color: UI.muted }}>{label}</Typography>
        {chip && <Chip size="small" label={chip} sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600, bgcolor: UI.primaryLight, color: UI.primary }} />}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: big ? '1.75rem' : '1.05rem', fontWeight: 700, color: UI.text, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums', minWidth: 0 }}>{value}</Typography>
        {unit && <Typography sx={{ fontSize: '0.85rem', fontWeight: 500, color: UI.muted }}>{unit}</Typography>}
      </Box>
      {note && <Typography noWrap sx={{ fontSize: '0.8rem', color: UI.muted }}>{note}</Typography>}
      {link && onLink && (
        <Box component="button" type="button" onClick={onLink}
          sx={{ mt: 'auto', alignSelf: 'flex-start', p: 0, border: 0, background: 'none', cursor: 'pointer', font: 'inherit',
                fontSize: '0.82rem', fontWeight: 600, color: UI.primary, '&:hover': { textDecoration: 'underline' } }}>{link + ' →'}</Box>
      )}
    </Paper>
  );
};
const fmtWhen = (v: any): string => {
  if (!v) return '—';
  const s = String(v);
  const day = s.length === 10;
  const d = new Date(day ? s + 'T00:00' : s);
  if (isNaN(d.getTime())) return s;
  return day ? d.toLocaleDateString(appLocale(), { weekday: 'short', month: 'short', day: 'numeric' })
    : d.toLocaleString(appLocale(), { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

const MyHome: React.FC = () => {
  const theme = useAppTheme();
  const navigate = useNavigate();
  const [me, setMe] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [visits, setVisits] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [latest, setLatest] = useState<{ label: string; route: string; row: any; i: number }[]>([]);
  useEffect(() => { api.get('/api/auth/me').then(r => setMe(r?.data?.user ?? r?.data)).catch(() => {}); }, []);
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    Promise.all([
    api.get('/api/scheduling/upcoming', { params: { from: today, sort: 'date', order: 'asc', limit: 5 } })
      .then(r => setVisits(listOf(r?.data).filter((v: any) => !v?.['date'] || String(v['date']).slice(0, 10) >= today)))
      .catch(() => setVisits([])),
    ...TILES.map((tile, i) => ({ tile, i })).filter(({ tile }) => tile.res).map(({ tile, i }) => api.get('/api/' + tile.res, { params: { limit: 3, sort: 'id', order: 'desc' } })
      .then(r => { const rows = listOf(r?.data); const total = Number(r?.data?.total ?? rows.length);
        setCounts(c => ({ ...c, [tile.res]: total }));
        if (rows[0]) setLatest(l => [...l, { label: tile.label, route: tile.route, row: rows[0], i }]); })
      .catch(() => {})),
    ]).finally(() => setLoading(false));
  }, []);
  const first = String(me?.first_name ?? me?.full_name ?? me?.name ?? '').split(' ')[0];
  const todayLong = new Date().toLocaleDateString(appLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const newest = [...latest].sort((x, y) => String(whenOf(y.row) ?? '').localeCompare(String(whenOf(x.row) ?? '')));
  const lead = newest[0];
  const leadEntry = lead ? entryOf(lead.row) : null;
  const leadNums = leadEntry ? readingOf(leadEntry.values) : { nums: [] as number[], unit: '' };
  const leadLast = leadNums.nums.length ? leadNums.nums[leadNums.nums.length - 1] : undefined;
  const leadDelta = leadLast !== undefined && leadNums.nums.length > 1 ? leadLast - leadNums.nums[0] : 0;
  const kpiLead = !lead || !leadEntry ? { label: t('home.latest'), value: '—', unit: '', big: true, note: t('home.nothing_yet') }
    : leadLast !== undefined ? {
        label: leadEntry.title, value: fmtNum(leadLast), unit: leadNums.unit, big: true,
        note: leadNums.nums.length > 1
          ? t('home.trend', { delta: (leadDelta < 0 ? '↓ ' : leadDelta > 0 ? '↑ ' : '') + fmtNum(Math.abs(leadDelta)) + (leadNums.unit ? ' ' + leadNums.unit : ''), count: leadNums.nums.length })
          : lead.label }
    : { label: lead.label, value: leadEntry.title, unit: '', big: false, note: fmtDay(whenOf(lead.row)) };
  const countOf = (res: string): string => (counts[res] === undefined ? '—' : fmtNum(counts[res]));
  const countNote = (res: string): string => (counts[res] === undefined ? '' : counts[res] === 0 ? t('home.nothing_yet') : t('home.entries', { count: counts[res] }));
  const v0: any = visits[0];

  return (
    <Box sx={{ p: { xs: 0, sm: 1, md: 3 }, bgcolor: UI.bg, color: UI.text, minHeight: '100vh', fontFamily: UI.font, maxWidth: 1440, minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', md: 'flex-end' }, justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', mb: 3 }}>
        <Box sx={{ minWidth: 0, flex: '1 1 320px' }}>
          <Typography sx={{ fontSize: '0.85rem', fontWeight: 500, color: UI.muted }}>{todayLong}</Typography>
          <Typography component="h1" variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.85rem' }, fontWeight: 700, color: UI.text, lineHeight: 1.2, mt: 0.5, fontFamily: UI.font }}>
            {first ? t('home.welcome_name', { name: first }) : t('auth.welcome_back')}
          </Typography>
          <Typography sx={{ color: UI.muted, mt: 0.5, fontSize: '0.95rem' }}>{t('home.hero_care')}</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', width: { xs: '100%', sm: 'auto' } }}>
          <Button variant="outlined" startIcon={<ChatIcon />} onClick={() => navigate(TILES[2].route)}
            sx={{ flex: { xs: '1 1 100%', sm: '0 0 auto' }, justifyContent: 'center', textTransform: 'none', fontWeight: 600, borderRadius: '10px', px: 2, py: 0.9, boxShadow: 'none', bgcolor: UI.card, color: UI.text, borderColor: UI.border, '&:hover': { bgcolor: UI.card, borderColor: UI.primary } }}>{TILES[2].label}</Button>
          <Button variant="contained" startIcon={<EventIcon />} onClick={() => navigate('/book-visit')}
            sx={{ flex: { xs: '1 1 100%', sm: '0 0 auto' }, justifyContent: 'center', textTransform: 'none', fontWeight: 600, borderRadius: '10px', px: 2, py: 0.9, boxShadow: 'none', bgcolor: UI.primary, color: '#FFFFFF', '&:hover': { bgcolor: UI.primary, opacity: 0.9, boxShadow: 'none' } }}>{TILES[4].label}</Button>
        </Box>
      </Box>
      {loading ? <CircularProgress size={22} /> : (<>
      <Box sx={{ display: 'grid', gap: 2, mb: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
        <Kpi tone={0} Icon={TimelineIcon} label={kpiLead.label} chip={lead ? t('home.latest') : undefined} value={kpiLead.value}
          unit={kpiLead.unit} big={kpiLead.big} note={kpiLead.note} />
        <Kpi tone={1} Icon={TILES[1].Icon} label={TILES[1].label} value={countOf(TILES[1].res)} note={countNote(TILES[1].res)}
          link={t('home.view_label', { label: TILES[1].label })} onLink={() => navigate(TILES[1].route)} />
        <Kpi tone={2} Icon={EventIcon} label={t('home.next_label', { label: tx('Visit') })}
          value={v0 ? String(v0['service_name'] ?? '') || tx('Visit') : t('home.nothing_booked_short')} big={false} note={v0 ? fmtWhen(v0['date']) + (v0['time'] ? ' · ' + v0['time'] : '') : undefined}
          link={TILES[4].label} onLink={() => navigate('/book-visit')} />
        <Kpi tone={3} Icon={TILES[0].Icon} label={TILES[0].label} value={countOf(TILES[0].res)} note={countNote(TILES[0].res)}
          link={t('home.open_label', { label: TILES[0].label })} onLink={() => navigate(TILES[0].route)} />
      </Box>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 2fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
      <Box sx={{ display: 'grid', gap: 2, minWidth: 0, alignContent: 'start' }}>
        <Paper elevation={0} sx={CARD_SX}>
          <Typography component="h2" sx={{ fontSize: '1rem', fontWeight: 700, color: UI.text, mb: 1.5 }}>{t('home.quick_actions')}</Typography>
          <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' } }}>
            {TILES.map((tile, i) => {
              const c = TONES[i % TONES.length];
              const n = tile.res ? counts[tile.res] : undefined;
              return (
                <Box key={tile.route} role="link" tabIndex={0} onClick={() => navigate(tile.route)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(tile.route); } }}
                  sx={{ p: 1.25, cursor: 'pointer', border: `1px solid ${UI.border}`, bgcolor: UI.card, borderRadius: '10px', minWidth: 0,
                        display: 'flex', alignItems: 'center', gap: 1.25, transition: 'border-color 0.15s, background-color 0.15s',
                        '&:hover': { borderColor: c.fg, bgcolor: UI.bg },
                        '&:focus-visible': { outline: `2px solid ${UI.primary}`, outlineOffset: 2 } }}>
                  <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: c.bg, color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <tile.Icon fontSize="small" />
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.9rem', color: UI.text, lineHeight: 1.3 }}>{tile.label}</Typography>
                    <Typography noWrap sx={{ fontSize: '0.78rem', color: UI.muted }}>
                      {n === undefined ? t('home.open') : n === 0 ? t('home.nothing_yet') : t('home.entries', { count: n })}
                    </Typography>
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Paper>
        <Paper elevation={0} sx={CARD_SX}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
            <Typography component="h2" sx={{ fontSize: '1rem', fontWeight: 700, color: UI.text, flex: 1, minWidth: 0 }}>{t('home.recent_activity')}</Typography>
            <Button size="small" onClick={() => navigate('/follow-ups')} sx={{ textTransform: 'none', color: UI.primary, fontWeight: 600, minWidth: 0, px: 1 }}>{t('home.see_all')}</Button>
          </Box>
          {latest.length === 0
            ? <Typography sx={{ color: UI.muted, fontSize: '0.88rem' }}>{t('home.recent_empty')}</Typography>
            : (<Box sx={{ overflowX: 'auto', mx: -1 }}>
              <Table size="small" sx={{ minWidth: 520, '& th, & td': { borderColor: UI.border, px: 1 } }}>
                <TableHead>
                  <TableRow>
                    {[t('home.col_date'), t('home.col_source'), t('home.entry'), t('home.col_values')].map(h => (
                      <TableCell key={h} sx={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: UI.muted, whiteSpace: 'nowrap' }}>{h}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {newest.slice(0, 5).map(x => {
                    const e = entryOf(x.row);
                    const c = TONES[x.i % TONES.length];
                    return (
                      <TableRow key={x.route} hover role="link" tabIndex={0} onClick={() => navigate(x.route)}
                        onKeyDown={ev => { if (ev.key === 'Enter') navigate(x.route); }}
                        sx={{ cursor: 'pointer', '&:last-child td': { borderBottom: 0 } }}>
                        <TableCell sx={{ whiteSpace: 'nowrap', color: UI.muted, fontSize: '0.82rem' }}>{fmtDay(whenOf(x.row))}</TableCell>
                        <TableCell><Chip size="small" label={x.label} sx={{ height: 22, maxWidth: 170, fontSize: '0.72rem', fontWeight: 600, bgcolor: c.bg, color: c.fg }} /></TableCell>
                        <TableCell sx={{ fontWeight: 600, color: UI.text, fontSize: '0.86rem' }}>{e.title}</TableCell>
                        <TableCell sx={{ color: UI.muted, fontSize: '0.82rem' }}>{e.values || '—'}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Box>)}
        </Paper>
      </Box>
      <Box sx={{ display: 'grid', gap: 2, minWidth: 0, alignContent: 'start' }}>
        <Paper elevation={0} sx={CARD_SX}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
            <Typography component="h2" sx={{ fontSize: '1rem', fontWeight: 700, color: UI.text, flex: 1, minWidth: 0 }}>{t('home.upcoming', { label: 'Visits' })}</Typography>
            <Button size="small" onClick={() => navigate('/book-visit')} sx={{ textTransform: 'none', color: UI.primary, fontWeight: 600, minWidth: 0, px: 1 }}>{t('home.see_all')}</Button>
          </Box>
          {visits.length === 0
            ? (<Box sx={{ border: `1.5px dashed ${UI.border}`, borderRadius: UI.radius, px: 2, py: 3, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
                <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: TONES[0].bg, color: TONES[0].fg, display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 0.5 }}><EventIcon fontSize="small" /></Box>
                <Typography sx={{ fontWeight: 600, color: UI.text }}>{t('home.nothing_booked')}</Typography>
                <Typography sx={{ fontSize: '0.82rem', color: UI.muted }}>{t('home.book_hint')}</Typography>
                {<Button variant="contained" size="small" startIcon={<EventIcon />} onClick={() => navigate('/book-visit')}
                  sx={{ mt: 1, bgcolor: UI.primary, color: '#FFFFFF', boxShadow: 'none', textTransform: 'none', fontWeight: 600, borderRadius: '10px', '&:hover': { bgcolor: UI.primary, opacity: 0.9, boxShadow: 'none' } }}>{TILES[4].label}</Button>}
              </Box>)
            : (<>
              {visits.slice(0, 1).map((v, i) => (
                <Box key={v.id ?? i} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.5, borderRadius: UI.radius, bgcolor: UI.primaryLight, flexWrap: 'wrap' }}>
                  <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: UI.card, color: UI.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><EventIcon fontSize="small" /></Box>
                  <Box sx={{ flex: 1, minWidth: 120 }}>
                    <Typography sx={{ fontWeight: 700, color: UI.text, fontSize: '0.92rem' }}>{String(v['service_name'] ?? '') || tx('Visit')}</Typography>
                    <Typography sx={{ fontSize: '0.8rem', color: UI.muted }}>{fmtWhen(v['date']) + (v['time'] ? ' · ' + v['time'] : '')}</Typography>
                  </Box>
                  {v['status'] && <StatusChip status={String(v['status'])} />}
                </Box>
              ))}
              {visits.slice(1, 3).map((v, i) => (
                <Box key={v.id ?? i} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 1.1, borderBottom: `1px solid ${UI.border}` }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 600, color: UI.text, fontSize: '0.9rem' }}>{String(v['service_name'] ?? '') || tx('Visit')}</Typography>
                    <Typography sx={{ fontSize: '0.78rem', color: UI.muted }}>{fmtWhen(v['date']) + (v['time'] ? ' · ' + v['time'] : '')}</Typography>
                  </Box>
                  {v['status'] && <StatusChip status={String(v['status'])} />}
                </Box>
              ))}
              <Box sx={{ display: 'flex', gap: 1.25, mt: 1.5, flexWrap: 'wrap' }}>
                <Button variant="outlined" startIcon={<EventIcon />} onClick={() => navigate('/book-visit')}
                  sx={{ flex: 1, minWidth: 140, borderColor: UI.border, color: UI.text, bgcolor: UI.card, textTransform: 'none', fontWeight: 600, borderRadius: '10px' }}>{t('home.manage')}</Button>
              </Box>
            </>)}
        </Paper>
        <Paper elevation={0} sx={CARD_SX}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
            <Typography component="h2" sx={{ fontSize: '1rem', fontWeight: 700, color: UI.text, flex: 1, minWidth: 0 }}>{t('home.your_summary')}</Typography>
            
          </Box>
          {TILES.map((tile, i) => ({ tile, i })).filter(({ tile }) => tile.res && counts[tile.res] !== undefined).slice(0, 4).map(({ tile, i }, k) => {
            const c = TONES[i % TONES.length];
            const n = counts[tile.res];
            return (
              <Box key={tile.route} role="link" tabIndex={0} onClick={() => navigate(tile.route)}
                onKeyDown={e => { if (e.key === 'Enter') navigate(tile.route); }}
                sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 1.1, px: 0.5, cursor: 'pointer', borderTop: k ? `1px solid ${UI.border}` : 'none',
                      '&:hover': { bgcolor: UI.bg }, '&:focus-visible': { outline: `2px solid ${UI.primary}`, outlineOffset: 1 } }}>
                <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: c.bg, color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><tile.Icon fontSize="small" /></Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontWeight: 600, color: UI.text, fontSize: '0.9rem' }}>{tile.label}</Typography>
                  <Typography sx={{ fontSize: '0.78rem', color: UI.muted }}>{n === 0 ? t('home.nothing_yet') : t('home.entries', { count: n })}</Typography>
                </Box>
                <ChevronRightIcon fontSize="small" sx={{ color: UI.muted }} />
              </Box>
            );
          })}
          {TILES.every(tile => !tile.res || counts[tile.res] === undefined) && <Typography sx={{ color: UI.muted, fontSize: '0.88rem' }}>{t('home.summary_empty')}</Typography>}
        </Paper>
      </Box>
      </Box>
      </>)}
    </Box>
  );
};

export default MyHome;
