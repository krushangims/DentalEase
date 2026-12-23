import PageTitle from '../design/PageTitle';
import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, Paper, Alert, Button, Chip, TextField, MenuItem, Dialog, Avatar, IconButton, Tooltip } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import VideocamRounded from '@mui/icons-material/VideocamRounded';
import VideocamOffRounded from '@mui/icons-material/VideocamOffRounded';
import MicRounded from '@mui/icons-material/MicRounded';
import MicOffRounded from '@mui/icons-material/MicOffRounded';
import CallEndRounded from '@mui/icons-material/CallEndRounded';
import LockRounded from '@mui/icons-material/LockRounded';
import TodayRounded from '@mui/icons-material/TodayRounded';
import EventRounded from '@mui/icons-material/EventRounded';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import PersonRounded from '@mui/icons-material/PersonRounded';
import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import VideoCallOutlined from '@mui/icons-material/VideoCallOutlined';
import api from '../api';
import { loadSession, canWrite } from '../auth/session';
import { fmtDate, t, tx } from '../i18n';
import { startCall, CallHandle } from '../lib/videocall';

// Video visits for the staff: book one, and the visit's clinician joins it
// here. A real two-person call (telehealth_layer). Drawn like a video-call app:
// the next visit's room first, then today, the coming days and the earlier ones.
const errorOf = (e: any, fallback: string) => {
  const st = e?.response?.status;
  return !st || (st === 404 && !e?.response?.data?.detail) ? t('video.server_down')
    : (e?.response?.data?.detail ? tx(String(e.response.data.detail)) : fallback);
};
const STATE: Record<string, string> = { connecting: 'video.connecting', connected: 'video.connected', reconnecting: 'video.reconnecting', ended: 'video.call_ended' };
const STATUS: Record<string, string> = { scheduled: 'video.status.scheduled', in_progress: 'video.status.in_progress', ended: 'video.status.ended', cancelled: 'video.status.cancelled' };
const QUALITY: Record<string, string> = { great: 'video.quality.great', ok: 'video.quality.ok', poor: 'video.quality.poor' };
const BARS: Record<string, number> = { great: 3, ok: 2, poor: 1 };
const TONE: Record<string, 'primary' | 'success' | 'default' | 'error'> = { scheduled: 'primary', in_progress: 'success', ended: 'default', cancelled: 'error' };
const initialsOf = (s: string) => String(s || '').split(' ').filter(Boolean).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase();
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + two(Math.floor((s % 3600) / 60)) + ':' + two(s % 60);
};

// A visit's room before any video: the person's initials on a soft tile, the visit number, and that it is private.
const RoomTile: React.FC<{ name: string; number?: string; live?: boolean; size?: number }> = ({ name, number, live, size = 80 }) => (
  <Box sx={{ position: 'relative', aspectRatio: '16 / 10', width: '100%', borderRadius: '18px', overflow: 'hidden', display: 'grid', placeItems: 'center',
    border: 1, borderColor: (th: any) => alpha(th.palette.primary.main, 0.18),
    background: (th: any) => 'radial-gradient(120% 90% at 15% 5%, ' + alpha(th.palette.primary.main, 0.2) + ', transparent 60%), linear-gradient(135deg, '
      + alpha(th.palette.primary.main, 0.1) + ', ' + alpha(th.palette.secondary.main, 0.1) + ')' }}>
    <Avatar sx={{ width: size, height: size, fontSize: size / 2.6, fontWeight: 700, bgcolor: 'background.paper', color: 'primary.main',
      boxShadow: (th: any) => '0 0 0 8px ' + alpha(th.palette.primary.main, 0.1) + ', 0 14px 34px ' + alpha(th.palette.primary.main, 0.25) }}>{initialsOf(name)}</Avatar>
    {number && <Chip size="small" icon={<VideocamRounded />} label={number} sx={{ position: 'absolute', top: 12, left: 12, bgcolor: 'background.paper', fontWeight: 600, fontFamily: 'monospace' }} />}
    {live && <Chip size="small" color="error" label={t('video.live_now')} sx={{ position: 'absolute', top: 12, right: 12, fontWeight: 700 }} />}
    <Box sx={{ position: 'absolute', bottom: 10, left: 12, display: 'flex', gap: 0.75, alignItems: 'center', color: 'text.secondary' }}>
      <LockRounded sx={{ fontSize: 14 }} /><Typography variant="caption" sx={{ fontWeight: 600 }}>{t('video.private')}</Typography>
    </Box>
  </Box>
);

