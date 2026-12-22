export async function recordQuestion(signal, status) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {channelCount:1, echoCancellation:true, noiseSuppression:true}, video:false
  });
  let context;
  try {
    if (signal.aborted) return null;
    context = new AudioContext();
    await context.resume();
    if (signal.aborted) return null;
    const source = context.createMediaStreamSource(stream);
    const analyzer = context.createAnalyser();
    analyzer.fftSize = 1024;
    source.connect(analyzer);
    const samples = new Float32Array(analyzer.fftSize);
    const mimeType = ['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4']
      .find(type => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, {mimeType, audioBitsPerSecond:48_000});

    return await new Promise((resolve, reject) => {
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
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        signal.removeEventListener('abort', stop);
        resolve(!signal.aborted && heard && chunks.length ? new Blob(chunks, {type:recorder.mimeType}) : null);
      };
      recorder.onerror = () => {
        signal.removeEventListener('abort', stop);
        stop();
        reject(new Error('Recording failed'));
      };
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
        if (now - start >= 18_000 || (heard && now - lastSpeech >= 850)) stop();
        else frame = requestAnimationFrame(monitor);
      };
      recorder.start();
      signal.addEventListener('abort', stop, {once:true});
      status('Mendengarkan pertanyaanmu…');
      frame = requestAnimationFrame(monitor);
    });
  } finally {
    stream.getTracks().forEach(track => track.stop());
    if (context && context.state !== 'closed') await context.close();
  }
}
