import PageTitle from '../design/PageTitle';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
         IconButton, MenuItem, Paper, Slider, TextField, Tooltip, Typography } from '@mui/material';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import ZoomInOutlined from '@mui/icons-material/ZoomInOutlined';
import ZoomOutOutlined from '@mui/icons-material/ZoomOutOutlined';
import RotateRightOutlined from '@mui/icons-material/RotateRightOutlined';
import InvertColorsOutlined from '@mui/icons-material/InvertColorsOutlined';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import CompareOutlined from '@mui/icons-material/CompareOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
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
        <PageTitle hint={"MyImaging"}>{title}</PageTitle>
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

const FILE = (id: number) => '/api/imaging/images/' + id + '/file';
// Images are fetched with the sign-in and kept in memory while the page is open.
const useBlob = (id: number | null) => {
  const [src, setSrc] = useState('');
  useEffect(() => { setSrc(''); if (!id) return; let url = '';
    api.get(FILE(id), { responseType: 'blob' }).then(r => { url = URL.createObjectURL(r.data); setSrc(url); }).catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); }; }, [id]);
  return src;
};
const download = (img: any) => api.get(FILE(img.id), { params: { download: true }, responseType: 'blob' }).then(r => {
  const url = URL.createObjectURL(r.data); const a = document.createElement('a'); a.href = url; a.download = img.filename || 'image'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000); });
