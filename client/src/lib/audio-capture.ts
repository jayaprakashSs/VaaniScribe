export interface AudioCaptureHandle {
  stop: () => Promise<void>;
  getFrequencyLevels: (bars: number) => number[];
}

function downsampleTo16k(input: Float32Array, sourceRate: number): Int16Array {
  const targetRate = 16000;
  if (sourceRate === targetRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const sample = Math.max(-1, Math.min(1, input[i] ?? 0));
      out[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
    return out;
  }

  const ratio = sourceRate / targetRate;
  const newLength = Math.round(input.length / ratio);
  const result = new Int16Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;

  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < input.length; i++) {
      accum += input[i] ?? 0;
      count += 1;
    }
    const avg = count > 0 ? accum / count : 0;
    const clamped = Math.max(-1, Math.min(1, avg));
    result[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    offsetResult += 1;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Captures microphone audio, downsamples to 16kHz mono 16-bit PCM,
 * and exposes FFT magnitude bins for the real-time studio meter.
 */
export async function startMicrophonePcmCapture(
  onPcmChunk: (base64Pcm16: string) => void,
): Promise<AudioCaptureHandle> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone capture requires HTTPS or localhost in a modern browser.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioContext = new AudioCtx();
  if (audioContext.state === 'suspended') {
    await audioContext.resume();
  }
  const source = audioContext.createMediaStreamSource(stream);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 64;

  // ScriptProcessorNode provides broad browser compatibility for 4096-sample PCM streaming
  const processor = audioContext.createScriptProcessor(4096, 1, 1);
  const silentGain = audioContext.createGain();
  silentGain.gain.value = 0;

  processor.onaudioprocess = (event) => {
    const inputData = event.inputBuffer.getChannelData(0);
    const pcm16 = downsampleTo16k(inputData, audioContext.sampleRate);
    onPcmChunk(int16ToBase64(pcm16));
  };

  source.connect(analyser);
  analyser.connect(processor);
  processor.connect(silentGain);
  silentGain.connect(audioContext.destination);

  const freqBuffer = new Uint8Array(analyser.frequencyBinCount);

  return {
    getFrequencyLevels(bars: number): number[] {
      analyser.getByteFrequencyData(freqBuffer);
      const levels: number[] = [];
      const step = Math.max(1, Math.floor(freqBuffer.length / bars));
      for (let i = 0; i < bars; i++) {
        const value = freqBuffer[i * step] ?? 0;
        levels.push(value / 255);
      }
      return levels;
    },
    async stop(): Promise<void> {
      processor.disconnect();
      silentGain.disconnect();
      analyser.disconnect();
      source.disconnect();
      for (const track of stream.getTracks()) {
        track.stop();
      }
      if (audioContext.state !== 'closed') {
        await audioContext.close();
      }
    },
  };
}
