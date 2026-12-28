import argparse
import math
import subprocess
import wave
from pathlib import Path

import numpy as np

from score_master import ROOT, measure

RATE = 48000
EDIT = [
    (52, 1.00, 12.10, 0, 2.5),
    (10, 56.80, 12.40, 2.00, -.6),
    (76, 118.00, 11.10, 1.55, 1.5),
    (53, 141.40, 10.60, 1.60, -2.6),
    (65, 81.00, 13.10, 2.10, -1.2),
    (58, 57.00, 14.80, 1.60, -.9),
    (80, 189.80, 15.10, 1.90, 0),
]


def crop(path, start, duration):
    raw = subprocess.check_output([
        'ffmpeg', '-nostdin', '-v', 'error', '-threads', '1', '-xerror', '-ss', str(start), '-t', str(duration),
        '-i', str(path), '-vn', '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-',
    ])
    y = np.frombuffer(raw, '<f4').reshape(-1, 2)
    expected = round(duration * RATE)
    if abs(expected - len(y)) > 1:
        raise ValueError('Missing frames')
    return y[:expected]


def preview(album, dest):
    result = np.empty((0, 2), dtype=np.float32)
    for n, start, seconds, overlap, trim in EDIT:
        clip = crop(album / f'{n:02d}.mp3', start, seconds) * 10 ** (trim / 20)
        length = round(RATE * overlap)
        print(f'{n:02d}', round((len(result) - length) / RATE, 3))
        if length:
            pos = np.linspace(0, math.pi / 2, length, dtype=np.float32)[:, None]
            result[-length:] *= np.cos(pos)
            result[-length:] += clip[:length] * np.sin(pos)
        result = np.concatenate([result, clip[length:]])
    for length, slope in ((int(.22 * RATE), 1), (int(3.80 * RATE), -1)):
        ramp = np.sin(np.linspace(0, math.pi / 2, length)) ** 2
        result[::slope][:length] *= ramp[:, None]
    result *= min(1.6, .76 / np.abs(result).max())
    wav = Path(str(dest) + '.wav')
    mp3 = Path(str(dest) + '.mp3')
    with wave.open(str(wav), 'wb') as f:
        f.setparams((2, 2, RATE, 0, 'NONE', 'NONE'))
        f.writeframes(np.rint(result * 32767).astype('<i2').tobytes())
    subprocess.run([
        'ffmpeg', '-y', '-nostdin', '-v', 'error', '-xerror', '-i', str(wav),
        '-metadata', 'title=上南泽 · 收音机里的冬天', '-metadata', 'album=HOME SOLD SEPARATELY',
        '-c:a', 'libmp3lame', '-q:a', '1', '-write_xing', '1', str(mp3),
    ], check=True)
    for path in [wav, mp3]:
        info = measure(path)
        if abs(info['duration'] - len(result) / RATE) > .01 or info['peak_db'] > -1:
            raise ValueError('Preview level or duration mismatch')
        print(path.name, info)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--album', type=Path, default=ROOT / 'game' / 'ost')
    parser.add_argument('--dest', type=Path, default=ROOT / 'local' / 'score' / 'Preview')
    args = parser.parse_args()
    args.dest.parent.mkdir(parents=True, exist_ok=True)
    preview(args.album, args.dest)
