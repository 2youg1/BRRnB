import argparse
import concurrent.futures
import json
import math
import os
import subprocess
import wave
from pathlib import Path

import numpy as np

from score_master import measure

RATE = 24000
WIN = 2400
BINS = [0, 42, 115, 280, 580, 1500, 3900, 8200, 12001]
NAMES = ['sub', 'bass', 'body', 'box', 'middle', 'presence', 'edge', 'air']


def db(value):
    return 10 * np.log10(np.maximum(value, 1e-15))


def mono_pcm(path):
    raw = subprocess.check_output([
        'ffmpeg', '-threads', '1', '-nostdin', '-v', 'error', '-xerror', '-i', str(path),
        '-map', '0:a:0', '-vn', '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-',
    ])
    lr = np.frombuffer(raw, dtype='<f4').reshape((-1, 2))
    if not np.isfinite(lr).all():
        raise ValueError('Non-finite audio sample')
    m = lr.mean(axis=1)
    side = np.square(lr[:, 0] - lr[:, 1]).mean() * .25
    width = db(side / max(1e-12, np.square(m).mean()))
    return m, float(width), int((np.abs(lr) >= .999).sum())


def moments(x):
    frames = x[:x.size // WIN * WIN].reshape((-1, WIN))
    power = np.abs(np.fft.rfft(frames * np.hanning(WIN), axis=1)) ** 2
    freq = np.fft.rfftfreq(WIN, 1 / RATE)
    bands = np.stack([power[:, (freq >= lo) & (freq < hi)].sum(axis=1)
                      for lo, hi in zip(BINS[:-1], BINS[1:])], axis=-1)
    energy = np.square(frames).mean(axis=1)
    loud = db(energy)
    active = loud > np.percentile(loud, 92) - 23
    hist = bands[active].sum(axis=0)
    spectrum = db(hist / max(1e-12, hist.sum()))
    hot = power[active][:, (freq >= 550) & (freq <= 10000)]
    flatness = db(np.exp(np.log(hot + 1e-16).mean(axis=1)) / np.maximum(hot.mean(axis=1), 1e-16))
    centers = (power * freq).sum(axis=1) / np.maximum(power.sum(axis=1), 1e-12)
    quiet = float((loud < -52).mean())
    voice = np.maximum(bands[:, 3:6].sum(axis=1), 1e-12)
    phrase = np.abs(np.diff(db(voice), prepend=0))
    interest = db(voice / np.maximum(1e-12, bands.sum(axis=1))) + .5 * np.minimum(10, phrase)
    interest[loud < -39] = -35
    windows = np.convolve(interest, np.ones(36) / 36, mode='valid')
    offsets = []
    bounds = np.linspace(0, len(windows), 5, dtype=int)
    for a, b in zip(bounds[:-1], bounds[1:]):
        offsets.append(int(np.argmax(windows[a:b])) + a)
    clocks = np.linspace(0, energy.size, 9, dtype=int)
    shape = [round(float(db(energy[i:j].mean())), 1) for i, j in zip(clocks[:-1], clocks[1:])]
    return {
        'bands': {k: round(float(v), 1) for k, v in zip(NAMES, spectrum, strict=True)},
        'center_hz': round(float(np.median(centers[active]))),
        'flat_db': round(float(np.percentile(flatness, 90)), 1),
        'quiet_pct': round(quiet * 100, 1),
        'profile': shape, 'windows': [v / 10 for v in offsets],
    }


def snippet(x, path, windows):
    clips = []
    for start in windows:
        n = int(RATE * start)
        y = np.copy(x[n:n + 36 * WIN])
        y *= min(6, .82 / max(1e-12, np.abs(y).max()))
        fade = np.sin(np.linspace(0, math.pi / 2, 960)) ** 2
        y[:960] *= fade
        y[-960:] *= fade[::-1]
        clips.append(y)
    with wave.open(str(path), 'wb') as f:
        f.setparams((1, 2, RATE, 0, 'NONE', 'NONE'))
        f.writeframes(np.rint(np.concatenate(clips) * 32767).astype('<i2').tobytes())


def analyze(path, args):
    x, width, full = mono_pcm(path)
    row = moments(x)
    row.update(duration=round(len(x) / RATE, 5), width=round(width, 1), full_scale=full)
    if args.snips:
        snippet(x, args.snips / (path.stem + '.wav'), row['windows'])
    if args.meter:
        row.update(measure(path))
    return path.stem, row


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--suffix', choices=['wav', 'mp3'], default='mp3')
    parser.add_argument('--snips', type=Path)
    parser.add_argument('--meter', action='store_true')
    parser.add_argument('--jobs', type=int, default=2)
    parser.add_argument('--resume', action='store_true')
    args = parser.parse_args()
    if args.snips:
        args.snips.mkdir(parents=True, exist_ok=True)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    items = json.loads(args.output.read_text('utf-8')) if args.resume and args.output.exists() else {}
    files = [f for f in sorted(args.input.glob('*.' + args.suffix)) if f.stem.isdigit() and f.stem not in items]
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as pool:
        for key, result in pool.map(lambda f: analyze(f, args), files):
            items[key] = result
            tmp = args.output.with_suffix('.partial')
            tmp.write_text(json.dumps(items, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
            os.replace(tmp, args.output)
    print(len(items), 'recordings analyzed', round(sum(r['duration'] for r in items.values()), 3), 'seconds')


if __name__ == '__main__':
    main()
