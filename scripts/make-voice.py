"""Generate the Calm voice guide audio from src/content/voice.json.

Uses Kokoro (open-source neural text-to-speech, Apache-2.0) through kokoro-onnx, run locally.
Writes public/voice/<tool>/<clip>.mp3 (mono, 64 kbps) with ffmpeg.

    python scripts/make-voice.py <model.onnx> <voices.bin> [voice] [speed]
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
model, voices = sys.argv[1], sys.argv[2]
VOICE = sys.argv[3] if len(sys.argv) > 3 else 'af_heart'
SPEED = float(sys.argv[4]) if len(sys.argv) > 4 else 0.76
ONLY = (sys.argv[5] if len(sys.argv) > 5 else None) or None  # optional: one tool id
OUT = Path(sys.argv[6]) if len(sys.argv) > 6 and sys.argv[6] != '--cues' else ROOT / 'public' / 'voice'
CUES_ONLY = '--cues' in sys.argv

slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
kokoro = Kokoro(model, voices)
data = json.loads((ROOT / 'src/content/voice.json').read_text(encoding='utf8'))


SENTENCE_GAP = 1.1   # seconds of quiet between sentences
CLAUSE_GAP = 0.45    # extra quiet after a comma, on top of the voice's own


def speak(text: str, speed: float):
    samples, sr = kokoro.create(text, voice=VOICE, speed=speed, lang='en-us')
    samples = np.asarray(samples, dtype=np.float32)
    # Trim the model's own leading/trailing silence so the gaps below are what you hear.
    loud = np.where(np.abs(samples) > 0.01)[0]
    if len(loud): samples = samples[max(0, loud[0] - int(sr * 0.03)): loud[-1] + int(sr * 0.08)]
    fade = int(sr * 0.04)
    if len(samples) > 2 * fade:
        samples[:fade] *= np.linspace(0, 1, fade)
        samples[-fade:] *= np.linspace(1, 0, fade)
    return samples, sr


def speak_cue(text: str, speed: float):
    """Short phrases on their own make the model add a stray "uh" before the first word. So the cue is
    spoken after a lead-in ("Okay."), and everything up to the pause after the lead-in is cut off."""
    samples, sr = kokoro.create(f'Okay. {text[0].upper()}{text[1:]}.', voice=VOICE, speed=speed, lang='en-us')
    samples = np.asarray(samples, dtype=np.float32)
    w = int(sr * 0.01)
    env = np.array([np.sqrt(np.mean(samples[i:i + w] ** 2)) for i in range(0, len(samples) - w, w)])
    loud = env > 0.01
    start = int(np.argmax(loud))                      # "Okay" begins
    run = 0
    for i in range(start, len(env)):                  # find the pause after it (at least 120 ms of quiet)
        run = run + 1 if not loud[i] else 0
        if run >= 12:
            cut = i
            break
    else:
        raise RuntimeError(f'no pause found in cue: {text}')
    rest = samples[cut * w:]
    on = np.where(np.abs(rest) > 0.01)[0]
    rest = rest[max(0, on[0] - int(sr * 0.03)): on[-1] + int(sr * 0.08)]
    fade = int(sr * 0.03)
    rest[:fade] *= np.linspace(0, 1, fade); rest[-fade:] *= np.linspace(1, 0, fade)
    return rest, sr


def render(text: str, out: Path, lead: float = 0.3, tail: float = 0.4, speed: float = SPEED, cue: bool = False):
    """Speak sentence by sentence (and clause by clause), with unhurried pauses in between."""
    parts = []
    sr = 24000
    sentences = [x for x in re.split(r'(?<=[.!?])\s+', text.strip()) if x]
    if cue:
        a, sr = speak_cue(text, speed)
        sentences, parts = [], [a]
    for si, sentence in enumerate(sentences):
        clauses = [x for x in re.split(r'(?<=,)\s+', sentence) if x] if len(sentence) > 60 else [sentence]
        for ci, clause in enumerate(clauses):
            a, sr = speak(clause, speed)
            parts.append(a)
            if ci < len(clauses) - 1: parts.append(np.zeros(int(sr * CLAUSE_GAP), np.float32))
        if si < len(sentences) - 1: parts.append(np.zeros(int(sr * SENTENCE_GAP), np.float32))
    samples = np.concatenate([np.zeros(int(sr * lead), np.float32), *[p * 0.9 for p in parts], np.zeros(int(sr * tail), np.float32)])
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        wav = Path(d) / 'clip.wav'
        sf.write(wav, samples, sr)
        # Softer top end and a touch of low warmth; loudness is evened out across clips, at half volume (-6 dB) so it sits quietly.
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-af',
                        'lowpass=f=7500,bass=g=2:f=180,loudnorm=I=-27:TP=-9',
                        '-ac', '1', '-ar', '24000', '-b:a', '64k', str(out)], check=True)
    print(out)


for tool, script in data.items():
    if tool.startswith('_') or (ONLY and tool != ONLY):
        continue
    base = OUT / tool
    if CUES_ONLY: script = {'cues': script.get('cues', {})}
    if 'intro' in script: render(script['intro'], base / 'intro.mp3')
    if 'outro' in script: render(script['outro'], base / 'outro.mp3')
    for i, step in enumerate(script.get('steps', [])): render(step['say'], base / f'step-{i}.mp3')
    # Breathing cues have to fit inside their phase, so they carry almost no silence;
    # the one-second "sip" cue is spoken a little quicker than the rest.
    for label, say in script.get('cues', {}).items():
        render(say, base / f'cue-{slug(label)}.mp3', lead=0.02, tail=0.04, speed=0.9 if 'little more' in label else 0.74, cue=True)
