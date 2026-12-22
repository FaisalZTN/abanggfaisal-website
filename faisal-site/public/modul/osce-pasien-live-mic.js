class PatientMicrophone extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chunk = new ArrayBuffer(2 * Math.round(sampleRate / 25));
    this.pcm = new DataView(this.chunk);
    this.offset = 0;
  }

  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples) return true;
    for (const sample of samples) {
      const clamped = Math.max(-1, Math.min(1, sample));
      this.pcm.setInt16(this.offset, Math.round(clamped * (clamped < 0 ? 32768 : 32767)), true);
      this.offset += 2;
      if (this.offset === this.chunk.byteLength) {
        this.port.postMessage(this.chunk, [this.chunk]);
        this.pcm = new DataView(this.chunk = new ArrayBuffer(this.offset));
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor('patient-microphone', PatientMicrophone);
