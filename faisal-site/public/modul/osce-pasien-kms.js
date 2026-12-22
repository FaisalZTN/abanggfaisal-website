import {openPatientMicrophone, prepareQuestionAudio, recordQuestion, wakePatientMicrophone} from './osce-pasien-rekam.js?v=4';

const element = id => document.getElementById('patient-' + id);
const conversation = element('session');
const log = element('log');
const review = element('review');
const status = element('status');
const summary = element('summary');
const finish = element('finish');
const results = element('results');
const login = element('login');
const covered = new Set();
const maxQuestions = 30;
const retryActions = element('retry-actions');
const retry = element('retry');
const retake = element('retake');
const talk = element('talk');
const replay = element('replay');
const audio = element('audio');
const voiceStatus = element('voice-status');
const voiceNotice = element('voice-notice');
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const canSpeak = Boolean(window.HTMLAudioElement);
let microphone;
let recording;
let voiceSession;
let recorderReady;
let microphoneInput;
let useServerVoice = false;
let networkRetries = 0;
const canRecord = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.AudioContext);
const preview = Boolean(document.querySelector('meta[name="osce-local-fixture"]'));
const hostedPreview = location.hostname === 'codex-osce-kms-pasien.abanggfaisall.pages.dev';
const player = new Audio();
player.preload = 'auto';
let playback;
let replyClips = ['opening'];
let busy = false;
let pendingTurn;
let voiceActive = false;
let listenTimer;
let answered = 0;
let started = false;

if (preview) element('demo').hidden = false;

const nativeRecognition = !hostedPreview && Recognition;
const voicePanel = element('voice');
const retryConnection = element('voice-refresh');
const resumeMicrophone = element('mic-resume');
voicePanel.hidden = !(canSpeak || nativeRecognition || hostedPreview || canRecord);
talk.hidden = !(nativeRecognition || hostedPreview || canRecord);
replay.hidden = element('audio-label').hidden = !canSpeak;

async function checkServerVoice() {
  talk.disabled = !nativeRecognition;
  retryConnection.hidden = true;
  voiceStatus.textContent = 'Memeriksa koneksi Workers AI…';
  try {
    const response = await fetch('/api/osce/pasien-kms', {
      cache:'no-store', signal:AbortSignal.timeout(8000), headers:{Accept:'application/json'}
    });
    if (!response.ok || !response.headers.get('Content-Type')?.includes('application/json')) {
      throw new Error('Preview returned a sign-in page or a gateway error');
    }
    const config = await response.json();
    element('preview-access').hidden = !config.previewKeyRequired;
    if (!config.serverVoice) {
      if (nativeRecognition) {
        voiceStatus.textContent = 'Aktifkan sesi suara untuk bergantian bicara dengan pasien.';
      } else {
        const message = {
          ai:'Binding Workers AI belum aktif pada versi Preview ini.',
          database:'Penyimpanan akun latihan belum terhubung ke Preview.'
        };
        voiceStatus.textContent = message[config.voiceSetup] || 'Transkripsi server belum aktif pada Preview ini.';
        retryConnection.hidden = false;
      }
      return;
    }
    if (!canRecord) {
      voiceStatus.textContent = 'Browser ini tidak menyediakan akses rekaman mikrofon. Buka tautan Preview di Chrome atau Edge.';
      return;
    }
    useServerVoice = true;
    talk.disabled = false;
    voiceStatus.textContent = 'Workers AI siap. Mulai sesi suara untuk bergantian bicara dengan pasien.';
  } catch {
    voiceStatus.textContent = 'Server suara Preview belum bisa dihubungi. Pastikan Cloudflare Access sudah terbuka, lalu periksa lagi.';
    retryConnection.hidden = false;
  }
}
retryConnection.addEventListener('click', checkServerVoice);
if (!preview) checkServerVoice();
else if (nativeRecognition) voiceStatus.textContent = 'Aktifkan sesi suara untuk bergantian bicara dengan pasien.';

function stopVoice() {
  if (!playback) return;
  playback = undefined;
  player.onended = player.onerror = null;
  player.pause();
  replay.textContent = 'Dengarkan pasien';
  voiceStatus.textContent = '';
}

