import PageTitle from '../design/PageTitle';
import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, Paper, Alert, Button, Chip, Dialog, Avatar, IconButton, Tooltip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import VideocamRounded from '@mui/icons-material/VideocamRounded';
import VideocamOffRounded from '@mui/icons-material/VideocamOffRounded';
import MicRounded from '@mui/icons-material/MicRounded';
import MicOffRounded from '@mui/icons-material/MicOffRounded';
import CallEndRounded from '@mui/icons-material/CallEndRounded';
import LockRounded from '@mui/icons-material/LockRounded';
import EventRounded from '@mui/icons-material/EventRounded';
import api from '../api';
import { fmtDate, t, tx } from '../i18n';
import { startCall, CallHandle } from '../lib/videocall';

// A person's own video visits: join from 15 minutes before the time
// (telehealth_layer). The video goes straight to the clinician, not via this app.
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

const MyVideoVisits: React.FC = () => {
  const [rows, setRows] = useState<any[] | null>(null);
  const [call, setCall] = useState<any>(null);
  const [error, setError] = useState('');
  const load = () => api.get('/api/video/visits').then(r => setRows(Array.isArray(r.data) ? r.data : []))
    .catch(e => { setRows([]); setError(e?.response?.status ? t('video.mine_load_failed') : t('video.server_down')); });
  useEffect(() => { load(); const t = window.setInterval(load, 30000); return () => window.clearInterval(t); }, []);
  const now = Date.now();
  const list = rows || [];
  const next = list.find(v => v.status === 'in_progress')
    || [...list].sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
      .find(v => v.status === 'scheduled' && now < new Date(v.scheduled_at).getTime() + 30 * 60 * 1000);
  const rest = list.filter(v => !next || v.id !== next.id);
  const joinOr = (v: any, big?: boolean) => { return opensSoon(v)
    ? <Button variant="contained" size={big ? 'large' : 'medium'} startIcon={<VideocamRounded />} onClick={() => setCall(v)} sx={{ borderRadius: 999, boxShadow: 'none', px: big ? 3 : 2 }}>{t('video.join')}</Button>
    : <Chip size="small" label={['ended', 'cancelled'].includes(v.status) ? t(STATUS[v.status]) : t('video.opens', { when: fmtDate(v.opens_at, { timeStyle: 'short' }) })} />; };
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', mb: 2.5 }}>
        <Box sx={{ minWidth: 0 }}>
          <PageTitle hint={"MyVideoVisits"}>My video visits</PageTitle>
          <Typography variant="body2" color="text.secondary">{t('video.mine_intro')}</Typography>
        </Box>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {rows && !rows.length && !error && (
        <Paper variant="outlined" sx={{ p: { xs: 3, sm: 5 }, textAlign: 'center', borderRadius: '20px' }}>
          <VideocamRounded color="disabled" sx={{ fontSize: 40, mb: 1 }} />
          <Typography color="text.secondary">{t('video.none_mine')}</Typography>
        </Paper>
      )}
      {next && (
        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: '24px', mb: 3, display: 'grid', gap: { xs: 2, md: 3 }, alignItems: 'center',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.1fr) minmax(0, 1fr)' },
          boxShadow: (th: any) => '0 18px 44px ' + alpha(th.palette.primary.main, 0.12) }}>
          <RoomTile name={next.clinician_name} number={next.number} live={next.status === 'in_progress'} size={84} />
          <Box sx={{ display: 'grid', gap: 1.25, minWidth: 0 }}>
            <Typography variant="overline" sx={{ color: 'primary.main', fontWeight: 800, letterSpacing: 1.2, lineHeight: 1 }}>{t('video.next_up')}</Typography>
            <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.2, overflowWrap: 'anywhere' }}>{next.clinician_name}</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}><EventRounded fontSize="small" /><Typography variant="body2">{fmtDate(next.scheduled_at, { dateStyle: 'full', timeStyle: 'short' })}</Typography></Box>
            <Box sx={{ mt: 0.5 }}>{joinOr(next, true)}</Box>
          </Box>
        </Paper>
      )}
      {rest.map(v => (
        <Paper key={v.id} variant="outlined" sx={{ p: 2, mb: 1.25, borderRadius: '16px', display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center',
          opacity: ['ended', 'cancelled'].includes(v.status) ? 0.72 : 1 }}>
          <Avatar sx={{ bgcolor: (th: any) => alpha(th.palette.primary.main, 0.12), color: 'primary.main', fontWeight: 700 }}>{initialsOf(v.clinician_name)}</Avatar>
          <Box sx={{ flex: 1, minWidth: 160 }}>
            <Typography sx={{ fontWeight: 700 }}>{v.clinician_name}</Typography>
            <Typography variant="body2" color="text.secondary">{fmtDate(v.scheduled_at, { dateStyle: 'full', timeStyle: 'short' })}</Typography>
          </Box>
          {joinOr(v)}
        </Paper>
      ))}
      {call && <CallDialog visit={call} onClose={() => { setCall(null); load(); }} />}
    </Box>
  );
};

export default MyVideoVisits;
