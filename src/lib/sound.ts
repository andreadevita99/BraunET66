type SoundVariant = 'digit' | 'equals' | 'power';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;

  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }

  if (!noiseBuffer && audioCtx) {
    const sampleRate = audioCtx.sampleRate;
    const length = Math.floor(sampleRate * 0.024);
    const buffer = audioCtx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const decay = Math.exp(-i / (sampleRate * 0.0045));
      data[i] = (Math.random() * 2 - 1) * decay;
    }
    noiseBuffer = buffer;
  }

  return audioCtx;
}

/** Synthesizes a subtle, muted rubber-dome mechanical click matching a vintage Braun ET66 keypad */
export function playKeyClick(variant: SoundVariant = 'digit'): void {
  const ctx = ensureAudioContext();
  if (!ctx || !noiseBuffer) return;

  const now = ctx.currentTime;

  // Short filtered noise transient (tactile contact)
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(
    variant === 'power' ? 1950 : variant === 'equals' ? 1150 : 1450,
    now
  );
  filter.Q.setValueAtTime(1.8, now);

  const noiseGain = ctx.createGain();
  const peak = variant === 'power' ? 0.065 : variant === 'equals' ? 0.085 : 0.055;
  noiseGain.gain.setValueAtTime(peak, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.018);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  // Subtle low damped body thud (ABS chassis resonance)
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  const startFreq = variant === 'power' ? 360 : variant === 'equals' ? 210 : 255;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(75, now + 0.016);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(variant === 'equals' ? 0.06 : 0.038, now);
  oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.018);

  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.02);
}