function speak(clips) {
  if (!canSpeak || microphone || recording || !clips.length) return false;
  stopVoice();
  const active = {};
  let index = 0;
  playback = active;
  replay.textContent = 'Hentikan suara';
  voiceStatus.textContent = 'Pasien sedang menjawab…';

  function complete(failed = false) {
    if (playback !== active) return;
    stopVoice();
    voiceNotice.hidden = !failed;
    if (failed) voiceNotice.textContent = 'Suara pasien belum bisa diputar. Jawabannya tersedia di percakapan.';
    listenAgain();
  }

  function playClip() {
    if (playback !== active) return;
    const clip = clips[index++];
    if (!clip) {
      complete();
      return;
    }
    if (!/^[a-z]+$/.test(clip)) {
      complete(true);
      return;
    }
    player.src = '/modul/pasien-kms-audio/' + clip + '.mp3';
    player.onended = playClip;
    player.onerror = () => complete(true);
    player.play().catch(() => complete(true));
  }

  playClip();
  return true;
}

function pauseVoice(message = '') {
  voiceActive = false;
  clearTimeout(listenTimer);
  const active = microphone;
  microphone = undefined;
  try { active?.abort(); } catch { /* The browser may have already closed this turn. */ }
  voiceSession?.abort();
  voiceSession = undefined;
  recorderReady = undefined;
  microphoneInput = undefined;
  resumeMicrophone.hidden = true;
  recording = undefined;
  stopVoice();
  talk.textContent = 'Mulai sesi suara';
  talk.setAttribute('aria-pressed', 'false');
  talk.disabled = busy || answered >= maxQuestions || (!useServerVoice && !nativeRecognition);
  replay.disabled = busy;
  pendingTurn = undefined;
  retryActions.hidden = true;
  voiceStatus.textContent = message;
}

function listenAgain(delay = 250) {
  clearTimeout(listenTimer);
  if (voiceActive) listenTimer = setTimeout(listen, delay);
}

function listen() {
  if (!voiceActive || microphone || recording || playback || busy || pendingTurn || conversation.hidden || document.hidden) return;
  if (useServerVoice) {
    listenWithRecorder();
    return;
  }
  const recognition = new Recognition();
  microphone = recognition;
  recognition.lang = 'id-ID';
  recognition.continuous = false;
  recognition.interimResults = false;
  voiceStatus.textContent = 'Menyiapkan mikrofon…';

  let heard = '';
  let failure = '';
  recognition.onstart = () => {
    if (microphone === recognition) voiceStatus.textContent = 'Mendengarkan pertanyaanmu…';
  };
  recognition.onresult = event => {
    heard = Array.from(event.results)
      .filter(result => result.isFinal)
      .map(result => result[0].transcript)
      .join(' ').trim();
  };
  recognition.onerror = event => {
    if (event.error === 'no-speech') return;
    if (event.error === 'network' && networkRetries++ === 0) return;
    failure = ['not-allowed', 'service-not-allowed', 'audio-capture'].includes(event.error)
      ? 'Mikrofon belum bisa digunakan. Periksa izin mikrofon lalu mulai sesi lagi.'
      : event.error === 'network'
        ? 'Layanan pengenal suara browser tidak terhubung. Coba buka pratinjau di Chrome atau Edge.'
        : 'Pengenalan suara terputus. Mulai kembali sesi suara.';
  };
  function finishListening() {
    if (microphone !== recognition) return;
    microphone = undefined;
    if (failure) { pauseVoice(failure); return; }
    if (heard.length > 500) {
      status.textContent = 'Ucapkan ulang satu pertanyaan yang lebih singkat.';
      listenAgain(600);
      return;
    }
    if (!heard) {
      voiceStatus.textContent = 'Belum ada pertanyaan. Mikrofon akan mendengarkan lagi…';
      listenAgain(600);
      return;
    }
    networkRetries = 0;
    sendQuestion({question:heard});
  }
  recognition.onend = finishListening;
  try { recognition.start(); } catch {
    failure = 'Mikrofon belum bisa dibuka. Mulai kembali sesi suara.';
    finishListening();
  }
}

