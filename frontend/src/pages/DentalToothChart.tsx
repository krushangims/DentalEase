import PageTitle from '../design/PageTitle';
import React, { useEffect, useState } from 'react';
import { Alert, Autocomplete, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
         FormControlLabel, IconButton, MenuItem, Paper, Switch, Tab, Tabs, TextField, ToggleButton, ToggleButtonGroup,
         Typography } from '@mui/material';
import MedicalServicesOutlined from '@mui/icons-material/MedicalServicesOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import api from '../api';
import { fmtDate, t } from '../i18n';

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
        <PageTitle hint={"DentalToothChart"}>{title}</PageTitle>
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

// The chart as the dentist faces the person: the person's right is on the left.
const UP = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const DOWN = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const UP_KID = [55, 54, 53, 52, 51, 61, 62, 63, 64, 65];
const DOWN_KID = [85, 84, 83, 82, 81, 71, 72, 73, 74, 75];
// Universal numbering: 1-32 for permanent teeth, A-T for primary teeth. The server keeps FDI.
const UNI: Record<string, string> = {};
UP.forEach((n, i) => { UNI[String(n)] = String(i + 1); });
[...DOWN].reverse().forEach((n, i) => { UNI[String(n)] = String(17 + i); });
UP_KID.forEach((n, i) => { UNI[String(n)] = 'ABCDEFGHIJ'[i]; });
[...DOWN_KID].reverse().forEach((n, i) => { UNI[String(n)] = 'KLMNOPQRST'[i]; });
const SURF = ['M', 'O', 'D', 'B', 'L'];
const CELL = 40, PADX = 12, TOOTH_H = 40, ROW_H = 64, TOP = 24;
const widthOf = (n: number) => { const k = n % 10; if (k <= 2) return 26; if (k === 3) return 28; if (n > 50 || k >= 6) return 34; return 30; };
const condName = (c: any) => (c?.name || (c?.code ? t('tc.cond_' + c.code) : '—'));
const Swatch: React.FC<{ color: string; dashed?: boolean }> = ({ color, dashed }) => (
  <Box sx={{ width: 14, height: 14, borderRadius: 0.75, bgcolor: dashed ? '#fff' : color, flexShrink: 0,
    border: dashed ? '1.5px dashed ' + color : '1px solid rgba(0,0,0,.18)' }} />
);

