/**
 * DynamicPage renders a PageSpec as a grid of themed, interactive sections.
 * Uses MUI components for professional look and built-in interactivity.
 * Supports search, sort, pagination, navigation, hover effects, responsive layout.
 */
import React, { useState, useMemo, useCallback } from 'react';
import {
  Box, Typography, Card, CardContent, Button, TextField, InputAdornment,
  LinearProgress, IconButton, Tooltip, Chip, Pagination, Skeleton,
  Snackbar, Alert,
  useMediaQuery, useTheme as useMuiTheme,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import FilterListIcon from '@mui/icons-material/FilterList';
import InboxIcon from '@mui/icons-material/Inbox';
import { Dialog, DialogTitle, DialogContent, DialogActions, Divider } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import MedicationOutlined from '@mui/icons-material/MedicationOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';
import ChatBubbleOutline from '@mui/icons-material/ChatBubbleOutline';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import FavoriteBorder from '@mui/icons-material/FavoriteBorder';
import PhotoCameraOutlined from '@mui/icons-material/PhotoCameraOutlined';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import MonitorHeartOutlined from '@mui/icons-material/MonitorHeartOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import BarChartOutlined from '@mui/icons-material/BarChartOutlined';
import FolderSharedOutlined from '@mui/icons-material/FolderSharedOutlined';
import VideocamOutlined from '@mui/icons-material/VideocamOutlined';
import LocalHospitalOutlined from '@mui/icons-material/LocalHospitalOutlined';
import DevicesOtherOutlined from '@mui/icons-material/DevicesOtherOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import EventNoteOutlined from '@mui/icons-material/EventNoteOutlined';
import ScienceOutlined from '@mui/icons-material/ScienceOutlined';
import VaccinesOutlined from '@mui/icons-material/VaccinesOutlined';
import HealingOutlined from '@mui/icons-material/HealingOutlined';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import TimelineOutlined from '@mui/icons-material/TimelineOutlined';
import ViewListOutlined from '@mui/icons-material/ViewListOutlined';
import { PreviewConfiguration } from '../types/preview';
import { PageSpec, SectionSpec } from '../types/sections';
import { loadSession, canWrite } from '../auth/session';

/** Whether the signed-in user may add, change or delete (not a read-only role). */
function useCanWrite(): boolean {
  const [ok, setOk] = React.useState(true);
  React.useEffect(() => { loadSession().then(s => setOk(canWrite(s.role))); }, []);
  return ok;
}

const CARD_ICONS: Record<string, React.ElementType> = {
  medication: MedicationOutlined, person: PersonOutline, shield: ShieldOutlined,
  phone: PhoneOutlined, message: ChatBubbleOutline, book: MenuBookOutlined,
  favorite: FavoriteBorder, camera: PhotoCameraOutlined, location: PlaceOutlined,
  edit: EditOutlined, search: SearchIcon, settings: SettingsOutlined,
};

/** A domain action a row can be put through, e.g. a nurse accepting a job.
 *
 * Generic CRUD (add / edit / delete) is built in. This is for the verbs that
 * come from the customer's own idea and have a write endpoint behind them —
 * accept, decline, authorize. Without a slot like this the generated page
 * defined its handlers and passed none of them in, so the buttons never
 * existed and the endpoints were never called. */
export interface RowAction {
  label: string;
  onClick: (id: string, row: string[]) => void;
}

interface DynamicPageProps {
  spec: PageSpec;
  config: PreviewConfiguration;
  seed: string;
  onNavigate?: (pageId: string) => void;
  onToast?: (message: string, severity?: 'info' | 'success' | 'warning' | 'error') => void;
  /** Optional. Omitted everywhere it is not needed, so nothing changes. */
  rowActions?: RowAction[];
}

const ROWS_PER_PAGE = 8;

/** Map action button labels to navigation targets */
const ACTION_NAV_MAP: Record<string, string> = {
  'compare prices': 'price-comparison', 'view prices': 'price-comparison', 'price compare': 'price-comparison',
  'find pharmacy': 'pharmacy-finder', 'find pharmacies': 'pharmacy-finder', 'locate pharmacy': 'pharmacy-finder',
  'check coverage': 'coverage-check', 'coverage check': 'coverage-check', 'view coverage': 'coverage-check',
  'upload': 'uploads', 'upload audio': 'uploads', 'upload file': 'uploads', 'upload document': 'uploads',
  'upload report': 'uploads', 'upload image': 'uploads', 'scan document': 'uploads', 'import file': 'uploads',
  'search drugs': 'drug-search', 'drug search': 'drug-search', 'search medications': 'drug-search',
  'view details': '', 'learn more': '', 'get coupon': '', 'start request': '', 'file appeal': '',
  'book now': 'appointments', 'schedule': 'appointments', 'view calendar': 'appointments',
  'view history': 'analytics', 'view report': 'analytics', 'view analytics': 'analytics',
};

function resolveNavTarget(label: string): string | null {
  const lower = label.toLowerCase().trim();
  for (const [key, target] of Object.entries(ACTION_NAV_MAP)) {
    if (lower.includes(key) || key.includes(lower)) return target || null;
  }
  return null;
}

/*
 * Words a person understands on a page with no rules of its own (SleepWell
 * AI, 2026-12-03): the table said "+ Add New" and "No results found", a
 * second "Actions" bar repeated Search / Add New / Export below it, and
 * nothing said what the page was for. This file is copied into every
 * generated app, so the preview and the app read the same.
 */
const NOUN_RULES: Array<[RegExp, string]> = [
  [/screening|detection|diagnos/i, 'screening'], [/diary/i, 'diary entry'],
  [/wearable|device|sync/i, 'device'], [/upload|import/i, 'upload'],
  [/recommend/i, 'recommendation'], [/report/i, 'report'], [/pattern|trend/i, 'trend'],
  [/monitor|reading|vital/i, 'reading'], [/consent/i, 'consent'], [/audit/i, 'event'],
  [/plan/i, 'plan'], [/progress/i, 'progress note'], [/video|tele|visit/i, 'visit'],
  [/appointment|booking/i, 'appointment'], [/session/i, 'session'], [/note/i, 'note'],
  [/analys|insight/i, 'analysis'], [/patient|member|client/i, 'Dental Patient'],
];
export function recordNoun(title: string): string {
  const hit = NOUN_RULES.find(([re]) => re.test(title || ''));
  return hit ? hit[1] : 'record';
}
export function plural(noun: string): string {
  if (/entry$/.test(noun)) return noun.replace(/entry$/, 'entries');
  if (/analysis$/.test(noun)) return noun.replace(/analysis$/, 'analyses');
  return `${noun}s`;
}
const INTRO_RULES: Array<[RegExp, string]> = [
  [/screening|detection|diagnos/i, 'AI looks for signs that need a closer look. A clinician reviews every result before anyone acts on it.'],
  [/diary/i, 'One entry per night or day, newest first. Add today’s entry to keep the record complete.'],
  [/wearable|device|sync/i, 'Connected wearables and when each one last sent data.'],
  [/upload|import/i, 'Upload a file. Its results appear here for review once it has been read.'],
  [/recommend/i, 'Suggestions based on the latest data. Each one says why it was made.'],
  [/report/i, 'Reports you can open, download and share with your care team.'],
  [/pattern|trend/i, 'How the numbers change over time, to see what helps and what does not.'],
  [/monitor|reading|vital/i, 'The latest readings. Anything outside the expected range is marked.'],
  [/consent/i, 'Who agreed to what, and when. A consent can be withdrawn at any time.'],
  [/audit/i, 'A record of who opened or changed what, and when.'],
  [/privacy/i, 'How personal data is used, kept and shared, and the requests people have made about theirs.'],
  [/encrypt|security/i, 'How data is protected when stored and when sent.'],
  [/plan/i, 'Care plans with their goals and next steps.'],
  [/progress/i, 'Progress against goals over time.'],
  [/video|tele|visit/i, 'Upcoming and past video visits. Join from here at the visit time.'],
  [/patient|member|client/i, 'The people in your care, with their latest status.'],
];
export function pageIntro(title: string): string {
  const hit = INTRO_RULES.find(([re]) => re.test(title || ''));
  if (hit) return hit[1];
  // No rule: no line. "All notices sent in one list. Search, open a row…" said
  // nothing a person needs (owner 2026-12-04).
  return '';
}
/*
 * The page's own icon, on a tint of the brand colour beside its heading and in
 * its empty panels: the look the list pages and layer screens have (owner
 * 2026-12-07: a premium look on every inside page). Copied into every app, so
 * the preview and the app draw the same.
 */
const PAGE_ICONS: Array<[RegExp, React.ElementType]> = [
  [/monitor|vital|reading|wearable/i, MonitorHeartOutlined],
  [/device|equipment|integration|sync/i, DevicesOtherOutlined],
  [/insight|analysis|ai\b|predict|risk/i, InsightsOutlined],
  [/analytic|report|metric|statistic|trend/i, BarChartOutlined],
  [/video|tele|virtual/i, VideocamOutlined],
  [/surg|operat|theatre|procedure/i, LocalHospitalOutlined],
  [/shared|family|team|group|care.?circle|household/i, GroupsOutlined],
  [/schedul|appoint|calendar|booking|session/i, EventNoteOutlined],
  [/medic|prescri|drug|pharm/i, MedicationOutlined],
  [/patient|member|client|profile|person/i, PersonOutline],
  [/consent|privacy|audit|secur|complian/i, ShieldOutlined],
  [/message|chat/i, ChatBubbleOutline],
  [/learn|education|library|article/i, MenuBookOutlined],
  // last: "Surgical Records" is a surgical page before it is a record
  [/record|ehr|chart|history|document/i, FolderSharedOutlined],
];
export function pageIconFor(...texts: string[]): React.ElementType {
  for (const text of texts) {
    const hit = PAGE_ICONS.find(([re]) => re.test(text || ''));
    if (hit) return hit[1];
  }
  return AssignmentOutlined;
}
/** "Ai Sleep Disorder Detection" -> "AI Sleep Disorder Detection". */
export const plainTitle = (t: string) => String(t || '').replace(/\bAi\b/g, 'AI');
/** A toolbar that only repeats the table's own Search / Add / Export. */
const repeatsTable = (sec: SectionSpec) => sec.type === 'action_toolbar'
  && ((sec.config as any)?.actions || []).every((a: any) => /^(\+\s*)?(add|new|create|export|search|download)\b/i.test(String(a?.label || '')));

const DynamicPage: React.FC<DynamicPageProps> = ({ spec, config, onNavigate, onToast, rowActions }) => {
  const canEdit = useCanWrite();
  const theme = config.theme;
  const muiTheme = useMuiTheme();
  const [localToast, setLocalToast] = useState<{ message: string; open: boolean }>({ message: '', open: false });

  const showToast = useCallback((msg: string) => {
    if (onToast) { onToast(msg, 'info'); }
    else { setLocalToast({ message: msg, open: true }); }
  }, [onToast]);

  const handleAction = useCallback((label: string) => {
    const target = resolveNavTarget(label);
    const lower = label.toLowerCase();
    if (target && onNavigate) {
      onNavigate(target);
    } else if (lower.includes('mark') && lower.includes('read')) {
      showToast('All notifications marked as read');
    } else if (lower.includes('clear') || lower.includes('delete') || lower.includes('remove')) {
      showToast(`${label} — done`);
    } else if (lower.includes('filter')) {
      showToast('Filter applied');
    } else if (lower.includes('export') || lower.includes('download')) {
      showToast('Export started — downloading file');
    } else if (lower.includes('search')) {
      showToast('Use the search field to find items');
    } else if (lower.includes('add') || lower.includes('new') || lower.includes('create')) {
      showToast(`${label} — use the + New button in the table below`);
    } else {
      showToast(`${label} — done`);
    }
  }, [onNavigate, showToast]);
  const isMobile = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const isTablet = useMediaQuery(muiTheme.breakpoints.down('md'));
  const tableSec = spec.sections.find(s => s.type === 'data_table');
  const sorted = [...spec.sections]
    .filter(s => !(tableSec && repeatsTable(s)))
    .sort((a, b) => a.order - b.order);
  // one line on what the page is for, on a list page (not the home screens)
  const intro = tableSec && !/^(home|dashboard|my_home|my-home)$/.test(spec.pageId)
    ? ((spec as any).intro || pageIntro(plainTitle(tableSec.title || spec.pageId.replace(/[_-]+/g, ' '))))
    : '';

  // every card: a hairline, a soft shadow in the brand colour, a lift on hover
  const cardRadius = `${Math.max(Number(theme.borderRadius) || 0, 14)}px`;
  const cardSx = {
    backgroundColor: theme.surface,
    border: `1px solid ${theme.border}`,
    borderRadius: cardRadius,
    boxShadow: theme.cardStyle === 'elevated' ? theme.cardShadow : `0 1px 2px rgba(16,24,40,0.04), 0 6px 18px ${theme.primary}0A`,
    transition: 'box-shadow 0.2s ease, transform 0.15s ease',
    '&:hover': {
      boxShadow: `0 2px 4px rgba(16,24,40,0.05), 0 12px 28px ${theme.primary}14`,
    },
  };

  const sectionHeadingSx = {
    fontWeight: 700,
    color: theme.text,
    fontFamily: theme.fontFamily,
    fontSize: isMobile ? '0.95rem' : '1.05rem',
    mb: 1.5,
    display: 'flex',
    alignItems: 'center',
    gap: 1,
    // a short brand-coloured mark before each section's heading
    '&::before': { content: '""', width: 4, height: 16, borderRadius: 4, backgroundColor: theme.primary, flexShrink: 0 },
  };

  // the page's heading: its own icon on a tint, its name, and what it is for
  const pageTitle = plainTitle(String((spec as any).title || ''));
  const PageIcon = pageIconFor(pageTitle, spec.pageId.replace(/[_-]+/g, ' '), tableSec?.title || '');
  const iconTile = (size: number) => (
    <Box aria-hidden sx={{ width: size, height: size, flexShrink: 0, borderRadius: size > 56 ? '50%' : '13px',
                           display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.primary,
                           background: `linear-gradient(135deg, ${theme.primary}29, ${theme.primary}0D)`,
                           border: `1px solid ${theme.primary}24` }}>
      <PageIcon sx={{ fontSize: Math.round(size * 0.5) }} />
    </Box>
  );

  // Empty state: the page's icon on a tinted circle over a soft panel
  const EmptyState = ({ message }: { message: string }) => (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 1.25,
               py: isMobile ? 3.5 : 5, px: 2, borderRadius: cardRadius, border: `1px dashed ${theme.border}`,
               background: `linear-gradient(180deg, ${theme.primary}0A 0%, ${theme.surface} 70%)` }}>
      {iconTile(64)}
      <Typography sx={{ fontFamily: theme.fontFamily, fontWeight: 600, color: theme.text, fontSize: '0.92rem', maxWidth: 360 }}>{message}</Typography>
    </Box>
  );

  const renderSection = (sec: SectionSpec) => {
    const cfg = sec.config || {};

    // A decorative section given nothing renders nothing.
    //
    // These used to carry example content — a card grid headed "Top Rated
    // Doctors" listing four doctors who do not exist, with star ratings and
    // consultation prices. With that content gone the heading was left
    // sitting over an empty grid, which is its own small claim. A table is
    // deliberately not in this list: an empty list with "No results found"
    // is the true answer to "what do I have", and the heading belongs there.
    const DECORATIVE: Record<string, string> = {
      card_grid: 'cards', chat_view: 'messages',
      kanban_board: 'columns', map_view: 'pins',
    };
    const contentKey = DECORATIVE[sec.type as string];
    if (contentKey) {
      const content = (cfg as any)[contentKey];
      if (Array.isArray(content) && content.length === 0) return null;
    }

    switch (sec.type) {
      case 'kpi_grid': {
        // no figures of its own but the page's table has rows: count them (total,
        // then the two commonest states), so the figures never contradict the list
        let items = cfg.items || [];
        const tRows: string[][] = (tableSec?.config as any)?.rows || [];
        const tCols: string[] = (tableSec?.config as any)?.columns || [];
        if (items.length === 0 && tRows.length > 0) {
          const st = tCols.findIndex(c => /status|state|stage/i.test(c));
          const counts: Record<string, number> = {};
          if (st >= 0) tRows.forEach(r => { const k = String(r[st] || '').trim(); if (k) counts[k] = (counts[k] || 0) + 1; });
          items = [{ label: 'Total', value: String(tRows.length) },
                   ...Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => ({ label: k, value: String(n) }))];
        }
        if (items.length === 0) return <EmptyState message="Figures show here as records are added." />;
        return (
          <Box sx={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : `repeat(${Math.min(items.length, 4)}, 1fr)`, gap: isMobile ? 1.5 : 2 }}>
            {items.map((item: any, i: number) => {
              const isPositive = item.trend && (item.trend.startsWith('+') || item.trend.startsWith('-'));
              const trendUp = item.trend?.startsWith('+') || item.trend?.includes('↑');
              return (
                <Card key={i} sx={{ ...cardSx, p: 0, cursor: 'pointer', backgroundImage: `linear-gradient(180deg, ${theme.primary}0D 0%, transparent 60%)`, '&:hover': { ...cardSx['&:hover'], transform: 'translateY(-2px)' } }}>
                  <CardContent sx={{ p: isMobile ? 2 : 2.5, '&:last-child': { pb: isMobile ? 2 : 2.5 } }}>
                    <Typography sx={{ color: theme.textSecondary, fontFamily: theme.fontFamily, fontSize: '0.75rem', fontWeight: 500, mb: 0.5, textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                      {item.label}
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                      <Typography sx={{ fontWeight: 700, color: theme.text, fontFamily: theme.numberFont, fontSize: isMobile ? '1.3rem' : '1.6rem', lineHeight: 1.2 }}>
                        {item.value}
                      </Typography>
                      {item.trend && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.3 }}>
                          {trendUp ? <TrendingUpIcon sx={{ fontSize: 14, color: theme.success }} /> : <TrendingDownIcon sx={{ fontSize: 14, color: item.trend.includes('-') ? theme.error : theme.success }} />}
                          <Typography sx={{ color: trendUp ? theme.success : theme.error, fontWeight: 600, fontSize: '0.75rem', fontFamily: theme.numberFont }}>
                            {item.trend}
                          </Typography>
                        </Box>
                      )}
                    </Box>
                  </CardContent>
                </Card>
              );
            })}
          </Box>
        );
      }

      case 'data_table': {
        const columns: string[] = cfg.columns || [];
        const allRows: string[][] = cfg.rows || [];
        // a page that draws its own records its own way (the spec's `view`);
        // the table, with its own buttons, stays one click away
        const storyView = ['insight_feed', 'record_timeline'].includes(String((cfg as any).view || ''));
        if (columns.length === 0 && !storyView) return <EmptyState message="Nothing recorded here yet." />;

        const tableEl = columns.length === 0 ? null : <InteractiveTable columns={columns} rows={allRows} theme={theme} cardSx={cardSx} isMobile={isMobile}
          sectionTitle={sec.title || (cfg as any).nounTitle || 'Data'}
          onExport={() => {
            const header = columns.join(',');
            const body = allRows.map(r => r.join(',')).join('\n');
            const blob = new Blob([header + '\n' + body], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = `${sec.title || 'data'}.csv`; a.click();
            URL.revokeObjectURL(url);
            showToast('Exported to CSV');
          }}
          onToast={showToast}
          rowActions={rowActions}
        />;
        if (storyView) return <RecordStory view={String((cfg as any).view)} columns={columns} rows={allRows} theme={theme}
          isMobile={isMobile} isTablet={isTablet} table={tableEl} />;
        return tableEl;
      }

      case 'chart': {
        const chartData = cfg.data || [];
        const maxVal = Math.max(...chartData.map((d: any) => d.value), 1);
        const chartType = cfg.type || 'bar';
        // all-zero points drew a row of dots on the baseline: that is an empty chart too
        if (chartData.length === 0 || chartData.every((d: any) => !Number(d?.value)))
          return <EmptyState message="The chart fills in as records are added." />;

        return (
          <Card sx={cardSx}>
            <CardContent sx={{ p: isMobile ? 2 : 3 }}>
              {chartType === 'donut' ? (
                <Box sx={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: 'center', gap: 3 }}>
                  <Box sx={{
                    width: 120, height: 120, borderRadius: '50%', position: 'relative',
                    background: `conic-gradient(${chartData.map((d: any, i: number) => {
                      const colors = [theme.primary, theme.info, theme.success, theme.warning, theme.error, '#9c27b0'];
                      const total = chartData.reduce((s: number, x: any) => s + x.value, 0);
                      const start = chartData.slice(0, i).reduce((s: number, x: any) => s + (x.value / total) * 100, 0);
                      const end = start + (d.value / total) * 100;
                      return `${colors[i % colors.length]} ${start}% ${end}%`;
                    }).join(', ')})`,
                  }}>
                    <Box sx={{ position: 'absolute', inset: '25%', borderRadius: '50%', backgroundColor: theme.surface }} />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8 }}>
                    {chartData.map((d: any, i: number) => {
                      const colors = [theme.primary, theme.info, theme.success, theme.warning, theme.error, '#9c27b0'];
                      return (
                        <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: colors[i % colors.length] }} />
                          <Typography sx={{ fontSize: '0.78rem', color: theme.text, fontFamily: theme.fontFamily }}>{d.label}</Typography>
                          <Typography sx={{ fontSize: '0.78rem', color: theme.textSecondary, fontFamily: theme.numberFont, ml: 'auto' }}>{d.value}%</Typography>
                        </Box>
                      );
                    })}
                  </Box>
                </Box>
              ) : (
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: isMobile ? 0.5 : 1, height: isMobile ? 100 : 140 }}>
                    {chartData.map((d: any, i: number) => (
                      <Tooltip key={i} title={`${d.label}: ${d.value}`} arrow>
                        {/* the column takes the chart's full height: without it a percentage height
                            resolved to 0 and every bar and point lay flat on the baseline */}
                        <Box sx={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
                                   textAlign: 'center', cursor: 'pointer' }}>
                          {chartType === 'line' ? (
                            <Box sx={{ position: 'relative', height: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                              <Box sx={{
                                width: 8, height: 8, borderRadius: '50%', backgroundColor: theme.primary,
                                position: 'absolute', bottom: `${(d.value / maxVal) * 100}%`,
                                boxShadow: `0 0 0 3px ${theme.primary}30`,
                              }} />
                              <Box sx={{ width: '100%', height: `${(d.value / maxVal) * 100}%`, backgroundColor: `${theme.primary}08`, borderRadius: '4px 4px 0 0' }} />
                            </Box>
                          ) : (
                            <Box sx={{
                              height: `${(d.value / maxVal) * 100}%`,
                              backgroundColor: theme.primary,
                              borderRadius: `${theme.borderRadius / 2}px ${theme.borderRadius / 2}px 0 0`,
                              opacity: 0.7 + (i / chartData.length) * 0.3,
                              minHeight: 4,
                              transition: 'opacity 0.2s',
                              '&:hover': { opacity: 1 },
                            }} />
                          )}
                        </Box>
                      </Tooltip>
                    ))}
                  </Box>
                  <Box sx={{ display: 'flex', gap: isMobile ? 0.5 : 1, mt: 1 }}>
                    {chartData.map((d: any, i: number) => (
                      <Box key={i} sx={{ flex: 1, textAlign: 'center' }}>
                        <Typography sx={{ color: theme.textSecondary, fontSize: '0.65rem', fontFamily: theme.fontFamily }}>{d.label}</Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>
              )}
            </CardContent>
          </Card>
        );
      }

      case 'timeline': {
        const events = cfg.events || [];
        if (events.length === 0) return <EmptyState message="Events show here as they happen." />;
        return (
          <Card sx={cardSx}>
            <CardContent sx={{ p: isMobile ? 2 : 3 }}>
              {events.map((evt: any, i: number) => (
                <Box key={i} sx={{
                  display: 'flex', gap: 2, mb: i < events.length - 1 ? 2.5 : 0,
                  cursor: 'pointer', borderRadius: `${theme.borderRadius / 2}px`, p: 1, mx: -1,
                  '&:hover': { backgroundColor: `${theme.primary}05` },
                }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 24, pt: 0.3 }}>
                    {evt.status === 'warning' ? (
                      <WarningAmberIcon sx={{ fontSize: 16, color: theme.warning }} />
                    ) : evt.status === 'error' ? (
                      <ErrorOutlineIcon sx={{ fontSize: 16, color: theme.error }} />
                    ) : evt.status === 'complete' ? (
                      <CheckCircleIcon sx={{ fontSize: 16, color: theme.success }} />
                    ) : (
                      <InfoOutlinedIcon sx={{ fontSize: 16, color: theme.info }} />
                    )}
                    {i < events.length - 1 && <Box sx={{ width: 2, flex: 1, backgroundColor: theme.border, mt: 0.5, borderRadius: 1 }} />}
                  </Box>
                  <Box sx={{ pb: 1, flex: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.3 }}>
                      <Typography sx={{ fontWeight: 600, color: theme.text, fontSize: '0.85rem', fontFamily: theme.fontFamily }}>{evt.title}</Typography>
                      <Chip label={evt.date} size="small" sx={{ height: 20, fontSize: '0.65rem', backgroundColor: `${theme.primary}10`, color: theme.primary, fontWeight: 500 }} />
                    </Box>
                    <Typography sx={{ color: theme.textSecondary, fontSize: '0.78rem', lineHeight: 1.5, fontFamily: theme.fontFamily }}>{evt.description}</Typography>
                  </Box>
                </Box>
              ))}
            </CardContent>
          </Card>
        );
      }

      case 'card_grid': {
        return <EditableCardGrid cards={cfg.cards || []} theme={theme} cardSx={cardSx} isMobile={isMobile} isTablet={isTablet} onNavigate={onNavigate} showToast={showToast} />;
      }

      case 'action_toolbar': {
        const actions = canEdit ? (cfg.actions || []) : [];
        return (
          <Card sx={{ ...cardSx, p: isMobile ? 2 : 2.5 }}>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
              <TextField
                size="small" placeholder="Search..." variant="outlined"
                sx={{
                  flex: isMobile ? '1 1 100%' : '1 1 250px', maxWidth: isMobile ? '100%' : 350,
                  '& .MuiOutlinedInput-root': {
                    borderRadius: `${theme.borderRadius}px`, fontFamily: theme.fontFamily, fontSize: '0.85rem',
                    '& fieldset': { borderColor: theme.border },
                    '&:hover fieldset': { borderColor: theme.primary },
                  },
                }}
                InputProps={{
                  startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: theme.textSecondary, fontSize: 20 }} /></InputAdornment>,
                }}
              />
              {actions.map((action: any, i: number) => (
                <Button
                  key={i}
                  variant={action.variant === 'primary' ? 'contained' : action.variant === 'secondary' ? 'contained' : 'outlined'}
                  size="medium"
                  onClick={() => handleAction(action.label)}
                  sx={{
                    backgroundColor: action.variant === 'primary' ? theme.primary : action.variant === 'secondary' ? theme.textSecondary : 'transparent',
                    color: action.variant === 'outlined' ? theme.primary : '#fff',
                    borderColor: action.variant === 'outlined' ? theme.border : 'transparent',
                    borderRadius: `${theme.borderRadius}px`,
                    textTransform: 'none', fontWeight: 600, fontSize: '0.8rem', fontFamily: theme.fontFamily,
                    px: 2.5, minHeight: 38,
                    '&:hover': {
                      backgroundColor: action.variant === 'primary' ? theme.primaryDark : action.variant === 'secondary' ? theme.text : `${theme.primary}08`,
                      boxShadow: action.variant === 'primary' ? `0 4px 12px ${theme.primary}40` : 'none',
                    },
                  }}
                >
                  {action.label}
                </Button>
              ))}
            </Box>
          </Card>
        );
      }

      case 'metric_bar': {
        const metrics = cfg.metrics || [];
        if (metrics.length === 0) return <EmptyState message="Figures show here as records are added." />;
        return (
          <Card sx={cardSx}>
            <CardContent sx={{ p: isMobile ? 2 : 3 }}>
              {metrics.map((m: any, i: number) => (
                <Box key={i} sx={{ mb: i < metrics.length - 1 ? 2.5 : 0 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.8, alignItems: 'center' }}>
                    <Typography sx={{ fontWeight: 600, color: theme.text, fontSize: '0.82rem', fontFamily: theme.fontFamily }}>{m.label}</Typography>
                    <Typography sx={{ color: theme.textSecondary, fontSize: '0.75rem', fontFamily: theme.numberFont, fontWeight: 500 }}>
                      {typeof m.value === 'number' && typeof m.maxValue === 'number'
                        ? `${Math.round((m.value / m.maxValue) * 100)}%`
                        : `${m.value}/${m.maxValue}`}
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min((m.value / m.maxValue) * 100, 100)}
                    sx={{
                      height: 10, borderRadius: 5,
                      backgroundColor: `${m.color}18`,
                      '& .MuiLinearProgress-bar': { backgroundColor: m.color, borderRadius: 5, transition: 'transform 0.6s ease' },
                    }}
                  />
                </Box>
              ))}
            </CardContent>
          </Card>
        );
      }

      case 'progress_tracker': {
        const steps = cfg.steps || [];
        if (steps.length === 0) return <EmptyState message="Steps show here once they are set." />;
        return (
          <Card sx={cardSx}>
            <CardContent sx={{ p: isMobile ? 2 : 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0, flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
                {steps.map((step: any, i: number) => (
                  <React.Fragment key={i}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: isMobile ? 80 : 100, position: 'relative' }}>
                      <Box sx={{
                        width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        backgroundColor: step.status === 'complete' ? theme.primary : step.status === 'active' ? theme.warning : theme.surfaceAlt,
                        border: step.status === 'pending' ? `2px solid ${theme.border}` : 'none',
                        transition: 'all 0.3s',
                      }}>
                        {step.status === 'complete' ? (
                          <CheckCircleIcon sx={{ fontSize: 18, color: '#fff' }} />
                        ) : step.status === 'active' ? (
                          <FiberManualRecordIcon sx={{ fontSize: 12, color: '#fff' }} />
                        ) : (
                          <RadioButtonUncheckedIcon sx={{ fontSize: 14, color: theme.textSecondary }} />
                        )}
                      </Box>
                      <Typography sx={{
                        fontWeight: step.status === 'active' ? 700 : step.status === 'complete' ? 600 : 400,
                        color: step.status === 'pending' ? theme.textSecondary : theme.text,
                        fontSize: '0.72rem', mt: 1, textAlign: 'center', fontFamily: theme.fontFamily,
                        maxWidth: 100, lineHeight: 1.3,
                      }}>
                        {step.label}
                      </Typography>
                    </Box>
                    {i < steps.length - 1 && (
                      <Box sx={{
                        flex: 1, height: 2, minWidth: 20, mt: 2,
                        backgroundColor: step.status === 'complete' ? theme.primary : theme.border,
                        borderRadius: 1, transition: 'background-color 0.3s',
                      }} />
                    )}
                  </React.Fragment>
                ))}
              </Box>
            </CardContent>
          </Card>
        );
      }

      case 'split_panel': {
        return (
          <Card sx={cardSx}>
            <CardContent sx={{ p: isMobile ? 2 : 3 }}>
              <Box sx={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 2 }}>
                <Box sx={{ flex: 1, p: 2.5, borderRadius: '12px', border: `1px solid ${theme.border}`, background: `linear-gradient(180deg, ${theme.primary}0A 0%, ${theme.surface} 80%)` }}>
                  <Typography sx={{ fontWeight: 600, color: theme.text, mb: 1, fontSize: '0.9rem', fontFamily: theme.fontFamily }}>{cfg.leftTitle || 'Panel A'}</Typography>
                  <Typography sx={{ color: theme.textSecondary, fontSize: '0.82rem', fontFamily: theme.fontFamily }}>Nothing recorded here yet.</Typography>
                </Box>
                <Box sx={{ width: isMobile ? '100%' : '1px', height: isMobile ? '1px' : 'auto', flexShrink: 0, backgroundColor: theme.border }} />
                <Box sx={{ flex: 1, p: 2.5, borderRadius: '12px', border: `1px solid ${theme.border}`, background: `linear-gradient(180deg, ${theme.primary}0A 0%, ${theme.surface} 80%)` }}>
                  <Typography sx={{ fontWeight: 600, color: theme.text, mb: 1, fontSize: '0.9rem', fontFamily: theme.fontFamily }}>{cfg.rightTitle || 'Panel B'}</Typography>
                  <Typography sx={{ color: theme.textSecondary, fontSize: '0.82rem', fontFamily: theme.fontFamily }}>Nothing recorded here yet.</Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        );
      }

      case 'map_view': {
        const pins = cfg.pins || [
          { label: 'Location A', lat: 40.71, lng: -74.01, status: 'active' },
          { label: 'Location B', lat: 40.73, lng: -73.99, status: 'active' },
          { label: 'Location C', lat: 40.70, lng: -74.02, status: 'inactive' },
        ];
        return (
          <Card sx={cardSx}>
            <CardContent sx={{ p: 0 }}>
              <Box sx={{ height: 300, backgroundColor: '#e8f0fe', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative', borderRadius: `${theme.borderRadius}px` }}>
                <Box sx={{ position: 'absolute', inset: 0, opacity: 0.1, background: `repeating-linear-gradient(0deg, ${theme.border}, ${theme.border} 1px, transparent 1px, transparent 30px), repeating-linear-gradient(90deg, ${theme.border}, ${theme.border} 1px, transparent 1px, transparent 30px)` }} />
                {pins.map((pin: any, i: number) => (
                  <Tooltip key={i} title={`${pin.label} (${pin.status})`} arrow>
                    <Box sx={{ position: 'absolute', left: `${20 + (i * 25)}%`, top: `${30 + (i * 15)}%`, width: 24, height: 24, borderRadius: '50% 50% 50% 0', backgroundColor: pin.status === 'active' ? theme.primary : theme.textSecondary, transform: 'rotate(-45deg)', cursor: 'pointer', '&:hover': { transform: 'rotate(-45deg) scale(1.2)' }, transition: 'transform 0.2s' }} />
                  </Tooltip>
                ))}
                <Typography sx={{ color: theme.textSecondary, fontSize: '0.85rem', zIndex: 1, mt: 'auto', mb: 2 }}>Interactive map — connect Google Maps or Mapbox API</Typography>
              </Box>
              <Box sx={{ p: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {pins.map((pin: any, i: number) => (
                  <Chip key={i} label={pin.label} size="small" sx={{ backgroundColor: pin.status === 'active' ? `${theme.primary}15` : `${theme.textSecondary}15`, color: pin.status === 'active' ? theme.primary : theme.textSecondary }} />
                ))}
              </Box>
            </CardContent>
          </Card>
        );
      }

      case 'calendar_view': {
        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        // The month this actually is.
        const _now = new Date();
        const _y = _now.getFullYear();
        const _mo = _now.getMonth();
        const daysInMonth = new Date(_y, _mo + 1, 0).getDate();
        // getDay() is Sunday-first; this grid is Monday-first.
        const leadingBlanks = (new Date(_y, _mo, 1).getDay() + 6) % 7;
        const monthLabel = _now.toLocaleDateString(undefined, {
          month: 'long', year: 'numeric',
        });
        const calEvents: any[] = (cfg as any).calendarEvents || cfg.events || [
          { day: 1, title: 'Appointment', color: theme.primary },
          { day: 3, title: 'Follow-up', color: theme.info },
          { day: 5, title: 'Dental X-ray', color: theme.warning },
        ];
        return (
          <Card sx={cardSx}>
            <CardContent sx={{ p: isMobile ? 2 : 3 }}>
              <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: theme.text, mb: 1.5 }}>
                {monthLabel}
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5, mb: 2 }}>
                {days.map(d => (
                  <Typography key={d} sx={{ textAlign: 'center', fontSize: '0.7rem', fontWeight: 600, color: theme.textSecondary, py: 0.5 }}>{d}</Typography>
                ))}
                {/* Blanks before the 1st, so the dates line up under the right
                    weekday. This grid used to be a flat 1..28 starting on a
                    Monday: it matched no real month, and the "today" ring
                    landed on whatever cell shared the number. */}
                {Array.from({ length: leadingBlanks }, (_, i) => (
                  <Box key={'b' + i} />
                ))}
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const dayNum = i + 1;
                  const evt = calEvents.find((e: any) => e.day === dayNum);
                  return (
                    <Box key={i} sx={{ textAlign: 'center', py: 1, borderRadius: 1, cursor: 'pointer', backgroundColor: evt ? `${evt.color}15` : 'transparent', border: dayNum === new Date().getDate() ? `2px solid ${theme.primary}` : '1px solid transparent', '&:hover': { backgroundColor: `${theme.primary}08` } }}>
                      <Typography sx={{ fontSize: '0.8rem', color: theme.text, fontWeight: dayNum === new Date().getDate() ? 700 : 400 }}>{dayNum}</Typography>
                      {evt && <Box sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: evt.color, mx: 'auto', mt: 0.3 }} />}
                    </Box>
                  );
                })}
              </Box>
              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                {calEvents.map((e: any, i: number) => (
                  <Chip key={i} label={`Day ${e.day}: ${e.title}`} size="small" sx={{ backgroundColor: `${e.color}15`, color: e.color, fontWeight: 500 }} />
                ))}
              </Box>
            </CardContent>
          </Card>
        );
      }

      case 'kanban_board': {
        const columns_kb = cfg.columns || [
          { title: 'To Do', items: ['Task 1', 'Task 2'] },
          { title: 'In Progress', items: ['Task 3'] },
          { title: 'Review', items: ['Task 4'] },
          { title: 'Done', items: ['Task 5', 'Task 6'] },
        ];
        const colColors = [theme.info, theme.warning, theme.primary, theme.success];
        return (
          <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', pb: 1 }}>
            {columns_kb.map((col: any, ci: number) => (
              <Card key={ci} sx={{ ...cardSx, minWidth: 200, flex: '0 0 220px' }}>
                <CardContent sx={{ p: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', color: theme.text }}>{col.title}</Typography>
                    <Chip label={col.items.length} size="small" sx={{ height: 20, fontSize: '0.7rem', backgroundColor: `${colColors[ci % colColors.length]}15`, color: colColors[ci % colColors.length] }} />
                  </Box>
                  {col.items.map((item: string, ii: number) => (
                    <Box key={ii} sx={{ p: 1.5, mb: 1, borderRadius: 1, backgroundColor: theme.surfaceAlt, border: `1px solid ${theme.border}`, cursor: 'grab', '&:hover': { boxShadow: '0 2px 8px rgba(0,0,0,0.08)', borderColor: colColors[ci % colColors.length] }, transition: 'all 0.15s' }}>
                      <Typography sx={{ fontSize: '0.8rem', color: theme.text }}>{item}</Typography>
                    </Box>
                  ))}
                  <Button size="small" fullWidth sx={{ mt: 1, textTransform: 'none', color: theme.textSecondary, fontSize: '0.75rem', borderStyle: 'dashed', borderColor: theme.border }} variant="outlined" onClick={() => showToast('Add item — coming soon')}>+ Add</Button>
                </CardContent>
              </Card>
            ))}
          </Box>
        );
      }

      case 'gallery': {
        const images = cfg.images || [
          { title: 'Image 1', type: 'image', status: 'Analyzed' },
          { title: 'Image 2', type: 'image', status: 'Pending' },
          { title: 'Image 3', type: 'image', status: 'Analyzed' },
          { title: 'Document 1', type: 'pdf', status: 'Analyzed' },
        ];
        return (
          <Box sx={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: 2 }}>
            {images.map((img: any, i: number) => (
              <Card key={i} sx={{ ...cardSx, cursor: 'pointer', '&:hover': { ...cardSx['&:hover'], transform: 'translateY(-2px)' } }}>
                <Box sx={{ height: 120, backgroundColor: theme.surfaceAlt, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {img.type === 'image'
                    ? <ImageOutlined sx={{ fontSize: '2rem', color: theme.textSecondary }} />
                    : <DescriptionOutlined sx={{ fontSize: '2rem', color: theme.textSecondary }} />}
                </Box>
                <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, color: theme.text }}>{img.title}</Typography>
                  <Chip label={img.status} size="small" sx={{ mt: 0.5, height: 18, fontSize: '0.6rem', backgroundColor: img.status === 'Analyzed' ? `${theme.success}15` : `${theme.warning}15`, color: img.status === 'Analyzed' ? theme.success : theme.warning }} />
                </CardContent>
              </Card>
            ))}
          </Box>
        );
      }

      case 'chat_view': {
        const messages = cfg.messages || [
          { from: 'user', text: 'What do my lab results mean?', time: '10:30 AM' },
          { from: 'ai', text: 'Your blood work shows normal values for most markers. Your hemoglobin is 14.2 g/dL which is within the healthy range. However, your fasting glucose at 118 mg/dL is slightly elevated.', time: '10:31 AM' },
          { from: 'user', text: 'Is that something to worry about?', time: '10:32 AM' },
          { from: 'ai', text: 'A fasting glucose of 118 mg/dL is in the pre-diabetic range (100-125). I recommend discussing this with your Dentist. Lifestyle changes like diet and exercise can often help.', time: '10:32 AM' },
        ];
        return (
          <Card sx={cardSx}>
            <CardContent sx={{ p: 0 }}>
              <Box sx={{ maxHeight: 350, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {messages.map((msg: any, i: number) => (
                  <Box key={i} sx={{ display: 'flex', justifyContent: msg.from === 'user' ? 'flex-end' : 'flex-start' }}>
                    <Box sx={{ maxWidth: '75%', p: 1.5, borderRadius: 2, backgroundColor: msg.from === 'user' ? theme.primary : theme.surfaceAlt, color: msg.from === 'user' ? '#fff' : theme.text }}>
                      <Typography sx={{ fontSize: '0.83rem', lineHeight: 1.6, fontFamily: theme.fontFamily }}>{msg.text}</Typography>
                      <Typography sx={{ fontSize: '0.65rem', mt: 0.5, opacity: 0.7, textAlign: 'right' }}>{msg.time}</Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
              <Box sx={{ p: 1.5, borderTop: `1px solid ${theme.border}`, display: 'flex', gap: 1 }}>
                <TextField size="small" fullWidth placeholder="Type a message..." sx={{ '& .MuiOutlinedInput-root': { borderRadius: `${theme.borderRadius}px` } }} />
                <Button variant="contained" sx={{ borderRadius: `${theme.borderRadius}px`, textTransform: 'none', minWidth: 80, backgroundColor: theme.primary }}>Send</Button>
              </Box>
            </CardContent>
          </Card>
        );
      }

      default:
        return null;
    }
  };

  return (
    <Box sx={{ p: isMobile ? 2 : theme.spacing / 8, backgroundColor: theme.background, minHeight: '100%' }}>
      {pageTitle ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, mb: 2.5, minWidth: 0 }}>
          {iconTile(isMobile ? 40 : 46)}
          <Box sx={{ minWidth: 0 }}>
            <Typography component="h1" sx={{ fontWeight: 700, color: theme.text, fontFamily: theme.fontFamily, letterSpacing: '-0.01em',
                                              fontSize: isMobile ? '1.25rem' : '1.5rem', lineHeight: 1.25 }}>{pageTitle}</Typography>
            {intro && <Typography sx={{ fontSize: '0.88rem', color: theme.textSecondary, fontFamily: theme.fontFamily, lineHeight: 1.5, mt: 0.25 }}>{intro}</Typography>}
          </Box>
        </Box>
      ) : intro && (
        <Box role="note" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.2, mb: 2, px: 2, py: 1.5,
                               borderRadius: `${theme.borderRadius}px`, backgroundColor: `${theme.primary}0D`,
                               border: `1px solid ${theme.primary}26` }}>
          <InfoOutlinedIcon sx={{ fontSize: 18, color: theme.primary, mt: '2px' }} />
          <Typography sx={{ fontSize: '0.88rem', color: theme.text, fontFamily: theme.fontFamily, lineHeight: 1.55 }}>{intro}</Typography>
        </Box>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: isMobile ? 1.5 : 2 }}>
        {sorted.map((sec, i) => {
          // a section that draws nothing takes its heading with it (no heading over a blank)
          const body = renderSection(sec);
          if (body === null) return null;
          return (
            <Box key={`${sec.type}_${i}`} sx={{ gridColumn: isMobile ? 'span 12' : `span ${sec.gridSpan || 12}` }}>
              {sec.title && (
                <Typography sx={sectionHeadingSx}>
                  {plainTitle(sec.title)}
                </Typography>
              )}
              {body}
            </Box>
          );
        })}
      </Box>
      {/* Local toast for when ToastProvider is not available (preview mode) */}
      <Snackbar open={localToast.open} autoHideDuration={3000} onClose={() => setLocalToast(p => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity="info" variant="filled" onClose={() => setLocalToast(p => ({ ...p, open: false }))}>{localToast.message}</Alert>
      </Snackbar>
    </Box>
  );
};

