export async function openPatientMicrophone(signal) {
  const context = new AudioContext();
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
    await context.resume();
    if (signal.aborted) return null;
    const source = context.createMediaStreamSource(stream);
    const analyzer = context.createAnalyser();
    analyzer.fftSize = 1024;
    source.connect(analyzer);
    return {stream, track, analyzer};
  } catch (error) {
    signal.removeEventListener('abort', close);
    close();
    if (signal.aborted) return null;
    throw error;
  }
}

export function recordQuestion({stream, track, analyzer}, signal, status) {
  if (signal.aborted) return Promise.resolve(null);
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
      analyzer.getFloatTimeDomainData(samples);
      const rms = Math.sqrt(samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length);
      if (rms > .017) {
        speakingSince ||= now;
        if (now - speakingSince >= 120) heard = true;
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
