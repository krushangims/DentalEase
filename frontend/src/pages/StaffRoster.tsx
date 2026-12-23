import PageTitle from '../design/PageTitle';
import React, { useEffect, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
         IconButton, Paper, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Typography,
         useMediaQuery } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import CalendarViewWeekOutlined from '@mui/icons-material/CalendarViewWeekOutlined';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import PublishOutlined from '@mui/icons-material/PublishOutlined';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import NightsStayOutlined from '@mui/icons-material/NightsStayOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import api from '../api';
import { fmtDate, fmtNumber, t } from '../i18n';

// The server's status says what went wrong; the words are in this app's languages.
const errorOf = (e: any, fallback: string, byStatus?: Record<number, string>) => {
  const st = e?.response?.status;
  if (!st) return t('b12.server_down');
  return t((byStatus && byStatus[st]) || fallback);
};
const listOf = (d: any): any[] => (Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : []);
const PRINT_CSS = '@media print { body * { visibility: hidden !important; } .print-area, .print-area * { visibility: visible !important; } .print-area { position: fixed; left: 0; top: 0; width: 100%; } }';
const Page: React.FC<{ title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, sub, action, children }) => (
  <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2, flexWrap: 'wrap' }}>
      <Box sx={{ minWidth: 0 }}>
        <PageTitle hint={"StaffRoster"}>{title}</PageTitle>
        {sub && <Typography variant="body2" color="text.secondary">{sub}</Typography>}
      </Box>
      {action}
    </Box>
    {children}
  </Box>
);
const Confirm: React.FC<{ open: boolean; title: string; body: string; yes: string; onYes: () => void; onNo: () => void }> = ({ open, title, body, yes, onYes, onNo }) => (
  <Dialog open={open} onClose={onNo} fullWidth maxWidth="xs">
    <DialogTitle>{title}</DialogTitle>
    <DialogContent><Typography color="text.secondary">{body}</Typography></DialogContent>
    <DialogActions>
      <Button onClick={onNo}>{t('common.cancel')}</Button>
      <Button color="error" variant="contained" onClick={onYes}>{yes}</Button>
    </DialogActions>
  </Dialog>
);

const BY_STATUS: Record<number, string> = { 403: 'feature.err_forbidden', 404: 's5.err_missing', 409: 's5.err_conflict',
  413: 's5.err_too_big', 415: 's5.err_type', 422: 's5.err_invalid' };
