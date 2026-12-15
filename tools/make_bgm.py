"""Generate web/bgm.mp3: a 32 s seamless ambient loop (D major pads + music-box bells), rendered offline.
Run: python tools/make_bgm.py
Requires numpy and imageio-ffmpeg (bundled ffmpeg)."""
from pathlib import Path
import numpy as np, subprocess, tempfile, os

SR = 44100
BARS = 4
BAR = 8.0
DUR = BARS * BAR
N = int(SR * DUR)
rng = np.random.default_rng(20261214)
L = np.zeros(N, dtype=np.float64)
R = np.zeros(N, dtype=np.float64)

def add(buf, start, sig, pan):
    """Add sig at time start (seconds) into circular buffer buf (mono) with pan in [0,1]."""
    idx = (int(start * SR) + np.arange(len(sig))) % N
    np.add.at(buf, idx, sig * pan)

def midi(m): return 440.0 * 2 ** ((m - 69) / 12)

chords = [[50, 57, 61, 66], [47, 54, 57, 62], [43, 50, 54, 59], [45, 52, 57, 61]]
scale = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86]

# Pads: gentle crossfaded sine/triangle drones, one chord per 8 s bar
for bi, ch in enumerate(chords):
    t = np.arange(int((BAR + 4.0) * SR)) / SR
    env = np.minimum(t / 2.0, 1.0) * np.minimum(np.maximum((BAR + 4.0 - t) / 3.2, 0.0), 1.0)
    env = env * env * (3 - 2 * env)
    for m in ch:
        f = midi(m)
        for det, pan in ((1.0, 0.42), (1.0018, 0.58), (0.5, 0.5)):
            ph = rng.uniform(0, 2 * np.pi)
            tone = np.sin(2 * np.pi * f * det * t + ph) * 0.75 + np.sin(2 * np.pi * f * det * 2 * t + ph * 1.3) * 0.12
            add(L if pan < 0.5 else R, bi * BAR, tone * env * 0.050, 1.0)
            add(R if pan < 0.5 else L, bi * BAR, tone * env * 0.050, 0.35)

# Echo helper for bells (circular)
def bell(m, start, vel, pan):
    dur = 3.2
    t = np.arange(int(dur * SR)) / SR
    f = midi(m)
    env = np.exp(-t * 1.7) * np.minimum(t / 0.006, 1.0)
    sig = (np.sin(2 * np.pi * f * t) + 0.28 * np.sin(2 * np.pi * f * 2 * t) + 0.08 * np.sin(2 * np.pi * f * 3 * t)) * env * vel
    for k in range(4):
        t0 = start + 0.34 * k
        g = vel * (0.32 ** k) if k else 1.0
        add(L, t0, sig * g, pan)
        add(R, t0, sig * g, 0.32 + (1 - pan) * 0.5)

# Music-box melody: deterministic random walk, ~104 BPM grid
rng2 = np.random.default_rng(104)
note_i = 4
for step in range(int(DUR / 0.577)):
    tm = step * 0.577 + rng2.uniform(-0.01, 0.01)
    if step % 4 == 0 or rng2.random() < 0.72:
        note_i = int(np.clip(note_i + rng2.integers(-2, 3), 0, len(scale) - 1))
        bell(scale[note_i] + 12, tm % DUR, 0.16 + 0.08 * rng2.random(), 0.3 + 0.4 * rng2.random())
# soft low root accents at bar starts
for bi, ch in enumerate(chords):
    bell(ch[0], bi * BAR, 0.20, 0.5)

mix = np.stack([L, R], axis=1)
peak = np.max(np.abs(mix))
mix = mix / peak * 0.72
# gentle saturation
mix = np.tanh(mix * 1.15) / np.tanh(1.15)
rms = np.sqrt(np.mean(mix ** 2))
mix *= min(1.0, 0.16 / max(rms, 1e-9))
peak = np.max(np.abs(mix))
if peak > 0.95: mix *= 0.95 / peak
pcm = (mix * 32767).astype('<i2')

try:
    import imageio_ffmpeg
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:
    ffmpeg = 'ffmpeg'

out = Path(__file__).resolve().parents[1] / 'web' / 'bgm.mp3'
with tempfile.TemporaryDirectory() as tmp:
    wav = os.path.join(tmp, 'bgm.wav')
    import wave
    with wave.open(wav, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    subprocess.run([ffmpeg, '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '112k', '-ar', '44100', str(out)], check=True)
print('wrote', out, out.stat().st_size, 'bytes, rms', round(float(rms), 4), 'peak', round(float(peak), 3))