/** Editable card grid — cards with edit/manage/delete actions that open inline edit forms */
const EditableCardGrid: React.FC<{
  cards: any[];
  theme: any;
  cardSx: any;
  isMobile: boolean;
  isTablet: boolean;
  onNavigate?: (pageId: string) => void;
  showToast: (msg: string) => void;
}> = ({ cards: initialCards, theme, cardSx, isMobile, isTablet, onNavigate, showToast }) => {
  const [cards, setCards] = useState(initialCards.map((c: any, i: number) => ({ ...c, id: i })));
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const openEdit = (idx: number) => {
    setEditIdx(idx);
    setEditTitle(cards[idx].title);
    setEditDesc(cards[idx].description);
  };

  const saveEdit = () => {
    if (editIdx === null) return;
    setCards(prev => prev.map((c, i) => i === editIdx ? { ...c, title: editTitle, description: editDesc } : c));
    showToast(`${editTitle} — updated successfully`);
    setEditIdx(null);
  };

  const deleteCard = (idx: number) => {
    const name = cards[idx].title;
    setCards(prev => prev.filter((_, i) => i !== idx));
    showToast(`${name} — removed`);
    setEditIdx(null);
  };

  if (cards.length === 0) return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 4, color: theme.textSecondary }}>
      <InboxIcon sx={{ fontSize: 40, mb: 1, opacity: 0.4 }} />
      <Typography variant="body2" sx={{ fontFamily: theme.fontFamily }}>No items available</Typography>
    </Box>
  );

  return (
    <>
      <Box sx={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : isTablet ? 'repeat(2, 1fr)' : `repeat(${Math.min(cards.length, 3)}, 1fr)`, gap: 2 }}>
        {cards.map((card: any, i: number) => (
          <Card key={card.id ?? i} sx={{
            ...cardSx, display: 'flex', flexDirection: 'column', cursor: card.action ? 'pointer' : 'default',
            '&:hover': card.action ? { ...cardSx['&:hover'], transform: 'translateY(-2px)', borderColor: theme.primary } : cardSx['&:hover'],
          }}>
            <CardContent sx={{ flex: 1, p: 2.5, '&:last-child': { pb: 2.5 }, display: 'flex', flexDirection: 'column' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                {card.icon && (
                  <Box sx={{ width: 32, height: 32, borderRadius: `${theme.borderRadius / 2}px`, backgroundColor: `${theme.primary}12`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {(() => { const CardIcon = CARD_ICONS[card.icon] || AssignmentOutlined; return <CardIcon sx={{ fontSize: '1.1rem', color: theme.primary }} />; })()}
                  </Box>
                )}
                <Typography sx={{ fontWeight: 700, color: theme.text, fontSize: '0.9rem', fontFamily: theme.fontFamily, flex: 1 }}>
                  {card.title}
                </Typography>
              </Box>
              <Typography sx={{ color: theme.textSecondary, fontSize: '0.78rem', lineHeight: 1.6, fontFamily: theme.fontFamily, flex: 1, mb: card.action ? 2 : 0 }}>
                {card.description}
              </Typography>
              {card.action && (
                <Button size="small" variant="outlined"
                  onClick={() => {
                    const act = card.action.toLowerCase();
                    const navTarget = resolveNavTarget(act);
                    if (navTarget && onNavigate) { onNavigate(navTarget); }
                    else if (act.includes('edit') || act.includes('change') || act.includes('manage') || act.includes('update')) {
                      openEdit(i);
                    } else if (act.includes('delete') || act.includes('remove') || act.includes('clear')) {
                      deleteCard(i);
                    } else if (act.includes('enable') || act.includes('disable') || act.includes('toggle')) {
                      setCards(prev => prev.map((c, ci) => ci === i ? { ...c, description: c.description.includes('Enabled') ? c.description.replace('Enabled', 'Disabled') : c.description.replace('Disabled', 'Enabled') } : c));
                      showToast(`${card.title} — toggled`);
                    } else if (act.includes('export') || act.includes('download')) {
                      showToast(`${card.title} — exported`);
                    } else {
                      openEdit(i);
                    }
                  }}
                  endIcon={<OpenInNewIcon sx={{ fontSize: '0.8rem !important' }} />}
                  sx={{ borderColor: theme.primary, color: theme.primary, textTransform: 'none', fontSize: '0.75rem', fontWeight: 600, borderRadius: `${theme.borderRadius}px`, alignSelf: 'flex-start', mt: 'auto', '&:hover': { backgroundColor: `${theme.primary}08` } }}
                >
                  {card.action}
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Edit Dialog */}
      <Dialog open={editIdx !== null} onClose={() => setEditIdx(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: theme.fontFamily }}>
          Edit {editIdx !== null ? cards[editIdx]?.title : ''}
          <IconButton onClick={() => setEditIdx(null)} size="small"><CloseIcon /></IconButton>
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <TextField fullWidth size="small" label={editIdx !== null ? cards[editIdx]?.title || 'Value' : 'Value'} value={editDesc} onChange={e => setEditDesc(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: `${theme.borderRadius}px` } }} />
          </Box>
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'space-between', px: 2, pb: 2 }}>
          <Button color="error" onClick={() => { if (editIdx !== null) deleteCard(editIdx); }} sx={{ textTransform: 'none' }}>Delete</Button>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button onClick={() => setEditIdx(null)} sx={{ textTransform: 'none' }}>Cancel</Button>
            <Button variant="contained" onClick={saveEdit} sx={{ textTransform: 'none', backgroundColor: theme.primary, borderRadius: `${theme.borderRadius}px` }}>Save Changes</Button>
          </Box>
        </DialogActions>
      </Dialog>
    </>
  );
};

/** Interactive table with search, sort, pagination, export, add */
const InteractiveTable: React.FC<{
  columns: string[];
  rows: string[][];
  theme: any;
  cardSx: any;
  isMobile: boolean;
  sectionTitle?: string;
  onExport?: () => void;
  onToast?: (msg: string) => void;
  rowActions?: RowAction[];
}> = ({ columns, rows: initialRows, theme, cardSx, isMobile, sectionTitle, onExport, onToast, rowActions }) => {
  const canEdit = useCanWrite();
  // what one row is ("screening", "diary entry"), for the buttons and messages
  const noun = recordNoun(sectionTitle || '');
  const PageIcon = pageIconFor(sectionTitle || '');
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [detailRow, setDetailRow] = useState<string[] | null>(null);
  const [rows, setRows] = useState<string[][]>(initialRows);
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [editRowIdx, setEditRowIdx] = useState<number | null>(null);
  const [formValues, setFormValues] = useState<string[]>([]);

  const openAddForm = () => {
    setFormValues(columns.map(() => ''));
    setEditRowIdx(null);
    setAddFormOpen(true);
  };

  const openEditForm = (rowIdx: number) => {
    setFormValues([...rows[rowIdx]]);
    setEditRowIdx(rowIdx);
    setAddFormOpen(true);
  };

  const handleSaveForm = () => {
    if (editRowIdx !== null) {
      setRows(prev => prev.map((r, i) => i === editRowIdx ? formValues : r));
      onToast?.(`Record updated successfully`);
    } else {
      setRows(prev => [...prev, formValues]);
      onToast?.(`New record added`);
    }
    setAddFormOpen(false);
    setFormValues([]);
    setEditRowIdx(null);
  };

  const handleDeleteRow = (rowIdx: number) => {
    const name = rows[rowIdx][1] || rows[rowIdx][0] || 'Record';
    setRows(prev => prev.filter((_, i) => i !== rowIdx));
    setDetailRow(null);
    onToast?.(`${name} deleted`);
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter(row => row.some(cell => cell.toLowerCase().includes(q)));
  }, [rows, search]);

  const sorted = useMemo(() => {
    if (sortCol === null) return filtered;
    return [...filtered].sort((a, b) => {
      const va = a[sortCol] || '';
      const vb = b[sortCol] || '';
      const numA = parseFloat(va.replace(/[^0-9.-]/g, ''));
      const numB = parseFloat(vb.replace(/[^0-9.-]/g, ''));
      if (!isNaN(numA) && !isNaN(numB)) return sortDir === 'asc' ? numA - numB : numB - numA;
      return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
    });
  }, [filtered, sortCol, sortDir]);

  const totalPages = Math.ceil(sorted.length / ROWS_PER_PAGE);
  const paged = sorted.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE);

  const handleSort = useCallback((colIdx: number) => {
    if (sortCol === colIdx) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortCol(colIdx);
      setSortDir('asc');
    }
    setPage(1);
  }, [sortCol]);

  const statusColors: Record<string, string> = {
    'active': theme.success, 'completed': theme.success, 'approved': theme.success, 'available': theme.success,
    'in stock': theme.success, 'verified': theme.success, 'paid': theme.success, 'open': theme.success, 'yes': theme.success,
    'pending': theme.warning, 'processing': theme.warning, 'under review': theme.warning, 'in progress': theme.warning, 'scheduled': theme.warning,
    'expired': theme.error, 'denied': theme.error, 'critical': theme.error, 'overdue': theme.error, 'no': theme.error,
    'new': theme.info,
  };

  // A spec may already declare an "Actions" column. Reuse it rather than
  // appending a second one, or a table ends up with Actions and Actions.
  const actionColIdx = columns.findIndex(c => c.trim().toLowerCase() === 'actions');
  const hasRowActions = canEdit && !!(rowActions && rowActions.length);

  const renderRowActions = (row: string[]) => (
    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
      {(rowActions || []).map((a, ai) => (
        <Button key={ai} size="small" variant="outlined"
          onClick={(e) => { e.stopPropagation(); a.onClick(row[0] ?? '', row); }}
          sx={{
            textTransform: 'none', fontSize: '0.74rem', fontWeight: 600,
            minWidth: 0, px: 1.1, py: '2px', lineHeight: 1.4,
            borderColor: theme.border, color: theme.primary,
            borderRadius: `${theme.borderRadius}px`,
            '&:hover': { borderColor: theme.primary, backgroundColor: `${theme.primary}0d` },
          }}>
          {a.label}
        </Button>
      ))}
    </Box>
  );

  const renderCell = (cell: string, colIdx: number, row?: string[]) => {
    // Domain actions win the Actions column: "Edit" as a text value is a
    // placeholder, the real verbs come from the idea.
    if (!canEdit && colIdx === actionColIdx) return '';
    if (hasRowActions && colIdx === actionColIdx && row) {
      return renderRowActions(row);
    }
    const lower = cell.toLowerCase();
    const statusColor = statusColors[lower];
    if (statusColor && colIdx > 0) {
      return <Chip label={cell} size="small" sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600, backgroundColor: `${statusColor}15`, color: statusColor, border: `1px solid ${statusColor}30` }} />;
    }
    if (lower === 'view' || lower === 'book now' || lower === 'order' || lower === 'get coupon') {
      return (
        <Button size="small" variant="text"
          onClick={(e) => { e.stopPropagation(); if (row) setDetailRow(row); }}
          sx={{ color: theme.primary, textTransform: 'none', fontSize: '0.78rem', fontWeight: 600, minWidth: 0, p: '2px 8px' }}>
          {cell}
        </Button>
      );
    }
    if (lower === 'edit' && !canEdit) return '';
    if (lower === 'edit') {
      const rowIndex = rows.findIndex(r => r === row);
      return (
        <Button size="small" variant="text"
          onClick={(e) => { e.stopPropagation(); if (rowIndex >= 0) openEditForm(rowIndex); }}
          sx={{ color: theme.primary, textTransform: 'none', fontSize: '0.78rem', fontWeight: 600, minWidth: 0, p: '2px 8px' }}>
          Edit
        </Button>
      );
    }
    if (colIdx === 0 && /^\d+$/.test(cell.trim()) && /\bid\b/i.test(columns[0] || '')) cell = `#${cell.trim().padStart(4, '0')}`;
    // a state the colour table does not know still reads as a state: a brand chip
    if (colIdx > 0 && cell && /status|state|stage/i.test(columns[colIdx] || '')) {
      return <Chip label={cell} size="small" sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600, backgroundColor: `${theme.primary}12`, color: theme.primary, border: `1px solid ${theme.primary}26` }} />;
    }
    // a date as people read it: "2026-12-07" -> "7 Dec 2026" (the value itself is unchanged)
    if (/^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/.test(cell.trim())) {
      const [y, m, d] = cell.slice(0, 10).split('-').map(Number);
      const day = new Date(y, (m || 1) - 1, d || 1);
      if (!isNaN(day.getTime())) return day.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    }
    // each row's first cell opens on the page's own icon, so a row is not bare text;
    // its tint from the row's other words, so rows do not all look alike
    if (colIdx === 0 && cell) {
      const pool = [theme.primary, theme.info, theme.success, theme.warning, theme.secondary]
        .filter((c: any) => /^#[0-9a-fA-F]{6}$/.test(String(c || '')));
      let h = 0;
      for (const ch of (row || [cell]).slice(1, 3).join(' ') || cell) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const tint = pool.length ? pool[h % pool.length] : theme.primary;
      return (
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25 }}>
          <Box component="span" aria-hidden sx={{ width: 30, height: 30, borderRadius: '9px', flexShrink: 0, display: 'inline-flex',
                                                  alignItems: 'center', justifyContent: 'center', color: tint,
                                                  backgroundColor: `${tint}1A` }}>
            <PageIcon sx={{ fontSize: 17 }} />
          </Box>
          {cell}
        </Box>
      );
    }
    return cell;
  };

  return (
    <Card sx={cardSx}>
      <Box sx={{ p: 2, pb: 0, display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            size="small" placeholder="Search..." value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            sx={{
              flex: 1, maxWidth: 300,
              '& .MuiOutlinedInput-root': {
                borderRadius: `${theme.borderRadius}px`, fontSize: '0.82rem', fontFamily: theme.fontFamily,
                '& fieldset': { borderColor: theme.border },
              },
            }}
            InputProps={{
              startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 18, color: theme.textSecondary }} /></InputAdornment>,
            }}
          />
          <Typography sx={{ fontSize: '0.75rem', color: theme.textSecondary, fontFamily: theme.fontFamily, ml: 'auto', mr: 1 }}>
            {filtered.length} result{filtered.length !== 1 ? 's' : ''}
          </Typography>
          {canEdit && <Button size="small" variant="contained" onClick={openAddForm}
              sx={{ textTransform: 'none', fontSize: '0.75rem', fontWeight: 600, minHeight: 32,
                backgroundColor: theme.primary, borderRadius: `${theme.borderRadius}px`, '&:hover': { backgroundColor: theme.primaryDark } }}>
              + New {noun}
            </Button>}
          {onExport && (
            <Button size="small" variant="outlined" onClick={onExport}
              sx={{ textTransform: 'none', fontSize: '0.75rem', fontWeight: 600, minHeight: 32,
                borderColor: theme.border, color: theme.textSecondary, borderRadius: `${theme.borderRadius}px` }}>
              Export CSV
            </Button>
          )}
        </Box>
      <Box sx={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: theme.fontFamily }}>
          <thead>
            <tr>
              {columns.map((col, i) => (
                <th
                  key={i}
                  onClick={() => handleSort(i)}
                  style={{
                    textAlign: 'left', padding: '12px 14px', borderBottom: `1px solid ${theme.border}`, backgroundColor: `${theme.primary}08`,
                    color: sortCol === i ? theme.primary : theme.textSecondary,
                    fontSize: '0.73rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px',
                    cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap',
                    transition: 'color 0.2s',
                  }}
                >
                  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                    {col}
                    {sortCol === i && (sortDir === 'asc'
                      ? <ArrowUpwardIcon sx={{ fontSize: 14 }} />
                      : <ArrowDownwardIcon sx={{ fontSize: 14 }} />
                    )}
                  </Box>
                </th>
              ))}
              {hasRowActions && actionColIdx === -1 && (
                <th style={{
                  textAlign: 'left', padding: '12px 14px', borderBottom: `2px solid ${theme.border}`,
                  color: theme.textSecondary, fontSize: '0.73rem', fontWeight: 600,
                  textTransform: 'uppercase', letterSpacing: '0.5px', whiteSpace: 'nowrap',
                }}>Actions</th>
              )}
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 ? (
              <tr><td colSpan={columns.length + (hasRowActions && actionColIdx === -1 ? 1 : 0)} style={{ padding: '40px 24px', textAlign: 'center', color: theme.textSecondary }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.25 }}>
                  <Box aria-hidden sx={{ width: 60, height: 60, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                         color: theme.primary, background: `linear-gradient(135deg, ${theme.primary}29, ${theme.primary}0D)` }}>
                    <PageIcon sx={{ fontSize: 30 }} />
                  </Box>
                  <Typography sx={{ fontWeight: 600, color: theme.text, fontSize: '0.92rem', fontFamily: theme.fontFamily }}>
                    {search ? 'Nothing matches your search.' : `No ${plural(noun)} yet`}
                  </Typography>
                  {!search && <Typography sx={{ fontSize: '0.82rem', fontFamily: theme.fontFamily }}>{`Use “+ New ${noun}” to add the first one.`}</Typography>}
                </Box>
              </td></tr>
            ) : paged.map((row, ri) => (
              <tr key={ri} style={{
                borderBottom: `1px solid ${theme.border}`,
                cursor: 'pointer',
                transition: 'background-color 0.15s',
              }}
              onClick={() => setDetailRow(row)}
              onMouseEnter={e => (e.currentTarget.style.backgroundColor = `${theme.primary}05`)}
              onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                {row.map((cell, ci) => (
                  <td key={ci} style={{
                    padding: '11px 14px', fontSize: '0.83rem',
                    color: ci === 0 ? theme.text : theme.textSecondary,
                    fontWeight: ci === 0 ? 600 : 400, whiteSpace: 'nowrap',
                  }}>
                    {renderCell(cell, ci, row)}
                  </td>
                ))}
                {hasRowActions && actionColIdx === -1 && (
                  <td style={{ padding: '8px 14px', whiteSpace: 'nowrap' }}>
                    {renderRowActions(row)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </Box>
      {totalPages > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <Pagination count={totalPages} page={page} onChange={(_, p) => setPage(p)} size="small"
            sx={{ '& .MuiPaginationItem-root': { fontFamily: theme.fontFamily, fontSize: '0.78rem' }, '& .Mui-selected': { backgroundColor: `${theme.primary} !important`, color: '#fff' } }}
          />
        </Box>
      )}
      {/* Detail Modal — opens on row click */}
      <Dialog open={!!detailRow} onClose={() => setDetailRow(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: theme.fontFamily }}>
          {noun.charAt(0).toUpperCase() + noun.slice(1)} details
          <IconButton onClick={() => setDetailRow(null)} size="small"><CloseIcon /></IconButton>
        </DialogTitle>
        <Divider />
        <DialogContent>
          {detailRow && columns.map((col, i) => (
            <Box key={col} sx={{ display: 'flex', py: 1.5, borderBottom: i < columns.length - 1 ? `1px solid ${theme.border}` : 'none' }}>
              <Typography sx={{ width: 140, fontWeight: 600, fontSize: '0.85rem', color: theme.textSecondary, fontFamily: theme.fontFamily }}>
                {col}
              </Typography>
              <Typography sx={{ flex: 1, fontSize: '0.85rem', color: theme.text, fontFamily: theme.fontFamily }}>
                {detailRow[i] || '—'}
              </Typography>
            </Box>
          ))}
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'space-between', px: 2 }}>
          {canEdit ? <Button color="error" onClick={() => {
            const idx = rows.findIndex(r => r === detailRow);
            if (idx >= 0) handleDeleteRow(idx);
          }} sx={{ textTransform: 'none' }}>Delete</Button> : <span />}
          <Box sx={{ display: 'flex', gap: 1 }}>
            {canEdit && <Button onClick={() => {
              const idx = rows.findIndex(r => r === detailRow);
              if (idx >= 0) { setDetailRow(null); openEditForm(idx); }
            }} sx={{ textTransform: 'none' }}>Edit</Button>}
            <Button onClick={() => setDetailRow(null)} variant="contained" sx={{ textTransform: 'none' }}>Close</Button>
          </Box>
        </DialogActions>
      </Dialog>

      {/* Add/Edit Form Dialog */}
      <Dialog open={addFormOpen} onClose={() => setAddFormOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontFamily: theme.fontFamily }}>
          {editRowIdx !== null ? `Edit ${noun}` : `New ${noun}`}
          <IconButton onClick={() => setAddFormOpen(false)} size="small" sx={{ position: 'absolute', right: 8, top: 8 }}><CloseIcon /></IconButton>
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {columns.filter(c => c.toLowerCase() !== 'actions').map((col, i) => (
              <TextField key={col} fullWidth size="small" label={col}
                value={formValues[i] || ''}
                onChange={e => setFormValues(prev => { const next = [...prev]; next[i] = e.target.value; return next; })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: `${theme.borderRadius}px` } }}
              />
            ))}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setAddFormOpen(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveForm}
            sx={{ textTransform: 'none', backgroundColor: theme.primary, borderRadius: `${theme.borderRadius}px` }}>
            {editRowIdx !== null ? 'Save changes' : `Save ${noun}`}
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
};

