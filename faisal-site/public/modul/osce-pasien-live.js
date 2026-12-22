const api = '/api/osce/pasien-kms';
const select = id => document.getElementById(id);
const start = select('live-start');
const mute = select('live-mute');
const end = select('live-end');
const status = select('live-status');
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
      status.textContent = 'Fish Realtime belum aktif di Preview ini.';
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.WebSocket || !window.AudioWorkletNode) {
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
  if (current.socket && current.socket.readyState < WebSocket.CLOSING) current.socket.close(1000);
  current.microphone?.disconnect();
  clearPlayback(current);
  current.context.close().catch(() => {});
  current.stream?.getTracks().forEach(track => track.stop());
  mute.disabled = true;
  mute.textContent = 'Bisukan mikrofon';
}

function connectionLost(text) {
  disconnect();
  end.disabled = false;
  status.textContent = text + ' Kamu masih bisa melihat checklist atau memulai sesi baru.';
  start.disabled = false;
}

function clearPlayback(current) {
  for (const source of current.playing) { try { source.stop(); } catch {} }
  current.playing.clear();
  current.nextAudio = 0;
}

function playAudio(current, encoded) {
  const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
  const pcm = new DataView(bytes.buffer);
  const buffer = current.context.createBuffer(1, Math.floor(bytes.length / 2), 24000);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = pcm.getInt16(i * 2, true) / 32768;
  const source = current.context.createBufferSource();
  source.buffer = buffer;
  source.connect(current.context.destination);
  current.playing.add(source);
  const when = Math.max(current.context.currentTime + .055, current.nextAudio);
  current.nextAudio = when + buffer.duration;
  source.onended = () => {
    current.playing.delete(source);
    source.disconnect();
    if (session === current && !checklistPending && !current.playing.size && !current.responseActive) status.textContent = 'Sesi live aktif.';
  };
  source.start(when);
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
    case 'osce.ready':
      clearTimeout(current.connectTimer);
      current.ready = true;
      mute.disabled = end.disabled = false;
      status.textContent = 'Sesi live aktif.';
      break;
    case 'osce.error':
      connectionLost(event.message);
      break;
    case 'input_audio_buffer.speech_started':
      status.textContent = 'Mendengarkan pertanyaanmu…';
      break;
    case 'response.output_audio.delta':
      current.responseActive = true;
      status.textContent = 'Gadis Ceria sedang menjawab. Kamu bisa menyela.';
      if (typeof event.delta === 'string' && event.delta) playAudio(current, event.delta);
      break;
    case 'response.done':
      current.responseActive = false;
      if (event.response?.status === 'cancelled') clearPlayback(current);
      if (!current.playing.size) status.textContent = 'Sesi live aktif.';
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
    const context = new AudioContext({sampleRate:24000});
    current = {context, playing:new Set(), nextAudio:0};
    session = current;
    const resumed = context.resume();
    resumed.catch(() => {});
    status.textContent = 'Menunggu izin mikrofon…';
    const stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true, noiseSuppression:true},video:false});
    if (session !== current) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    current.stream = stream;
    const track = stream.getAudioTracks()[0];
    if (!track) throw new Error('Tidak ada mikrofon aktif.');
    await resumed;
    await context.audioWorklet.addModule('/modul/osce-pasien-live-mic.js?v=1');
    if (session !== current) return;
    const url = new URL(api, location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(url);
    current.socket = socket;
    current.microphone = new AudioWorkletNode(context, 'patient-microphone', {
      channelCount:1, channelCountMode:'explicit', numberOfOutputs:0
    });
    context.createMediaStreamSource(stream).connect(current.microphone);
    current.microphone.port.onmessage = event => {
      if (session === current && current.ready && track.enabled &&
          socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 64_000) socket.send(event.data);
    };
    socket.onopen = () => {
      if (session === current) socket.send(JSON.stringify({key:key.value.trim(),sampleRate:context.sampleRate}));
    };
    socket.onmessage = event => receive(current, event.data);
    socket.onclose = () => {
      if (session === current) connectionLost(current.ready ? 'Sesi Fish Realtime ditutup.' : 'Fish Realtime belum terhubung.');
    };
    socket.onerror = () => {
      if (session === current) connectionLost('Sambungan Fish Realtime mengalami gangguan.');
    };
    status.textContent = 'Menghubungkan ke Fish Realtime…';
    current.connectTimer = setTimeout(() => {
      if (session === current) connectionLost('Sambungan suara belum terbentuk.');
    }, 24000);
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
