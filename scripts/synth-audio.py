#!/usr/bin/env python3
"""
Su Yükseliyor için telifsiz ses efektleri ve müzik sentezleyici.
Tüm sesler matematiksel olarak üretilir (numpy); gerçek kayıt yoktur, dolayısıyla lisans sorunu da yoktur.

Çalıştır:  python3 scripts/synth-audio.py            (hepsini üretir)
           python3 scripts/synth-audio.py boom_deep   (yalnızca adı verilenleri)
Gereken:   numpy, ffmpeg (müzik mp3'e çevrilirken)

Döngüde çalınan sesler (loop) ve müzikler dairesel (FFT) filtreleme ile üretilir: başı ve sonu kesintisiz birleşir.
Herhangi bir dosyayı gerçek bir kayıtla değiştirmek istersen aynı adla public/audio/ altına koyman yeterli.
"""
import os
import subprocess
import sys
import wave

import numpy as np

SR = 48000
ROOT = os.path.join(os.path.dirname(__file__), "..", "public", "audio")
SFX_DIR = os.path.join(ROOT, "sfx")
MUSIC_DIR = os.path.join(ROOT, "music")
rng = np.random.default_rng(7)


# ─── Temel yapı taşları ────────────────────────────────────
class Sig(np.ndarray):
    """Farklı uzunluktaki kısa sesler toplanırken kısa olanı sessizlikle uzatır."""

    def _pad(self, other):
        if isinstance(other, np.ndarray) and other.ndim == 1 and len(other) != len(self):
            n = max(len(self), len(other))
            a = np.zeros(n)
            a[: len(self)] = self
            b = np.zeros(n)
            b[: len(other)] = other
            return a.view(Sig), b
        return self, other

    def __add__(self, other):
        a, b = self._pad(other)
        return np.add(np.asarray(a), np.asarray(b) if isinstance(b, np.ndarray) else b).view(Sig)

    __radd__ = __add__


def sig(x):
    return np.asarray(x, dtype=float).view(Sig)


def T(d):
    return np.arange(int(round(d * SR))) / SR


def sine(f, d, ph=0.0):
    f = np.broadcast_to(f, T(d).shape) if np.ndim(f) else f
    if np.ndim(f):
        return np.sin(2 * np.pi * np.cumsum(f) / SR + ph)
    return np.sin(2 * np.pi * f * T(d) + ph)


def saw(f, d):
    ph = np.cumsum(np.broadcast_to(f, T(d).shape)) / SR
    return 2 * (ph % 1) - 1


def square(f, d, duty=0.5):
    ph = np.cumsum(np.broadcast_to(f, T(d).shape)) / SR
    return np.where(ph % 1 < duty, 1.0, -1.0)


def noise(d):
    return rng.standard_normal(int(round(d * SR)))


def fft_filter(x, lo=None, hi=None, tilt=0.0):
    """Dairesel FFT filtresi: lo/hi Hz (yumuşak kenar), tilt = dB/oktav (pembe gürültü için -3)."""
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    if lo:
        g *= 1 / (1 + (lo / np.maximum(f, 1e-3)) ** 4)
    if hi:
        g *= 1 / (1 + (f / hi) ** 4)
    if tilt:
        g *= (np.maximum(f, 20) / 1000) ** (tilt / 6.02)
    return np.fft.irfft(X * g, n)


def bp(x, lo, hi):
    return fft_filter(x, lo, hi)


def env(d, a=0.005, r=None, curve=4.0):
    t = T(d)
    e = np.minimum(1, t / max(a, 1e-4))
    rel = d - a if r is None else r
    e *= np.exp(-curve * np.maximum(0, t - a) / max(rel, 1e-4))
    return e


def adsr(d, a, s_level, r):
    t = T(d)
    e = np.minimum(1, t / max(a, 1e-4))
    e = np.where(t > a, s_level + (1 - s_level) * np.exp(-(t - a) * 8), e)
    tail = np.clip((d - t) / max(r, 1e-4), 0, 1)
    return e * tail


def place(buf, x, at):
    x = np.asarray(x)
    i = int(round(at * SR))
    j = min(len(buf), i + len(x))
    if i < len(buf):
        buf[i:j] += x[: j - i]
    return buf


def silence(d):
    return np.zeros(int(round(d * SR)))


def reverb(x, size=1.2, mix=0.3, damp=4000, circular=False):
    n_ir = int(round(size * SR))
    ir = rng.standard_normal(n_ir) * np.exp(-6 * np.arange(n_ir) / n_ir)
    ir = fft_filter(ir, 200, damp)
    ir /= np.sqrt(np.sum(ir**2)) + 1e-9
    if circular:
        n = len(x)
        irp = np.zeros(n)
        irp[: min(n, n_ir)] = ir[: min(n, n_ir)]
        wet = np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(irp), n)
    else:
        n = len(x) + n_ir
        wet = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)
        x = np.concatenate([x, np.zeros(n_ir)])
    return (1 - mix) * x + mix * wet


def metal(freqs, d, decay=3.0, amps=None):
    out = np.zeros(int(round(d * SR)))
    amps = amps or [1 / (i + 1) for i in range(len(freqs))]
    for i, (f, a) in enumerate(zip(freqs, amps)):
        out += a * sine(f, d) * env(d, 0.001, curve=decay * (1 + i * 0.6))
    return sig(out)


def click(d=0.01, hi=6000):
    return sig(fft_filter(noise(d), 1500, hi) * env(d, 0.0005, curve=8))


def thump(f0=60, f1=35, d=0.4):
    f = np.geomspace(f0, f1, int(round(d * SR)))
    return sig(sine(f, d) * env(d, 0.002, curve=6))


def norm(x, peak_db=-3.0):
    p = np.max(np.abs(x)) + 1e-9
    return x / p * 10 ** (peak_db / 20)


