import argparse
import concurrent.futures
import json
import math
import os
import shutil
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, lfilter, sosfilt

import score_master as master

RATE = 48000
BLOCK = 4800
ROOT = master.ROOT


def wave_in(path):
    with wave.open(str(path), 'rb') as f:
        if (f.getframerate(), f.getnchannels(), f.getsampwidth()) != (RATE, 2, 2):
            raise ValueError('Expected 48 kHz stereo PCM16')
        frames = f.getnframes()
        data = f.readframes(frames)
        if len(data) != 4 * frames:
            raise ValueError('Incomplete WAV')
        return np.frombuffer(data, '<i2').reshape(-1, 2).astype(np.float32) / 32768


def factor(db):
    return 10.0 ** (db / 20)


def band(x, shape, hz, order=2):
    filt = butter(order, hz, btype=shape, fs=RATE, output='sos')
    return sosfilt(filt, x, axis=0).astype(np.float32)


def peak(x, hz, q, db):
    if not db:
        return x
    a = factor(db / 2)
    w = 2 * math.pi * hz / RATE
    alpha = math.sin(w) / (2 * q)
    cosine = -2 * math.cos(w)
    b = [1 + alpha * a, cosine, 1 - alpha * a]
    c = [1 + alpha / a, cosine, 1 - alpha / a]
    return lfilter(b, c, x, axis=0).astype(np.float32)