async function listenWithRecorder() {
  const session = voiceSession;
  if (!session || session.signal.aborted) return;
  recording = session;
  voiceStatus.textContent = 'Mengaktifkan mikrofon…';
  try {
    const microphoneSession = await recorderReady;
    if (session.signal.aborted || !microphoneSession) return;
    const clip = await recordQuestion(microphoneSession, session.signal, message => {
      if (recording === session) voiceStatus.textContent = message;
    });
    if (session.signal.aborted) return;
    recording = undefined;
    if (!clip) {
      listenAgain(350);
      return;
    }
    voiceStatus.textContent = 'Menyiapkan rekaman…';
    const prepared = await prepareQuestionAudio(clip, microphoneSession.context);
    if (!session.signal.aborted) await sendQuestion({clip:prepared});
  } catch (error) {
    if (!session.signal.aborted) {
      recording = undefined;
      if (error.name === 'MicrophoneNeedsGesture') {
        voiceStatus.textContent = 'Browser menjeda mikrofon. Tekan Aktifkan kembali mikrofon untuk melanjutkan.';
        resumeMicrophone.hidden = false;
        return;
      }
      pauseVoice('Mikrofon terputus atau izinnya belum diberikan. Mulai sesi lagi setelah mikrofon siap.');
    }
  }
}

resumeMicrophone.addEventListener('click', async () => {
  const session = voiceSession;
  if (!session || session.signal.aborted) return;
  resumeMicrophone.disabled = true;
  try {
    if (session.signal.aborted || !microphoneInput) return;
    await wakePatientMicrophone(microphoneInput.context);
    if (session.signal.aborted) return;
    resumeMicrophone.hidden = true;
    listen();
  } catch {
    if (!session.signal.aborted) voiceStatus.textContent = 'Mikrofon belum aktif. Periksa izin lalu coba lagi.';
  } finally {
    resumeMicrophone.disabled = false;
  }
});

talk.addEventListener('click', () => {
  if (voiceActive) {
    pauseVoice('Sesi suara dijeda.');
    return;
  }
  if (busy || answered >= maxQuestions || (!useServerVoice && !nativeRecognition)) return;
  if (!element('preview-access').hidden && !element('preview-key').value.trim()) {
    element('preview-key').focus();
    return;
  }
  stopVoice();
  voiceActive = true;
  started = true;
  review.disabled = false;
  networkRetries = 0;
  talk.textContent = 'Jeda sesi suara';
  talk.setAttribute('aria-pressed', 'true');
  replay.disabled = true;
  if (useServerVoice) {
    voiceSession = new AbortController();
    const session = voiceSession;
    voiceStatus.textContent = 'Menunggu izin mikrofon…';
    recorderReady = openPatientMicrophone(session.signal).then(ready => {
      if (!session.signal.aborted) microphoneInput = ready;
      return ready;
    }).catch(() => {
      if (!session.signal.aborted) {
          pauseVoice('Mikrofon belum bisa dibuka. Periksa izin mikrofon lalu mulai ulang.');
      }
      return null;
    });
    recorderReady.then(ready => {
      if (!ready || session.signal.aborted) return;
      if (answered !== 0 || !audio.checked || !speak(['opening'])) listen();
    });
    return;
  }
  if (answered !== 0 || !audio.checked || !speak(['opening'])) listen();
});

replay.addEventListener('click', () => playback ? stopVoice() : speak(replyClips));
audio.addEventListener('change', () => {
  if (!audio.checked && playback) {
    stopVoice();
    listenAgain();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && voiceActive) pauseVoice('Sesi suara dijeda saat kamu meninggalkan tab.');
});
window.addEventListener('pagehide', () => pauseVoice());

