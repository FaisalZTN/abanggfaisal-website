export async function openPatientMicrophone(signal) {
  const context = new AudioContext();
  // Request audio activation while the start button still has a user gesture.
  context.resume().catch(() => {});
  let stream;
  function close() {
    stream?.getTracks().forEach(track => track.stop());
    if (context.state !== 'closed') context.close().catch(() => {});
  }
  signal.addEventListener('abort', close, {once:true});
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {channelCount:1, echoCancellation:true, noiseSuppression:true}, video:false
    });
    if (signal.aborted) {
      close();
      return null;
    }
    const track = stream.getAudioTracks()[0];
    if (!track) throw new Error('No audio track available');
    track.enabled = false;
    const source = context.createMediaStreamSource(stream);
    const analyzer = context.createAnalyser();
    analyzer.fftSize = 1024;
    source.connect(analyzer);
    return {stream, track, analyzer, context};
  } catch (error) {
    signal.removeEventListener('abort', close);
    close();
    if (signal.aborted) return null;
    throw error;
  }
}

export async function wakePatientMicrophone(context) {
  if (context.state === 'running') return;
  let timer;
  try {
    await Promise.race([
      context.resume(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Audio activation timed out')), 2300);
      })
    ]);
    if (context.state !== 'running') throw new Error('Audio context did not activate');
  } catch {
    const error = new Error('Browser requires a gesture to reactivate audio');
    error.name = 'MicrophoneNeedsGesture';
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function recordQuestion({stream, track, analyzer, context}, signal, status) {
  if (signal.aborted) return null;
  await wakePatientMicrophone(context);
  if (signal.aborted) return null;
  if (track.readyState === 'ended') return Promise.reject(new Error('Microphone disconnected'));
  const samples = new Float32Array(analyzer.fftSize);
  const mimeType = ['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4']
    .find(type => MediaRecorder.isTypeSupported(type));
  const recorder = new MediaRecorder(stream, {mimeType, audioBitsPerSecond:48_000});
  return new Promise((resolve, reject) => {
    const chunks = [];
    const start = performance.now();
    let speakingSince = 0;
    let lastSpeech = 0;
    let heard = false;
    let frame;
    let suspendedSince = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      if (recorder.state !== 'inactive') recorder.stop();
    };
    function clean() {
      track.enabled = false;
      signal.removeEventListener('abort', stop);
      track.removeEventListener('ended', disconnected);
      cancelAnimationFrame(frame);
    }
    function disconnected() {
      clean();
      stop();
      if (signal.aborted) resolve(null);
      else reject(new Error('Microphone disconnected'));
    }
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = () => {
      clean();
      resolve(!signal.aborted && heard && chunks.length ? new Blob(chunks, {type:recorder.mimeType}) : null);
    };
    recorder.onerror = disconnected;
    const monitor = now => {
      if (context.state !== 'running') {
        suspendedSince ||= now;
        if (now - suspendedSince > 2300) {
          clean();
          stop();
          const error = new Error('Browser suspended audio input');
          error.name = 'MicrophoneNeedsGesture';
          reject(error);
          return;
        }
        frame = requestAnimationFrame(monitor);
        return;
      }
      suspendedSince = 0;
      analyzer.getFloatTimeDomainData(samples);
      const rms = Math.sqrt(samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length);
      if (rms > .009) {
        speakingSince ||= now;
        if (!heard && now - speakingSince >= 120) {
          heard = true;
          status('Suara terdeteksi. Selesaikan pertanyaanmu…');
        }
        lastSpeech = now;
      } else {
        speakingSince = 0;
      }
      if (now - start >= 18_000 || (heard && now - lastSpeech >= 1000)) stop();
      else frame = requestAnimationFrame(monitor);
    };
    track.enabled = true;
    try { recorder.start(); } catch (error) { clean(); reject(error); return; }
    signal.addEventListener('abort', stop, {once:true});
    track.addEventListener('ended', disconnected, {once:true});
    status('Mendengarkan pertanyaanmu…');
    frame = requestAnimationFrame(monitor);
  });
}

// Decode the browser's container before sending a short mono WAV to the transcription service.
export async function prepareQuestionAudio(clip, context) {
  if (typeof OfflineAudioContext !== 'function') return clip;
  try {
    const decoded = await context.decodeAudioData(await clip.arrayBuffer());
    const sampleRate = 16000;
    const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * sampleRate), sampleRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const samples = (await offline.startRendering()).getChannelData(0);
    const wav = new DataView(new ArrayBuffer(44 + samples.length * 2));
    const tag = (position, value) => [...value].forEach((letter, index) => {
      wav.setUint8(position + index, letter.charCodeAt(0));
    });
    tag(0, 'RIFF');
    wav.setUint32(4, wav.byteLength - 8, true);
    tag(8, 'WAVE');
    tag(12, 'fmt ');
    wav.setUint32(16, 16, true);
    wav.setUint16(20, 1, true);
    wav.setUint16(22, 1, true);
    wav.setUint32(24, sampleRate, true);
    wav.setUint32(28, sampleRate * 2, true);
    wav.setUint16(32, 2, true);
    wav.setUint16(34, 16, true);
    tag(36, 'data');
    wav.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) {
      const sample = Math.max(-1, Math.min(1, samples[i]));
      wav.setInt16(44 + i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
    }
    return new Blob([wav], {type:'audio/wav'});
  } catch {
    // Some Safari versions cannot decode their own short MediaRecorder fragment.
    return clip;
  }
}