def loudness(x):
    b1 = [1.53512485958697, -2.69169618940638, 1.19839281085285]
    a1 = [1, -1.69065929318241, .73248077421585]
    b2 = [1, -2, 1]
    a2 = [1, -1.99004745483398, .99007225036621]
    power = np.zeros(len(x) // BLOCK)
    for ch in x.T:
        y = lfilter(b2, a2, lfilter(b1, a1, ch))
        power += np.square(y[:power.size * BLOCK]).reshape(-1, BLOCK).mean(axis=1)
    groups = np.convolve(power, [.25] * 4, 'valid')
    groups = groups[groups > 10 ** ((-70 + .691) / 10)]
    if not len(groups):
        raise ValueError('Silent source')
    values = groups[groups > .1 * groups.mean()]
    return float(-.691 + 10 * np.log10(values.mean())), power


def tidy(x, rms):
    reference = np.percentile(rms, 90)
    quiet = rms < max(reference - 40, -61)
    edges = np.flatnonzero(np.diff(np.r_[False, quiet, False])).reshape(-1, 2)
    chunks = []
    start = 0
    removed = []
    for a, b in edges:
        if b - a < 25:
            continue
        left = 0 if not a else a + 7
        right = len(x) if b == len(rms) else (b - 4) * BLOCK
        if left * BLOCK > start:
            chunks.append(x[start:left * BLOCK])
        removed.append([round(left / 10, 2), round(right / RATE, 2)])
        start = right
    if start < len(x):
        chunks.append(x[start:])
    for j, part in enumerate(chunks):
        n = min(len(part) // 3, int(.17 * RATE))
        ramp = np.sin(np.linspace(0, np.pi / 2, n)) ** 2
        if j:
            part[:n] *= ramp[:, None]
        if j < len(chunks) - 1:
            part[-n:] *= ramp[::-1, None]
    return np.concatenate(chunks), removed


def matrix(x, tone):
    mid = band(.5 * (x[:, 0] + x[:, 1]), 'highpass', tone['cut'])
    side = band(.5 * (x[:, 0] - x[:, 1]), 'highpass', 88, 1)
    side *= factor(tone['side'])
    if tone['color']:
        bass = band(mid, 'lowpass', 145)
        amount = max(.0002, np.std(bass) * 2.1)
        mid += .085 * tone['color'] * (amount * np.tanh(bass / amount) - bass)
    x = np.column_stack([mid + side, mid - side])
    x = peak(x, 88, .64, tone['low'])
    x = peak(x, 1130, .74, tone['focus'])
    return peak(x, 4800, .85, tone['edge'])


def prepare(path, tone):
    x = matrix(wave_in(path), tone)
    energy = np.square(x[:len(x) // BLOCK * BLOCK]).reshape(-1, BLOCK * 2).mean(axis=1)
    rms = 10 * np.log10(energy + 1e-18)
    ref = np.percentile(rms, 90)
    mean = 10 * np.log10(gaussian_filter1d(energy, 10) + 1e-18)
    ride = np.clip((ref - 5 - mean) * .33, -3.6, 4.3)
    ride *= np.clip((mean - ref + 39) / 15, 0, 1)
    if tone.get('automation'):
        times, db = zip(*tone['automation'], strict=True)
        ride += np.interp(np.arange(len(ride)) / 10, times, db)
    curve = factor(gaussian_filter1d(ride, 9))
    ends = np.r_[curve, curve[-1]]
    grid = np.linspace(0, 1, BLOCK, endpoint=False, dtype=np.float32)
    blocks = x[:len(curve) * BLOCK].reshape(len(curve), BLOCK, 2)
    blocks *= (ends[:-1, None] + np.diff(ends)[:, None] * grid[None, :])[:, :, None]
    x, cuts = tidy(x, rms - ref - 17)
    if len(x) < 10 * RATE:
        raise ValueError('Insufficient source material')
    meter, _ = loudness(x)
    x *= factor(master.TARGET - meter)
    return x, dict(take=path.stem, source=round(len(energy) / 10, 3), cuts=cuts,
                   seconds=round(len(x) / RATE, 4), ride=[round(float(np.min(ride)), 2), round(float(np.max(ride)), 2)])


def join(parts, joins, logs):
    frames = sum(map(len, parts)) - sum(round(RATE * t) for t in joins)
    x = np.empty((frames, 2), dtype=np.float32)
    pos = 0
    for i, y in enumerate(parts):
        n = round(joins[i - 1] * RATE) if i else 0
        start = pos - n
        logs[i]['start'] = round(start / RATE, 3)
        if n:
            a = np.linspace(0, np.pi / 2, n, dtype=np.float32)[:, None]
            a = (1 - np.cos(2 * a)) * (np.pi / 4)
            x[start:pos] *= np.cos(a)
            x[start:pos] += y[:n] * np.sin(a)
        x[pos:start + len(y)] = y[n:]
        pos = start + len(y)
    f = int(.12 * RATE)
    g = int(3.1 * RATE)
    x[:f] *= np.sin(np.linspace(0, np.pi / 2, f))[:, None] ** 2
    x[-g:] *= np.cos(np.linspace(0, np.pi / 2, g))[:, None] ** 2
    return x


def encode(x, target, number, title, family, ceiling=-2.35, gain=0.0):
    chain = (f'volume={gain:.3f}dB:precision=double,aresample=96000,'
             f'alimiter=limit={factor(ceiling):.6f}:attack=6:release=180:level=0:latency=1,aresample=48000')
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', 'pipe:0',
           '-af', chain, '-map_metadata', '-1', '-metadata', f'title={title}', '-metadata', f'track={number}',
           '-metadata', 'album=HOME SOLD SEPARATELY · 上南泽', '-metadata', f'grouping={family}',
           '-id3v2_version', '3', '-c:a', 'libmp3lame', '-q:a', '2', '-write_xing', '1', str(target)]
    subprocess.run(cmd, input=x.astype('<f4', copy=False).tobytes(), check=True, timeout=300)
    return master.measure(target)


def produce(base, target, number, row):
    title, _, spec = row
    key = f'{number:02d}'
    if spec['kind'] == 'keep':
        shutil.copyfile(base / 'keep' / (key + '.mp3'), target)
        return master.measure(target)
    if spec['kind'] == 'remaster':
        sources = [(base / 'old' / (key + '.wav'), spec['tone'])]
    else:
        sources = [(base / 'new' / f"{item['take']:02d}.wav", item['tone']) for item in spec['parts']]
    material, logs = zip(*(prepare(path, tone) for path, tone in sources), strict=True)
    x = join(material, spec.get('joins', []), logs)
    del material
    headroom = -2.35
    gain = 0.08
    for _ in range(3):
        info = encode(x, target, number, title, spec['family'], headroom, gain)
        if abs(info['duration'] - len(x) / RATE) > .08:
            raise ValueError(f'Encoding duration mismatch for {title}')
        if abs(info['lufs'] - master.TARGET) <= .55 and info['peak_db'] <= -1:
            break
        if info['peak_db'] > -1:
            headroom -= info['peak_db'] + 1.5
        gain += np.clip(master.TARGET - info['lufs'], -2, 2)
    else:
        raise ValueError(f'Master out of range for {title}: {info}')
    info.update(parts=logs, ceiling_db=headroom, gain_db=round(float(gain), 3))
    return info


def render(args, n, row):
    filename = f'{n:02d}.mp3'
    log = args.reports / f'{n:02d}.json'
    dest = args.dest / filename
    if dest.exists() and log.exists() and not args.replace:
        return
    with tempfile.TemporaryDirectory(dir=args.dest) as work:
        path = Path(work) / filename
        result = produce(args.source, path, n, row)
        result.update(index=n, title=row[0], filename=filename, bytes=path.stat().st_size)
        if dest.exists() and not args.replace:
            if dest.read_bytes() == path.read_bytes():
                return
            raise FileExistsError(dest)
        os.replace(path, dest)
        log.write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
        print(n, row[0], round(result['duration'], 2), result['lufs'], 'LUFS', result['peak_db'], 'dBTP', flush=True)


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--plan', type=Path, default=ROOT / 'fixtures' / 'score.json')
    p.add_argument('--source', type=Path, default=master.WORK)
    p.add_argument('--dest', type=Path, default=master.WORK / 'album')
    p.add_argument('--reports', type=Path, default=master.WORK / 'reports')
    p.add_argument('--jobs', type=int, default=2)
    p.add_argument('--replace', action='store_true')
    p.add_argument('numbers', nargs='*', type=int)
    options = p.parse_args()
    options.dest.mkdir(exist_ok=True, parents=True)
    options.reports.mkdir(exist_ok=True, parents=True)
    plan = json.loads(options.plan.read_text(encoding='utf-8'))
    chosen = options.numbers or list(range(1, len(plan) + 1))
    with concurrent.futures.ThreadPoolExecutor(max_workers=options.jobs) as workers:
        list(workers.map(lambda i: render(options, i, plan[i - 1]), chosen))