/* ── A page's own records, drawn its own way ─────────────────────────────────
 * Owner 2026-12-08: each page its own layout, from its own records. A spec
 * picks a view with `config.view` on its data_table ('insight_feed',
 * 'record_timeline'). The rows are the page's own (the generated page fills
 * them from its fetch) and the columns are named after the records' fields,
 * so a view finds a column by what it means and draws without it when the
 * records have none. No rows, no figures: nothing here is estimated. The
 * table, with its own add / edit / row buttons, is one click away. */
type Sev = 'critical' | 'watch' | 'good' | 'info';
const SEV_ORDER: Sev[] = ['critical', 'watch', 'good', 'info'];
// read from a severity / risk / status column only, never guessed from free text
const SEV_WORDS: Array<[RegExp, Sev]> = [
  [/\b(critical|severe|high|very high|urgent|danger\w*|alert|abnormal|refer\w*|fail\w*|positive|escalat\w*|red)\b/i, 'critical'],
  [/\b(watch|moderate|medium|warn\w*|elevated|borderline|monitor\w*|caution|amber|review\w*|follow[- ]?up)\b/i, 'watch'],
  [/\b(good|low|normal|stable|ok|clear|resolved|negative|pass\w*|improv\w*|healthy|green|on track)\b/i, 'good'],
];
const sevOf = (text: string): Sev => {
  for (const [re, s] of SEV_WORDS) if (re.test(String(text || ''))) return s;
  return 'info';
};
const sevLook = (theme: any): Record<Sev, { color: string; label: string; Icon: React.ElementType }> => ({
  critical: { color: theme.error, label: 'Critical', Icon: ErrorOutlineIcon },
  watch: { color: theme.warning, label: 'Watch', Icon: WarningAmberIcon },
  good: { color: theme.success, label: 'Good', Icon: CheckCircleIcon },
  info: { color: theme.info || theme.primary, label: 'Noted', Icon: InsightsOutlined },
});
const MONTH_WORD = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;
/** A cell as a day: "2026-12-07", "2026-12-07T10:00:00Z" or "7 Dec 2026"; anything else is not a date. */
const dayOfCell = (v: any): Date | null => {
  const s = String(v ?? '').trim();
  let d: Date | null = null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, dd] = s.slice(0, 10).split('-').map(Number);
    d = new Date(y, (m || 1) - 1, dd || 1);
  } else if (MONTH_WORD.test(s) && /\d/.test(s)) d = new Date(s);
  return d && !isNaN(d.getTime()) ? d : null;
};
const longDay = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const filled = (v: any) => { const s = String(v ?? '').trim(); return s && s !== '—' ? s : ''; };
/** A cell for reading: an ISO day as people write it, anything else as it is. */
const pretty = (v: any) => {
  const s = filled(v);
  const d = /^\d{4}-\d{2}-\d{2}/.test(s) ? dayOfCell(s) : null;
  return d ? longDay(d) : s;
};
const numOf = (v: any): number | null => {
  const s = String(v ?? '').replace(/[,%\s]/g, '');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
};
const isIdCol = (c: string) => /^(#|id|.*\bid)$/i.test(String(c || '').trim());
const isActionsCol = (c: string) => /^actions?$/i.test(String(c || '').trim());
const findCol = (columns: string[], re: RegExp, skip: number[]) =>
  columns.findIndex((c, i) => !skip.includes(i) && !isIdCol(c) && !isActionsCol(c) && re.test(String(c || '')));
/** The column that holds the record's day: a named one first, then any whose cells read as days. */
const dateColOf = (columns: string[], rows: string[][]): number => {
  const share = (i: number) => {
    const vals = rows.map(r => filled(r[i])).filter(Boolean);
    return vals.length ? vals.filter(v => dayOfCell(v)).length / vals.length : 0;
  };
  const named = (i: number) => /date|when|day|recorded|tested|visit|time|created|updated|\bat\b|\bon\b/i.test(columns[i]);
  const order = columns.map((_, i) => i).filter(i => !isActionsCol(columns[i]) && !/birth|dob/i.test(columns[i]));
  order.sort((a, b) => Number(named(b)) - Number(named(a)));
  const hit = order.find(i => share(i) >= 0.5);
  return hit === undefined ? -1 : hit;
};
/** "First Name" + "Last Name" as one name, when the records keep them apart. */
const fullNameOf = (columns: string[], row: string[]): string => {
  const f = columns.findIndex(c => /first.?name|given/i.test(c));
  const l = columns.findIndex(c => /last.?name|surname|family/i.test(c));
  return f >= 0 ? [filled(row[f]), l >= 0 ? filled(row[l]) : ''].filter(Boolean).join(' ') : '';
};
const hexPool = (theme: any): string[] => {
  const pool = [theme.primary, theme.info, theme.success, theme.warning, theme.secondary]
    .filter((c: any) => /^#[0-9a-fA-F]{6}$/.test(String(c || '')));
  return pool.length ? pool : [theme.primary];
};
const tintFor = (theme: any, text: string) => {
  let h = 0;
  for (const ch of String(text || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pool = hexPool(theme);
  return pool[h % pool.length];
};

interface StoryProps {
  columns: string[];
  rows: string[][];
  theme: any;
  isMobile: boolean;
  isTablet: boolean;
  switcher: React.ReactNode;
  onTable?: () => void;
}

/** The feed / timeline and the table, one shown at a time (the table keeps its state). */
const RecordStory: React.FC<{
  view: string; columns: string[]; rows: string[][]; theme: any;
  isMobile: boolean; isTablet: boolean; table: React.ReactNode;
}> = ({ view, columns, rows, theme, isMobile, isTablet, table }) => {
  const [mode, setMode] = useState<'story' | 'table'>('story');
  const feed = view === 'insight_feed';
  const options: Array<[('story' | 'table'), string, React.ElementType]> = [
    ['story', feed ? 'Feed' : 'Timeline', feed ? AutoAwesomeOutlined : TimelineOutlined],
    ['table', 'Table', ViewListOutlined],
  ];
  const switcher = table ? (
    <Box role="group" aria-label="View" sx={{ display: 'inline-flex', p: '3px', gap: '3px', borderRadius: '999px', flexShrink: 0,
                                             border: `1px solid ${theme.border}`, backgroundColor: theme.surface }}>
      {options.map(([k, label, Icon]) => (
        <Button key={k} size="small" onClick={() => setMode(k)} aria-pressed={mode === k}
          startIcon={<Icon sx={{ fontSize: '1rem !important' }} />}
          sx={{ textTransform: 'none', borderRadius: '999px', px: 1.4, minHeight: 30, fontSize: '0.78rem', fontWeight: 600,
                fontFamily: theme.fontFamily, color: mode === k ? '#fff' : theme.textSecondary,
                backgroundColor: mode === k ? theme.primary : 'transparent',
                '&:hover': { backgroundColor: mode === k ? (theme.primaryDark || theme.primary) : `${theme.primary}0D` } }}>
          {label}
        </Button>
      ))}
    </Box>
  ) : null;
  const props: StoryProps = { columns, rows, theme, isMobile, isTablet, switcher, onTable: table ? () => setMode('table') : undefined };
  return (
    <Box>
      <Box sx={{ display: mode === 'story' ? 'block' : 'none' }}>
        {feed ? <InsightFeed {...props} /> : <RecordTimeline {...props} />}
      </Box>
      {table && (
        <Box sx={{ display: mode === 'table' ? 'block' : 'none' }}>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5 }}>{switcher}</Box>
          {table}
        </Box>
      )}
    </Box>
  );
};

/** The empty panel of a view: what will show here, and where to add the first one. */
const StoryEmpty: React.FC<{ theme: any; isMobile: boolean; Icon: React.ElementType; title: string; body: string;
                             switcher: React.ReactNode; onTable?: () => void }> = ({ theme, isMobile, Icon, title, body, switcher, onTable }) => (
  <Box sx={{ position: 'relative', overflow: 'hidden', textAlign: 'center', px: 2, py: isMobile ? 4 : 6,
             borderRadius: '18px', border: `1px solid ${theme.border}`,
             background: `radial-gradient(120% 90% at 50% 0%, ${theme.primary}14 0%, ${theme.surface} 62%)` }}>
    {switcher && <Box sx={{ position: isMobile ? 'static' : 'absolute', top: 14, right: 14, mb: isMobile ? 2 : 0 }}>{switcher}</Box>}
    <Box aria-hidden sx={{ width: 72, height: 72, mx: 'auto', mb: 2, borderRadius: '22px', display: 'flex', alignItems: 'center',
                           justifyContent: 'center', color: theme.primary, transform: 'rotate(-4deg)',
                           background: `linear-gradient(135deg, ${theme.primary}2E, ${theme.primary}0D)`, border: `1px solid ${theme.primary}2E`,
                           boxShadow: `0 10px 24px ${theme.primary}1F` }}>
      <Icon sx={{ fontSize: 34, transform: 'rotate(4deg)' }} />
    </Box>
    <Typography sx={{ fontFamily: theme.fontFamily, fontWeight: 700, color: theme.text, fontSize: isMobile ? '1.02rem' : '1.12rem' }}>{title}</Typography>
    <Typography sx={{ fontFamily: theme.fontFamily, color: theme.textSecondary, fontSize: '0.86rem', lineHeight: 1.6, maxWidth: 440, mx: 'auto', mt: 0.75 }}>{body}</Typography>
    {onTable && (
      <Button size="small" variant="outlined" onClick={onTable} startIcon={<ViewListOutlined />}
        sx={{ mt: 2.25, textTransform: 'none', fontWeight: 600, borderRadius: '999px', px: 2, borderColor: theme.border, color: theme.primary,
              fontFamily: theme.fontFamily, '&:hover': { borderColor: theme.primary, backgroundColor: `${theme.primary}0A` } }}>
        Open the table
      </Button>
    )}
  </Box>
);

/** A row of filter chips: label and count, the chosen one filled. */
const FilterChips: React.FC<{ theme: any; value: string; onChange: (v: string) => void;
                              options: Array<{ key: string; label: string; count: number; color?: string }> }> = ({ theme, value, onChange, options }) => (
  <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', minWidth: 0 }}>
    {options.map(o => {
      const on = value === o.key;
      const c = o.color || theme.primary;
      return (
        <Chip key={o.key} clickable onClick={() => onChange(o.key)} size="small"
          label={<Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
            {o.color && <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: on ? '#fff' : c }} />}
            {o.label}
            <Box component="span" sx={{ fontFamily: theme.numberFont, fontWeight: 700, opacity: on ? 0.9 : 0.6 }}>{o.count}</Box>
          </Box>}
          sx={{ height: 30, borderRadius: '999px', fontFamily: theme.fontFamily, fontWeight: 600, fontSize: '0.76rem', px: 0.5,
                color: on ? '#fff' : theme.text, backgroundColor: on ? c : theme.surface,
                border: `1px solid ${on ? c : theme.border}`, '&:hover': { backgroundColor: on ? c : `${c}12` } }} />
      );
    })}
  </Box>
);

