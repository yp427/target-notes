"""Build assets/guitar.mp3 from Karoryfer Shinyguitar (CC0, https://github.com/sfzinstruments/karoryfer.shinyguitar).

Usage: python3 tools/make_guitar_sprite.py /path/to/karoryfer.shinyguitar

The sprite is one mono MP3: a single-sample click at 0.25 s (so the app can find where the decoder
put time zero), then fixed 2.2 s slots. Slot order must match CT.GTR_SPRITE in src/04c_guitar.js:
for each pitch in PITCHES, velocity layers 1 and 2 (the two softest), round robins 1 and 2; then release noises, then muted strums.
"""
import os, subprocess, sys, tempfile
import numpy as np

SR = 44100
SLOT = 2.2
PITCHES = ['e2', 'gb2', 'a2', 'c3', 'eb3', 'gb3', 'a3', 'c4', 'eb4', 'gb4', 'a4', 'c5', 'eb5', 'gb5']
VELS = [1, 2]
RRS = [1, 2]
RELEASES = [('a2', 1), ('a2', 2), ('gb3', 1), ('gb3', 2), ('eb4', 1), ('eb4', 2), ('c5', 1), ('c5', 2)]
MUTES = ['mute_strings1_rr1', 'mute_strings2_rr1', 'mute_strings3_rr1', 'mute_strings4_rr1']


def load(path):
    out = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    return np.frombuffer(out, dtype=np.float32).copy()


def slot(x):
    n = int(SLOT * SR); y = np.zeros(n, dtype=np.float32); m = min(n, len(x)); y[:m] = x[:m]
    fade = int(0.3 * SR); y[n - fade:] *= np.linspace(1, 0, fade); return y


def main(lib):
    e = os.path.join(lib, 'Samples', 'electric')
    parts = []
    head = np.zeros(int(SLOT * SR), dtype=np.float32); head[int(0.25 * SR)] = 0.9
    parts.append(head)
    for p in PITCHES:
        for v in VELS:
            for r in RRS:
                parts.append(slot(load(os.path.join(e, f'{p}_vl{v}_rr{r}_2.wav'))))
    for p, r in RELEASES:
        parts.append(slot(load(os.path.join(e, f'{p}_release_rr{r}_2.wav'))))
    for m in MUTES:
        parts.append(slot(load(os.path.join(e, f'{m}_2.wav'))))
    a = np.concatenate(parts)
    with tempfile.NamedTemporaryFile(suffix='.f32') as t:
        a.tofile(t.name)
        here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        dst = os.path.join(here, 'assets', 'guitar.mp3')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', t.name, '-c:a', 'libmp3lame', '-b:a', '96k', dst], check=True)
    print('slots', len(parts), 'seconds', len(a) / SR, 'bytes', os.path.getsize(dst))


if __name__ == '__main__':
    main(sys.argv[1])