type CallProps = { visit: any; onClose: () => void; onEnd?: () => void };

// The call itself, drawn like a video-call app: a lobby to check the camera and microphone,
// then the room. Camera and microphone are asked for only when the room opens; the call
// (startCall) starts on "Join now".
const CallDialog: React.FC<CallProps> = ({ visit, onClose, onEnd }) => {
  const remoteRef = useRef<HTMLVideoElement>(null);
  const handle = useRef<CallHandle | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [phase, setPhase] = useState<string>('lobby');
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<string>('starting');
  const [relay, setRelay] = useState(true);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [quality, setQuality] = useState('');
  const [error, setError] = useState('');
  const [since, setSince] = useState(0);
  const [tick, setTick] = useState(0);
  const other = visit.my_role === 'clinician' ? visit.patient_name : visit.clinician_name;
  const me = visit.my_role === 'clinician' ? visit.clinician_name : visit.patient_name;
  const attachLocal = (el: HTMLVideoElement | null) => { if (el && stream.current && el.srcObject !== stream.current) el.srcObject = stream.current; };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (cancelled) { s.getTracks().forEach(tr => tr.stop()); return; }
        stream.current = s;
        setReady(true);
      } catch (e: any) {
        if (e?.name === 'NotAllowedError' || e?.name === 'NotFoundError') setError(t('video.no_camera'));
        else setError(t('video.could_not_start'));
      }
    })();
    const q = window.setInterval(async () => { if (handle.current) setQuality(await handle.current.quality()); }, 4000);
    return () => { cancelled = true; window.clearInterval(q); handle.current?.hangUp(); stream.current?.getTracks().forEach(tr => tr.stop()); };
  }, [visit.id]);

  useEffect(() => {
    if (phase !== 'call' || !stream.current) return;
    let cancelled = false;
    (async () => {
      try {
        const started = await startCall({
          visitId: visit.id, localStream: stream.current!,
          onRemoteStream: (r) => { if (remoteRef.current) remoteRef.current.srcObject = r; },
          onState: (st, rel) => { setState(st); if (rel !== undefined) setRelay(rel); if (st === 'connected') setSince(x => x || Date.now()); },
        });
        if (cancelled) { started.hangUp(); return; }   // left while it was starting
        handle.current = started;
      } catch (e: any) {
        setError(e?.response?.data?.detail ? tx(String(e.response.data.detail)) : t('video.could_not_start'));
      }
    })();
    return () => { cancelled = true; };
  }, [phase]);

  useEffect(() => {
    if (!since) return;
    setTick(Date.now());
    const i = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(i);
  }, [since]);

  const leave = () => { handle.current?.hangUp(); stream.current?.getTracks().forEach(tr => tr.stop()); onClose(); };
  const setMicOn = (on: boolean) => { setMic(on); if (handle.current) handle.current.toggleMic(on); else stream.current?.getAudioTracks().forEach(tr => { tr.enabled = on; }); };
  const setCamOn = (on: boolean) => { setCam(on); if (handle.current) handle.current.toggleCam(on); else stream.current?.getVideoTracks().forEach(tr => { tr.enabled = on; }); };
  const live = state === 'connected';
  const bars = BARS[quality] || 0;
  const stateWord = STATE[state] ? t(STATE[state]) : '';
  const round = (on: boolean) => ({ width: 52, height: 52, bgcolor: on ? 'action.hover' : 'error.main', color: on ? 'text.primary' : 'error.contrastText',
    '&:hover': { bgcolor: on ? 'action.selected' : 'error.dark' } });
  const micWord = mic ? t('video.mute') : t('video.unmute');
  const camWord = cam ? t('video.camera_off') : t('video.camera_on');
  const micBtn = () => <Tooltip title={micWord}><IconButton aria-label={micWord} onClick={() => setMicOn(!mic)} sx={round(mic)}>{mic ? <MicRounded /> : <MicOffRounded />}</IconButton></Tooltip>;
  const camBtn = () => <Tooltip title={camWord}><IconButton aria-label={camWord} onClick={() => setCamOn(!cam)} sx={round(cam)}>{cam ? <VideocamRounded /> : <VideocamOffRounded />}</IconButton></Tooltip>;
  const facts: [string, any][] = [[t('video.Dental Patient'), visit.patient_name], [t('video.clinician'), visit.clinician_name],
    [t('video.scheduled_for'), fmtDate(visit.scheduled_at, { dateStyle: 'medium', timeStyle: 'short' })], [t('video.number'), visit.number]];

  return (
    <Dialog open fullScreen onClose={leave} PaperProps={{ sx: { bgcolor: 'background.default',
      backgroundImage: (th: any) => 'radial-gradient(70% 55% at 8% 0%, ' + alpha(th.palette.primary.main, 0.09) + ', transparent 60%)' } }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 1.5, md: 3 }, py: 1.5, borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper', flexWrap: 'wrap' }}>
          <Avatar sx={{ bgcolor: (th: any) => alpha(th.palette.primary.main, 0.12), color: 'primary.main', fontWeight: 700 }}>{initialsOf(other)}</Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: 700 }}>{other}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{visit.number}</Typography>
          </Box>
          {phase === 'call' && live && quality && (
            <Tooltip title={t('video.connection_quality', { quality: t(QUALITY[quality]) })}>
              <Box aria-label={t('video.connection_quality', { quality: t(QUALITY[quality]) })} sx={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: 18 }}>
                {[1, 2, 3].map(i => <Box key={i} sx={{ width: 4, height: 6 + i * 4, borderRadius: 1,
                  bgcolor: i <= bars ? (bars === 1 ? 'error.main' : bars === 2 ? 'warning.main' : 'success.main') : 'divider' }} />)}
              </Box>
            </Tooltip>
          )}
          {phase === 'call' && stateWord && (
            <Chip size="small" variant="outlined" label={stateWord + (live && since ? ' · ' + clock(tick - since) : '')}
              icon={<Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: live ? 'success.main' : 'warning.main', ml: '8px !important' }} />}
              sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }} />
          )}
          <Chip size="small" icon={<LockRounded />} label={t('video.private')} sx={{ display: { xs: 'none', sm: 'inline-flex' }, fontWeight: 600 }} />
        </Box>

        <Box sx={{ flex: 1, display: 'grid', gap: { xs: 2, md: 3 }, p: { xs: 1.5, md: 3 }, alignItems: 'start',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 300px' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {state === 'failed-no-route' && <Alert severity="warning">{relay ? t('video.no_route') : t('video.no_route_no_relay')}</Alert>}
            {state === 'failed' && <Alert severity="warning">{t('video.dropped')}</Alert>}
            {phase === 'lobby' ? (
              <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: '24px', display: 'grid', gap: { xs: 2, md: 3 }, alignItems: 'center',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.4fr) minmax(0, 1fr)' } }}>
                <Box sx={{ position: 'relative', aspectRatio: '16 / 10', borderRadius: '18px', overflow: 'hidden', bgcolor: '#0f172a' }}>
                  <video ref={attachLocal} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)', display: cam && ready ? 'block' : 'none' }} />
                  {(!cam || !ready) && (
                    <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
                      <Avatar sx={{ width: 88, height: 88, fontSize: 32, fontWeight: 700, bgcolor: 'primary.main' }}>{initialsOf(me)}</Avatar>
                    </Box>
                  )}
                  <Chip size="small" label={t('video.you')} sx={{ position: 'absolute', top: 12, left: 12, bgcolor: 'rgba(255,255,255,0.92)', fontWeight: 700 }} />
                  <Box sx={{ position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 1.25, p: 0.75,
                    borderRadius: 999, bgcolor: 'rgba(255,255,255,0.94)', boxShadow: '0 8px 24px rgba(15,23,42,0.25)' }}>{micBtn()}{camBtn()}</Box>
                </Box>
                <Box sx={{ display: 'grid', gap: 1.75, textAlign: { xs: 'center', lg: 'left' } }}>
                  <Typography variant="h5" sx={{ fontWeight: 800 }}>{t('video.lobby_title')}</Typography>
                  <Typography color="text.secondary">{t('video.lobby_hint')}</Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, justifyContent: { xs: 'center', lg: 'flex-start' } }}>
                    <Avatar sx={{ bgcolor: (th: any) => alpha(th.palette.primary.main, 0.12), color: 'primary.main', fontWeight: 700 }}>{initialsOf(other)}</Avatar>
                    <Box sx={{ textAlign: 'left', minWidth: 0 }}>
                      <Typography noWrap sx={{ fontWeight: 700 }}>{other}</Typography>
                      <Typography variant="caption" color="text.secondary">{fmtDate(visit.scheduled_at, { dateStyle: 'medium', timeStyle: 'short' })}</Typography>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: { xs: 'center', lg: 'flex-start' } }}>
                    <Button variant="contained" size="large" startIcon={<VideocamRounded />} disabled={!ready} onClick={() => setPhase('call')}
                      sx={{ borderRadius: 999, px: 3.5, boxShadow: 'none' }}>{t('video.join_now')}</Button>
                    <Button size="large" onClick={leave} sx={{ borderRadius: 999 }}>{t('common.cancel')}</Button>
                  </Box>
                </Box>
              </Paper>
            ) : (
              <>
                <Box sx={{ position: 'relative', minHeight: { xs: 340, md: 480 }, height: { md: 'calc(100vh - 230px)' }, maxHeight: 760, bgcolor: '#0f172a', borderRadius: '24px',
                  overflow: 'hidden', boxShadow: '0 24px 60px rgba(15,23,42,0.18)' }}>
                  <video ref={remoteRef} autoPlay playsInline style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                  {!live && !error && (
                    <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', alignContent: 'center', gap: 2.5, textAlign: 'center', px: 2,
                      background: 'radial-gradient(55% 55% at 50% 42%, rgba(255,255,255,0.08), transparent 70%)' }}>
                      <Avatar sx={{ width: 104, height: 104, fontSize: 36, fontWeight: 700, bgcolor: 'primary.main', mx: 'auto',
                        animation: 'vcPulse 2s ease-out infinite',
                        '@keyframes vcPulse': { '0%': { boxShadow: '0 0 0 0 rgba(255,255,255,0.35)' }, '100%': { boxShadow: '0 0 0 30px rgba(255,255,255,0)' } } }}>{initialsOf(other)}</Avatar>
                      <Typography sx={{ color: '#e2e8f0', fontWeight: 600 }}>{state === 'connecting' || state === 'starting' ? t('video.waiting') : stateWord}</Typography>
                    </Box>
                  )}
                  <Chip size="small" label={other} sx={{ position: 'absolute', left: 16, bottom: 16, bgcolor: 'rgba(15,23,42,0.6)', color: '#fff', backdropFilter: 'blur(6px)', fontWeight: 600 }} />
                  <Box sx={{ position: 'absolute', right: 16, top: 16, width: { xs: 110, sm: 180, md: 220 }, aspectRatio: '4 / 3', borderRadius: '14px', overflow: 'hidden',
                    border: '2px solid rgba(255,255,255,0.85)', bgcolor: '#1e293b', boxShadow: '0 10px 30px rgba(0,0,0,0.35)' }}>
                    <video ref={attachLocal} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)', display: cam ? 'block' : 'none' }} />
                    {!cam && <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><Avatar sx={{ bgcolor: 'primary.main', fontWeight: 700 }}>{initialsOf(me)}</Avatar></Box>}
                    <Typography variant="caption" sx={{ position: 'absolute', left: 8, bottom: 6, color: '#fff', fontWeight: 700, textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>{t('video.you')}</Typography>
                    {!mic && <Box sx={{ position: 'absolute', right: 6, top: 6, width: 22, height: 22, borderRadius: '50%', bgcolor: 'error.main', color: '#fff', display: 'grid', placeItems: 'center' }}><MicOffRounded sx={{ fontSize: 14 }} /></Box>}
                  </Box>
                </Box>
                <Box sx={{ alignSelf: 'center', display: 'flex', gap: 1.25, p: 1, borderRadius: 999, bgcolor: 'background.paper', border: 1, borderColor: 'divider',
                  boxShadow: '0 12px 32px rgba(15,23,42,0.12)', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {micBtn()}{camBtn()}
                  <Button variant="contained" color="error" startIcon={<CallEndRounded />} onClick={leave} sx={{ borderRadius: 999, px: 3, height: 52, boxShadow: 'none' }}>{t('video.leave')}</Button>
                  {visit.my_role === 'clinician' && onEnd && <Button variant="outlined" color="warning" onClick={() => { leave(); onEnd(); }} sx={{ borderRadius: 999, height: 52 }}>{t('video.end_visit')}</Button>}
                </Box>
              </>
            )}
          </Box>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '20px', display: { xs: phase === 'call' ? 'none' : 'grid', md: 'grid' }, gap: 1.5 }}>
            <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 800, letterSpacing: 1, lineHeight: 1.4 }}>{t('video.details')}</Typography>
            {facts.map(([k, v]) => (
              <Box key={k}>
                <Typography variant="caption" color="text.secondary">{k}</Typography>
                <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{v || '—'}</Typography>
              </Box>
            ))}
            <Box sx={{ display: 'flex', gap: 1, p: 1.5, borderRadius: '12px', color: 'success.dark', bgcolor: (th: any) => alpha(th.palette.success.main, 0.08) }}>
              <LockRounded sx={{ fontSize: 18, mt: '2px' }} />
              <Typography variant="caption">{t('video.direct_note')}</Typography>
            </Box>
          </Paper>
          {phase === 'call' && <Typography variant="caption" color="text.secondary" sx={{ display: { md: 'none' }, textAlign: 'center' }}>{t('video.direct_note')}</Typography>}
        </Box>
      </Box>
    </Dialog>
  );
};
const opensSoon = (v: any) => Date.now() >= new Date(v.opens_at).getTime() && !['ended', 'cancelled'].includes(v.status);