async function askPatient(data, clip) {
  status.textContent = data.action === 'finish' ? 'Menyiapkan checklist…' :
    clip ? 'Mengenali pertanyaan dari rekaman…' : 'Menunggu jawaban pasien…';
  login.hidden = true;
  try {
    const headers = {'Content-Type':clip?.type || 'application/json'};
    if (!element('preview-access').hidden) headers['X-OSCE-Preview-Key'] = element('preview-key').value.trim();
    const response = await fetch('/api/osce/pasien-kms', {
      method:'POST', headers, body:clip || JSON.stringify(data), signal:AbortSignal.timeout(35_000)
    });
    if (!response.headers.get('Content-Type')?.includes('application/json')) {
      return {error:'Server latihan belum bisa dihubungi. Periksa jaringan dan sesi Cloudflare Access.', retryable:true};
    }
    const result = await response.json();
    if (!response.ok) {
      login.hidden = response.status !== 401;
      return {error:result.error, retryable:response.status >= 500, repeat:response.status === 422};
    }
    status.textContent = '';
    return result;
  } catch {
    return {error:'Sambungan terputus atau terlalu lama. Coba kirim rekaman lagi.', retryable:true};
  }
}

function addMessage(name, text, fromLearner = false) {
  const item = document.createElement('li');
  if (fromLearner) item.className = 'patient-question';
  const label = document.createElement('strong');
  const message = document.createElement('p');
  label.textContent = name;
  message.textContent = text;
  item.append(label, message);
  log.append(item);
  log.scrollTop = log.scrollHeight;
}

async function sendQuestion(turn) {
  if (!voiceActive || busy || answered >= maxQuestions) return;
  busy = true;
  pendingTurn = undefined;
  retryActions.hidden = true;
  review.disabled = true;
  stopVoice();
  voiceStatus.textContent = 'Mikrofon dijeda saat pertanyaan diproses.';
  const result = await askPatient({question:turn.question}, turn.clip);
  busy = false;
  review.disabled = !started;
  if (!voiceActive) {
    talk.disabled = answered >= maxQuestions || (!useServerVoice && !nativeRecognition);
    return;
  }
  if (result.error) {
    status.textContent = result.error;
    if (result.repeat) {
      listenAgain(550);
    } else if (result.retryable) {
      pendingTurn = turn;
      retryActions.hidden = false;
      retry.textContent = turn.clip ? 'Kirim ulang rekaman' : 'Coba kirim lagi';
      voiceStatus.textContent = 'Sesi masih aktif. Kirim ulang atau ucapkan pertanyaan lagi.';
      retry.focus();
    } else {
      pauseVoice();
    }
    return;
  }

  addMessage('Kamu', result.question || turn.question, true);
  addMessage('Pasien', result.answer);
  replyClips = result.voiceClips || [];
  result.covered.forEach(topic => covered.add(topic));
  answered += 1;
  review.disabled = false;
  if (answered >= maxQuestions) {
    pauseVoice();
    status.textContent = 'Sesi mencapai 30 pertanyaan. Kamu bisa membuka checklist.';
    review.focus();
  }
  if (!audio.checked || !speak(replyClips)) listenAgain();
}

retry.addEventListener('click', () => {
  if (pendingTurn) sendQuestion(pendingTurn);
});
retake.addEventListener('click', () => {
  pendingTurn = undefined;
  retryActions.hidden = true;
  status.textContent = '';
  listen();
});
review.addEventListener('click', () => {
  pauseVoice();
  status.textContent = '';
  conversation.hidden = true;
  summary.hidden = false;
  summary.querySelector('h2').focus();
});
element('resume').addEventListener('click', () => {
  summary.hidden = true;
  conversation.hidden = false;
  status.textContent = '';
  (talk.disabled ? review : talk).focus();
});
finish.addEventListener('click', async () => {
  finish.disabled = element('resume').disabled = true;
  const result = await askPatient({action:'finish'});
  finish.disabled = element('resume').disabled = false;
  if (result.error) {
    status.textContent = result.error;
    return;
  }
  element('count').textContent =
    `${result.rubric.filter(item => covered.has(item.id)).length} dari ${result.rubric.length} topik tergali.`;
  for (const {id, label} of result.rubric) {
    const item = document.createElement('li');
    item.textContent = `${covered.has(id) ? '✓ Sudah tergali' : '○ Belum tergali'} — ${label}`;
    element('checklist').append(item);
  }
  summary.hidden = true;
  results.hidden = false;
  results.querySelector('h2').focus();
});
element('restart').addEventListener('click', () => location.reload());
