const api = '/api/osce/pasien-kms';
const select = id => document.getElementById(id);
const start = select('live-start');
const mute = select('live-mute');
const end = select('live-end');
const status = select('live-status');
const audio = select('live-audio');
const key = select('patient-preview-key');
const log = select('patient-log');
const results = select('patient-results');
const questions = new Map();
const messages = new Map();
let session;
let checklistPending = false;

async function request(action, data) {
  const response = await fetch(api, {
    method:'POST',
    headers:{'Content-Type':'application/json', 'X-OSCE-Mode':'live', 'X-OSCE-Preview-Key':key.value.trim()},
    body:JSON.stringify({action,...data}),
    signal:AbortSignal.timeout(22000)
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.error || 'Sambungan Preview terputus. Periksa jaringan dan akses Cloudflare.');
  }
  return response;
}

async function configure() {
  try {
    const response = await fetch(api, {cache:'no-store', signal:AbortSignal.timeout(8000)});
    const info = await response.json();
    if (!info.liveVoice) {
      status.textContent = 'OpenAI Realtime belum aktif di Preview ini.';
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      status.textContent = 'Browser ini belum mendukung sesi suara live.';
      return;
    }
    select('patient-preview-access').hidden = false;
    status.textContent = 'Masukkan kode Preview untuk mulai.';
    start.disabled = false;
  } catch {
    status.textContent = 'Preview belum dapat dihubungi. Muat ulang setelah masuk ke Cloudflare Access.';
  }
}

function message(id, name, text) {
  if (!text?.trim() || messages.has(id)) return;
  const row = document.createElement('li');
  const label = document.createElement('strong');
  label.textContent = name;
  const body = document.createElement('p');
  body.textContent = text;
  row.append(label, body);
  if (name === 'Kamu') row.className = 'patient-question';
  messages.set(id, row);
  log.append(row);
  log.scrollTop = log.scrollHeight;
}

function disconnect() {
  if (!session) return;
  const current = session;
  session = undefined;
  clearTimeout(current.timer);
  clearTimeout(current.connectTimer);
  current.peer.close();
  current.stream?.getTracks().forEach(track => track.stop());
  audio.srcObject = null;
  audio.hidden = true;
  mute.disabled = true;
  mute.textContent = 'Bisukan mikrofon';
}

function connectionLost(text) {
  disconnect();
  end.disabled = false;
  status.textContent = text + ' Kamu masih bisa melihat checklist atau memulai sesi baru.';
  start.disabled = false;
}

function receive(current, raw) {
  if (session !== current) return;
  let event;
  try { event = JSON.parse(raw); } catch { return; }
  switch(event.type) {
    case 'conversation.item.input_audio_transcription.completed':
      if (event.transcript?.trim() && !questions.has(event.item_id)) {
        questions.set(event.item_id, event.transcript.trim());
        message(event.item_id, 'Kamu', event.transcript);
      }
      break;
    case 'response.output_audio_transcript.done':
      message(event.item_id, 'Pasien', event.transcript);
      break;
    case 'input_audio_buffer.speech_started':
      status.textContent = 'Mendengarkan pertanyaanmu…';
      break;
    case 'output_audio_buffer.started':
      status.textContent = 'Pasien sedang menjawab. Kamu bisa menyela untuk bertanya.';
      break;
    case 'output_audio_buffer.stopped':
    case 'output_audio_buffer.cleared':
      status.textContent = 'Sesi live aktif.';
      break;
    case 'error':
      status.textContent = 'Sesi mengalami gangguan. Kamu bisa mengakhiri sesi dan melihat checklist.';
      break;
  }
}

