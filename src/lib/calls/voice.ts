// Microphone → optional voice disguise → the stream that is sent to the other person.
//
// The disguise is a real-time pitch shifter (two overlapping read heads on a short delay line,
// crossfaded so their sum stays constant). It changes how high or low a voice sounds; it doesn't
// make anyone impossible to recognise, and the app says so.

export type VoiceMode = 'off' | 'deeper' | 'higher'

export const VOICE_MODES: { id: VoiceMode; label: string; ratio: number }[] = [
  { id: 'off', label: 'My own voice', ratio: 1 },
  { id: 'deeper', label: 'Deeper', ratio: 0.8 },
  { id: 'higher', label: 'Higher', ratio: 1.25 },
]

const WORKLET = `
class BolderPitch extends AudioWorkletProcessor {
  constructor() {
    super()
    this.size = 8192
    this.buf = new Float32Array(this.size)
    this.w = 0
    this.phase = 0
    this.ratio = 1
    this.port.onmessage = (e) => { this.ratio = e.data }
  }
  read(pos) {
    pos = ((pos % this.size) + this.size) % this.size
    const i = Math.floor(pos), f = pos - i
    return this.buf[i] * (1 - f) + this.buf[(i + 1) % this.size] * f
  }
  process(inputs, outputs) {
    const input = inputs[0] && inputs[0][0]
    const out = outputs[0] && outputs[0][0]
    if (!input || !out) return true
    const win = 1600
    for (let i = 0; i < input.length; i++) {
      this.buf[this.w] = input[i]
      if (this.ratio === 1) { out[i] = input[i] } else {
        this.phase = (this.phase + (1 - this.ratio) + win) % win
        const d1 = this.phase, d2 = (this.phase + win / 2) % win
        const g1 = Math.sin(Math.PI * d1 / win), g2 = Math.sin(Math.PI * d2 / win)
        out[i] = this.read(this.w - d1 - 1) * g1 * g1 + this.read(this.w - d2 - 1) * g2 * g2
      }
      this.w = (this.w + 1) % this.size
    }
    for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out)
    return true
  }
}
registerProcessor('bolder-pitch', BolderPitch)
`

export interface VoiceChain {
  ctx: AudioContext
  /** What the other person hears. */
  outgoing: MediaStream
  mic: MediaStream
  setMode(mode: VoiceMode): void
  setMuted(muted: boolean): void
  stop(): void
}

export async function openVoice(mode: VoiceMode): Promise<VoiceChain> {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false })
  const ctx = new AudioContext()
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }))
  await ctx.audioWorklet.addModule(url)
  URL.revokeObjectURL(url)
  const source = ctx.createMediaStreamSource(mic)
  const pitch = new AudioWorkletNode(ctx, 'bolder-pitch')
  const gain = ctx.createGain()
  const dest = ctx.createMediaStreamDestination()
  source.connect(pitch).connect(gain).connect(dest)
  const setMode = (m: VoiceMode) => pitch.port.postMessage(VOICE_MODES.find((v) => v.id === m)?.ratio ?? 1)
  setMode(mode)
  return {
    ctx, outgoing: dest.stream, mic,
    setMode,
    setMuted: (muted) => { gain.gain.value = muted ? 0 : 1 },
    stop: () => { mic.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {}) },
  }
}