def fade(x, fi=0.005, fo=0.02):
    n = len(x)
    a, b = int(round(fi * SR)), int(round(fo * SR))
    if a:
        x[:a] *= np.linspace(0, 1, a)
    if b:
        x[n - b :] *= np.linspace(1, 0, b)
    return x


def write_wav(path, x):
    x = np.clip(x, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def periodic(f, loop):
    """Döngü süresine tam oturan frekans (kesintisiz döngü için)."""
    return round(f * loop) / loop


# ─── Ses efektleri ─────────────────────────────────────────
SFX = {}


def sfx(name, loop=False):
    def deco(fn):
        SFX[name] = (fn, loop)
        return fn

    return deco


@sfx("alarm_two_tone", loop=True)
def _():
    L = 3.2
    out = np.zeros(int(round(L * SR)))
    for k in range(8):
        f = 660 if k % 2 == 0 else 880
        tone = (square(f, 0.4, 0.4) * 0.5 + sine(f * 2, 0.4) * 0.3) * adsr(0.4, 0.01, 0.9, 0.03)
        place(out, tone, k * 0.4)
    return reverb(bp(out, 300, 5000), 0.8, 0.25, circular=True)


@sfx("alert_bip")
def _():
    out = silence(0.4)
    for k in range(2):
        place(out, sine(1250, 0.08) * adsr(0.08, 0.003, 0.9, 0.01), k * 0.13)
    return out


@sfx("alert_low_long")
def _():
    d = 1.3
    f = 220 * (1 + 0.01 * np.sin(2 * np.pi * 5 * T(d)))
    return fft_filter(saw(f, d), None, 1800) * adsr(d, 0.03, 0.9, 0.25)


@sfx("bed_spring_creak")
def _():
    d = 1.4
    f = 900 + 500 * np.sin(np.pi * T(d) / d) + 60 * np.sin(2 * np.pi * 23 * T(d))
    x = sine(f, d) * (0.5 + 0.5 * np.sin(2 * np.pi * 31 * T(d)) ** 2) * env(d, 0.05, curve=2)
    return reverb(x * 0.6 + bp(noise(d), 1500, 4000) * 0.08 * env(d, 0.01), 1.0, 0.35)


@sfx("beep_short")
def _():
    return sine(1800, 0.12) * adsr(0.12, 0.002, 0.9, 0.02)


@sfx("boom_deep")
def _():
    d = 4.0
    body = sine(np.geomspace(90, 32, int(round(d * SR))), d) * env(d, 0.004, curve=3)
    crack = fft_filter(noise(d), None, 400) * env(d, 0.002, curve=10) * 0.8
    return reverb(body + crack, 2.5, 0.35, damp=1500)


@sfx("breath_fast")
def _():
    d = 3.0
    n = bp(noise(d), 500, 2600)
    shape = np.maximum(0, np.sin(2 * np.pi * 2.0 * T(d))) ** 1.5
    return n * shape * 0.6


@sfx("card_reader")
def _():
    out = silence(0.7)
    place(out, bp(noise(0.25), 2000, 8000) * np.linspace(0.2, 1, int(round(0.25 * SR))) * 0.4, 0.0)
    place(out, sine(1500, 0.12) * adsr(0.12, 0.002, 0.9, 0.02), 0.3)
    return out


@sfx("clock_tick", loop=True)
def _():
    out = silence(1.0)
    place(out, click(0.012, 9000) + metal([3200, 5100], 0.05, 30) * 0.3, 0.0)
    return out


@sfx("confirm_tone")
def _():
    out = silence(0.5)
    place(out, sine(880, 0.12) * adsr(0.12, 0.003, 0.9, 0.03), 0)
    place(out, sine(1320, 0.2) * adsr(0.2, 0.003, 0.9, 0.08), 0.11)
    return out


@sfx("cough_echo")
def _():
    out = silence(1.6)
    for k, at in enumerate([0, 0.35, 0.62]):
        d = 0.22
        place(out, bp(noise(d), 250, 1800) * env(d, 0.01, curve=5) * (1 - k * 0.2), at)
    return reverb(out, 2.0, 0.5, damp=2500)


@sfx("crt_on")
def _():
    d = 1.2
    out = thump(70, 40, 0.3) * 0.8
    out = np.concatenate([out, silence(d - 0.3)])
    whine = sine(7800, d) * 0.08 * np.minimum(1, T(d) / 0.3) * env(d, 0.3, curve=2)
    crack = bp(noise(d), 2000, 9000) * (rng.random(int(round(d * SR))) > 0.995) * 0.8
    return sig(out) + whine + crack


@sfx("crt_off")
def _():
    d = 0.9
    return sine(np.geomspace(6000, 120, int(round(d * SR))), d) * env(d, 0.002, curve=3) * 0.4 + np.concatenate([click(0.02), silence(d - 0.02)])


@sfx("data_scroll")
def _():
    d = 3.0
    out = silence(d)
    for k in range(int(d * 22)):
        f = rng.choice([1800, 2400, 3000, 3600])
        place(out, sine(f, 0.018) * adsr(0.018, 0.001, 0.8, 0.005) * 0.5, k / 22 + rng.random() * 0.01)
    return out


@sfx("dog_bark_far")
def _():
    out = silence(2.0)
    for at in (0.0, 0.45):
        d = 0.25
        f = np.linspace(420, 300, int(round(d * SR)))
        bark = (saw(f, d) * 0.6 + bp(noise(d), 400, 1400) * 0.5) * env(d, 0.01, curve=4)
        place(out, fft_filter(bark, 200, 1100), at)
    return reverb(out, 2.0, 0.6, damp=1500)


@sfx("door_creak_heavy")
def _():
    d = 3.2
    f = 55 + 25 * np.sin(np.pi * T(d) / d) + 8 * rng.standard_normal(int(round(d * SR))).cumsum() / SR
    x = fft_filter(saw(np.abs(f), d), 150, 2500) * adsr(d, 0.2, 0.9, 0.5)
    return reverb(x * 0.7, 1.8, 0.4, damp=2500)


@sfx("door_handle")
def _():
    out = silence(0.7)
    place(out, click(0.01) + metal([2100, 3400, 5200], 0.15, 20) * 0.4, 0.0)
    place(out, click(0.01) + metal([1800, 2900], 0.25, 14) * 0.5, 0.28)
    return out


def hydraulic(d, close):
    hiss = bp(noise(d), 1500, 7000) * 0.25 * adsr(d, 0.3, 0.8, 0.6)
    f = np.linspace(60, 85, int(round(d * SR))) if not close else np.linspace(85, 60, int(round(d * SR)))
    motor = fft_filter(saw(f, d), None, 400) * 0.6 * adsr(d, 0.2, 0.9, 0.4)
    x = hiss + motor
    if close:
        x = np.concatenate([x, silence(1.2)])
        place(x, thump(80, 35, 0.6) * 1.2 + metal([180, 410, 730], 1.0, 4) * 0.5, d - 0.1)
    return reverb(x, 1.5, 0.3, damp=2500)


@sfx("door_hydraulic_close")
def _():
    return hydraulic(2.6, True)


@sfx("door_hydraulic_open")
def _():
    return hydraulic(3.0, False)


@sfx("electronic_hum", loop=True)
def _():
    L = 4.0
    x = sum(sine(periodic(120 * k, L), L) / k for k in (1, 2, 3, 5))
    buzz = bp(noise(L), 2000, 6000) * 0.04
    return x * 0.4 + buzz


@sfx("elevator_ding")
def _():
    d = 1.8
    return reverb(metal([1318, 2636, 3953, 1975], d, 2.0, [1, 0.4, 0.2, 0.3]), 1.2, 0.3)


@sfx("elevator_motor")
def _():
    d = 4.0
    f = np.linspace(70, 110, int(round(d * SR)))
    x = fft_filter(saw(f, d), None, 500) * 0.6 + sine(f * 4.1, d) * 0.08
    return x * adsr(d, 0.8, 0.9, 0.6)


@sfx("empty_echo")
def _():
    d = 3.0
    rumble = fft_filter(noise(d), 20, 120) * 0.6 * adsr(d, 0.5, 0.8, 1.0)
    out = rumble
    for at in (0.4, 1.5, 2.3):
        place(out, sine(np.geomspace(1500, 2400, 2000), 2000 / SR) * env(2000 / SR, 0.001, curve=6) * 0.3, at)
    return reverb(out, 2.5, 0.6, damp=2000)


@sfx("error_short")
def _():
    out = silence(0.5)
    place(out, fft_filter(square(420, 0.15), None, 3000) * adsr(0.15, 0.003, 0.9, 0.02) * 0.6, 0)
    place(out, fft_filter(square(300, 0.22), None, 3000) * adsr(0.22, 0.003, 0.9, 0.04) * 0.6, 0.17)
    return out


@sfx("fan_calm", loop=True)
def _():
    L = 4.0
    x = fft_filter(noise(L), 60, 900, tilt=-3)
    return x * (0.85 + 0.15 * np.sin(2 * np.pi * periodic(24, L) * T(L)))


@sfx("fan_spinup")
def _():
    d = 4.0
    f = np.linspace(20, 110, int(round(d * SR)))
    blade = 0.75 + 0.25 * np.sin(2 * np.pi * np.cumsum(f) / SR)
    x = fft_filter(noise(d), 80, 1500, tilt=-3) * blade * np.minimum(1, T(d) / 2.5)
    return x + sine(f * 2, d) * 0.1 * np.minimum(1, T(d) / 2.5)


def steps(d, every, kind):
    out = silence(d)
    k = 0
    while k * every < d - 0.2:
        at = k * every + rng.random() * 0.03
        if kind == "metal":
            s = click(0.015, 5000) * 0.6 + metal([380 + rng.random() * 40, 910, 1650], 0.35, 10) * 0.35 + thump(90, 60, 0.12) * 0.5
        elif kind == "gravel":
            g = 0.12
            s = bp(noise(g), 800, 6000) * (rng.random(int(round(g * SR))) > 0.7) * env(g, 0.005, curve=4)
        else:  # koşu
            s = thump(110, 70, 0.08) * 0.8 + click(0.01, 4000) * 0.4
        place(out, s * (0.8 + rng.random() * 0.3), at)
        k += 1
    return out


@sfx("footsteps_metal")
def _():
    return reverb(steps(5.0, 0.55, "metal"), 1.5, 0.35)


@sfx("gravel_steps")
def _():
    return steps(4.0, 0.6, "gravel")


@sfx("running_steps")
def _():
    return reverb(steps(3.0, 0.29, "run"), 1.0, 0.3)


@sfx("glitch_hard")
def _():
    d = 1.0
    out = silence(d)
    for k in range(14):
        seg = rng.uniform(0.02, 0.08)
        f = rng.choice([90, 180, 700, 1400, 3000])
        x = square(f, seg) * 0.6 if rng.random() > 0.5 else noise(seg) * 0.5
        x = np.round(x * 4) / 4
        place(out, x, rng.random() * (d - seg))
    return out


@sfx("grow_lights_hum", loop=True)
def _():
    L = 4.0
    return sine(periodic(100, L), L) * 0.35 + sine(periodic(200, L), L) * 0.15 + bp(noise(L), 6000, 9000) * 0.05


@sfx("gun_safety_click")
def _():
    return click(0.008, 10000) + metal([3200, 4700, 6100], 0.25, 25) * 0.4


def heart(L, bpm, loud=1.0):
    out = silence(L)
    beat = 60 / bpm
    k = 0
    while k * beat < L - 0.01:
        place(out, thump(65, 40, 0.18) * loud, k * beat)
        place(out, thump(55, 35, 0.16) * 0.7 * loud, k * beat + 0.18)
        k += 1
    return fft_filter(out, None, 180, )


@sfx("heartbeat_fast", loop=True)
def _():
    return heart(2.0, 120)


@sfx("heartbeat_slow", loop=True)
def _():
    return heart(2.0, 60)


@sfx("heartbeat_layered")
def _():
    d = 6.0
    out = silence(d)
    t, k = 0.0, 0
    while t < d - 0.4:
        bpm = 60 + 70 * (t / d)
        place(out, thump(65, 40, 0.18), t)
        place(out, thump(55, 35, 0.16) * 0.7, t + 0.17)
        t += 60 / bpm
        k += 1
    return out + fft_filter(noise(d), 30, 90) * 0.15 * np.linspace(0, 1, int(round(d * SR)))


@sfx("hum_low", loop=True)
def _():
    L = 4.0
    x = sine(periodic(55, L), L) + sine(periodic(55.5, L), L) * 0.7 + sine(periodic(110, L), L) * 0.3
    return x * 0.4 + fft_filter(noise(L), 30, 200) * 0.2


@sfx("hydraulic_hiss")
def _():
    d = 1.6
    return bp(noise(d), 2000, 9000) * env(d, 0.02, curve=3) * 0.7


@sfx("incubator_hiss")
def _():
    d = 2.2
    x = bp(noise(d), 1500, 8000) * env(d, 0.01, curve=2.5) * 0.6
    place(x, sine(2000, 0.1) * adsr(0.1, 0.002, 0.9, 0.02) * 0.5, 1.6)
    return x


@sfx("intercom_click")
def _():
    out = silence(0.2)
    place(out, click(0.008), 0)
    place(out, bp(noise(0.12), 800, 4000) * env(0.12, 0.002, curve=5) * 0.3, 0.01)
    return out


@sfx("intercom_clip")
def _():
    d = 0.45
    x = bp(noise(d), 500, 3500) * env(d, 0.002, curve=3)
    return np.clip(x * 3, -0.7, 0.7)


@sfx("keypad")
def _():
    out = silence(1.6)
    pairs = [(697, 1209), (770, 1336), (852, 1477), (941, 1336)]
    for k, (a, b) in enumerate(pairs):
        place(out, (sine(a, 0.12) + sine(b, 0.12)) * 0.5 * adsr(0.12, 0.003, 0.9, 0.02), k * 0.3)
    return out


@sfx("lock_heavy")
def _():
    d = 1.4
    x = np.concatenate([thump(90, 40, 0.5) * 1.2, silence(d - 0.5)])
    x += metal([160, 390, 640, 1020], d, 4) * 0.5 + np.concatenate([click(0.02, 3000), silence(d - 0.02)])
    return reverb(x, 1.6, 0.35, damp=2000)


@sfx("match_tone")
def _():
    out = silence(0.7)
    for k, f in enumerate([880, 1175, 1568]):
        place(out, sine(f, 0.14) * adsr(0.14, 0.003, 0.9, 0.05), k * 0.12)
    return out


@sfx("metal_clank")
def _():
    d = 1.2
    x = metal([523, 1187, 2011, 3017], d, 5) * 0.7 + np.concatenate([click(0.01, 6000), silence(d - 0.01)]) + np.concatenate([thump(120, 60, 0.15), silence(d - 0.15)]) * 0.6
    return reverb(x, 1.2, 0.3)


@sfx("metal_punch")
def _():
    d = 0.9
    x = np.concatenate([thump(100, 45, 0.25) * 1.2, silence(d - 0.25)]) + metal([240, 610, 1150, 1900], d, 6) * 0.45
    return reverb(x, 1.0, 0.3, damp=2500)


@sfx("metal_tonk_deep")
def _():
    d = 2.8
    return reverb(metal([110, 277, 431, 688], d, 1.6), 2.2, 0.45, damp=1800)


@sfx("paper_rustle")
def _():
    d = 1.2
    x = bp(noise(d), 1500, 9000) * (np.abs(fft_filter(noise(d), None, 15)) * 3) * 0.6
    return x * adsr(d, 0.05, 0.9, 0.2)


@sfx("plotter_draw")
def _():
    d = 3.0
    on = (np.sin(2 * np.pi * 1.7 * T(d)) > -0.2).astype(float)
    on = fft_filter(on, None, 40)
    return fft_filter(square(310, d), None, 2500) * 0.25 * on


@sfx("power_down")
def _():
    d = 2.2
    return sine(np.geomspace(320, 25, int(round(d * SR))), d) * env(d, 0.01, curve=2) * 0.7 + bp(noise(d), 300, 3000) * 0.1 * env(d, 0.01, curve=3)


@sfx("pressure_release")
def _():
    d = 2.2
    return bp(noise(d), 800, 9000) * env(d, 0.01, curve=2.5) * 0.8


@sfx("radio_off_click")
def _():
    d = 0.35
    x = bp(noise(d), 600, 4000) * 0.4
    x[int(round(0.12 * SR)) :] = 0
    place(x, click(0.01), 0.12)
    return x


@sfx("radio_static", loop=True)
def _():
    L = 4.0
    x = bp(noise(L), 400, 4500) * 0.35
    flutter = 0.7 + 0.3 * np.sin(2 * np.pi * periodic(3.3, L) * T(L)) * np.sin(2 * np.pi * periodic(0.75, L) * T(L))
    crackle = (rng.random(int(round(L * SR))) > 0.998) * rng.standard_normal(int(round(L * SR))) * 1.5
    return x * flutter + bp(crackle, 1000, 6000)


@sfx("rain_loop", loop=True)
def _():
    L = 4.0
    bed = fft_filter(noise(L), 200, 3500, tilt=-3) * 0.5
    drops = (rng.random(int(round(L * SR))) > 0.9985) * rng.standard_normal(int(round(L * SR)))
    return bed + bp(drops, 1500, 6000) * 0.6


@sfx("scan_beeps")
def _():
    out = silence(2.2)
    for k in range(8):
        place(out, sine(900 + k * 150, 0.07) * adsr(0.07, 0.002, 0.9, 0.01) * 0.7, k * 0.22)
    return out


@sfx("screams_muffled")
def _():
    d = 3.0
    out = silence(d)
    for at, f0 in ((0.0, 520), (0.7, 680), (1.3, 450)):
        dd = 1.4
        f = f0 * (1 + 0.25 * np.sin(np.pi * T(dd) / dd)) * (1 + 0.02 * np.sin(2 * np.pi * 6 * T(dd)))
        v = (saw(f, dd) * 0.5 + bp(noise(dd), 600, 2500) * 0.4) * adsr(dd, 0.15, 0.8, 0.5)
        place(out, bp(v, 300, 1200), at)
    return reverb(out, 2.5, 0.6, damp=1200)


@sfx("static_burst")
def _():
    d = 0.6
    return np.clip(noise(d) * 0.6, -1, 1) * env(d, 0.002, curve=2.5)


@sfx("sub_hit")
def _():
    d = 1.6
    return sine(np.geomspace(75, 30, int(round(d * SR))), d) * env(d, 0.003, curve=3) + np.concatenate([click(0.01, 3000) * 0.5, silence(d - 0.01)])


@sfx("tape_rewind")
def _():
    d = 1.6
    f = np.geomspace(300, 2400, int(round(d * SR))) * (1 + 0.05 * np.sin(2 * np.pi * 13 * T(d)))
    return (sine(f, d) * 0.3 + bp(noise(d), 1000, 6000) * 0.2) * adsr(d, 0.05, 0.9, 0.15)


def sweep(d):
    f = np.geomspace(300, 1400, int(round(d * SR)))
    n = noise(d)
    out = np.zeros_like(n)
    seg = int(round(0.05 * SR))
    for i in range(0, len(n), seg):  # bant kayan gürültü
        c = f[min(i, len(f) - 1)] * 3
        out[i : i + seg] = bp(n[i : i + seg], c * 0.7, c * 1.4)
    return (sine(f, d) * 0.25 + out * 0.4) * adsr(d, 0.05, 0.9, d * 0.3)


@sfx("thermal_sweep")
def _():
    return sweep(1.2)


@sfx("thermal_sweep_slow")
def _():
    return sweep(3.0)


@sfx("typewriter_loop", loop=True)
def _():
    L = 2.0
    out = silence(L)
    for k in range(24):
        place(out, click(0.012, 7000) + metal([1800, 2700], 0.04, 30) * 0.2, (k / 24 + rng.random() * 0.02) * L)
    return out


@sfx("ui_blip")
def _():
    return sine(2400, 0.08) * adsr(0.08, 0.002, 0.9, 0.02)


@sfx("vent_fan", loop=True)
def _():
    L = 4.0
    x = fft_filter(noise(L), 80, 1500, tilt=-3)
    rattle = 0.8 + 0.2 * np.sign(np.sin(2 * np.pi * periodic(15, L) * T(L)))
    return x * rattle


@sfx("water_drip")
def _():
    out = silence(1.6)
    d = 0.12
    place(out, sine(np.geomspace(1100, 2300, int(round(d * SR))), d) * env(d, 0.001, curve=7), 0.05)
    return reverb(out, 1.8, 0.55)


@sfx("wheeze_breath")
def _():
    d = 2.2
    shape = np.maximum(0, np.sin(np.pi * T(d) / d)) ** 1.2
    return (bp(noise(d), 800, 3000) * 0.5 + sine(1800 + 80 * np.sin(2 * np.pi * 4 * T(d)), d) * 0.12) * shape


@sfx("wind_loop", loop=True)
def _():
    L = 4.0
    n = noise(L)
    a = fft_filter(n, 200, 600, tilt=-3)
    b = fft_filter(n, 600, 1600, tilt=-3)
    m = 0.5 + 0.5 * np.sin(2 * np.pi * periodic(0.5, L) * T(L))
    return a * m + b * (1 - m) * 0.7


@sfx("wrench")
def _():
    out = silence(1.6)
    for k in range(8):
        place(out, click(0.008, 7000) * 0.7 + metal([2600, 4100], 0.06, 25) * 0.3, k * 0.13)
    place(out, metal([700, 1650, 2900], 0.6, 6) * 0.5, 1.1)
    return out



# ─── Su Yükseliyor: yeni efektler ─────────────────────────
def bubble(f0, d=0.08):
    f = np.geomspace(f0, f0 * 2.2, int(round(d * SR)))
    return sig(sine(f, d) * env(d, 0.002, curve=6))


@sfx("water_flow", loop=True)
def _():
    L = 4.0
    bed = fft_filter(noise(L), 150, 2500, tilt=-3) * 0.6
    gurgle = silence(L)
    for _k in range(90):
        place(gurgle, bubble(300 + rng.random() * 700, 0.04 + rng.random() * 0.06) * (0.1 + rng.random() * 0.2), rng.random() * (L - 0.2))
    m = 0.75 + 0.25 * np.sin(2 * np.pi * periodic(0.5, L) * T(L))
    return bed * m + gurgle


@sfx("water_rise", loop=True)
def _():
    L = 4.0
    bed = fft_filter(noise(L), 60, 900, tilt=-3) * 0.9
    gurgle = silence(L)
    for _k in range(160):
        place(gurgle, bubble(150 + rng.random() * 450, 0.05 + rng.random() * 0.08) * (0.15 + rng.random() * 0.25), rng.random() * (L - 0.2))
    return bed + gurgle


@sfx("bubbles")
def _():
    d = 2.5
    out = silence(d)
    for _k in range(45):
        at = rng.random() ** 1.5 * (d - 0.2)
        place(out, bubble(250 + rng.random() * 500, 0.05 + rng.random() * 0.07) * (1 - at / d), at)
    return reverb(fft_filter(out, None, 1800), 1.0, 0.4, damp=1500)


@sfx("splash_steps")
def _():
    d = 2.2
    out = silence(d)
    for k in range(4):
        at = k * 0.5 + rng.random() * 0.05
        sp = bp(noise(0.35), 300, 4000) * env(0.35, 0.01, curve=5) * 0.6
        place(out, sp + thump(80, 50, 0.15) * 0.4, at)
        for j in range(5):
            place(out, bubble(400 + rng.random() * 600, 0.05) * 0.15, at + 0.05 + rng.random() * 0.2)
    return reverb(out, 1.4, 0.35)


@sfx("flashlight_click")
def _():
    out = silence(0.3)
    place(out, click(0.006, 8000), 0.02)
    place(out, click(0.008, 5000) * 0.6, 0.09)
    return out


@sfx("trust_down")
def _():
    d = 0.55
    out = silence(d)
    place(out, sine(np.linspace(660, 520, int(round(0.18 * SR))), 0.18) * adsr(0.18, 0.005, 0.8, 0.05) * 0.5, 0)
    place(out, sine(np.linspace(440, 330, int(round(0.3 * SR))), 0.3) * adsr(0.3, 0.005, 0.8, 0.12) * 0.5, 0.17)
    return out


@sfx("trust_up")
def _():
    d = 0.5
    out = silence(d)
    place(out, sine(660, 0.14) * adsr(0.14, 0.005, 0.8, 0.05) * 0.45, 0)
    place(out, sine(880, 0.25) * adsr(0.25, 0.005, 0.8, 0.12) * 0.45, 0.13)
    return out


@sfx("item_pickup")
def _():
    d = 0.6
    out = silence(d)
    for k, f in enumerate((1046, 1318, 1568)):
        place(out, (sine(f, 0.2) + 0.3 * sine(f * 2, 0.2)) * env(0.2, 0.003, curve=5) * 0.35, k * 0.06)
    return reverb(out, 0.8, 0.25)


@sfx("keys_jingle")
def _():
    d = 1.1
    out = silence(d)
    for _k in range(14):
        f = 2500 + rng.random() * 3500
        place(out, metal([f, f * 1.47, f * 2.13], 0.25, 8) * (0.2 + rng.random() * 0.3), rng.random() * 0.8)
    return out


@sfx("chain_rattle")
def _():
    d = 1.4
    out = silence(d)
    for k in range(18):
        at = k * 0.065 + rng.random() * 0.02
        f = 900 + rng.random() * 900
        place(out, metal([f, f * 1.6, f * 2.7], 0.22, 7) * (0.25 + 0.3 * rng.random()) * (1 - k / 22), at)
        place(out, click(0.006, 6000) * 0.4, at)
    return reverb(out, 1.2, 0.3)


@sfx("chain_drop")
def _():
    d = 1.8
    out = silence(d)
    for k in range(22):
        at = 0.02 + (k / 22) ** 1.3 * 0.9
        f = 700 + rng.random() * 1200
        place(out, metal([f, f * 1.5, f * 2.6], 0.3, 6) * (0.3 + 0.3 * rng.random()), at)
    place(out, thump(110, 60, 0.3) * 0.7, 0.03)
    place(out, bp(noise(0.4), 300, 3000) * env(0.4, 0.005, curve=5) * 0.4, 0.05)
    return reverb(out, 1.6, 0.35)


@sfx("hammer_hit")
def _():
    d = 1.4
    hit = metal([410, 1033, 1790, 2950], d, 3.5) * 0.6 + click(0.012, 9000) * 0.9 + thump(150, 70, 0.2) * 0.7
    return reverb(hit, 1.6, 0.3)


@sfx("metal_door_slam")
def _():
    d = 3.0
    hit = metal([92, 231, 389, 610], d, 1.8) * 0.6 + thump(70, 30, 0.8) * 1.0 + click(0.02, 5000) * 0.8
    return reverb(hit, 3.0, 0.45, damp=2500)


@sfx("clamp_break")
def _():
    d = 1.8
    out = silence(d)
    place(out, metal([520, 1340, 2210], 0.7, 5) * 0.5 + click(0.015, 9000), 0)
    place(out, bp(noise(0.12), 1200, 8000) * env(0.12, 0.001, curve=3) * 0.8, 0.0)  # çatırtı
    for k in range(5):
        place(out, metal([1900 + rng.random() * 1500, 3400], 0.2, 10) * 0.25, 0.25 + k * 0.11 + rng.random() * 0.05)
    return reverb(out, 1.5, 0.3)


@sfx("wire_strip")
def _():
    d = 1.0
    out = silence(d)
    place(out, click(0.01, 8000), 0.05)
    place(out, bp(noise(0.5), 2000, 9000) * adsr(0.5, 0.05, 0.7, 0.1) * 0.3, 0.15)
    place(out, click(0.008, 8000) * 0.8, 0.7)
    return out


@sfx("spark_zap")
def _():
    d = 1.2
    out = silence(d)
    for _k in range(40):
        at = rng.random() ** 2 * 0.6
        place(out, bp(noise(0.012), 2500, 12000) * (0.5 + rng.random() * 0.6), at)
    buzz = fft_filter(square(100, 0.5), 200, 5000) * env(0.5, 0.002, curve=3) * 0.35
    place(out, buzz, 0.0)
    return reverb(out, 0.8, 0.2)


@sfx("motor_start")
def _():
    d = 3.0
    f = 30 + 70 * (1 - np.exp(-3 * T(d)))
    m = fft_filter(saw(f, d), None, 600) * adsr(d, 0.3, 0.9, 0.5) * 0.7
    whine = sine(f * 8, d) * 0.08 * adsr(d, 0.6, 1, 0.5)
    return m + whine


@sfx("shutter_roll")
def _():
    d = 3.2
    out = silence(d)
    k = 0
    t = 0.0
    while t < d - 0.4:
        place(out, metal([700 + rng.random() * 200, 1600], 0.12, 10) * 0.25 + click(0.008, 4000) * 0.3, t)
        t += 0.07 + 0.02 * np.sin(k)
        k += 1
    rumble = fft_filter(noise(d), 60, 400) * adsr(d, 0.3, 0.8, 0.4) * 0.8
    place(out, metal([180, 470, 760], 1.2, 3) * 0.5, d - 1.2)
    return reverb(out + rumble, 1.8, 0.3)


@sfx("key_turn")
def _():
    out = silence(0.9)
    for k, at in enumerate((0.02, 0.12, 0.2, 0.28)):
        place(out, metal([2800 + k * 200, 4200], 0.08, 12) * 0.3 + click(0.006, 7000) * 0.4, at)
    place(out, metal([900, 2300], 0.3, 8) * 0.5 + click(0.01, 5000) * 0.8, 0.5)
    return out


@sfx("door_rattle")
def _():
    d = 1.3
    out = silence(d)
    for k in range(6):
        place(out, metal([240, 610, 1150], 0.25, 6) * 0.5 + thump(120, 70, 0.1) * 0.5, k * 0.17 + rng.random() * 0.03)
    return reverb(out, 1.4, 0.35)


@sfx("lighter_flick")
def _():
    d = 1.5
    out = silence(d)
    place(out, bp(noise(0.06), 3000, 10000) * env(0.06, 0.002, curve=3) * 0.7, 0.02)
    place(out, click(0.01, 9000), 0.08)
    flame = bp(noise(1.2), 200, 1500) * adsr(1.2, 0.1, 0.6, 0.4) * 0.25
    place(out, flame, 0.12)
    return out


@sfx("crowbar_pry")
def _():
    d = 1.6
    f = np.linspace(180, 320, int(round(0.9 * SR)))
    creak = fft_filter(saw(f * (1 + 0.03 * np.sin(2 * np.pi * 23 * T(0.9))), 0.9), 200, 3000) * adsr(0.9, 0.05, 0.8, 0.2) * 0.35
    out = silence(d)
    place(out, creak, 0)
    place(out, metal([380, 960, 1720], 0.7, 4) * 0.5 + click(0.012, 7000), 0.85)
    return reverb(out, 1.4, 0.3)


@sfx("ladder_climb")
def _():
    d = 4.0
    out = silence(d)
    for k in range(7):
        at = k * 0.55 + rng.random() * 0.05
        place(out, metal([520 + rng.random() * 60, 1290, 2100], 0.3, 9) * 0.35 + thump(100, 60, 0.1) * 0.4, at)
    return reverb(out, 2.0, 0.4)


@sfx("city_night", loop=True)
def _():
    L = 6.0
    traffic = fft_filter(noise(L), 40, 500, tilt=-3) * 0.6 * lfo(1 / 6, L, 0.6, 1.0)
    hiss = fft_filter(noise(L), 1500, 6000) * 0.08 * lfo(1 / 3, L, 0.3, 1.0, 1.0)
    return traffic + hiss


@sfx("camera_servo")
def _():
    d = 1.4
    out = silence(d)
    f = np.linspace(900, 1300, int(round(0.5 * SR)))
    place(out, fft_filter(square(f, 0.5), 500, 4000) * adsr(0.5, 0.02, 0.8, 0.05) * 0.2, 0.05)
    place(out, click(0.008, 6000) * 0.6, 0.6)
    place(out, sine(1800, 0.12) * adsr(0.12, 0.003, 0.9, 0.03) * 0.3, 0.9)
    return out


# ─── Müzik (60 sn kesintisiz döngü) ────────────────────────
MUSIC = {}
LOOP = 60.0


def music(name):
    def deco(fn):
        MUSIC[name] = fn
        return fn

    return deco


def pad(freqs, L, cutoff=1200, detune=0.25):
    x = np.zeros(int(round(L * SR)))
    for f in freqs:
        for dt in (-detune, 0, detune):
            x += saw(periodic(f + dt, L), L)
    return fft_filter(x / (len(freqs) * 3), 40, cutoff)


def lfo(rate, L, lo=0.0, hi=1.0, ph=0.0):
    return lo + (hi - lo) * (0.5 + 0.5 * np.sin(2 * np.pi * periodic(rate, L) * T(L) + ph))


@music("drone_low")
def _():
    L = LOOP
    x = pad([55, 82.5, 110], L, 500) * lfo(1 / 20, L, 0.6, 1.0)
    sub = sine(periodic(41.2, L), L) * 0.35 * lfo(1 / 15, L, 0.5, 1.0, 1.0)
    air = fft_filter(noise(L), 300, 3000, tilt=-3) * 0.05 * lfo(1 / 12, L, 0.3, 1.0, 2.0)
    metal_ring = sine(periodic(1244.5, L), L) * 0.015 * lfo(1 / 30, L, 0, 1, 0.5)
    return reverb(x + sub + air + metal_ring, 3.0, 0.35, damp=2000, circular=True)


@music("pulse_tension")
def _():
    L = LOOP
    bpm = 90
    beat = 60 / bpm
    x = pad([55, 65.4, 82.4], L, 700) * 0.7 * lfo(1 / 10, L, 0.7, 1.0)
    pulse = np.zeros(int(round(L * SR)))
    for k in range(int(L / beat)):
        at = k * beat
        place(pulse, thump(70, 45, 0.3) * 0.9, at)
        if k % 2 == 1:
            place(pulse, bp(noise(0.05), 6000, 12000) * env(0.05, 0.001, curve=6) * 0.15, at)
        f = [110, 110, 130.8, 98][(k // 4) % 4]
        place(pulse, fft_filter(saw(f, beat * 0.5), None, 900) * env(beat * 0.5, 0.005, curve=5) * 0.25, at + beat / 2)
    tick = np.zeros(int(round(L * SR)))
    for k in range(int(L / (beat / 2))):
        place(tick, sine(2000, 0.015) * env(0.015, 0.001, curve=8) * 0.05, k * beat / 2)
    return reverb(x + pulse + tick, 1.8, 0.25, circular=True)


@music("sim_dread")
def _():
    L = LOOP
    x = pad([58.3, 82.4, 87.3, 123.5], L, 900, 0.6) * lfo(1 / 7.5, L, 0.4, 1.0)
    swell = pad([233, 246.9], L, 2500, 0.8) * 0.3 * lfo(1 / 15, L, 0, 1, 2.0) ** 2
    scrape = bp(noise(L), 1800, 5000) * 0.04 * lfo(1 / 6, L, 0, 1) ** 4
    out = x + swell + scrape
    for at in np.arange(0, L, 7.5):
        place(out, metal([110, 277, 431], 4.0, 1.5) * 0.25, at)
    return reverb(out, 3.5, 0.4, damp=2500, circular=True)


@music("relief_pad")
def _():
    L = LOOP
    chords = [[130.8, 164.8, 196.0, 246.9], [110.0, 130.8, 164.8, 196.0], [87.3, 110.0, 130.8, 164.8], [98.0, 123.5, 146.8, 196.0]]
    seg = L / 8
    out = np.zeros(int(round(L * SR)))
    n = int(round(seg * SR))
    xf = int(round(1.5 * SR))
    for k in range(8):
        c = chords[k % 4]
        part = np.zeros(n + xf)
        for f in c:
            part += sine(f, (n + xf) / SR) + 0.3 * sine(f * 2, (n + xf) / SR)
        win = np.ones(n + xf)
        win[:xf] = np.linspace(0, 1, xf)
        win[-xf:] = np.linspace(1, 0, xf)
        i = k * n
        idx = (np.arange(n + xf) + i) % len(out)
        np.add.at(out, idx, part * win / 6)
    out = fft_filter(out, 60, 2500)
    return reverb(out, 3.5, 0.45, damp=3000, circular=True)


@music("drip_ambient")
def _():
    L = LOOP
    x = pad([49, 73.4, 98], L, 420) * 0.8 * lfo(1 / 20, L, 0.5, 1.0)
    sub = sine(periodic(36.7, L), L) * 0.3 * lfo(1 / 15, L, 0.4, 1.0, 1.0)
    drips = np.zeros(int(round(L * SR)))
    for at in np.arange(0.7, L, 2.3):
        d = 0.1
        f0 = 900 + 500 * ((at * 7) % 1)
        place(drips, sine(np.geomspace(f0, f0 * 2, int(round(d * SR))), d) * env(d, 0.001, curve=7) * 0.12, at)
    tone = sine(periodic(392, L), L) * 0.02 * lfo(1 / 10, L, 0, 1, 0.3) ** 3
    return reverb(x + sub + drips + tone, 3.5, 0.45, damp=2200, circular=True)


@music("rise_hope")
def _():
    L = LOOP
    bpm = 100
    beat = 60 / bpm
    chords = [[110.0, 164.8, 220.0], [87.3, 130.8, 174.6], [130.8, 196.0, 261.6], [98.0, 146.8, 196.0]]
    out = np.zeros(int(round(L * SR)))
    bar = beat * 4
    nb = int(L / bar)
    for b in range(nb):
        c = chords[b % 4]
        part = np.zeros(int(round(bar * SR)))
        for f in c:
            part += saw(f, bar) * 0.3
        part = fft_filter(part, 60, 1400) * adsr(bar, 0.4, 0.8, 0.4)
        place(out, part / 3, b * bar)
        for k in range(8):
            f = c[k % 3] * 2
            place(out, sine(f, beat / 2) * env(beat / 2, 0.003, curve=5) * 0.08, b * bar + k * beat / 2)
        for k in range(4):
            place(out, thump(65, 40, 0.25) * 0.6, b * bar + k * beat)
    return reverb(out, 2.2, 0.3, circular=True)


# ─── Çıktı ────────────────────────────────────────────────
def main(only):
    os.makedirs(SFX_DIR, exist_ok=True)
    os.makedirs(MUSIC_DIR, exist_ok=True)
    for name, (fn, loop) in SFX.items():
        if only and name not in only:
            continue
        x = fn()
        x = norm(x, -3)
        if not loop:
            x = fade(x, 0.002, 0.03)
        write_wav(os.path.join(SFX_DIR, f"{name}.wav"), x)
        print(f"✓ sfx/{name}.wav ({len(x) / SR:.1f} sn{', döngü' if loop else ''})")
    for name, fn in MUSIC.items():
        if only and name not in only:
            continue
        x = fn()
        x = x / (np.sqrt(np.mean(x**2)) + 1e-9) * 10 ** (-18 / 20)  # ~-18 dBFS RMS
        x = np.tanh(x * 1.2) / 1.2
        tmp = os.path.join(MUSIC_DIR, f".{name}.wav")
        write_wav(tmp, x)
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", tmp, "-b:a", "160k", os.path.join(MUSIC_DIR, f"{name}.mp3")], check=True)
        os.remove(tmp)
        print(f"✓ music/{name}.mp3 ({LOOP:.0f} sn döngü)")


if __name__ == "__main__":
    main(set(sys.argv[1:]))