start.addEventListener('click', async () => {
  if (!key.value.trim()) { key.focus(); return; }
  start.disabled = end.disabled = true;
  results.hidden = true;
  log.replaceChildren();
  messages.clear();
  questions.clear();
  checklistPending = false;
  let current;
  try {
    const peer = new RTCPeerConnection();
    current = {peer};
    session = current;
    status.textContent = 'Menunggu izin mikrofon…';
    const stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true, noiseSuppression:true},video:false});
    if (session !== current) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    current.stream = stream;
    const track = stream.getAudioTracks()[0];
    if (!track) throw new Error('Tidak ada mikrofon aktif.');
    peer.addTrack(track, stream);
    peer.ontrack = event => {
      audio.srcObject = event.streams[0] || new MediaStream([event.track]);
      audio.hidden = false;
      audio.play().catch(() => {
        if (session === current) status.textContent = 'Tekan Play untuk mendengarkan pasien.';
      });
    };
    peer.onconnectionstatechange = () => {
      if (session === current && peer.connectionState === 'failed') connectionLost('Koneksi suara terputus.');
    };
    const channel = peer.createDataChannel('oai-events');
    channel.onmessage = event => receive(current, event.data);
    channel.onclose = () => {
      if (session === current) connectionLost('Percakapan live terputus.');
    };
    channel.onopen = () => {
      if (session !== current) return;
      clearTimeout(current.connectTimer);
      mute.disabled = end.disabled = false;
      status.textContent = 'Sesi live aktif.';
      channel.send(JSON.stringify({type:'response.create', response:{instructions:'Sapa dokter dengan satu kalimat dan sebutkan keluhan utama saja.'}}));
      current.timer = setTimeout(() => {
        connectionLost('Waktu latihan enam menit selesai.');
      }, 360_000);
    };
    status.textContent = 'Menghubungkan sesi suara live…';
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);
    current.connectTimer = setTimeout(() => {
      if (session === current) connectionLost('Sambungan suara belum terbentuk.');
    }, 25000);
    const response = await request('live-start', {sdp:offer.sdp});
    if (session !== current) return;
    await peer.setRemoteDescription({type:'answer', sdp:await response.text()});
  } catch (error) {
    if (current && session !== current) return;
    disconnect();
    start.disabled = false;
    status.textContent = error.name === 'NotAllowedError' ? 'Izinkan akses mikrofon, lalu mulai lagi.' : error.message;
  }
});

mute.addEventListener('click', () => {
  const track = session?.stream?.getAudioTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  mute.textContent = track.enabled ? 'Bisukan mikrofon' : 'Aktifkan mikrofon';
});

end.addEventListener('click', async () => {
  if (checklistPending) return;
  end.disabled = start.disabled = true;
  checklistPending = true;
  if (session) {
    session.stream.getAudioTracks().forEach(track => { track.enabled = false; });
    status.textContent = 'Menunggu transkrip terakhir…';
    await new Promise(resolve => setTimeout(resolve, 1600));
  }
  disconnect();
  status.textContent = 'Menyiapkan checklist…';
  try {
    const submitted = [...questions.values()].map(q => q.slice(0, 500)).slice(-20);
    const response = await request('live-finish', {questions:submitted});
    const {rubric, covered} = await response.json();
    select('patient-count').textContent = !submitted.length ? 'Belum ada transkrip pertanyaan yang berhasil diterima.' :
      rubric.filter(item => covered.includes(item.id)).length + ' dari ' + rubric.length + ' topik terdeteksi.';
    const items = rubric.map(item => {
      const li = document.createElement('li');
      li.textContent = (covered.includes(item.id) ? '✓ Sudah tergali — ' : '○ Belum terdeteksi — ') + item.label;
      return li;
    });
    select('patient-checklist').replaceChildren(...items);
    results.hidden = false;
    results.querySelector('h2').focus();
    status.textContent = 'Sesi live selesai.';
  } catch (error) {
    status.textContent = error.message;
    end.disabled = false;
  } finally {
    checklistPending = false;
    start.disabled = false;
    start.textContent = 'Mulai sesi baru';
  }
});

window.addEventListener('pagehide', disconnect);
configure();
