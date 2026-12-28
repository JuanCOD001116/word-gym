// The microphone. The recording stays in the memory of the page until it is sent to be corrected.

const FORMATS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];

const supportedFormat = () => FORMATS.find((format) => window.MediaRecorder?.isTypeSupported?.(format)) || '';

export class Recorder {
  #stream = null;
  #recorder = null;
  #timer = 0;

  /** Asks for permission. It throws if there is no microphone or he says no. */
  async open() {
    if (!window.MediaRecorder) throw new Error('This browser cannot record');
    this.#stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
  }

  get isRecording() {
    return this.#recorder?.state === 'recording';
  }

  /** onTick gets the seconds. onDone gets { blob, seconds } when he stops or when there is no more time. */
  start({ maxSeconds, onTick, onDone }) {
    const format = supportedFormat();
    const chunks = [];
    const startedAt = Date.now();
    const secondsNow = () => (Date.now() - startedAt) / 1000;
    const recorder = new MediaRecorder(this.#stream, {
      ...(format && { mimeType: format }),
      audioBitsPerSecond: 32000,
    });
    this.#recorder = recorder;
    recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
    recorder.onstop = () => {
      clearInterval(this.#timer);
      const type = (recorder.mimeType || format || 'audio/webm').split(';')[0];
      onDone({ blob: new Blob(chunks, { type }), seconds: Math.round(secondsNow()) });
    };
    recorder.start(1000);
    this.#timer = setInterval(() => {
      onTick(secondsNow());
      if (secondsNow() >= maxSeconds) this.stop();
    }, 250);
  }

  stop() {
    if (this.isRecording) this.#recorder.stop();
  }

  /** He left: what was being recorded is thrown away, and the light of the microphone goes off. */
  close() {
    clearInterval(this.#timer);
    if (this.isRecording) {
      this.#recorder.onstop = null;
      this.#recorder.stop();
    }
    this.#stream?.getTracks().forEach((track) => track.stop());
    this.#stream = null;
  }
}