// One person's chart: the teeth coloured by their latest entry, and the history of the tooth picked.
const ToothChart: React.FC<{ chart: any; conditions: any[]; onChange: (c: any) => void }> = ({ chart, conditions, onChange }) => {
  const entries: any[] = chart.entries || [];
  const [sys, setSys] = useState<string>('fdi');
  const [kids, setKids] = useState<boolean>(() => entries.some(e => Number(e.tooth) > 50));
  const [sel, setSel] = useState<string | null>(null);
  const [rec, setRec] = useState<any>(null);
  const [voiding, setVoiding] = useState<any>(null);
  const [dialogError, setDialogError] = useState('');
  const byId: Record<string, any> = {};
  entries.forEach(e => { byId[String(e.id)] = e; });
  const latestOf = (n: number | string) => { const id = chart.latest?.[String(n)]; return id ? byId[String(id)] : null; };
  const label = (n: number | string) => (sys === 'fdi' ? String(n) : UNI[String(n)] || String(n));
  const rows = [{ teeth: UP, upper: true }, ...(kids ? [{ teeth: UP_KID, upper: true }, { teeth: DOWN_KID, upper: false }] : []),
    { teeth: DOWN, upper: false }];
  const W = PADX * 2 + CELL * 16, H = TOP + rows.length * ROW_H + 6;
  const split = TOP + rows.filter(r => r.upper).length * ROW_H;
  const fail = (e: any) => setDialogError(errorOf(e, 'feature.err_save', BY_STATUS));
  const save = () => api.post('/api/toothchart/for/' + encodeURIComponent(chart.person.id) + '/entries', {
    tooth: rec.tooth, condition_id: Number(rec.condition_id), note: rec.note, done_on: rec.done_on,
    surfaces: SURF.filter(s => (rec.surfaces || []).includes(s)).join('') }).then(r => { onChange(r.data); setRec(null); }).catch(fail);
  const saveVoid = () => api.post('/api/toothchart/entries/' + voiding.id + '/void', { reason: voiding.reason })
    .then(r => { onChange(r.data); setVoiding(null); }).catch(fail);

  const tooth = (n: number, x: number, y: number, upper: boolean) => {
    const e = latestOf(n);
    const w = widthOf(n);
    const missing = e?.code === 'missing';
    const on = sel === String(n);
    const tx = x + (CELL - w) / 2, ty = upper ? y + 18 : y + 4;
    const pick = () => setSel(on ? null : String(n));
    return (
      <g key={n} role="button" tabIndex={0} style={{ cursor: 'pointer' }}
        aria-label={t('tc.tooth_x', { n: label(n) }) + (e ? ' — ' + condName(e) : '')}
        onClick={pick} onKeyDown={ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(); } }}>
        <rect x={tx} y={ty} width={w} height={TOOTH_H} rx={n % 10 <= 3 ? 12 : 7}
          fill={e && !missing ? e.color : '#ffffff'} fillOpacity={e && !missing ? 0.85 : 1}
          stroke={on ? '#1565c0' : missing ? e.color : '#90a4ae'} strokeWidth={on ? 3 : 1.5} strokeDasharray={missing ? '4 3' : undefined} />
        {missing && <path d={'M' + (tx + 6) + ',' + (ty + 8) + 'L' + (tx + w - 6) + ',' + (ty + TOOTH_H - 8) + 'M' + (tx + 6) + ',' + (ty + TOOTH_H - 8) + 'L' + (tx + w - 6) + ',' + (ty + 8)}
          stroke={e.color} strokeWidth={1.5} />}
        {e?.surfaces && !missing && <text x={x + CELL / 2} y={ty + TOOTH_H / 2 + 4} textAnchor="middle" fontSize="10" fontWeight={700}
          fill="#263238" stroke="#ffffff" strokeWidth={3} paintOrder="stroke">{e.surfaces}</text>}
        <text x={x + CELL / 2} y={upper ? y + 12 : y + 58} textAnchor="middle" fontSize="11"
          fill={on ? '#1565c0' : '#546e7a'} fontWeight={on ? 700 : 500}>{label(n)}</text>
      </g>
    );
  };
  const hist = sel ? entries.filter(e => String(e.tooth) === sel) : [];
  const live = conditions.filter(c => c.active);

  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}>
        <ToggleButtonGroup size="small" exclusive value={sys} onChange={(_e, v) => { if (v) setSys(v); }} aria-label={t('tc.numbering')}>
          <ToggleButton value="fdi">{t('tc.fdi')}</ToggleButton>
          <ToggleButton value="universal">{t('tc.universal')}</ToggleButton>
        </ToggleButtonGroup>
        <FormControlLabel control={<Switch checked={kids} onChange={e => setKids(e.target.checked)} />} label={t('tc.primary_teeth')} />
      </Box>
      <Paper variant="outlined" sx={{ p: { xs: 1, md: 2 }, borderRadius: 3 }}>
        <Box sx={{ overflowX: 'auto' }}>
          <svg viewBox={'0 0 ' + W + ' ' + H} width="100%" style={{ minWidth: 520, display: 'block' }} aria-label={t('tc.chart_of', { name: chart.person?.name || '' })}>
            <text x={PADX} y={14} fontSize="11" fill="#78909c">{t('tc.patient_right')}</text>
            <text x={W - PADX} y={14} fontSize="11" fill="#78909c" textAnchor="end">{t('tc.patient_left')}</text>
            <line x1={W / 2} x2={W / 2} y1={TOP} y2={H - 6} stroke="#cfd8dc" strokeDasharray="3 3" />
            <line x1={PADX} x2={W - PADX} y1={split} y2={split} stroke="#cfd8dc" />
            {rows.map((r, ri) => {
              const y = TOP + ri * ROW_H;
              const x0 = PADX + (r.teeth.length === 16 ? 0 : CELL * 3);
              return <g key={ri}>{r.teeth.map((n, i) => tooth(n, x0 + i * CELL, y, r.upper))}</g>;
            })}
          </svg>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 1.5, px: 1 }}>
          {live.map(c => <Box key={c.id} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Swatch color={c.color} dashed={c.code === 'missing'} /><Typography variant="caption">{condName(c)}</Typography></Box>)}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}><Swatch color="#ffffff" />
            <Typography variant="caption">{t('tc.legend_none')}</Typography></Box>
        </Box>
      </Paper>

      {sel ? <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, mt: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 1 }}>
          <Typography sx={{ fontWeight: 700, flex: 1 }}>{t('tc.tooth_x', { n: label(sel) })}</Typography>
          {chart.can_record && <Button size="small" variant="contained" startIcon={<AddOutlined />} disabled={!live.length}
            onClick={() => { setDialogError(''); setRec({ tooth: sel, condition_id: '', surfaces: [], note: '', done_on: todayYmd() }); }}>{t('tc.record')}</Button>}
        </Box>
        <Typography variant="caption" color="text.secondary">{t('s5.history')}</Typography>
        {!hist.length ? <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>{t('tc.no_entries')}</Typography>
          : hist.map(e => <Box key={e.id} sx={{ display: 'flex', gap: 1.25, py: 1, borderTop: 1, borderColor: 'divider', alignItems: 'flex-start', opacity: e.voided ? 0.65 : 1 }}>
            <Box sx={{ mt: 0.4 }}><Swatch color={e.color} dashed={e.code === 'missing'} /></Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, textDecoration: e.voided ? 'line-through' : 'none' }}>
                {condName(e)}{e.surfaces ? ' · ' + e.surfaces : ''} · {dayOf(e.done_on)}</Typography>
              {e.note && <Typography variant="body2" color="text.secondary" sx={{ wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>{e.note}</Typography>}
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{t('tc.recorded_by', { name: e.recorded_by_name || '—', when: whenOf(e.created_at) })}</Typography>
              {e.voided && <Typography variant="caption" color="error" sx={{ display: 'block' }}>{t('tc.voided_x', { reason: e.void_reason, name: e.voided_by_name || '—' })}</Typography>}
            </Box>
            {chart.can_record && !e.voided && <IconButton size="small" aria-label={t('tc.void')} title={t('tc.void')}
              onClick={() => { setDialogError(''); setVoiding({ id: e.id, reason: '' }); }}><BlockOutlined fontSize="small" /></IconButton>}
          </Box>)}
      </Paper> : <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>{t('tc.click_tooth')}</Typography>}

      <Dialog open={!!rec} onClose={() => setRec(null)} fullWidth maxWidth="xs">
        <DialogTitle>{rec ? t('tc.tooth_x', { n: label(rec.tooth) }) : ''}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          <TextField select required size="small" label={t('tc.condition')} value={rec?.condition_id ?? ''} onChange={e => setRec({ ...rec, condition_id: e.target.value })}>
            {live.map(c => <MenuItem key={c.id} value={c.id}><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Swatch color={c.color} dashed={c.code === 'missing'} />{condName(c)}</Box></MenuItem>)}
          </TextField>
          <Box>
            <Typography variant="body2" sx={{ mb: 0.5 }}>{t('tc.surfaces')}</Typography>
            <ToggleButtonGroup size="small" value={rec?.surfaces || []} onChange={(_e, v) => setRec({ ...rec, surfaces: v || [] })} aria-label={t('tc.surfaces')}>
              {SURF.map(s => <ToggleButton key={s} value={s} aria-label={t('tc.surface_' + s.toLowerCase())} title={t('tc.surface_' + s.toLowerCase())} sx={{ minWidth: 40 }}>{s}</ToggleButton>)}
            </ToggleButtonGroup>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{t('tc.surfaces_hint')}</Typography>
          </Box>
          <TextField required size="small" type="date" label={t('tc.day')} InputLabelProps={{ shrink: true }} inputProps={{ max: todayYmd() }}
            value={rec?.done_on || ''} onChange={e => setRec({ ...rec, done_on: e.target.value })} />
          <TextField size="small" multiline minRows={2} label={t('s5.notes_optional')} value={rec?.note || ''} inputProps={{ maxLength: 1000 }}
            onChange={e => setRec({ ...rec, note: e.target.value })} />
          <Typography variant="caption" color="text.secondary">{t('tc.never_edited')}</Typography>
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setRec(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={!rec?.condition_id || !rec?.done_on} onClick={save}>{t('common.save')}</Button></DialogActions>
      </Dialog>
      <Dialog open={!!voiding} onClose={() => setVoiding(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('tc.void')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          <Typography variant="body2" color="text.secondary">{t('tc.void_body')}</Typography>
          <TextField required autoFocus size="small" label={t('tc.void_reason')} value={voiding?.reason || ''} inputProps={{ maxLength: 500 }}
            onChange={e => setVoiding({ ...voiding, reason: e.target.value })} />
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setVoiding(null)}>{t('common.cancel')}</Button>
          <Button color="error" variant="contained" disabled={!String(voiding?.reason || '').trim()} onClick={saveVoid}>{t('tc.void')}</Button></DialogActions>
      </Dialog>
    </Box>
  );
};