/** AI insights as a feed: a summary from the rows, a trend from their days, one card per insight. */
const InsightFeed: React.FC<StoryProps> = ({ columns, rows, theme, isMobile, isTablet, switcher, onTable }) => {
  const [filter, setFilter] = useState<string>('all');
  const [showAll, setShowAll] = useState(false);
  const look = sevLook(theme);
  const m = useMemo(() => {
    const dateCol = dateColOf(columns, rows);
    let sevCol = findCol(columns, /severity|risk|level|priority|urgen|triage|grade|flag|alert/i, [dateCol]);
    if (sevCol < 0) sevCol = findCol(columns, /status|outcome/i, [dateCol]);
    const subjCol = findCol(columns, /patient|person|client|member|subject|resident|user|name/i, [dateCol, sevCol]);
    // only a reference to the person ("Dental Patient Id"): shown as "Dental Patient #12"
    const subjRef = subjCol >= 0 ? -1 : columns.findIndex((c, i) => i !== 0 && isIdCol(c) && /patient|person|client|member|subject|user/i.test(c));
    const textCol = findCol(columns, /summary|finding|insight|description|detail|note|recommend|result|interpret|comment|text|message|reason|observation|assessment|analysis|conclusion|explanation/i,
                            [dateCol, sevCol, subjCol]);
    const titleCol = findCol(columns, /title|type|category|kind|topic|test|metric|measure|model|area/i, [dateCol, sevCol, subjCol, textCol]);
    const half = Math.max(1, Math.ceil(rows.length / 2));
    const scoreCol = columns.findIndex((c, i) => i !== dateCol && !isIdCol(c) && /score|confidence|probab|percent|rating|index|risk/i.test(c)
                                          && rows.filter(r => numOf(r[i]) !== null).length >= half);
    const used = [dateCol, sevCol, subjCol, textCol, titleCol, scoreCol];
    const rest = columns.map((_, i) => i).filter(i => !used.includes(i) && !isIdCol(columns[i]) && !isActionsCol(columns[i]));
    const items = rows.map((r, i) => {
      const date = dateCol >= 0 ? dayOfCell(r[dateCol]) : null;
      const text = textCol >= 0 ? filled(r[textCol]) : '';
      const title = titleCol >= 0 ? filled(r[titleCol]) : '';
      const restText = rest.map(c => (filled(r[c]) ? `${columns[c]}: ${pretty(r[c])}` : '')).filter(Boolean).slice(0, 3).join(' · ');
      const body = text || restText;
      const subject = (subjCol >= 0 && filled(r[subjCol])) || fullNameOf(columns, r)
        || (subjRef >= 0 && filled(r[subjRef]) ? `${columns[subjRef].replace(/\s*id$/i, '')} #${filled(r[subjRef])}` : '');
      const sevText = sevCol >= 0 ? filled(r[sevCol]) : '';
      return { i, date, sev: sevOf(sevText), sevText, subject, score: scoreCol >= 0 ? numOf(r[scoreCol]) : null,
               headline: title || (body.length > 72 ? body.slice(0, 70).trimEnd() + '…' : body) || 'Insight',
               body: title ? body : (body.length > 72 ? body : '') };
    }).sort((a, b) => (b.date ? b.date.getTime() : -Infinity) - (a.date ? a.date.getTime() : -Infinity) || a.i - b.i);
    const count: Record<Sev, number> = { critical: 0, watch: 0, good: 0, info: 0 };
    items.forEach(x => { count[x.sev] += 1; });
    const scores = items.map(x => x.score).filter((v): v is number => v !== null);
    const pctCells = scoreCol >= 0 && rows.some(r => /%/.test(String(r[scoreCol] || '')));
    const avg = scores.length ? scores.reduce((s, v) => s + v, 0) / scores.length : null;
    // the trend: insights per day, week or month across the rows' own days, gaps as zero
    const dated = items.filter(x => x.date);
    let unit: 'day' | 'week' | 'month' = 'day';
    let buckets: Array<{ at: Date; total: number; critical: number; watch: number }> = [];
    if (dated.length >= 2) {
      const times = dated.map(x => x.date!.getTime());
      const span = (Math.max(...times) - Math.min(...times)) / 86400000;
      unit = span <= 14 ? 'day' : span <= 120 ? 'week' : 'month';
      const keyOf = (d: Date) => {
        if (unit === 'month') return new Date(d.getFullYear(), d.getMonth(), 1);
        const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        if (unit === 'week') x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
        return x;
      };
      const map = new Map<number, { at: Date; total: number; critical: number; watch: number }>();
      let cur = keyOf(new Date(Math.min(...times)));
      const end = keyOf(new Date(Math.max(...times))).getTime();
      for (let guard = 0; cur.getTime() <= end && guard < 400; guard += 1) {
        map.set(cur.getTime(), { at: new Date(cur.getTime()), total: 0, critical: 0, watch: 0 });
        cur = unit === 'month' ? new Date(cur.getFullYear(), cur.getMonth() + 1, 1)
          : new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + (unit === 'week' ? 7 : 1));
      }
      dated.forEach(x => {
        const b = map.get(keyOf(x.date!).getTime());
        if (!b) return;
        b.total += 1;
        if (x.sev === 'critical') b.critical += 1;
        if (x.sev === 'watch') b.watch += 1;
      });
      buckets = Array.from(map.values()).slice(-12);
    }
    return { items, count, avg, pctCells, scoreName: scoreCol >= 0 ? columns[scoreCol] : '', latest: dated[0]?.date || null,
             buckets, unit, hasSev: sevCol >= 0 };
  }, [columns, rows]);

  if (m.items.length === 0) {
    return <StoryEmpty theme={theme} isMobile={isMobile} Icon={AutoAwesomeOutlined} switcher={switcher} onTable={onTable}
      title="No insights yet"
      body="Each insight shows here once it is saved, newest first, with its Dental Patient, its level and a trend over time. Nothing on this page is estimated." />;
  }

  const classified = m.count.critical + m.count.watch + m.count.good;
  const goodPct = classified ? Math.round((m.count.good / classified) * 100) : 0;
  const shown = m.items.filter(x => filter === 'all' || x.sev === filter);
  const visible = showAll ? shown : shown.slice(0, 9);
  const maxBucket = Math.max(1, ...m.buckets.map(b => b.total));
  const unitWord = m.unit === 'month' ? 'per month' : m.unit === 'week' ? 'per week' : 'per day';
  const bucketLabel = (d: Date) => (m.unit === 'month'
    ? d.toLocaleDateString(undefined, { month: 'short' })
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }));
  const fmtAvg = (v: number) => (Math.abs(v) < 1 && v !== 0 ? v.toFixed(2) : v.toFixed(Number.isInteger(v) ? 0 : 1)) + (m.pctCells ? '%' : '');
  const say = [m.count.critical ? `${m.count.critical} need${m.count.critical === 1 ? 's' : ''} attention` : '',
               m.count.watch ? `${m.count.watch} to watch` : '',
               m.count.good ? `${m.count.good} in good standing` : ''].filter(Boolean).join(' · ');

  return (
    <Box>
      {/* the overview: figures counted from the rows on this page, nothing else */}
      <Box sx={{ display: 'grid', gridTemplateColumns: isTablet ? 'minmax(0, 1fr)' : 'minmax(0, 1.15fr) minmax(0, 1fr)', gap: 2, mb: 2.5,
                 p: isMobile ? 2 : 2.75, borderRadius: '20px', border: `1px solid ${theme.border}`,
                 background: `linear-gradient(135deg, ${theme.primary}14 0%, ${theme.surface} 55%, ${(theme.info || theme.primary)}0F 100%)`,
                 boxShadow: `0 1px 2px rgba(16,24,40,0.04), 0 14px 34px ${theme.primary}12` }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <Typography sx={{ fontFamily: theme.fontFamily, fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em',
                              textTransform: 'uppercase', color: theme.primary }}>Overview</Typography>
            {isTablet && switcher}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: isMobile ? 1.75 : 2.25, minWidth: 0 }}>
            {classified > 0 ? (
              <Box aria-label={`${goodPct}% in good standing`} role="img"
                sx={{ width: isMobile ? 84 : 96, height: isMobile ? 84 : 96, borderRadius: '50%', flexShrink: 0, position: 'relative',
                      background: `conic-gradient(${theme.success} 0 ${goodPct}%, ${m.count.watch ? theme.warning : theme.border} ${goodPct}% ${goodPct + Math.round((m.count.watch / classified) * 100)}%, ${m.count.critical ? theme.error : theme.border} ${goodPct + Math.round((m.count.watch / classified) * 100)}% 100%)` }}>
                <Box sx={{ position: 'absolute', inset: 9, borderRadius: '50%', backgroundColor: theme.surface, display: 'flex',
                           flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography sx={{ fontFamily: theme.numberFont, fontWeight: 800, color: theme.text, fontSize: isMobile ? '1.15rem' : '1.35rem', lineHeight: 1 }}>{goodPct}%</Typography>
                  <Typography sx={{ fontFamily: theme.fontFamily, fontSize: '0.6rem', color: theme.textSecondary, mt: 0.25 }}>good</Typography>
                </Box>
              </Box>
            ) : (
              <Box aria-hidden sx={{ width: isMobile ? 64 : 76, height: isMobile ? 64 : 76, borderRadius: '20px', flexShrink: 0, display: 'flex',
                                     alignItems: 'center', justifyContent: 'center', color: theme.primary,
                                     background: `linear-gradient(135deg, ${theme.primary}2E, ${theme.primary}0D)` }}>
                <AutoAwesomeOutlined sx={{ fontSize: isMobile ? 30 : 36 }} />
              </Box>
            )}
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontFamily: theme.numberFont, fontWeight: 800, color: theme.text, fontSize: isMobile ? '1.6rem' : '2rem',
                                lineHeight: 1.1, letterSpacing: '-0.02em' }}>
                {m.items.length}
                <Box component="span" sx={{ fontFamily: theme.fontFamily, fontWeight: 600, fontSize: '0.95rem', color: theme.textSecondary, ml: 1 }}>
                  {m.items.length === 1 ? 'insight' : 'insights'}
                </Box>
              </Typography>
              {say && <Typography sx={{ fontFamily: theme.fontFamily, color: theme.text, fontSize: '0.86rem', fontWeight: 600, mt: 0.5 }}>{say}</Typography>}
              <Typography sx={{ fontFamily: theme.fontFamily, color: theme.textSecondary, fontSize: '0.8rem', mt: 0.25 }}>
                {[m.latest ? `Latest ${longDay(m.latest)}` : '', m.avg !== null ? `Average ${m.scoreName.toLowerCase()} ${fmtAvg(m.avg)}` : '']
                  .filter(Boolean).join(' · ') || (m.hasSev ? '' : 'Levels show when the records carry one.')}
              </Typography>
            </Box>
          </Box>
          {classified > 0 && (
            <Box>
              <Box sx={{ display: 'flex', height: 8, borderRadius: 8, overflow: 'hidden', backgroundColor: theme.border }}>
                {SEV_ORDER.map(s => m.count[s] > 0 && (
                  <Box key={s} sx={{ width: `${(m.count[s] / m.items.length) * 100}%`, backgroundColor: look[s].color }} />
                ))}
              </Box>
              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mt: 1 }}>
                {SEV_ORDER.filter(s => m.count[s] > 0).map(s => (
                  <Typography key={s} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, fontSize: '0.74rem', fontFamily: theme.fontFamily, color: theme.textSecondary }}>
                    <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: look[s].color }} />
                    {look[s].label} <Box component="span" sx={{ fontFamily: theme.numberFont, fontWeight: 700, color: theme.text }}>{m.count[s]}</Box>
                  </Typography>
                ))}
              </Box>
            </Box>
          )}
        </Box>
        <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', p: isMobile ? 1.5 : 2, borderRadius: '16px',
                   backgroundColor: `${theme.surface}CC`, border: `1px solid ${theme.border}` }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1, mb: 1.25, flexWrap: 'wrap' }}>
            <Typography sx={{ fontFamily: theme.fontFamily, fontWeight: 700, color: theme.text, fontSize: '0.88rem' }}>Over time</Typography>
            {m.buckets.length > 1 && <Typography sx={{ fontFamily: theme.fontFamily, color: theme.textSecondary, fontSize: '0.72rem' }}>Insights {unitWord}</Typography>}
            {!isTablet && switcher}
          </Box>
          {m.buckets.length > 1 ? (
            <>
              <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: isMobile ? '3px' : '6px', height: isMobile ? 84 : 104, flex: 1 }}>
                {m.buckets.map((b, i) => (
                  <Tooltip key={i} arrow title={`${bucketLabel(b.at)}: ${b.total} ${b.total === 1 ? 'insight' : 'insights'}${b.critical ? `, ${b.critical} critical` : ''}`}>
                    <Box sx={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                      <Box sx={{ height: `${Math.max((b.total / maxBucket) * 100, b.total ? 6 : 2)}%`, borderRadius: '6px 6px 2px 2px', overflow: 'hidden',
                                 display: 'flex', flexDirection: 'column-reverse',
                                 backgroundColor: b.total ? `${theme.primary}38` : theme.border }}>
                        {b.critical > 0 && <Box sx={{ height: `${(b.critical / b.total) * 100}%`, backgroundColor: theme.error }} />}
                        {b.watch > 0 && <Box sx={{ height: `${(b.watch / b.total) * 100}%`, backgroundColor: theme.warning }} />}
                      </Box>
                    </Box>
                  </Tooltip>
                ))}
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.75 }}>
                {[m.buckets[0], m.buckets[m.buckets.length - 1]].map((b, i) => (
                  <Typography key={i} sx={{ fontFamily: theme.fontFamily, fontSize: '0.68rem', color: theme.textSecondary }}>{bucketLabel(b.at)}</Typography>
                ))}
              </Box>
            </>
          ) : (
            <Box sx={{ flex: 1, minHeight: 84, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
                       borderRadius: '12px', border: `1px dashed ${theme.border}`, px: 2 }}>
              <Typography sx={{ fontFamily: theme.fontFamily, color: theme.textSecondary, fontSize: '0.8rem', lineHeight: 1.5 }}>
                The trend draws once insights from two or more days are saved.
              </Typography>
            </Box>
          )}
        </Box>
      </Box>

      {/* the feed */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
        <FilterChips theme={theme} value={filter} onChange={v => { setFilter(v); setShowAll(false); }}
          options={[{ key: 'all', label: 'All', count: m.items.length },
                    ...SEV_ORDER.filter(s => m.count[s] > 0 && m.count[s] < m.items.length)
                      .map(s => ({ key: s, label: look[s].label, count: m.count[s], color: look[s].color }))]} />
      </Box>
      <Box sx={{ display: 'grid', gap: isMobile ? 1.25 : 1.75,
                 gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : isTablet ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))' }}>
        {visible.map(x => {
          const L = look[x.sev];
          return (
            <Box key={x.i} sx={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0,
                                 p: isMobile ? 1.75 : 2, pl: isMobile ? 2.25 : 2.5, borderRadius: '16px', overflow: 'hidden',
                                 backgroundColor: theme.surface, border: `1px solid ${theme.border}`,
                                 boxShadow: `0 1px 2px rgba(16,24,40,0.04), 0 6px 18px ${L.color}0F`,
                                 transition: 'box-shadow 0.2s ease, transform 0.15s ease',
                                 '&::before': { content: '""', position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: L.color },
                                 '&:hover': { transform: 'translateY(-2px)', boxShadow: `0 2px 4px rgba(16,24,40,0.05), 0 14px 30px ${L.color}1F` } }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25, minWidth: 0 }}>
                <Box aria-hidden sx={{ width: 36, height: 36, borderRadius: '11px', flexShrink: 0, display: 'flex', alignItems: 'center',
                                       justifyContent: 'center', color: L.color, backgroundColor: `${L.color}17` }}>
                  <L.Icon sx={{ fontSize: 20 }} />
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography sx={{ fontFamily: theme.fontFamily, fontWeight: 700, color: theme.text, fontSize: '0.9rem', lineHeight: 1.35,
                                    overflowWrap: 'anywhere' }}>{x.headline}</Typography>
                  {x.subject && (
                    <Typography sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontFamily: theme.fontFamily, color: theme.textSecondary,
                                      fontSize: '0.78rem', mt: 0.25, minWidth: 0 }}>
                      <PersonOutline sx={{ fontSize: 15, flexShrink: 0 }} />
                      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.subject}</Box>
                    </Typography>
                  )}
                </Box>
              </Box>
              {x.body && (
                <Typography sx={{ fontFamily: theme.fontFamily, color: theme.textSecondary, fontSize: '0.82rem', lineHeight: 1.55,
                                  overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {x.body}
                </Typography>
              )}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap', mt: 'auto', pt: 0.5 }}>
                <Chip size="small" label={x.sevText || L.label}
                  sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700, fontFamily: theme.fontFamily, color: L.color,
                        backgroundColor: `${L.color}14`, border: `1px solid ${L.color}33` }} />
                {x.score !== null && m.scoreName && (
                  <Typography sx={{ fontFamily: theme.numberFont, fontSize: '0.74rem', color: theme.textSecondary }}>
                    {m.scoreName} {x.score}{m.pctCells ? '%' : ''}
                  </Typography>
                )}
                <Box sx={{ flex: 1 }} />
                {x.date && (
                  <Typography sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontFamily: theme.fontFamily, fontSize: '0.74rem', color: theme.textSecondary }}>
                    <EventNoteOutlined sx={{ fontSize: 14 }} />{longDay(x.date)}
                  </Typography>
                )}
              </Box>
            </Box>
          );
        })}
      </Box>
      {shown.length > visible.length && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
          <Button size="small" variant="outlined" onClick={() => setShowAll(true)}
            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '999px', px: 2.5, borderColor: theme.border, color: theme.primary, fontFamily: theme.fontFamily }}>
            Show all {shown.length}
          </Button>
        </Box>
      )}
    </Box>
  );
};

