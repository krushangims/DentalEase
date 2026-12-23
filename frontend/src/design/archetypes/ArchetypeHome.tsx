/**
 * The home page the preview drew (its pages/archetypes/*), filled from this
 * app's own lists. Each archetype keeps its arrangement and look; every number
 * is a count of real records and every row a real record. Nothing is invented:
 * a list with no rows says so, a list that failed to load says that.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { useAppTheme } from '../../hooks/useAppTheme';
import StatusChip from '../../components/StatusChip';
import Chart from '../../components/Chart';
import { cardSx, sectionHeadingSx } from '../../utils/themeStyles';
import { tx, txv, appLocale } from '../../i18n';
// full-screen sizes, the shared figure tile, and what a list's rows say about it
import { TYPE, SPACE } from '../tokens';
import KpiTile, { TrendLine } from '../KpiTile';
import { iconFor, trendOf } from '../recordInsights';

export interface HomeSource { key: string; label: string; path?: string }
export interface HomeColumn { name: string; label: string }
export interface HomeProps {
  variant: string;
  appName: string;
  title: string;
  /** the app's lists, the archetype's main one first */
  sources: HomeSource[];
  /** the dashboard's own count tiles */
  kpis: { label: string; value: string }[];
  /** the rows each list returned, by source key */
  records: Record<string, any[]>;
  /** lists that could not be loaded, by label */
  failed: string[];
  /** the main list's columns, for the overview table */
  columns?: HomeColumn[];
}

const RECIPES: Record<string, string[][]> = {
  "emergency_triage": [
    [
      "stats:big"
    ],
    [
      "board"
    ],
    [
      "feed:urgent"
    ]
  ],
  "billing_admin": [
    [
      "pipeline"
    ],
    [
      "distribution",
      "list"
    ]
  ],
  "telehealth": [
    [
      "spotlight",
      "list"
    ],
    [
      "cards:1"
    ],
    [
      "stats:cards"
    ]
  ],
  "clinical_dashboard": [
    [
      "master"
    ],
    [
      "stats:cards"
    ]
  ],
  "lab_diagnostics": [
    [
      "pipeline"
    ],
    [
      "list:open",
      "list:done"
    ],
    [
      "chart"
    ]
  ],
  "patient_portal": [
    [
      "banner"
    ],
    [
      "stats:compact"
    ],
    [
      "feed"
    ]
  ],
  "wellness_tracker": [
    [
      "stats:rings"
    ],
    [
      "feed"
    ]
  ],
  "monitoring_iot": [
    [
      "stats:dark"
    ],
    [
      "feed:urgent",
      "cards"
    ]
  ],
  "storefront": [
    [
      "hero"
    ],
    [
      "cards"
    ],
    [
      "list:1"
    ]
  ],
  "booking": [
    [
      "hero"
    ],
    [
      "cards"
    ],
    [
      "list:1"
    ]
  ],
  "marketplace": [
    [
      "hero"
    ],
    [
      "cards"
    ],
    [
      "stats:cards"
    ]
  ],
  "insurance_portal": [
    [
      "banner"
    ],
    [
      "stats:cards"
    ],
    [
      "list",
      "distribution"
    ]
  ],
  "overview": [
    [
      "stats:cards4"
    ],
    [
      "table"
    ]
  ]
};

const URGENT = /urgent|critical|emergenc|high|stat\b|alert|overdue|denied|abnormal|fail|escalat/i;
const DONE = /complet|done|closed|resolved|paid|approved|deliver|review|releas|signed|discharg|cancel|fulfil|result/i;

const statusKeyOf = (row: any): string | undefined =>
  Object.keys(row || {}).find(k => /(^|_)(status|state|stage|priority|triage_level)$/i.test(k));