// A date the server sends as YYYY-MM-DD is that day wherever the browser is.
const dayOf = (s?: string | null) => {
  if (!s) return '—';
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return y ? fmtDate(new Date(y, (m || 1) - 1, d || 1), { dateStyle: 'medium' }) : '—';
};
const whenOf = (s?: string | null) => (s ? fmtDate(s, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const todayYmd = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const PersonPicker: React.FC<{ url: string; value: any; onChange: (p: any) => void; label: string }> = ({ url, value, onChange, label }) => {
  const [opts, setOpts] = useState<any[]>([]);
  const find = (q: string) => api.get(url, { params: { q } }).then(r => setOpts(listOf(r.data))).catch(() => setOpts([]));
  useEffect(() => { find(''); }, [url]);
  return (
    <Autocomplete size="small" options={opts} value={value} sx={{ minWidth: 240, maxWidth: '100%' }}
      getOptionLabel={(o: any) => o?.name || ''} isOptionEqualToValue={(a: any, b: any) => String(a.id) === String(b.id)}
      onChange={(_e, v) => onChange(v)} onInputChange={(_e, v, why) => { if (why === 'input') find(v); }}
      noOptionsText={t('common.no_results')} renderInput={p => <TextField {...p} label={label} />} />
  );
};
// the designed pages' empty panel: the icon on a tinted circle over a soft tint (2026-12-07)
const Empty: React.FC<{ icon: React.ReactNode; title: string; body?: string }> = ({ icon, title, body }) => (
  <Paper variant="outlined" sx={(th: any) => ({ p: { xs: 3, md: 5 }, textAlign: 'center', borderRadius: '16px', borderStyle: 'dashed', boxShadow: 'none',
                                                background: `linear-gradient(180deg, ${th.palette.primary.main}0D 0%, ${th.palette.background.paper} 70%)` })}>
    <Box sx={(th: any) => ({ width: 64, height: 64, mx: 'auto', mb: 1.5, borderRadius: '50%', display: 'flex', alignItems: 'center',
                             justifyContent: 'center', color: 'primary.main', background: `${th.palette.primary.main}1F`, '& svg': { fontSize: 30 } })}>{icon}</Box>
    <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
    {body && <Typography variant="body2" color="text.secondary">{body}</Typography>}
  </Paper>
);

const SAVE_STATUS: Record<number, string> = { ...BY_STATUS, 409: 'ro.err_overlap' };
const shiftDay = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return [x.getFullYear(), String(x.getMonth() + 1).padStart(2, '0'), String(x.getDate()).padStart(2, '0')].join('-');
};
const dow = (ymd: string) => { const [y, m, d] = ymd.split('-').map(Number); return fmtDate(new Date(y, m - 1, d), { weekday: 'short', day: 'numeric', month: 'short' }); };
const hours = (min: number) => t('ro.hours', { h: fmtNumber(Math.round((min || 0) / 6) / 10) });
const span = (s: any) => s.start_time + '–' + s.end_time;

const ShiftChip: React.FC<{ s: any; onClick?: () => void; who?: boolean }> = ({ s, onClick, who }) => {
  const theme = useTheme();
  return (
    <Box role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onClick={onClick}
      onKeyDown={e => { if (onClick && e.key === 'Enter') onClick(); }}
      sx={{ p: 0.75, mb: 0.5, borderRadius: 1.5, border: 1, borderColor: alpha(theme.palette.primary.main, 0.3),
            bgcolor: alpha(theme.palette.primary.main, s.overnight ? 0.12 : 0.06), cursor: onClick ? 'pointer' : 'default',
            '&:hover': onClick ? { borderColor: 'primary.main' } : undefined }}>
      <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', display: 'flex', alignItems: 'center', gap: 0.5 }}>
        {span(s)}{s.overnight && <NightsStayOutlined sx={{ fontSize: 14 }} aria-label={t('ro.overnight')} />}
      </Typography>
      {who && <Typography variant="caption" sx={{ display: 'block', fontWeight: 600 }} noWrap>{s.staff_name}</Typography>}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>{[s.area, s.role].filter(Boolean).join(' · ') || '—'}</Typography>
    </Box>
  );
};

// The roster: a week grid by staff member (a list by day on a phone), drafts until published, and My shifts.
const StaffRoster: React.FC = () => {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('md'));
  const [tab, setTab] = useState(0);
  const [start, setStart] = useState(todayYmd());
  const [data, setData] = useState<any | null>(null);
  const [mine, setMine] = useState<any | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<any>(null);
  const [removing, setRemoving] = useState<any>(null);
  const [dialogError, setDialogError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api.get('/api/roster/week', { params: { start } }).then(r => { setData(r.data); setCanEdit(!!r.data?.can_edit); setError(''); })
    .catch(e => { setData({ days: [], shifts: [], people: [] }); setError(errorOf(e, 'feature.err_load', BY_STATUS)); });
  const loadMine = () => api.get('/api/roster/mine', { params: { start: todayYmd(), weeks: 4 } }).then(r => setMine(r.data))
    .catch(e => { setMine({ weeks: [] }); setError(errorOf(e, 'feature.err_load', BY_STATUS)); });
  useEffect(() => { load(); }, [start]);
  useEffect(() => { if (tab === 1) loadMine(); }, [tab]);
  const edit = (s: any) => { if (!canEdit) return; setDialogError(''); setDraft({ ...s, person: { id: s.staff_id, name: s.staff_name } }); };
  const blank = (day: string, person: any = null) => { setDialogError(''); setDraft({ person, day, start_time: '08:00', end_time: '16:00', area: '', role: '', note: '' }); };
  const save = () => {
    setBusy(true);
    const b = { staff_id: String(draft.person?.id || ''), day: draft.day, start_time: draft.start_time, end_time: draft.end_time,
      area: draft.area || '', role: draft.role || '', note: draft.note || '' };
    (draft.id ? api.put('/api/roster/shifts/' + draft.id, b) : api.post('/api/roster/shifts', b))
      .then(() => { setDraft(null); load(); }).catch(e => setDialogError(errorOf(e, 'feature.err_save', SAVE_STATUS))).finally(() => setBusy(false));
  };
  const remove = () => api.delete('/api/roster/shifts/' + removing.id).then(() => { setRemoving(null); setDraft(null); load(); })
    .catch(e => { setRemoving(null); setDialogError(errorOf(e, 'feature.err_save', BY_STATUS)); });
  const publish = (on: boolean) => api.post('/api/roster/weeks/' + data.week_start + (on ? '/publish' : '/unpublish')).then(load)
    .catch(e => setError(errorOf(e, 'feature.err_save', BY_STATUS)));
  const days: string[] = data?.days || [];
  const shifts: any[] = data?.shifts || [];
  const people: any[] = data?.people || [];
  const overnight = draft && draft.start_time && draft.end_time && draft.end_time <= draft.start_time;
  return (
    <Page title="Roster" sub={t('ro.intro')}>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label={t('ro.tab_week')} /><Tab label={t('ro.tab_mine')} />
      </Tabs>

      {tab === 0 && <>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 2 }}>
          <IconButton aria-label={t('ro.prev_week')} onClick={() => setStart(shiftDay(data?.week_start || start, -7))}><ChevronLeft /></IconButton>
          <Typography sx={{ fontWeight: 700 }}>{days.length ? dayOf(days[0]) + ' – ' + dayOf(days[6]) : '…'}</Typography>
          <IconButton aria-label={t('ro.next_week')} onClick={() => setStart(shiftDay(data?.week_start || start, 7))}><ChevronRight /></IconButton>
          <Button size="small" onClick={() => setStart(todayYmd())}>{t('ro.this_week')}</Button>
          {data && <Chip size="small" color={data.published ? 'success' : 'default'} variant={data.published ? 'filled' : 'outlined'}
            label={data.published ? t('ro.published') : t('ro.draft')} />}
          <Box sx={{ flex: 1 }} />
          {canEdit && data && (data.published
            ? <Button variant="outlined" onClick={() => publish(false)}>{t('ro.unpublish')}</Button>
            : <Button variant="outlined" startIcon={<PublishOutlined />} onClick={() => publish(true)}>{t('ro.publish')}</Button>)}
          {canEdit && <Button variant="contained" startIcon={<AddOutlined />} onClick={() => blank(days[0] || todayYmd())}>{t('ro.add_shift')}</Button>}
        </Box>
        {data?.published && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>{t('ro.published_by', { name: data.published_by || '—', date: whenOf(data.published_at) })}</Typography>}
        {canEdit && data && !data.published && <Alert severity="info" sx={{ mb: 2 }}>{t('ro.draft_hint')}</Alert>}
        {data === null ? <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress aria-label={t('common.loading')} /></Box>
          : !shifts.length ? <Empty icon={<CalendarViewWeekOutlined />} title={!canEdit && !data.published ? t('ro.not_published') : t('ro.empty_title')} body={canEdit ? t('ro.empty') : undefined} />
          : phone ? <Box sx={{ display: 'grid', gap: 1.5 }}>
            {days.map(d => <Paper key={d} variant="outlined" sx={{ borderRadius: 3, p: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Typography sx={{ fontWeight: 700, flex: 1 }}>{dow(d)}</Typography>
                {canEdit && <IconButton size="small" aria-label={t('ro.add_shift')} onClick={() => blank(d)}><AddOutlined fontSize="small" /></IconButton>}
              </Box>
              {shifts.filter(s => s.day === d).map(s => <ShiftChip key={s.id} s={s} who onClick={canEdit ? () => edit(s) : undefined} />)}
              {!shifts.some(s => s.day === d) && <Typography variant="body2" color="text.secondary">—</Typography>}
            </Paper>)}
          </Box>
          : <Paper variant="outlined" sx={{ borderRadius: 3, overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 900, tableLayout: 'fixed' }}>
              <TableHead><TableRow>
                <TableCell sx={{ width: 180 }}>{t('ro.staff_member')}</TableCell>
                {days.map(d => <TableCell key={d} sx={{ fontWeight: 700, bgcolor: d === todayYmd() ? alpha(theme.palette.primary.main, 0.06) : undefined }}>{dow(d)}</TableCell>)}
              </TableRow></TableHead>
              <TableBody>{people.map(p => <TableRow key={p.staff_id}>
                <TableCell sx={{ verticalAlign: 'top' }}>
                  <Typography variant="body2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{p.staff_name}</Typography>
                  <Chip size="small" variant="outlined" icon={<AccessTimeOutlined />} label={hours(p.minutes)} sx={{ mt: 0.5 }} />
                </TableCell>
                {days.map(d => <TableCell key={d} sx={{ verticalAlign: 'top', cursor: canEdit ? 'copy' : 'default', bgcolor: d === todayYmd() ? alpha(theme.palette.primary.main, 0.03) : undefined }}
                  onClick={e => { if (canEdit && e.target === e.currentTarget) blank(d, { id: p.staff_id, name: p.staff_name }); }}>
                  {shifts.filter(s => s.staff_id === p.staff_id && s.day === d).map(s => <ShiftChip key={s.id} s={s} onClick={canEdit ? () => edit(s) : undefined} />)}
                </TableCell>)}
              </TableRow>)}</TableBody>
            </Table>
          </Paper>}
        {canEdit && shifts.length > 0 && !phone && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>{t('ro.grid_hint')}</Typography>}
      </>}

      {tab === 1 && (mine === null ? <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress aria-label={t('common.loading')} /></Box>
        : !mine.weeks.some((w: any) => w.items.length) ? <Empty icon={<CalendarViewWeekOutlined />} title={t('ro.mine_empty')} body={t('ro.mine_hint')} />
        : <Box sx={{ display: 'grid', gap: 1.5 }}>
          {mine.weeks.map((w: any) => <Paper key={w.week_start} variant="outlined" sx={{ borderRadius: 3, p: 1.5 }}>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 1 }}>
              <Typography sx={{ fontWeight: 700, flex: 1 }}>{t('ro.week_of', { date: dayOf(w.week_start) })}</Typography>
              {w.published ? <Chip size="small" icon={<AccessTimeOutlined />} label={hours(w.minutes)} /> : <Chip size="small" variant="outlined" label={t('ro.not_published_short')} />}
            </Box>
            {!w.items.length ? <Typography variant="body2" color="text.secondary">—</Typography>
              : <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
                {w.items.map((s: any) => <Box key={s.id}>
                  <Typography variant="caption" color="text.secondary">{dow(s.day)}</Typography>
                  <ShiftChip s={s} />
                </Box>)}
              </Box>}
          </Paper>)}
          <Typography variant="caption" color="text.secondary">{t('ro.mine_hint')}</Typography>
        </Box>)}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>{t('ro.not_built')}</Typography>

      <Dialog open={!!draft} onClose={() => setDraft(null)} fullWidth maxWidth="sm">
        <DialogTitle>{draft?.id ? t('ro.edit_shift') : t('ro.add_shift')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          <PersonPicker url="/api/roster/staff" value={draft?.person || null} onChange={p => setDraft({ ...draft, person: p })} label={t('ro.staff_member')} />
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' } }}>
            <TextField size="small" type="date" label={t('ro.day')} InputLabelProps={{ shrink: true }} value={draft?.day || ''} onChange={e => setDraft({ ...draft, day: e.target.value })} />
            <TextField size="small" type="time" label={t('ro.start')} InputLabelProps={{ shrink: true }} value={draft?.start_time || ''} onChange={e => setDraft({ ...draft, start_time: e.target.value })} />
            <TextField size="small" type="time" label={t('ro.end')} InputLabelProps={{ shrink: true }} value={draft?.end_time || ''} onChange={e => setDraft({ ...draft, end_time: e.target.value })}
              helperText={overnight ? (draft.end_time === draft.start_time ? t('ro.same_time') : t('ro.next_day')) : ' '} error={!!overnight && draft.end_time === draft.start_time} />
          </Box>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <TextField size="small" label={t('ro.area')} value={draft?.area || ''} inputProps={{ maxLength: 120 }} onChange={e => setDraft({ ...draft, area: e.target.value })} />
            <TextField size="small" label={t('ro.role')} helperText={t('ro.role_hint')} value={draft?.role || ''} inputProps={{ maxLength: 80 }} onChange={e => setDraft({ ...draft, role: e.target.value })} />
          </Box>
          <TextField size="small" label={t('s5.notes_optional')} value={draft?.note || ''} inputProps={{ maxLength: 500 }} onChange={e => setDraft({ ...draft, note: e.target.value })} />
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions>
          {draft?.id && <Button color="error" startIcon={<DeleteOutline />} onClick={() => setRemoving(draft)} sx={{ mr: 'auto' }}>{t('common.delete')}</Button>}
          <Button onClick={() => setDraft(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={busy || !draft?.person?.id || !draft?.day || !draft?.start_time || !draft?.end_time || draft?.start_time === draft?.end_time} onClick={save}>{t('common.save')}</Button>
        </DialogActions>
      </Dialog>
      <Confirm open={!!removing} title={t('ro.delete_title')} body={t('ro.delete_body', { name: removing?.staff_name || removing?.person?.name || '', day: removing?.day ? dayOf(removing.day) : '' })}
        yes={t('common.delete')} onYes={remove} onNo={() => setRemoving(null)} />
    </Page>
  );
};

export default StaffRoster;