/** What kind of record, as an icon: a lab result, a scan, a vaccine, a visit… */
const RECORD_TYPE_ICONS: Array<[RegExp, React.ElementType]> = [
  [/lab|test|blood|panel|culture|result|patholog/i, ScienceOutlined],
  [/vaccin|immuni|shot|booster/i, VaccinesOutlined],
  [/imag|x-?ray|scan|mri|\bct\b|ultrasound|radiol/i, ImageOutlined],
  [/medic|prescri|drug|\brx\b|pharm/i, MedicationOutlined],
  [/vital|blood pressure|\bbp\b|heart|pulse|monitor/i, MonitorHeartOutlined],
  [/surg|procedure|operat/i, LocalHospitalOutlined],
  [/visit|consult|appoint|encounter|session|admission/i, EventNoteOutlined],
  [/allerg|diagnos|condition|problem|injur/i, HealingOutlined],
  [/note|document|letter|report|summary|discharge|referral/i, DescriptionOutlined],
];
const recordIconFor = (text: string): React.ElementType =>
  (RECORD_TYPE_ICONS.find(([re]) => re.test(text || '')) || [null, FolderSharedOutlined])[1];
const statusTone = (theme: any, s: string): string => {
  const l = s.toLowerCase();
  if (/\b(critical|abnormal|overdue|cancel\w*|denied|expired|error|rejected|failed|entered in error)\b/.test(l)) return theme.error;
  if (/\b(pending|draft|in progress|processing|scheduled|review\w*|preliminary|waiting|amended)\b/.test(l)) return theme.warning;
  if (/\b(active|complete\w*|final|approved|verified|signed|normal|resolved|done|closed|available)\b/.test(l)) return theme.success;
  return theme.primary;
};

