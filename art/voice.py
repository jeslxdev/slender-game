"""Trata a leitura seca do atendente e grava o MP3 e os tempos de cada fala.

Chamado por art/voice.mjs. Camadas da voz:
  corpo     fita lenta: tom e garganta descem juntos, como num corpo maior
  por baixo a mesma fala uma quinta abaixo, desafinada e atrasada
  sussurro  só o sopro da fala, sem tom, um pouco adiantado: guarda as consoantes
  sopro     eco invertido que chega antes da primeira palavra
"""
import json, os, sys, wave
import numpy as np
import aud

WORK = sys.argv[sys.argv.index("--") + 1]
RATE = 24000
rng = np.random.default_rng(47)


def read(path):
    with wave.open(path) as f:
        assert f.getsampwidth() == 2
        x = np.frombuffer(f.readframes(f.getnframes()), "<i2").astype(float) / 32768
        return x.reshape(-1, f.getnchannels()).mean(1), f.getframerate()


def resample(x, ratio):
    """ratio > 1 alonga e baixa o tom."""
    n = int(len(x) * ratio)
    if ratio < 1:
        x = band(x, 0, RATE * ratio * .48)
    return np.interp(np.arange(n) / ratio, np.arange(len(x)), x)


def band(x, low, high, rate=RATE):
    f = np.fft.rfftfreq(len(x), 1 / rate)
    gain = np.ones(len(f))
    if low: gain *= 1 / np.sqrt(1 + (low / np.maximum(f, 1e-3)) ** 6)
    if high: gain *= 1 / np.sqrt(1 + (f / high) ** 8)
    return np.fft.irfft(np.fft.rfft(x) * gain, len(x))


SIZE, HOP = 1024, 256
WINDOW = np.hanning(SIZE + 1)[:-1]


def frames(x):
    x = np.pad(x, (SIZE, SIZE * 2))
    count = (len(x) - SIZE) // HOP
    return np.fft.rfft(x[np.arange(SIZE) + HOP * np.arange(count)[:, None]] * WINDOW)


def rebuild(spec, hop, length, skip):
    out = np.zeros(hop * len(spec) + SIZE)
    weight = np.zeros_like(out)
    for i, frame in enumerate(np.fft.irfft(spec, SIZE)):
        out[i * hop:i * hop + SIZE] += frame * WINDOW
        weight[i * hop:i * hop + SIZE] += WINDOW ** 2
    out = out / np.maximum(weight, .1)
    out = out[int(skip):int(skip) + length]
    return np.pad(out, (0, length - len(out)))


def lower(x, factor):
    """Baixa o tom sem mudar a duração: vocoder de fase e depois reamostragem."""
    spec = frames(x)
    hop = int(round(HOP * factor))
    omega = 2 * np.pi * np.arange(SIZE // 2 + 1) / SIZE
    phase = np.angle(spec)
    advance = np.diff(phase, axis=0) - HOP * omega
    advance -= 2 * np.pi * np.round(advance / (2 * np.pi))
    turn = np.vstack([phase[:1], phase[0] + np.cumsum((omega + advance / HOP) * hop, axis=0)])
    short = rebuild(np.abs(spec) * np.exp(1j * turn), hop, int(len(x) * hop / HOP), SIZE * hop / HOP)
    out = resample(short, HOP / hop)
    return np.pad(out, (0, max(0, len(x) - len(out))))[:len(x)]


def whisper(x):
    """Mantém a forma da boca e troca as cordas vocais por ar."""
    level = np.abs(frames(x))
    kernel = np.hanning(15); kernel /= kernel.sum()
    wide = np.pad(level, ((0, 0), (7, 7)), "edge")
    level = sum(k * wide[:, i:i + level.shape[1]] for i, k in enumerate(kernel))
    phase = rng.uniform(-np.pi, np.pi, level.shape)
    return rebuild(level * np.exp(1j * phase), HOP, len(x), SIZE)


def convolve(a, b):
    n = len(a) + len(b) - 1
    size = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(a, size) * np.fft.rfft(b, size), size)[:n]