const dayOf = (iso: string) => new Date(iso).toDateString();
const timeOf = (v: any) => new Date(v.scheduled_at).getTime();
const isLive = (v: any) => !['ended', 'cancelled'].includes(v.status);
const byDay = (list: any[]) => list.reduce((acc: any[], v: any) => {
  const k = dayOf(v.scheduled_at);
  const g = acc.find((x: any) => x.k === k);
  if (g) g.items.push(v); else acc.push({ k, at: v.scheduled_at, items: [v] });
  return acc;
}, []);

const VideoVisits: React.FC = () => {
  const theme = useTheme();
  const [writer, setWriter] = useState(false);
  const [rows, setRows] = useState<any[]>([]);
  const [ppl, setPpl] = useState<any>({ patients: [], clinicians: [] });
  const [form, setForm] = useState<any>({ patient_id: '', clinician_id: '', when: '' });
  const [call, setCall] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api.get('/api/video/visits').then(r => setRows(Array.isArray(r.data) ? r.data : [])).catch(e => setError(errorOf(e, t('video.load_failed'))));
  useEffect(() => {
    loadSession().then(s => setWriter(canWrite(s?.role))).catch(() => {});
    // Anything but { patients, clinicians } (an empty list from a server
    // without the video routes) left ppl.patients undefined and the page blank.
    api.get('/api/video/people').then(r => setPpl({ patients: Array.isArray(r.data?.patients) ? r.data.patients : [],
      clinicians: Array.isArray(r.data?.clinicians) ? r.data.clinicians : [] })).catch(() => {});
    load();
    const t = window.setInterval(load, 30000);
    return () => window.clearInterval(t);
  }, []);
  const run = async (fn: () => Promise<any>, after?: () => void) => {
    setBusy(true); setError('');
    try { await fn(); after && after(); load(); } catch (e) { setError(errorOf(e, t('video.action_failed'))); } finally { setBusy(false); }
  };
  const book = () => run(() => api.post('/api/video/visits', { patient_id: form.patient_id, clinician_id: form.clinician_id,
    scheduled_at: new Date(form.when).toISOString() }), () => setForm({ patient_id: '', clinician_id: '', when: '' }));

  // How the visits are drawn: the next one as a room, today, then the coming days, then the past ones.
  const brand = theme.palette.primary.main;
  const now = Date.now();
  const today = new Date().toDateString();
  const sorted = [...rows].sort((a, b) => timeOf(a) - timeOf(b));
  const todays = sorted.filter(v => dayOf(v.scheduled_at) === today);
  const coming = byDay(sorted.filter(v => dayOf(v.scheduled_at) !== today && now < timeOf(v)));
  const past = byDay(sorted.filter(v => dayOf(v.scheduled_at) !== today && !(now < timeOf(v))).reverse());
  const next = sorted.find(v => v.status === 'in_progress')
    || sorted.find(v => v.status === 'scheduled' && now < timeOf(v) + 30 * 60 * 1000);
  const liveCount = rows.filter(v => v.status === 'in_progress').length;
  const upcomingCount = rows.filter(v => v.status === 'scheduled' && now < timeOf(v)).length;
  const countOf = (groups: any[]) => groups.reduce((n: number, g: any) => n + g.items.length, 0);

  const statusChip = (v: any) => <Chip size="small" label={STATUS[v.status] ? t(STATUS[v.status]) : v.status} color={TONE[v.status] || 'default'}
    variant={v.status === 'in_progress' ? 'filled' : 'outlined'} sx={{ fontWeight: 600 }} />;
  const actions = (v: any, big?: boolean) => (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
      {v.my_role === 'clinician' && opensSoon(v) && <Button variant="contained" size={big ? 'large' : 'medium'} startIcon={<VideocamRounded />} onClick={() => setCall(v)}
        sx={{ borderRadius: 999, boxShadow: 'none', px: big ? 3 : 2 }}>{t('video.join')}</Button>}
      {v.status === 'scheduled' && !opensSoon(v) && <Chip size="small" variant="outlined" icon={<AccessTimeRounded />}
        label={t('video.opens', { when: fmtDate(v.opens_at, { timeStyle: 'short' }) })} />}
      {writer && v.status === 'scheduled' && <Button color="error" disabled={busy} onClick={() => run(() => api.post('/api/video/visits/' + v.id + '/cancel'))}
        sx={{ borderRadius: 999 }}>{t('common.cancel')}</Button>}
    </Box>
  );
  const row = (v: any) => {
    const hot = !!next && next.id === v.id;
    return (
      <Paper key={v.id} variant="outlined" sx={{ mb: 1.25, p: { xs: 1.5, sm: 2 }, borderRadius: '16px', display: 'flex', gap: { xs: 1.25, sm: 2 }, alignItems: 'center',
        flexWrap: 'wrap', opacity: isLive(v) ? 1 : 0.72, borderColor: hot ? 'primary.main' : 'divider', transition: 'box-shadow .15s, border-color .15s',
        '&:hover': { boxShadow: '0 8px 22px ' + alpha(brand, 0.1), borderColor: alpha(brand, 0.4) } }}>
        <Box sx={{ minWidth: 76, flexShrink: 0, textAlign: 'center', py: 0.75, px: 1, borderRadius: '12px', bgcolor: alpha(brand, hot ? 0.12 : 0.06) }}>
          <Typography sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: 'primary.main', lineHeight: 1.3, whiteSpace: 'nowrap' }}>{fmtDate(v.scheduled_at, { timeStyle: 'short' })}</Typography>
        </Box>
        <Avatar sx={{ width: 42, height: 42, fontWeight: 700, fontSize: '0.9rem', bgcolor: alpha(brand, 0.12), color: 'primary.main' }}>{initialsOf(v.patient_name)}</Avatar>
        <Box sx={{ flex: 1, minWidth: 140 }}>
          <Typography noWrap sx={{ fontWeight: 700 }}>{v.patient_name}</Typography>
          <Typography variant="body2" color="text.secondary" noWrap>{v.clinician_name}{' · '}<Box component="span" sx={{ fontFamily: 'monospace' }}>{v.number}</Box></Typography>
        </Box>
        {statusChip(v)}
        {actions(v)}
      </Paper>
    );
  };
  const section = (icon: React.ReactElement, title: string, n: number) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.5 }}>
      <Avatar variant="rounded" sx={{ width: 34, height: 34, borderRadius: '10px', bgcolor: alpha(brand, 0.1), color: 'primary.main' }}>{icon}</Avatar>
      <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700, flex: 1, minWidth: 0 }}>{title}</Typography>
      <Chip size="small" label={n} sx={{ fontWeight: 700, bgcolor: alpha(brand, 0.08), color: 'primary.main' }} />
    </Box>
  );
  const daySub = (at: string) => (
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.6, mb: 1, mt: 0.5 }}>
      {fmtDate(at, { dateStyle: 'full' })}
    </Typography>
  );
  const stat = (word: string, n: number, color: string) => { return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1, borderRadius: '14px', bgcolor: 'background.paper', border: 1, borderColor: 'divider' }}>
      <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: color, boxShadow: '0 0 0 4px ' + alpha(color, 0.15) }} />
      <Typography variant="body2" color="text.secondary" noWrap>{word}</Typography>
      <Typography sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{n}</Typography>
    </Box>
  ); };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Box sx={{ display: 'flex', alignItems: { md: 'center' }, gap: 2, mb: 2.5, flexDirection: { xs: 'column', md: 'row' } }}>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flex: 1, minWidth: 0 }}>
          <Box sx={{ minWidth: 0 }}>
            <PageTitle hint={"VideoVisits"}>Video visits</PageTitle>
            <Typography variant="body2" color="text.secondary">{t('video.staff_intro')}</Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {stat(t('video.live_now'), liveCount, theme.palette.error.main)}
          {stat(t('common.today'), todays.length, brand)}
          {stat(t('video.upcoming'), upcomingCount, theme.palette.success.main)}
        </Box>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box sx={{ display: 'grid', gap: { xs: 2, md: 3 }, alignItems: 'start',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: writer ? 'minmax(0, 1fr) 320px' : 'minmax(0, 1fr)' } }}>
        {writer && (
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '20px', order: { xs: 0, md: 2 }, position: { md: 'sticky' }, top: { md: 16 },
            display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr' },
            background: 'linear-gradient(180deg, ' + alpha(brand, 0.07) + ', ' + theme.palette.background.paper + ' 55%)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, gridColumn: '1 / -1' }}>
              <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', color: 'primary.contrastText' }}><EventRounded fontSize="small" /></Avatar>
              <Typography component="h2" sx={{ fontWeight: 700 }}>{t('video.book')}</Typography>
            </Box>
            <TextField select fullWidth size="small" label={t('video.Dental Patient')} value={form.patient_id} onChange={e => setForm({ ...form, patient_id: e.target.value })}>
              {ppl.patients.map((p: any) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
            </TextField>
            <TextField select fullWidth size="small" label={t('video.clinician')} value={form.clinician_id} onChange={e => setForm({ ...form, clinician_id: e.target.value })}>
              {ppl.clinicians.map((p: any) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
            </TextField>
            <TextField fullWidth size="small" type="datetime-local" label={t('video.when')} InputLabelProps={{ shrink: true }} value={form.when} onChange={e => setForm({ ...form, when: e.target.value })} />
            <Button variant="contained" startIcon={<VideoCallOutlined />} disabled={busy || !form.patient_id || !form.clinician_id || !form.when} onClick={book}
              sx={{ borderRadius: 999, boxShadow: 'none', alignSelf: 'end' }}>{t('video.book')}</Button>
          </Paper>
        )}
        <Box sx={{ minWidth: 0, order: 1 }}>
          {!rows.length && !error && (
            <Paper variant="outlined" sx={{ p: { xs: 3, sm: 5 }, textAlign: 'center', borderRadius: '20px' }}>
              <Box sx={{ width: 64, height: 64, mx: 'auto', mb: 1.5, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: alpha(brand, 0.1), color: 'primary.main' }}>
                <VideoCallOutlined sx={{ fontSize: 30 }} />
              </Box>
              <Typography color="text.secondary">{t('video.none_staff')}</Typography>
            </Paper>
          )}
          {next && (
            <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: '24px', mb: 3, display: 'grid', gap: { xs: 2, md: 3 }, alignItems: 'center',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.1fr) minmax(0, 1fr)' }, borderColor: alpha(brand, 0.25),
              boxShadow: '0 18px 44px ' + alpha(brand, 0.12) }}>
              <RoomTile name={next.patient_name} number={next.number} live={next.status === 'in_progress'} size={88} />
              <Box sx={{ display: 'grid', gap: 1.25, minWidth: 0 }}>
                <Typography variant="overline" sx={{ color: 'primary.main', fontWeight: 800, letterSpacing: 1.2, lineHeight: 1 }}>{t('video.next_up')}</Typography>
                <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.2, overflowWrap: 'anywhere' }}>{next.patient_name}</Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}><PersonRounded fontSize="small" /><Typography variant="body2">{next.clinician_name}</Typography></Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}><EventRounded fontSize="small" /><Typography variant="body2">{fmtDate(next.scheduled_at, { dateStyle: 'full', timeStyle: 'short' })}</Typography></Box>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mt: 0.5 }}>{statusChip(next)}{actions(next, true)}</Box>
              </Box>
            </Paper>
          )}
          {rows.length > 0 && (
            <Box sx={{ mb: 3 }}>
              {section(<TodayRounded fontSize="small" />, t('common.today'), todays.length)}
              {todays.length === 0
                ? <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 1.5, color: 'text.secondary', border: 1, borderStyle: 'dashed', borderColor: 'divider',
                    borderRadius: '16px', bgcolor: 'background.paper' }}><TodayRounded /><Typography variant="body2">{t('video.none_today')}</Typography></Box>
                : todays.map(v => row(v))}
            </Box>
          )}
          {coming.length > 0 && (
            <Box sx={{ mb: 3 }}>
              {section(<EventRounded fontSize="small" />, t('video.upcoming'), countOf(coming))}
              {coming.map((g: any) => <Box key={g.k}>{daySub(g.at)}{g.items.map((v: any) => row(v))}</Box>)}
            </Box>
          )}
          {past.length > 0 && (
            <Box sx={{ mb: 3 }}>
              {section(<HistoryRounded fontSize="small" />, t('video.past'), countOf(past))}
              {past.map((g: any) => <Box key={g.k}>{daySub(g.at)}{g.items.map((v: any) => row(v))}</Box>)}
            </Box>
          )}
        </Box>
      </Box>
      {call && <CallDialog visit={call} onClose={() => { setCall(null); load(); }} onEnd={() => run(() => api.post('/api/video/visits/' + call.id + '/end'))} />}
    </Box>
  );
};

export default VideoVisits;