/** Health records as a timeline: grouped by day, newest first, filtered by type. */
const RecordTimeline: React.FC<StoryProps> = ({ columns, rows, theme, isMobile, switcher, onTable }) => {
  const [type, setType] = useState('all');
  const [limit, setLimit] = useState(30);
  const m = useMemo(() => {
    const dateCol = dateColOf(columns, rows);
    const typeCol = findCol(columns, /type|category|kind|class|record|document|specialt|department/i, [dateCol]);
    const statusCol = findCol(columns, /status|state|stage/i, [dateCol, typeCol]);
    const patientCol = findCol(columns, /patient|person|client|member|resident/i, [dateCol, typeCol, statusCol]);
    const providerCol = findCol(columns, /provider|doctor|clinician|physician|author|staff|practitioner|therapist|nurse|surgeon|recorded.?by|created.?by|\bby\b/i,
                                [dateCol, typeCol, statusCol, patientCol]);
    const titleCol = findCol(columns, /title|description|summary|diagnos|reason|subject|procedure|test|condition|note|finding|name/i,
                             [dateCol, typeCol, statusCol, patientCol, providerCol]);
    const idCol = columns.findIndex(c => isIdCol(c));
    const used = [dateCol, typeCol, statusCol, patientCol, providerCol, titleCol];
    const nameParts = columns.map((c, i) => (/first.?name|given|last.?name|surname|family/i.test(c) ? i : -1)).filter(i => i >= 0);
    const rest = columns.map((_, i) => i).filter(i => !used.includes(i) && !nameParts.includes(i) && !isIdCol(columns[i]) && !isActionsCol(columns[i]));
    const entries = rows.map((r, i) => {
      const full = fullNameOf(columns, r);
      const type = typeCol >= 0 ? filled(r[typeCol]) : '';
      const ref = idCol >= 0 && filled(r[idCol]) ? `#${filled(r[idCol])}` : '';
      const own = (titleCol >= 0 && !nameParts.includes(titleCol) && filled(r[titleCol])) || full
        || rest.map(c => pretty(r[c])).find(Boolean) || '';
      // no title of its own: its kind and its reference ("Lab result #11"), the kind not repeated as a chip
      const title = own || [type || 'Record', ref].filter(Boolean).join(' ');
      const details = rest.map(c => (filled(r[c]) && pretty(r[c]) !== title ? `${columns[c]}: ${pretty(r[c])}` : '')).filter(Boolean).slice(0, 2).join(' · ');
      return { i, date: dateCol >= 0 ? dayOfCell(r[dateCol]) : null, title, details, typeInTitle: !own && !!type,
               type, status: statusCol >= 0 ? filled(r[statusCol]) : '',
               patient: patientCol >= 0 ? filled(r[patientCol]) : '', provider: providerCol >= 0 ? filled(r[providerCol]) : '' };
    }).sort((a, b) => (b.date ? b.date.getTime() : -Infinity) - (a.date ? a.date.getTime() : -Infinity) || a.i - b.i);
    const types: Record<string, number> = {};
    entries.forEach(e => { if (e.type) types[e.type] = (types[e.type] || 0) + 1; });
    return { entries, types, latest: entries.find(e => e.date)?.date || null, typeName: typeCol >= 0 ? columns[typeCol] : '' };
  }, [columns, rows]);

  if (m.entries.length === 0) {
    return <StoryEmpty theme={theme} isMobile={isMobile} Icon={FolderSharedOutlined} switcher={switcher} onTable={onTable}
      title="No Dental Health Records yet"
      body="Records show here as they are added, grouped by day with the newest first, each with its type, provider and status." />;
  }

  const typeList = Object.entries(m.types).sort((a, b) => b[1] - a[1]);
  const shown = m.entries.filter(e => type === 'all' || e.type === type);
  const visible = shown.slice(0, limit);
  const groups: Array<{ key: string; date: Date | null; items: typeof visible }> = [];
  visible.forEach(e => {
    const key = e.date ? `${e.date.getFullYear()}-${e.date.getMonth()}-${e.date.getDate()}` : 'none';
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(e);
    else groups.push({ key, date: e.date, items: [e] });
  });
  const tile = isMobile ? 32 : 38;

  return (
    <Box>
      {/* the head: how many, how many kinds, the latest day; filters by type */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 2.5, p: isMobile ? 2 : 2.5, borderRadius: '18px',
                 border: `1px solid ${theme.border}`,
                 background: `linear-gradient(120deg, ${theme.primary}12 0%, ${theme.surface} 60%)` }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Box aria-hidden sx={{ width: 44, height: 44, borderRadius: '13px', flexShrink: 0, display: 'flex', alignItems: 'center',
                                 justifyContent: 'center', color: theme.primary,
                                 background: `linear-gradient(135deg, ${theme.primary}2E, ${theme.primary}0D)` }}>
            <TimelineOutlined sx={{ fontSize: 24 }} />
          </Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography sx={{ fontFamily: theme.fontFamily, fontWeight: 800, color: theme.text, fontSize: isMobile ? '1.05rem' : '1.2rem', lineHeight: 1.2 }}>
              <Box component="span" sx={{ fontFamily: theme.numberFont }}>{m.entries.length}</Box> {m.entries.length === 1 ? 'record' : 'records'}
            </Typography>
            <Typography sx={{ fontFamily: theme.fontFamily, color: theme.textSecondary, fontSize: '0.8rem' }}>
              {[typeList.length ? `${typeList.length} ${typeList.length === 1 ? 'type' : 'types'}` : '',
                m.latest ? `latest ${longDay(m.latest)}` : ''].filter(Boolean).join(' · ') || 'Newest first'}
            </Typography>
          </Box>
          {switcher}
        </Box>
        {typeList.length > 1 && (
          <FilterChips theme={theme} value={type} onChange={v => { setType(v); setLimit(30); }}
            options={[{ key: 'all', label: 'All', count: m.entries.length },
                      ...typeList.map(([k, n]) => ({ key: k, label: k, count: n, color: tintFor(theme, k) }))]} />
        )}
      </Box>

      {groups.map((g, gi) => (
        <Box key={g.key + gi} sx={{ mt: gi ? 2.5 : 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.25 }}>
            <Box aria-hidden sx={{ width: tile, display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: theme.primary, boxShadow: `0 0 0 4px ${theme.primary}22` }} />
            </Box>
            <Typography sx={{ fontFamily: theme.fontFamily, fontWeight: 700, color: theme.text, fontSize: '0.9rem', whiteSpace: 'nowrap' }}>
              {g.date ? g.date.toLocaleDateString(undefined, { weekday: isMobile ? undefined : 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'No date'}
            </Typography>
            <Typography sx={{ fontFamily: theme.fontFamily, color: theme.textSecondary, fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
              {g.items.length} {g.items.length === 1 ? 'record' : 'records'}
            </Typography>
            <Box sx={{ flex: 1, height: '1px', backgroundColor: theme.border, minWidth: 12 }} />
          </Box>
          <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 1.25,
                     '&::before': { content: '""', position: 'absolute', left: tile / 2 - 1, top: 4, bottom: 4, width: 2,
                                    borderRadius: 2, backgroundColor: theme.border } }}>
            {g.items.map(e => {
              const tint = e.type ? tintFor(theme, e.type) : theme.primary;
              const Icon = recordIconFor(`${e.type} ${e.title}`);
              const tone = e.status ? statusTone(theme, e.status) : '';
              return (
                <Box key={e.i} sx={{ display: 'flex', gap: isMobile ? 1.25 : 1.75, alignItems: 'flex-start', minWidth: 0 }}>
                  <Box aria-hidden sx={{ width: tile, height: tile, borderRadius: '11px', flexShrink: 0, display: 'flex', alignItems: 'center',
                                         justifyContent: 'center', color: tint, backgroundColor: theme.surface, zIndex: 1,
                                         border: `1px solid ${tint}40`, boxShadow: `inset 0 0 0 40px ${tint}14` }}>
                    <Icon sx={{ fontSize: isMobile ? 17 : 19 }} />
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0, p: isMobile ? 1.5 : 1.75, borderRadius: '14px', backgroundColor: theme.surface,
                             border: `1px solid ${theme.border}`, boxShadow: `0 1px 2px rgba(16,24,40,0.04), 0 6px 16px ${theme.primary}0A`,
                             transition: 'box-shadow 0.2s ease, border-color 0.2s ease',
                             '&:hover': { borderColor: `${tint}66`, boxShadow: `0 2px 4px rgba(16,24,40,0.05), 0 12px 26px ${tint}1A` } }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, flexWrap: 'wrap' }}>
                      <Typography sx={{ fontFamily: theme.fontFamily, fontWeight: 700, color: theme.text, fontSize: '0.9rem', lineHeight: 1.35,
                                        flex: '1 1 160px', minWidth: 0, overflowWrap: 'anywhere' }}>{e.title}</Typography>
                      {e.status && (
                        <Chip size="small" label={e.status}
                          sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700, fontFamily: theme.fontFamily, color: tone,
                                backgroundColor: `${tone}14`, border: `1px solid ${tone}33` }} />
                      )}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: isMobile ? 1 : 1.5, flexWrap: 'wrap', mt: 0.75 }}>
                      {e.type && !e.typeInTitle && (
                        <Chip size="small" label={e.type}
                          sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600, fontFamily: theme.fontFamily, color: tint, backgroundColor: `${tint}14` }} />
                      )}
                      {e.patient && (
                        <Typography sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontFamily: theme.fontFamily, fontSize: '0.78rem', color: theme.textSecondary, minWidth: 0 }}>
                          <PersonOutline sx={{ fontSize: 15 }} />{e.patient}
                        </Typography>
                      )}
                      {e.provider && (
                        <Typography sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontFamily: theme.fontFamily, fontSize: '0.78rem', color: theme.textSecondary, minWidth: 0 }}>
                          <LocalHospitalOutlined sx={{ fontSize: 15 }} />{e.provider}
                        </Typography>
                      )}
                    </Box>
                    {e.details && (
                      <Typography sx={{ fontFamily: theme.fontFamily, color: theme.textSecondary, fontSize: '0.78rem', lineHeight: 1.5, mt: 0.75, overflowWrap: 'anywhere' }}>
                        {e.details}
                      </Typography>
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      ))}
      {shown.length > visible.length && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2.5 }}>
          <Button size="small" variant="outlined" onClick={() => setLimit(l => l + 30)}
            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '999px', px: 2.5, borderColor: theme.border, color: theme.primary, fontFamily: theme.fontFamily }}>
            Show {Math.min(30, shown.length - visible.length)} more
          </Button>
        </Box>
      )}
    </Box>
  );
};

export default DynamicPage;