// Staff: pick a person and chart their teeth; keep the clinic's list of conditions.
const DentalToothChart: React.FC = () => {
  const [tab, setTab] = useState(0);
  const [person, setPerson] = useState<any>(null);
  const [chart, setChart] = useState<any>(null);
  const [conds, setConds] = useState<any[] | null>(null);
  const [draft, setDraft] = useState<any>(null);
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const loadConds = () => api.get('/api/toothchart/conditions', { params: { all: true } }).then(r => setConds(listOf(r.data)))
    .catch(e => { setConds([]); setError(errorOf(e, 'feature.err_load', BY_STATUS)); });
  useEffect(() => { loadConds(); }, []);
  useEffect(() => {
    setChart(null);
    if (!person) return;
    api.get('/api/toothchart/for/' + encodeURIComponent(String(person.id))).then(r => { setChart(r.data); setError(''); })
      .catch(e => setError(errorOf(e, 'feature.err_load', BY_STATUS)));
  }, [person]);
  const save = () => {
    const body = { name: String(draft.name || '').trim(), color: draft.color, active: draft.active !== false };
    (draft.id ? api.put('/api/toothchart/conditions/' + draft.id, body) : api.post('/api/toothchart/conditions', body))
      .then(() => { setDraft(null); loadConds(); }).catch(e => setDialogError(errorOf(e, 'feature.err_save', BY_STATUS)));
  };
  const nameOk = !!draft && (!!String(draft.name || '').trim() || !!draft.code);
  return (
    <Page title="Tooth chart" sub={t('tc.staff_intro')}>
      <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mb: 2 }}><Tab label={t('tc.chart_tab')} /><Tab label={t('tc.conditions_tab')} /></Tabs>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {tab === 0 && <>
        <Box sx={{ mb: 2 }}><PersonPicker url="/api/toothchart/people" value={person} onChange={setPerson} label={t('s5.person')} /></Box>
        {!person ? <Empty icon={<MedicalServicesOutlined />} title={t('s5.pick_person')} />
          : !chart || conds === null ? (error ? null : <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress aria-label={t('common.loading')} /></Box>)
          : <ToothChart key={chart.person.id} chart={chart} conditions={conds} onChange={setChart} />}
      </>}
      {tab === 1 && <>
        <Alert severity="info" sx={{ mb: 2 }}>{t('tc.conditions_note')}</Alert>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5 }}>
          <Button variant="contained" startIcon={<AddOutlined />} onClick={() => { setDialogError(''); setDraft({ name: '', code: '', color: '#607d8b', active: true }); }}>{t('tc.add_condition')}</Button>
        </Box>
        {conds === null ? <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress aria-label={t('common.loading')} /></Box>
          : conds.map(c => <Paper key={c.id} variant="outlined" sx={{ p: 1.5, mb: 1, borderRadius: 2, display: 'flex', alignItems: 'center', gap: 1.5, opacity: c.active ? 1 : 0.55 }}>
            <Swatch color={c.color} dashed={c.code === 'missing'} />
            <Typography sx={{ flex: 1, fontWeight: 600, minWidth: 0 }}>{condName(c)}</Typography>
            {!c.active && <Typography variant="caption" color="text.secondary">{t('tc.hidden')}</Typography>}
            <IconButton size="small" aria-label={t('common.edit')} onClick={() => { setDialogError(''); setDraft({ ...c }); }}><EditOutlined fontSize="small" /></IconButton>
          </Paper>)}
      </>}
      <Dialog open={!!draft} onClose={() => setDraft(null)} fullWidth maxWidth="xs">
        <DialogTitle>{draft?.id ? t('common.edit') : t('tc.add_condition')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          <TextField autoFocus required={!draft?.code} size="small" label={t('tc.condition')} value={draft?.name || ''} inputProps={{ maxLength: 80 }}
            placeholder={draft?.code ? t('tc.cond_' + draft.code) : ''} helperText={draft?.code ? t('tc.name_default_hint') : ''}
            InputLabelProps={draft?.code ? { shrink: true } : undefined} onChange={e => setDraft({ ...draft, name: e.target.value })} />
          <TextField size="small" type="color" label={t('tc.colour')} value={draft?.color || '#607d8b'} InputLabelProps={{ shrink: true }}
            onChange={e => setDraft({ ...draft, color: e.target.value })} sx={{ maxWidth: 160 }} />
          <FormControlLabel control={<Switch checked={draft?.active !== false} onChange={e => setDraft({ ...draft, active: e.target.checked })} />} label={t('tc.shown')} />
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setDraft(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={!nameOk} onClick={save}>{t('common.save')}</Button></DialogActions>
      </Dialog>
    </Page>
  );
};

export default DentalToothChart;