def tighten(x, longest=.34):
    """Encurta os silêncios da leitura, sem tocar nas palavras."""
    step = RATE // 100
    level = np.sqrt(np.mean(x[:len(x) // step * step].reshape(-1, step) ** 2, axis=1))
    quiet = level < .02 * level.max()
    keep, run = np.ones(len(level), bool), 0
    for i, q in enumerate(quiet):
        run = run + 1 if q else 0
        keep[i] = run <= longest * 100
    # Junta os trechos com uma passagem curta, para não estalar.
    out, start = np.zeros(0), 0
    edges = np.flatnonzero(np.diff(np.concatenate([[0], keep.astype(int), [0]])))
    for a, b in edges.reshape(-1, 2) * step:
        piece = x[a:b].copy()
        n = min(120, len(piece) // 2)
        piece[:n] *= np.linspace(0, 1, n)
        piece[-n:] *= np.linspace(1, 0, n)
        out = np.concatenate([out, piece])
    return out


def rms(x):
    loud = np.abs(x) > .02 * np.abs(x).max()
    return np.sqrt(np.mean(x[loud] ** 2))


def shifted(x, seconds):
    n = int(seconds * RATE)
    return np.concatenate([np.zeros(n), x])[:len(x)] if n >= 0 else np.concatenate([x[-n:], np.zeros(-n)])


def monster(dry, rate):
    x = resample(dry, RATE / rate)
    edge = np.flatnonzero(np.abs(x) > .012)
    x = tighten(x[max(0, edge[0] - 480):edge[-1] + 1200])
    lead, tail = int(.3 * RATE), int(.5 * RATE)
    body = np.pad(resample(x, 1.24), (lead, tail))
    t = np.arange(len(body)) / RATE
    body /= rms(body)
    under = lower(body, .667)
    under *= 1 / rms(under)
    # A garganta falha: um tremor irregular entre 24 e 38 Hz.
    wobble = np.interp(t, np.arange(0, t[-1] + .2, .09), rng.uniform(24, 38, len(np.arange(0, t[-1] + .2, .09))))
    growl = .5 + .5 * np.sin(2 * np.pi * np.cumsum(wobble) / RATE)
    air = band(whisper(body), 900, 9000)
    air *= 1 / rms(air)
    voice = body * (1 - .30 * growl) + .62 * shifted(under, .019) * (1 - .55 * growl)
    voice = np.tanh(voice * .62) / .62
    voice += .34 * shifted(air, -.012)
    # Uma segunda boca, mais longe e fora de tempo.
    voice += .13 * shifted(band(lower(body, .84), 260, 3200), .085)
    decay = rng.normal(size=int(.62 * RATE)) * np.exp(-np.arange(int(.62 * RATE)) / RATE * 7.5)
    ghost = convolve(band(body + .5 * air, 220, 4200)[::-1], band(decay, 200, 3800))[:len(body)][::-1]
    voice += .19 * ghost / rms(ghost)
    room = convolve(voice, decay)[:len(voice)]
    voice += .10 * room / rms(room)
    spec, f = np.fft.rfft(voice), np.fft.rfftfreq(len(voice), 1 / RATE)
    # Peito mais cheio e presença nas consoantes; nada abaixo do que se ouve.
    spec *= (1 + .75 * np.exp(-((f - 125) / 70) ** 2) + .5 * np.exp(-((f - 2900) / 1100) ** 2)) / np.sqrt(1 + (58 / np.maximum(f, 1)) ** 8)
    voice = np.fft.irfft(spec, len(voice))
    voice *= .15 / rms(voice)
    voice = np.where(np.abs(voice) > .5, np.sign(voice) * (.5 + .4 * np.tanh((np.abs(voice) - .5) / .4)), voice)
    fade = int(.09 * RATE)
    voice[:fade] *= np.linspace(0, 1, fade)
    voice[-fade * 3:] *= np.linspace(1, 0, fade * 3)
    return voice, clarity(body, voice)


def clarity(clean, voice):
    """Quanto o movimento da fala limpa sobrevive ao tratamento (1 = todo)."""
    f = np.fft.rfftfreq(SIZE, 1 / RATE)
    marks = []
    for low, high in [(300, 700), (700, 1300), (1300, 2300), (2300, 4000)]:
        a, b = (np.log(np.abs(frames(x)[:, (f >= low) & (f < high)]).mean(1) + .02 * np.abs(x).max()) for x in (clean, voice))
        marks.append(np.corrcoef(a, b)[0, 1])
    return float(np.mean(marks))


with open(os.path.join(WORK, "lines.json"), encoding="utf8") as f:
    lines = json.load(f)
track, cues, gap, at = [np.zeros(int(.2 * RATE))], {}, int(.3 * RATE), int(.2 * RATE)
for line in lines:
    voice, clear = monster(*read(os.path.join(WORK, line["id"] + ".wav")))
    cues[line["id"]] = [round(at / RATE, 3), round(len(voice) / RATE, 3)]
    print(f"{line['id']:9} {len(voice) / RATE:4.1f} s  pico {np.abs(voice).max():.2f}  clareza {clear:.2f}")
    track += [voice, np.zeros(gap)]
    at += len(voice) + gap
track = np.concatenate(track).astype(np.float32)[:, None]
out = os.path.abspath("src/assets/clerk-voice.mp3")
aud.Sound.buffer(track, RATE).write(out, RATE, aud.CHANNELS_MONO, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, 48000, 4096)
with open("src/clerkCues.js", "w", encoding="utf8", newline="\n") as f:
    f.write("// Gerado por art/voice.mjs: início e duração de cada fala, em segundos.\nexport default ")
    f.write("{\n" + "".join(f"  {k}: {json.dumps(v)},\n" for k, v in cues.items()) + "};\n")
print("voz", round(len(track) / RATE, 1), "s", os.path.getsize(out), "bytes")
