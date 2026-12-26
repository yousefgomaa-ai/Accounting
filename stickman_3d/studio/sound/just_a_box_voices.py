"""Voices of Just A Box, made with Kokoro (open model, stock voices; nobody's real voice is copied).
usage: python3 just_a_box_voices.py <kokoro-multi-lang-v1_0 folder> <out folder>      needs sherpa-onnx 1.12.40"""
import os, sys
import numpy as np, sherpa_onnx as so
from scipy.io import wavfile
from scipy.signal import resample, butter, sosfilt
D, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'; os.makedirs(OUT, exist_ok=True); SR = 48000
tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=2, kokoro=so.OfflineTtsKokoroModelConfig(model=D + 'model.onnx', voices=D + 'voices.bin', tokens=D + 'tokens.txt', data_dir=D + 'espeak-ng-data', dict_dir=D + 'dict', lexicon=D + 'lexicon-us-en.txt,' + D + 'lexicon-zh.txt'))))
def raw(text, sid, speed, pitch):
    a = tts.generate(text, sid=sid, speed=speed / pitch); x = np.array(a.samples); x = resample(x, int(len(x) * SR / a.sample_rate / pitch)); on = np.where(abs(x) > 0.012 * abs(x).max() + 0.004)[0]; x = x[max(0, on[0] - 500):on[-1] + 2400]; n = 300; x[:n] *= np.linspace(0, 1, n); x[-1800:] *= np.linspace(1, 0, 1800); return x / abs(x).max()
def save(n, x): x = x / abs(x).max() * 0.89; wavfile.write(OUT + n + '.wav', SR, (x * 32767).astype(np.int16)); print(n, round(len(x) / SR, 2))
KIDS = ((3, 1.32), (7, 1.42), (2, 1.24), (23, 1.3), (16, 1.62), (9, 1.36))
for w in ('Three', 'Two', 'One'):
    for i, (s, p) in enumerate(KIDS): save(f'{w.lower()}{i}', raw(w + '!', s, 1.0, p))
    save('radio_' + w.lower(), raw(w + '.', 17, .95, 1.0))
for i, (s, p) in enumerate(KIDS): save(f'laugh{i}', raw('Ha ha ha ha ha!', s, 1.2, p)); save(f'ooh{i}', raw('Whoa!', s, .9, p))
save('box', raw("It's just a box!", 11, 1.0, 1.42)); save('still', raw('Still playing with boxes?', 11, 1.08, 1.04)); save('heh', raw('Ha ha ha!', 11, 1.1, 1.04)); save('look', raw('Daddy, look!', 3, .85, 1.28)); save('go', raw('Lift off!', 17, 1.0, 1.0))