const statusOf = (row: any): string => {
  const k = statusKeyOf(row);
  return k && row[k] !== null && row[k] !== undefined && row[k] !== '' ? String(row[k]) : '';
};
const titleOf = (row: any): string => {
  if (!row) return '—';
  const parts = [row.first_name, row.last_name].filter(Boolean).join(' ');
  const named = row.full_name ?? (parts || undefined) ?? row.name ?? row.title ?? row.label ?? row.subject
    ?? row.patient_name ?? row.client_name;
  if (named) return String(named);
  const text = Object.entries(row).find(([k, v]) => typeof v === 'string' && v && !/(^|_)(id|uuid)$|_at$|status|date|time|url|email/i.test(k));
  return text ? String(text[1]) : (row.id !== undefined ? '#' + String(row.id) : '—');
};
const whenOf = (row: any): string | undefined => {
  const k = ['scheduled_at', 'appointment_date', 'date', 'start_time', 'created_at', 'updated_at']
    .find(x => row?.[x]) || Object.keys(row || {}).find(x => /(_at|_date|_time)$/.test(x) && row[x]);
  return k ? String(row[k]) : undefined;
};
const fmtWhen = (v?: string): string => {
  if (!v) return '';
  const d = new Date(v);
  if (isNaN(d.getTime())) return v;
  return /T\d|\d:\d/.test(v)
    ? d.toLocaleString(appLocale(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString(appLocale(), { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};
const show = (v: any): string => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? titleOf(v) : String(v));

const ArchetypeHome: React.FC<HomeProps> = ({ variant, appName, title, sources, kpis, records, failed, columns }) => {
  const theme = useAppTheme();
  const navigate = useNavigate();
  const [picked, setPicked] = React.useState(0);
  const recipe = RECIPES[variant] || RECIPES.overview;
  // The preview's own card and section heading (utils/themeStyles is its
  // shared/themeStyles, shipped with every app), not a look of our own: a
  // hand-made card here is why the home read as "the same layout, plainer".
  const card = cardSx(theme);
  const heading = { ...sectionHeadingSx(theme), fontSize: TYPE.section, mb: 1.5 };
  // the preview's quick-stat colours, in its order
  const ACCENTS = [theme.primary, theme.info, theme.success, theme.warning];
  const initials = (r: any): string =>
    titleOf(r).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '-';
  const source = (i: number) => sources[i] || sources[0];
  const rowsOf = (s?: HomeSource) => (s ? records[s.key] || [] : []);
  const failedOf = (s?: HomeSource) => !!s && failed.includes(s.label);
  const open = (s?: HomeSource) => { if (s?.path) navigate(s.path); };
  // Each figure with its list (the same label names both), so its tile can
  // show the list's icon and how many of its rows came in this week. A list
  // that did not load has no rows: its trend is null, shown as a dash.
  const counts = kpis.map(k => {
    const s = sources.find(x => x.label === k.label);
    return { label: k.label, value: k.value, source: s, icon: iconFor(`${s?.key || ''} ${k.label}`),
             trend: s && records[s.key] ? trendOf(records[s.key]) : null };
  });
  const states = (s?: HomeSource): [string, number][] => {
    const seen: Record<string, number> = {};
    rowsOf(s).forEach(r => { const st = statusOf(r); if (st) seen[st] = (seen[st] || 0) + 1; });
    return Object.entries(seen);
  };
  const latest = () => sources.flatMap(s => rowsOf(s).map(r => ({ s, r, w: whenOf(r) })))
    .sort((a, b) => String(b.w || '').localeCompare(String(a.w || '')));

  const Empty = ({ s, text }: { s?: HomeSource; text?: string }) => (
    <Typography sx={{ color: theme.textSecondary, fontSize: TYPE.body, fontFamily: theme.fontFamily, py: 2 }}>
      {failedOf(s) ? tx('This list could not be loaded.') : (text || tx('No records yet.'))}
    </Typography>
  );

  const Row = ({ s, r, i }: { s?: HomeSource; r: any; i: number }) => (
    <Box key={r?.id ?? i} onClick={() => open(s)}
      sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.5, px: SPACE.card, cursor: s?.path ? 'pointer' : 'default',
            borderBottom: `1px solid ${theme.border}`,
            backgroundColor: variant === 'telehealth' && i === 0 ? `${theme.primary}10` : 'transparent',
            '&:hover': { backgroundColor: `${theme.primary}0F` } }}>
      <Box sx={{ width: 34, height: 34, borderRadius: '50%', flexShrink: 0, backgroundColor: `${theme.primary}1A`,
                 display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Typography sx={{ fontSize: TYPE.small, fontWeight: 700, color: theme.primary, fontFamily: theme.fontFamily }}>{initials(r)}</Typography>
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: TYPE.cell, fontWeight: 600, color: theme.text, fontFamily: theme.fontFamily }}>{titleOf(r)}</Typography>
        <Typography noWrap sx={{ fontSize: TYPE.small, color: theme.textSecondary, fontFamily: theme.fontFamily }}>
          {txv(s?.label || '')}{whenOf(r) ? ' · ' + fmtWhen(whenOf(r)) : ''}
        </Typography>
      </Box>
      {statusOf(r) && <StatusChip status={statusOf(r)} />}
    </Box>
  );

  const block = (spec: string, key: string): React.ReactNode => {
    const [kind, arg] = spec.split(':');
    const main = source(arg === '1' ? 1 : 0);
    switch (kind) {
      case 'banner':
      case 'hero':
        return (
          <Box key={key} sx={{ background: theme.headerGradient, borderRadius: `${theme.borderRadius}px`, color: '#fff',
                               p: kind === 'hero' ? 4 : 3 }}>
            <Typography component="h2" sx={{ fontSize: kind === 'hero' ? '1.75rem' : '1.35rem', fontWeight: 800, fontFamily: theme.fontFamily }}>
              {appName}
            </Typography>
            <Typography sx={{ opacity: 0.9, mt: 0.5, fontFamily: theme.fontFamily }}>
              {sources.length ? sources.slice(0, 3).map(s => txv(s.label)).join(' · ') : tx('Welcome')}
            </Typography>
            {kind === 'hero' && (
              <Box sx={{ display: 'flex', gap: 1.5, mt: 2, flexWrap: 'wrap' }}>
                {sources.slice(0, 3).filter(s => s.path).map(s => (
                  <Box key={s.key} component="button" type="button" onClick={() => open(s)}
                    sx={{ px: 2.5, py: 1, border: 0, borderRadius: `${theme.borderRadius}px`, cursor: 'pointer',
                          background: 'rgba(255,255,255,0.2)', color: '#fff', fontSize: '0.875rem', fontWeight: 600, font: 'inherit' }}>
                    {txv(s.label)}
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        );
      case 'stats': {
        const shown = arg === 'cards4' ? counts.slice(0, 4) : counts;
        if (shown.length === 0) return <Box key={key}><Empty /></Box>;
        if (arg === 'dark') {
          return (
            <Box key={key} sx={{ background: '#0f172a', borderRadius: `${theme.borderRadius}px`, p: 2.5,
                                 display: 'grid', gridTemplateColumns: `repeat(${Math.min(shown.length, 4)}, 1fr)`, gap: 2 }}>
              {shown.map(k => (
                <Box key={k.label}>
                  <Typography sx={{ color: '#94a3b8', fontSize: TYPE.small, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{txv(k.label)}</Typography>
                  <Typography sx={{ color: '#f8fafc', fontSize: TYPE.figure, fontWeight: 700, fontFamily: theme.numberFont }}>{k.value}</Typography>
                  <TrendLine theme={theme} trend={k.trend} muted="#94a3b8" />
                </Box>
              ))}
            </Box>
          );
        }
        if (arg === 'rings') {
          return (
            <Box key={key} sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', justifyContent: 'center', ...card, p: 3 }}>
              {shown.map((k, i) => (
                <Box key={k.label} sx={{ textAlign: 'center' }}>
                  <Box sx={{ width: 96, height: 96, borderRadius: '50%', mx: 'auto', display: 'flex', alignItems: 'center',
                             justifyContent: 'center', border: `8px solid ${[theme.primary, theme.success, theme.info, theme.warning][i % 4]}` }}>
                    <Typography sx={{ fontSize: '1.4rem', fontWeight: 800, color: theme.text, fontFamily: theme.numberFont }}>{k.value}</Typography>
                  </Box>
                  <Typography sx={{ mt: 1, fontSize: TYPE.label, color: theme.textSecondary, fontFamily: theme.fontFamily }}>{txv(k.label)}</Typography>
                  <TrendLine theme={theme} trend={k.trend} />
                </Box>
              ))}
            </Box>
          );
        }
        const big = arg === 'big';
        const compact = arg === 'compact';
        // The approved design's figure tiles (design/KpiTile): the list's
        // name and icon, the count large, and its week-on-week line.
        return (
          <Box key={key} sx={{ display: 'grid', gap: SPACE.gap,
                               gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: `repeat(${Math.min(shown.length, 4)}, minmax(0, 1fr))` } }}>
            {shown.map((k, i) => (
              <KpiTile key={k.label} theme={theme} label={String(txv(k.label))} value={k.value} icon={k.icon}
                       accent={ACCENTS[i % ACCENTS.length]} trend={k.trend} size={big ? 'big' : compact ? 'compact' : 'normal'}
                       onClick={k.source?.path ? () => open(k.source) : undefined} />
            ))}
          </Box>
        );
      }
      case 'board': {
        const cols = states(main);
        return (
          <Box key={key}>
            <Typography sx={heading}>{txv(main?.label || '')}</Typography>
            {cols.length === 0 ? <Empty s={main} /> : (
              <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(cols.length, 5)}, minmax(0, 1fr))`, gap: 1.5 }}>
                {cols.slice(0, 5).map(([st, n]) => (
                  <Box key={st} sx={{ ...card, p: 1.25, minHeight: 120 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <StatusChip status={st} />
                      <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: theme.textSecondary }}>{n}</Typography>
                    </Box>
                    {rowsOf(main).filter(r => statusOf(r) === st).slice(0, 4).map((r, i) => (
                      <Box key={r?.id ?? i} onClick={() => open(main)}
                        sx={{ p: 1, mb: 0.75, borderRadius: `${theme.borderRadius / 2}px`, backgroundColor: theme.surfaceAlt,
                              cursor: main?.path ? 'pointer' : 'default' }}>
                        <Typography noWrap sx={{ fontSize: '0.78rem', fontWeight: 600, color: theme.text }}>{titleOf(r)}</Typography>
                        {whenOf(r) && <Typography sx={{ fontSize: '0.68rem', color: theme.textSecondary }}>{fmtWhen(whenOf(r))}</Typography>}
                      </Box>
                    ))}
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        );
      }
      case 'pipeline': {
        const cols = states(main);
        return (
          <Box key={key}>
            <Typography sx={heading}>{txv(main?.label || '')}</Typography>
            {cols.length === 0 ? <Empty s={main} /> : (
              <Box sx={{ display: 'flex', alignItems: 'stretch', gap: 1, flexWrap: 'wrap' }}>
                {cols.map(([st, n], i) => (
                  <React.Fragment key={st}>
                    {i > 0 && <Typography sx={{ alignSelf: 'center', color: theme.textSecondary }}>&rarr;</Typography>}
                    <Box sx={{ ...card, flex: 1, minWidth: 120, p: 2, textAlign: 'center' }}>
                      <Typography sx={{ fontSize: '1.6rem', fontWeight: 800, color: theme.text, fontFamily: theme.numberFont }}>{n}</Typography>
                      <StatusChip status={st} />
                    </Box>
                  </React.Fragment>
                ))}
              </Box>
            )}
          </Box>
        );
      }
      case 'distribution': {
        const cols = states(main);
        const total = cols.reduce((a, [, n]) => a + n, 0) || 1;
        return (
          <Box key={key} sx={{ ...card, p: 2 }}>
            <Typography sx={heading}>{txv(main?.label || '')}</Typography>
            {cols.length === 0 ? <Empty s={main} /> : cols.map(([st, n]) => (
              <Box key={st} sx={{ mb: 1.25 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <StatusChip status={st} />
                  <Typography sx={{ fontSize: '0.78rem', color: theme.textSecondary }}>{n}</Typography>
                </Box>
                <Box sx={{ height: 6, borderRadius: 3, backgroundColor: theme.surfaceAlt }}>
                  <Box sx={{ height: 6, borderRadius: 3, width: `${(n / total) * 100}%`, backgroundColor: theme.primary }} />
                </Box>
              </Box>
            ))}
          </Box>
        );
      }
      case 'list': {
        let rows = rowsOf(main);
        if (arg === 'open') rows = rows.filter(r => !DONE.test(statusOf(r)));
        if (arg === 'done') rows = rows.filter(r => DONE.test(statusOf(r)));
        return (
          <Box key={key} sx={{ ...card, overflow: 'hidden' }}>
            <Typography sx={{ ...heading, px: 2, pt: 2, mb: 1 }}>
              {txv(main?.label || '')}{arg === 'open' ? ' · ' + tx('Open') : arg === 'done' ? ' · ' + tx('Done') : ''}
            </Typography>
            {rows.length === 0 ? <Box sx={{ px: 2 }}><Empty s={main} /></Box>
              : rows.slice(0, 6).map((r, i) => <Row key={r?.id ?? i} s={main} r={r} i={i} />)}
          </Box>
        );
      }
      case 'feed': {
        let items = latest();
        if (arg === 'urgent') items = items.filter(x => URGENT.test(statusOf(x.r)));
        return (
          <Box key={key} sx={{ ...card, overflow: 'hidden' }}>
            <Typography sx={{ ...heading, px: 2, pt: 2, mb: 1 }}>{arg === 'urgent' ? tx('Needs attention') : tx('Latest activity')}</Typography>
            {items.length === 0 ? <Box sx={{ px: 2 }}><Empty text={arg === 'urgent' ? tx('Nothing needs attention.') : undefined} /></Box>
              : items.slice(0, 8).map((x, i) => <Row key={x.s.key + (x.r?.id ?? i)} s={x.s} r={x.r} i={i} />)}
          </Box>
        );
      }
      case 'cards': {
        const rows = rowsOf(main);
        // Telehealth draws its upcoming sessions as one scrolling strip of
        // small cards inside a card, as the preview does.
        const strip = variant === 'telehealth';
        return (
          <Box key={key} sx={strip ? { ...card, p: 2 } : {}}>
            <Typography sx={heading}>{txv(main?.label || '')}</Typography>
            {rows.length === 0 ? <Empty s={main} /> : (
              <Box sx={strip ? { display: 'flex', gap: 1.5, overflowX: 'auto', pb: 0.5 }
                             : { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 1.5 }}>
                {rows.slice(0, 6).map((r, i) => (
                  <Box key={r?.id ?? i} onClick={() => open(main)}
                    sx={strip
                      ? { minWidth: 160, flexShrink: 0, p: 1.5, borderRadius: `${theme.borderRadius / 2}px`, backgroundColor: theme.surfaceAlt,
                          border: `1px solid ${theme.border}`, cursor: main?.path ? 'pointer' : 'default' }
                      : { ...card, p: 2, cursor: main?.path ? 'pointer' : 'default', '&:hover': { borderColor: theme.primary } }}>
                    <Typography sx={{ fontSize: '0.9rem', fontWeight: 700, color: theme.text, mb: 0.5 }}>{titleOf(r)}</Typography>
                    {whenOf(r) && <Typography sx={{ fontSize: '0.75rem', color: theme.textSecondary, mb: 1 }}>{fmtWhen(whenOf(r))}</Typography>}
                    {statusOf(r) && <StatusChip status={statusOf(r)} />}
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        );
      }
      case 'spotlight': {
        const now = new Date().toISOString();
        const dated = rowsOf(main).filter(r => whenOf(r));
        const next = dated.filter(r => String(whenOf(r)) >= now)
          .sort((a, b) => String(whenOf(a)).localeCompare(String(whenOf(b))))[0] || dated[0] || rowsOf(main)[0];
        return (
          <Box key={key} sx={{ ...card, background: '#111827', color: '#f9fafb', p: 3, minHeight: 220,
                               display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                               textAlign: 'center', gap: 0.75 }}>
            <Typography sx={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#9ca3af' }}>
              {txv(main?.label || '')}
            </Typography>
            {next ? (
              <>
                {/* the preview's session card: the person, then the call controls */}
                <Box sx={{ width: 64, height: 64, borderRadius: '50%', my: 1,
                           background: `linear-gradient(135deg, ${theme.primary}, ${theme.primaryDark})`,
                           display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography sx={{ fontSize: '1.4rem', fontWeight: 700, color: '#fff' }}>{initials(next)}</Typography>
                </Box>
                <Typography sx={{ fontSize: '1.1rem', fontWeight: 700 }}>{titleOf(next)}</Typography>
                {whenOf(next) && <Typography sx={{ color: '#9ca3af', fontSize: '0.85rem' }}>{fmtWhen(whenOf(next))}</Typography>}
                {statusOf(next) && <Box><StatusChip status={statusOf(next)} /></Box>}
                {main?.path && (
                  <Box sx={{ display: 'flex', gap: 1.5, mt: 2 }}>
                    {['rgba(255,255,255,0.15)', 'rgba(255,255,255,0.15)', '#EF4444'].map((bg, ci) => (
                      <Box key={ci} component="button" type="button" onClick={() => open(main)}
                        aria-label={String(txv(main?.label || ''))}
                        sx={{ width: 40, height: 40, borderRadius: '50%', border: 0, backgroundColor: bg, cursor: 'pointer' }} />
                    ))}
                  </Box>
                )}
              </>
            ) : <Typography sx={{ color: '#d1d5db' }}>{failedOf(main) ? tx('This list could not be loaded.') : tx('Nothing scheduled yet.')}</Typography>}
          </Box>
        );
      }
      case 'master': {
        const rows = rowsOf(main);
        const sel = rows[Math.min(picked, rows.length - 1)];
        return (
          <Box key={key} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 3fr' }, gap: 2 }}>
            <Box sx={{ ...card, overflow: 'hidden', maxHeight: 420, display: 'flex', flexDirection: 'column' }}>
              <Typography sx={{ ...heading, px: 1.5, pt: 1.5, mb: 1 }}>{txv(main?.label || '')}</Typography>
              <Box sx={{ overflow: 'auto' }}>
                {rows.length === 0 ? <Box sx={{ px: 1.5 }}><Empty s={main} /></Box> : rows.slice(0, 20).map((r, i) => (
                  <Box key={r?.id ?? i} onClick={() => setPicked(i)}
                    sx={{ px: 1.5, py: 1, display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer',
                          borderBottom: `1px solid ${theme.border}`,
                          borderLeft: i === picked ? `3px solid ${theme.primary}` : '3px solid transparent',
                          backgroundColor: i === picked ? `${theme.primary}10` : 'transparent' }}>
                    <Typography noWrap sx={{ flex: 1, fontSize: '0.8rem', fontWeight: 600, color: theme.text }}>{titleOf(r)}</Typography>
                    {statusOf(r) && <StatusChip status={statusOf(r)} />}
                  </Box>
                ))}
              </Box>
            </Box>
            <Box sx={{ ...card, p: 2 }}>
              {!sel ? <Empty s={main} /> : (
                <>
                  <Typography sx={{ fontSize: '1.1rem', fontWeight: 700, color: theme.text, mb: 1.5 }}>{titleOf(sel)}</Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
                    {Object.entries(sel).filter(([k, v]) => !/(^|_)(id|uuid)$|password|token/i.test(k) && v !== null && v !== '' && typeof v !== 'object')
                      .slice(0, 10).map(([k, v]) => (
                        <Box key={k}>
                          <Typography sx={{ fontSize: '0.68rem', color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            {txv(k.replace(/_/g, ' '))}
                          </Typography>
                          <Typography sx={{ fontSize: '0.85rem', color: theme.text }}>{/(_at|_date)$|^date$/.test(k) ? fmtWhen(String(v)) : show(v)}</Typography>
                        </Box>
                      ))}
                  </Box>
                </>
              )}
            </Box>
          </Box>
        );
      }
      case 'chart': {
        const data = counts.map(k => ({ label: String(txv(k.label)), value: Number(k.value) })).filter(d => !isNaN(d.value));
        return (
          <Box key={key} sx={{ ...card, p: 2 }}>
            {data.length === 0 ? <Empty /> : <Chart type="bar" data={data} theme={theme} height={180} />}
          </Box>
        );
      }
      case 'table': {
        const rows = rowsOf(main);
        const cols = (columns && columns.length ? columns : [{ name: '', label: tx('Name') }]).slice(0, 5);
        return (
          <Box key={key}>
            <Typography sx={heading}>{tx('Recent')} {String(txv(main?.label || '')).toLowerCase()}</Typography>
            <Box sx={{ ...card, overflowX: 'auto' }}>
              {rows.length === 0 ? <Box sx={{ px: 2 }}><Empty s={main} /></Box> : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: theme.fontFamily }}>
                  <thead>
                    <tr>
                      {cols.map(c => (
                        <th key={c.name || c.label} style={{ textAlign: 'left', padding: '11px 18px', borderBottom: `2px solid ${theme.border}`,
                                                  background: theme.surfaceAlt, color: theme.textSecondary, fontSize: TYPE.small, fontWeight: 600,
                                                  textTransform: 'uppercase', letterSpacing: '0.5px', whiteSpace: 'nowrap' }}>{txv(c.label)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 5).map((r, ri) => (
                      <tr key={r?.id ?? ri} onClick={() => open(main)} style={{ borderBottom: `1px solid ${theme.border}`, cursor: main?.path ? 'pointer' : 'default' }}>
                        {cols.map((c, ci) => (
                          <td key={c.name || c.label} style={{ padding: '12px 18px', fontSize: TYPE.cell, whiteSpace: 'nowrap',
                                                    color: ci === 0 ? theme.text : theme.textSecondary, fontWeight: ci === 0 ? 600 : 400 }}>
                            {!c.name ? titleOf(r) : /(^|_)(status|state)$/.test(c.name) && r?.[c.name] ? <StatusChip status={String(r[c.name])} />
                              : /(_at|_date)$|^date$/.test(c.name) ? (fmtWhen(r?.[c.name]) || '—') : show(r?.[c.name])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Box>
          </Box>
        );
      }
      default:
        return null;
    }
  };

  return (
    // No page title: the preview's homes have none, the breadcrumb names it.
    <Box aria-label={title} sx={{ display: 'flex', flexDirection: 'column', gap: SPACE.block, fontFamily: theme.fontFamily, fontSize: TYPE.body }}>
      {recipe.map((row, ri) => (
        <Box key={ri} sx={{ display: 'grid', gap: SPACE.gap, gridTemplateColumns: { xs: '1fr',
                             md: row[0] === 'spotlight' ? '2fr 1fr' : `repeat(${row.length}, minmax(0, 1fr))` } }}>
          {row.map((spec, si) => block(spec, `${ri}-${si}`))}
        </Box>
      ))}
    </Box>
  );
};

export default ArchetypeHome;
