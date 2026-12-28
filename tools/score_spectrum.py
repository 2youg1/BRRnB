import argparse
import hashlib
import json
import math
import subprocess
from pathlib import Path

import numpy as np

from score_master import ROOT, WORK

RATE = 24000
FPS = 4
BANDS = (20, 96, 210, 410, 840, 1680, 3400, 11400)
CHARS = np.asarray(list('0123456789ABCDEF'))


def sample(path):
    raw = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-nostdin', '-threads', '1', '-xerror', '-i', str(path),
        '-map', '0:a:0', '-vn', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-',
    ])
    x = np.frombuffer(raw, '<f4')
    length = RATE // FPS
    frames = np.pad(x, (0, -len(x) % length)).reshape(-1, length)
    win = np.hanning(length)
    bins = np.fft.rfftfreq(length, 1 / RATE)
    power = np.abs(np.fft.rfft(frames * win[None, :], axis=1)) ** 2
    power *= 2 / (length * np.square(win).sum())
    bands = np.stack([power[:, (bins >= lo) & (bins < hi)].sum(axis=1)
                      for lo, hi in zip(BANDS[:-1], BANDS[1:])], axis=-1)
    db = 10 * np.log10(1e-15 + bands)
    reference = np.clip(np.percentile(db, 97, axis=0), -40, -18)
    height = np.clip(np.rint(14 + (db - reference) * .42), 0, 15).astype('int32')
    series = ''.join(CHARS[height].reshape(-1))
    if len(series) != 7 * math.ceil(len(x) / length):
        raise ValueError('Spectrum count mismatch')
    return series


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--album', type=Path, default=ROOT / 'game' / 'ost')
    p.add_argument('--output', type=Path, default=WORK / 'spectrum.json')
    args = p.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    rows = json.loads(args.output.read_text('utf8')) if args.output.exists() else {}
    for f in sorted(args.album.glob('*.mp3')):
        checksum = hashlib.sha256(f.read_bytes()).hexdigest()
        if rows.get(f.stem, {}).get('sha256') == checksum:
            continue
        rows[f.stem] = {'sha256': checksum, 'data': sample(f)}
        temp = args.output.with_suffix('.part')
        temp.write_text(json.dumps(rows, sort_keys=True, indent=2) + '\n')
        temp.replace(args.output)
        print(f.stem, len(rows[f.stem]['data']) // 7, flush=True)


if __name__ == '__main__':
    main()
