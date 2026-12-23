/**
 * The figures and the chart above a list page, counted from the records the
 * server returned. The breakdown by state, and each figure's week-on-week
 * line, are shown only when every matching record is on screen; counted from
 * one page of them they would be wrong numbers.
 */
import React from 'react';
import { Box, Typography } from '@mui/material';
import Chart from '../components/Chart';
import { tx, statusLabel } from '../i18n';
import { recordCardSx } from './recordStyles';
import { SPACE, TYPE } from './tokens';
import KpiTile from './KpiTile';
import { iconFor, stateIconFor, trendOf, dateKeyOf } from './recordInsights';

interface Props {
  theme: any;
  rows: any[];
  /** the server's count of matching records, when it sends one */
  total: number | null;
  /** a search or filter is narrowing the list */
  narrowed: boolean;
  /** the field holding the record's state, if it has one */
  statusField?: string;
  /** the list's own name, for its icon */
  resource?: string;
  /** the record's main date, when it has no created_at, for the week-on-week line */
  dateField?: string;
  /** the states a record can be in (the blueprint's), so a new list still shows its tiles at 0 */
  states?: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Records per day over the last 7 days, by the date they came in; null when none carries a date. */
const lastSevenDays = (rows: any[], dateField?: string): { label: string; value: number }[] | null => {
  const key = rows.length ? dateKeyOf(rows, dateField) : undefined;
  if (!key) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, i) => new Date(today.getTime() - (6 - i) * DAY_MS));
  return days.map(d => ({
    label: d.toLocaleDateString(undefined, { weekday: 'short' }),
    value: rows.filter(r => { const t = new Date(r?.[key]).getTime(); return t >= d.getTime() && t < d.getTime() + DAY_MS; }).length,
  }));
};

// The designed pages' layout (owner 2026-12-07): figures on the left, a chart
// beside them, on every list page, a new and empty one included, so no page
// is a bare table. Every number is counted from the records; none is made up.
const RecordSummary: React.FC<Props> = ({ theme, rows, total, narrowed, statusField, resource, dateField, states }) => {
  const all = total === null || total <= rows.length;
  const byState: [string, number][] = [];
  if (statusField && all) {
    const seen: Record<string, number> = {};
    rows.forEach(r => { const s = r?.[statusField]; if (s !== null && s !== undefined && s !== '') seen[String(s)] = (seen[String(s)] || 0) + 1; });
    byState.push(...Object.entries(seen).sort((a, b) => b[1] - a[1]));
    // the states no record is in yet, at 0, so the tiles say what the list will hold
    (states || []).forEach(s => { if (!(String(s) in seen)) byState.push([String(s), 0]); });
  }
  // no records yet: no trend line at all (a "no trend yet" on every tile of a new list says nothing)
  const trend = (list: any[]) => (!all ? null : list.length ? trendOf(list, dateField) : undefined);
  // the theme's own colours, in the order the home uses them
  const ACCENTS = [theme.primary, theme.info, theme.success, theme.warning];
  const tiles = [{ label: narrowed ? tx('Matching') : tx('Total'), value: String(total ?? rows.length),
                   icon: iconFor(resource || ''), trend: trend(rows) },
                 ...byState.slice(0, 3).map(([s, n]) => ({
                   label: statusLabel(s), value: String(n), icon: stateIconFor(s),
                   trend: trend(rows.filter(r => String(r?.[statusField as string]) === s)) }))];
  // A list with no states gets two figures of its own dates, so its row of tiles is never one lone "Total"
  if (!byState.length) {
    const key = rows.length ? dateKeyOf(rows, dateField) : undefined;
    const times = key ? rows.map(r => new Date(r?.[key]).getTime()).filter(t => !isNaN(t)) : [];
    const latest = times.length ? new Date(Math.max(...times)) : null;
    tiles.push({ label: tx('This week'), value: all ? String(times.filter(t => t > Date.now() - 7 * DAY_MS).length) : '\u2014',
                 icon: stateIconFor('in progress'), trend: undefined });
    tiles.push({ label: tx('Latest'), value: latest ? latest.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '\u2014',
                 icon: stateIconFor('completed'), trend: undefined });
  }
  const stateChart = byState.filter(([, n]) => n > 0).length > 1;
  const week = stateChart ? null : lastSevenDays(rows, dateField);
  const chartData = stateChart ? byState.slice(0, 6).map(([s, n]) => ({ label: statusLabel(s), value: n })) : week;
  return (
    <Box sx={{ display: 'grid', gap: SPACE.gap, mb: SPACE.block, gridTemplateColumns: { xs: '1fr', md: '2fr 1fr' } }}>
      <Box sx={{ display: 'grid', gap: SPACE.gap,
                 gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: `repeat(${tiles.length}, minmax(0, 1fr))` } }}>
        {tiles.map((k, i) => (
          <KpiTile key={k.label} theme={theme} label={k.label} value={k.value} icon={k.icon}
                   accent={ACCENTS[i % ACCENTS.length]} trend={k.trend} />
        ))}
      </Box>
      <Box sx={{ ...recordCardSx(theme), p: SPACE.card, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Typography sx={{ fontSize: TYPE.label, fontWeight: 600, color: theme.textSecondary, fontFamily: theme.fontFamily }}>
          {stateChart ? tx('By status') : tx('Added in the last 7 days')}
        </Typography>
        {chartData && chartData.some(d => d.value > 0) ? (
          <Chart type="bar" data={chartData} theme={theme} height={84}
                 colors={stateChart ? ACCENTS : [theme.primary]} />
        ) : (
          // no records yet: the chart's frame, flat, with what will fill it
          <Box sx={{ flex: 1, minHeight: 96, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 1 }}>
            <Box aria-hidden sx={{ display: 'flex', alignItems: 'flex-end', gap: 1, height: 64 }}>
              {[38, 62, 46, 80, 54, 70, 44].map((h, i) => (
                <Box key={i} sx={{ flex: 1, height: `${h}%`, borderRadius: '6px 6px 2px 2px',
                                   background: `linear-gradient(180deg, ${theme.primary}26, ${theme.primary}0D)` }} />
              ))}
            </Box>
            <Typography sx={{ fontSize: TYPE.small, color: theme.textSecondary, fontFamily: theme.fontFamily }}>
              {tx('Fills in as records are added')}
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default RecordSummary;
