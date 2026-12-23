/**
 * A real peer connection for a video visit (adapted from longevity-telehealth's webrtc.ts).
 * The server passes the handshake; the video goes browser to browser, encrypted.
 */
import api from '../api';

export type CallState = 'connecting' | 'connected' | 'reconnecting' | 'failed-no-route' | 'failed' | 'ended';

export interface CallHandle {
  hangUp(): void;
  quality(): Promise<'great' | 'ok' | 'poor'>;
  toggleMic(on: boolean): void;
  toggleCam(on: boolean): void;
}

interface Options {
  visitId: number;
  localStream: MediaStream;
  onRemoteStream(stream: MediaStream): void;
  onState(state: CallState, relayConfigured?: boolean): void;
}

const POLL_MS = 700;
const HANDSHAKE_TIMEOUT_MS = 25_000;

export async function startCall(opts: Options): Promise<CallHandle> {
  const { visitId, localStream } = opts;
  // A new call: the server clears what an earlier one left, and says which side this is.
  const first = await api.post('/api/video/visits/' + visitId + '/join');
  const impolite = first.data?.role === 'clinician';
  const ice = (await api.get('/api/video/ice-servers')).data as { iceServers: RTCIceServer[]; relayConfigured: boolean };

  const pc = new RTCPeerConnection({ iceServers: ice.iceServers });
  const remote = new MediaStream();
  opts.onRemoteStream(remote);
  for (const track of localStream.getTracks()) pc.addTrack(track, localStream);
  pc.ontrack = (event) => {
    for (const track of event.streams[0]?.getTracks() ?? [event.track]) {
      if (!remote.getTracks().includes(track)) remote.addTrack(track);
    }
  };

  let stopped = false;
  let since = 0;
  const pendingCandidates: RTCIceCandidateInit[] = [];   // early candidates wait for a description
  let makingOffer = false;
  let ignoreOffer = false;
  let connectedOnce = false;

  // A lost offer or answer is a call that never connects, so those are tried longer, and if they
  // still fail the person is told. Sending again is safe: the server keeps one copy of a message.
  const send = async (kind: string, payload: unknown) => {
    const vital = kind === 'offer' || kind === 'answer';
    const tries = vital ? 6 : 3;
    for (let attempt = 0; attempt < tries; attempt++) {
      try { await api.post('/api/video/visits/' + visitId + '/signal', { kind, payload: JSON.stringify(payload) }); return; }
      catch (e: any) {
        const st = e?.response?.status;
        if (st && st < 500 && st !== 429) break;           // refused for a reason: retrying will not change it
        if (attempt < tries - 1) await new Promise(r => window.setTimeout(r, 400 * (attempt + 1)));
      }
    }
    if (vital && !stopped) { opts.onState('failed', ice.relayConfigured); stop(); }
  };

  pc.onicecandidate = (e) => { if (e.candidate) void send('candidate', e.candidate); };
  pc.onnegotiationneeded = async () => {
    try { makingOffer = true; await pc.setLocalDescription(); await send('offer', pc.localDescription); }
    catch { /* reported by the state below */ } finally { makingOffer = false; }
  };
  pc.oniceconnectionstatechange = () => {
    const s = pc.iceConnectionState;
    if (s === 'connected' || s === 'completed') { connectedOnce = true; opts.onState('connected', ice.relayConfigured); }
    else if (s === 'disconnected' && connectedOnce) opts.onState('reconnecting', ice.relayConfigured);
    else if (s === 'failed') { opts.onState(connectedOnce ? 'failed' : 'failed-no-route', ice.relayConfigured); stop(); }
  };

  async function handle(row: { id: number; kind: string; payload: string }) {
    const data = JSON.parse(row.payload);
    if (row.kind === 'bye') { opts.onState('ended'); stop(); return; }
    if (row.kind === 'offer' || row.kind === 'answer') {
      const description = data as RTCSessionDescriptionInit;
      const collision = description.type === 'offer' && (makingOffer || pc.signalingState !== 'stable');
      ignoreOffer = impolite && collision;          // the impolite side ignores a colliding offer
      if (ignoreOffer) return;
      if (description.type === 'answer' && pc.signalingState !== 'have-local-offer') return;
      await pc.setRemoteDescription(description);
      while (pendingCandidates.length) {
        try { await pc.addIceCandidate(pendingCandidates.shift()!); } catch { /* stale route */ }
      }
      if (description.type === 'offer') { await pc.setLocalDescription(); await send('answer', pc.localDescription); }
      return;
    }
    if (row.kind === 'candidate') {
      const candidate = data as RTCIceCandidateInit;
      if (!pc.remoteDescription) { pendingCandidates.push(candidate); return; }
      try { await pc.addIceCandidate(candidate); } catch { if (!ignoreOffer) throw new Error('candidate rejected'); }
    }
  }

  // The handshake clock starts when the other person is there: the first to arrive may wait for minutes.
  let deadline = 0;
  const startClock = () => {
    if (deadline) return;
    deadline = window.setTimeout(() => {
      if (!connectedOnce && !stopped) { opts.onState('failed-no-route', ice.relayConfigured); stop(); }
    }, HANDSHAKE_TIMEOUT_MS);
  };

  let polling = false;   // one read at a time: handling a message can take longer than POLL_MS, and a second read would handle it again
  const timer = window.setInterval(async () => {
    if (stopped || polling) return;
    polling = true;
    try {
      const r = await api.get('/api/video/visits/' + visitId + '/signals', { params: { since } });
      for (const row of (r.data?.signals || [])) {
        if (stopped) break;
        if (row.kind === 'offer' || row.kind === 'answer') startClock();
        try { await handle(row); } catch (err) { console.warn('[call] could not apply signal', row.kind, err); }
        since = Math.max(since, row.id);
      }
    } catch (e: any) {
      if (e?.response?.status === 409) { opts.onState('ended'); stop(); }   // the visit was ended
    } finally { polling = false; }
  }, POLL_MS);

  function stop() {
    if (stopped) return;
    stopped = true;
    window.clearInterval(timer);
    window.clearTimeout(deadline);
    try { pc.close(); } catch { /* already gone */ }
  }

  opts.onState('connecting');
  return {
    async quality() {          // read from the connection, never invented
      try {
        const report = await pc.getStats();
        let lost = 0, received = 0, rtt = 0, jitter = 0;
        report.forEach((stat: any) => {
          if (stat.type === 'inbound-rtp' && stat.kind === 'video') {
            lost += stat.packetsLost ?? 0; received += stat.packetsReceived ?? 0; jitter = Math.max(jitter, stat.jitter ?? 0);
          }
          if (stat.type === 'candidate-pair' && stat.state === 'succeeded') rtt = Math.max(rtt, stat.currentRoundTripTime ?? 0);
        });
        const loss = received > 0 ? lost / (lost + received) : 0;
        if (loss > 0.05 || rtt > 0.4 || jitter > 0.1) return 'poor';
        if (loss > 0.01 || rtt > 0.2 || jitter > 0.05) return 'ok';
        return 'great';
      } catch { return 'ok'; }
    },
    // Only a call still open says goodbye: the other person may already be in a new one.
    hangUp() { if (stopped) return; void send('bye', {}); opts.onState('ended'); stop(); },
    toggleMic(on) { localStream.getAudioTracks().forEach(t => { t.enabled = on; }); },
    toggleCam(on) { localStream.getVideoTracks().forEach(t => { t.enabled = on; }); },
  };
}