const Thumb: React.FC<{ img: any; on?: boolean; onClick: () => void }> = ({ img, on, onClick }) => {
  const src = useBlob(img.viewable ? img.id : null);
  return <Box onClick={onClick} sx={{ width: 88, height: 88, flex: '0 0 auto', borderRadius: 2, cursor: 'pointer', overflow: 'hidden', bgcolor: '#111',
    outline: on ? '3px solid' : 'none', outlineColor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    {img.viewable ? (src ? <Box component="img" src={src} alt={img.label || ''} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null)
      : <Typography variant="caption" sx={{ color: '#ddd', fontWeight: 700 }}>DICOM</Typography>}</Box>;
};
const START = { zoom: 1, x: 0, y: 0, rotate: 0, bright: 100, contrast: 100, invert: false };
// One image drawn with the shared view settings; dragging pans every pane together.
const Pane: React.FC<{ img: any; v: any; setV: (f: (v: any) => any) => void }> = ({ img, v, setV }) => {
  const src = useBlob(img?.viewable ? img.id : null);
  const drag = useRef<any>(null);
  return <Box sx={{ position: 'relative', flex: 1, minWidth: 0, height: { xs: 320, md: 520 }, bgcolor: '#0b0b0b', borderRadius: 2, overflow: 'hidden', cursor: 'grab', touchAction: 'none' }}
    onWheel={e => { const d = e.deltaY < 0 ? 1.15 : 1 / 1.15; setV(o => ({ ...o, zoom: Math.min(10, Math.max(0.2, o.zoom * d)) })); }}
    onPointerDown={e => { (e.target as any).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
    onPointerMove={e => { if (!drag.current) return; const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y; drag.current = { x: e.clientX, y: e.clientY }; setV(o => ({ ...o, x: o.x + dx, y: o.y + dy })); }}
    onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}>
    {img && !img.viewable ? <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#eee', textAlign: 'center', p: 2 }}>
        <Box><Typography sx={{ fontWeight: 700 }}>{t('iw.dicom_title')}</Typography><Typography variant="body2" sx={{ opacity: 0.8 }}>{t('iw.dicom_body')}</Typography>
          <Button sx={{ mt: 1 }} variant="contained" startIcon={<DownloadOutlined />} onClick={() => download(img)}>{t('iw.download')}</Button></Box></Box>
      : src ? <Box component="img" src={src} alt={img?.label || ''} draggable={false} sx={{ position: 'absolute', left: '50%', top: '50%', maxWidth: '100%', maxHeight: '100%', userSelect: 'none',
          transform: 'translate(-50%, -50%) translate(' + v.x + 'px, ' + v.y + 'px) scale(' + v.zoom + ') rotate(' + v.rotate + 'deg)',
          filter: 'brightness(' + v.bright + '%) contrast(' + v.contrast + '%)' + (v.invert ? ' invert(1)' : '') }} />
      : <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><CircularProgress aria-label={t('common.loading')} /></Box>}
    {img?.label && <Chip size="small" label={img.label} sx={{ position: 'absolute', left: 8, top: 8, bgcolor: 'rgba(255,255,255,.85)' }} />}
  </Box>;
};
const Viewer: React.FC<{ study: any; onClose: () => void }> = ({ study, onClose }) => {
  const imgs: any[] = study?.images || [];
  const [a, setA] = useState<any>(imgs[0] || null);
  const [b, setB] = useState<any>(null);
  const [compare, setCompare] = useState(false);
  const [v, setV] = useState<any>(START);
  const tool = (title: string, icon: any, on: () => void) => <Tooltip title={title}><IconButton aria-label={title} onClick={on}>{icon}</IconButton></Tooltip>;
  return <Dialog open onClose={onClose} fullScreen>
    <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>{[study.modality, study.body_part].filter(Boolean).join(' · ') || t('iw.study')}
        <Typography variant="body2" color="text.secondary">{study.person_name ? study.person_name + ' · ' : ''}{dayOf(study.study_date)}</Typography></Box>
      <Button onClick={onClose}>{t('common.close')}</Button>
    </DialogTitle>
    <DialogContent dividers sx={{ display: 'grid', gap: 1.5, alignContent: 'start' }}>
      <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
        {tool(t('iw.zoom_in'), <ZoomInOutlined />, () => setV((o: any) => ({ ...o, zoom: Math.min(10, o.zoom * 1.25) })))}
        {tool(t('iw.zoom_out'), <ZoomOutOutlined />, () => setV((o: any) => ({ ...o, zoom: Math.max(0.2, o.zoom / 1.25) })))}
        {tool(t('iw.rotate'), <RotateRightOutlined />, () => setV((o: any) => ({ ...o, rotate: (o.rotate + 90) % 360 })))}
        {tool(t('iw.invert'), <InvertColorsOutlined color={v.invert ? 'primary' : undefined} />, () => setV((o: any) => ({ ...o, invert: !o.invert })))}
        {tool(t('iw.reset'), <RestartAltOutlined />, () => setV(START))}
        {imgs.length > 1 && <Button size="small" variant={compare ? 'contained' : 'outlined'} startIcon={<CompareOutlined />}
          onClick={() => { setCompare(!compare); if (!b) setB(imgs.find(x => x.id !== a?.id) || null); }}>{t('iw.compare')}</Button>}
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flex: 1, minWidth: 260, ml: { md: 2 } }}>
          <Typography variant="caption">{t('iw.brightness')}</Typography><Slider size="small" min={20} max={250} value={v.bright} onChange={(_e, n) => setV((o: any) => ({ ...o, bright: n as number }))} aria-label={t('iw.brightness')} />
          <Typography variant="caption">{t('iw.contrast')}</Typography><Slider size="small" min={20} max={300} value={v.contrast} onChange={(_e, n) => setV((o: any) => ({ ...o, contrast: n as number }))} aria-label={t('iw.contrast')} />
        </Box>
        {a && <Button size="small" startIcon={<DownloadOutlined />} onClick={() => download(a)}>{t('iw.download')}</Button>}
      </Box>
      {!imgs.length ? <Empty icon={<ImageOutlined />} title={t('iw.no_images')} />
        : <Box sx={{ display: 'flex', gap: 1, flexDirection: { xs: 'column', md: 'row' } }}>
          <Pane img={a} v={v} setV={setV} />{compare && <Pane img={b} v={v} setV={setV} />}</Box>}
      {imgs.length > 0 && <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto', pb: 0.5 }}>
        {imgs.map(x => <Thumb key={x.id} img={x} on={x.id === a?.id || (compare && x.id === b?.id)} onClick={() => (compare && x.id !== a?.id ? setB(x) : setA(x))} />)}</Box>}
      {compare && <Typography variant="caption" color="text.secondary">{t('iw.compare_hint')}</Typography>}
      {study.report && <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}><Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{t('iw.report')}</Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap' }}>{study.report}</Typography></Paper>}
    </DialogContent>
  </Dialog>;
};
const StudyCard: React.FC<{ s: any; staff?: boolean; onOpen: () => void; children?: any }> = ({ s, staff, onOpen, children }) => {
  const first = (s.images || []).find((x: any) => x.viewable);
  const src = useBlob(first ? first.id : null);
  return <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
    <Box onClick={onOpen} sx={{ height: 150, borderRadius: 2, bgcolor: '#111', overflow: 'hidden', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
      {src ? <Box component="img" src={src} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <ImageOutlined sx={{ color: '#777' }} />}</Box>
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 1, flexWrap: 'wrap' }}>
      <Typography sx={{ fontWeight: 700, flex: 1, minWidth: 0 }} noWrap>{[s.modality, s.body_part].filter(Boolean).join(' · ') || t('iw.study')}</Typography>
      <Chip size="small" variant="outlined" label={t('iw.n_images', { n: (s.images || []).length })} /></Box>
    <Typography variant="caption" color="text.secondary">{staff ? s.person_name + ' · ' : ''}{dayOf(s.study_date)}</Typography>
    {children}
  </Paper>;
};
const KINDS = ['X-ray', 'CT', 'MRI', 'Ultrasound', 'Photo', 'Other'];

const MyImaging: React.FC = () => {
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState<any>(null);
  useEffect(() => { api.get('/api/imaging/mine').then(r => setRows(listOf(r.data)))
    .catch(e => { setRows([]); setError(errorOf(e, 'feature.err_load', BY_STATUS)); }); }, []);
  return (
    <Page title="My scans" sub={t('iw.mine_intro')}>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {rows === null ? <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress aria-label={t('common.loading')} /></Box>
        : !rows.length ? <Empty icon={<ImageOutlined />} title={t('iw.mine_empty_title')} body={t('iw.mine_empty')} />
        : <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }}>
          {rows.map(s => <StudyCard key={s.id} s={s} onOpen={() => setViewing(s)} />)}</Box>}
      {viewing && <Viewer study={viewing} onClose={() => setViewing(null)} />}
    </Page>
  );
};

export default MyImaging;
