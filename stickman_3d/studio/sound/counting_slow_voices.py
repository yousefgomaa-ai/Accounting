"""Voices of Counting Slow, made with Kokoro (open model, stock voices; nobody's real voice is copied).
usage: python3 counting_slow_voices.py <kokoro-multi-lang-v1_0 folder> <out folder>      needs sherpa-onnx 1.12.40 (2.x misses the frontend)"""
import os, sys
import numpy as np, sherpa_onnx as so
from scipy.io import wavfile
from scipy.signal import resample, butter, sosfilt, stft, istft
D, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'; os.makedirs(OUT, exist_ok=True); SR = 48000; R = np.random.default_rng(3)
tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=4, kokoro=so.OfflineTtsKokoroModelConfig(model=D + 'model.onnx', voices=D + 'voices.bin', tokens=D + 'tokens.txt', data_dir=D + 'espeak-ng-data', dict_dir=D + 'dict', lexicon=D + 'lexicon-us-en.txt,' + D + 'lexicon-zh.txt'))))
def raw(text, sid, speed, pitch):   # pitch by resampling: throat size moves with it; the engine speed gives the time back
    a = tts.generate(text, sid=sid, speed=speed / pitch); x = np.array(a.samples); x = resample(x, int(len(x) * SR / a.sample_rate / pitch)); on = np.where(abs(x) > 0.012 * abs(x).max() + 0.004)[0]; x = x[max(0, on[0] - 900):on[-1] + 2400]; n = 500; x[:n] *= np.linspace(0, 1, n); x[-1800:] *= np.linspace(1, 0, 1800); return x / abs(x).max()
def breath(x, amt):                 # air on the voice: the same mouth shape, excited by noise
    f, t, Z = stft(x, SR, nperseg=1024, noverlap=768); M = abs(Z); k = np.ones(9) / 9; E = np.apply_along_axis(lambda c: np.convolve(c, k, 'same'), 0, M); _, n = istft(E * np.exp(2j * np.pi * R.random(E.shape)), SR, nperseg=1024, noverlap=768); n = np.pad(n, (0, max(0, len(x) - len(n))))[:len(x)]; n = sosfilt(butter(2, 900, 'high', fs=SR, output='sos'), n); return x + amt * n
def tremble(x, hz, dep):            # an old, unsteady voice: small slow wobble of pitch and strength
    t = np.arange(len(x)) / SR; w = np.convolve(R.standard_normal(len(x) // 2400 + 4), [.25, .5, .25], 'same'); w = np.interp(t, np.arange(len(w)) * .05, w); p = np.arange(len(x)) + SR * dep * (np.sin(2 * np.pi * hz * t) + 0.5 * w) / (2 * np.pi * hz); return np.interp(p, np.arange(len(x)), x) * (1 + 0.1 * np.sin(2 * np.pi * hz * t + 1))
def warm(x, g): lo = sosfilt(butter(2, 260, 'low', fs=SR, output='sos'), x); return x + g * lo
def save(n, x): x = x / abs(x).max() * 0.89; wavfile.write(OUT + n + '.wav', SR, (x * 32767).astype(np.int16)); print(n, round(len(x) / SR, 2))
death = lambda text, speed=0.84, p=1.0, b=0.55: breath(warm(raw(text, 17, speed, p), 0.5), b)
old = lambda text, speed=0.84: breath(tremble(raw(text, 26, speed, 0.94), 5.3, 0.012), 0.5)
kid = lambda text, speed=0.95: breath(raw(text, 3, speed, 1.3), 0.12)
save('hide', kid('Hide and seek!')); save('count', kid('Count to a hundred.'))
for n, w, s, p, b in (('n1', 'One.', .72, .97, .5), ('n7', 'Seven.', .8, .98, .5), ('n17', 'Seventeen.', .76, 1, .35), ('n28', 'Twenty-eight.', .88, 1.02, .5), ('n31', 'Thirty-one.', .86, 1.03, .5), ('n54', 'Fifty-four.', .8, .97, .65), ('n70', 'Seventy.', .8, 1.02, .6), ('n86', 'Eighty-six.', .8, .98, .8), ('half', 'Eighty-six, and a half.', .92, 1.0, .95), ('found', 'Found you.', .74, 1.04, 1.0)): x = death(w, s, p, b); save(n, tremble(x, 5, .008) if n in ('half', 'found') else x)
save('look', old('You can look now.')); save('thank', old('Thank you, for counting slow.', .86))
for i, (s, v) in enumerate(((3, 1.42), (7, 1.5), (23, 1.36))): save(f'laugh{i}', raw('Ha ha ha ha!', s, 1.25, v))
