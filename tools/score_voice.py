import argparse
import json
import os
import subprocess
from pathlib import Path

import numpy as np
import onnxruntime as ort

FRAME = 512
RATE = 16000
CONTEXT = 64
BATCH = 512


def scan(session, file):
    raw = subprocess.check_output([
        'ffmpeg', '-nostdin', '-threads', '1', '-v', 'error', '-xerror', '-i', str(file),
        '-map', '0:a:0', '-vn', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-',
    ])
    x = np.frombuffer(raw, dtype='<f4')
    padded = np.pad(x, (CONTEXT, -len(x) % FRAME))
    blocks = np.lib.stride_tricks.sliding_window_view(padded, CONTEXT + FRAME)[::FRAME]
    hidden = np.zeros((1, 1, 128), dtype=np.float32)
    cell = hidden.copy()
    output = []
    for a in range(0, len(blocks), BATCH):
        feed = {'input': np.ascontiguousarray(blocks[a:a + BATCH]), 'h': hidden, 'c': cell}
        values, hidden, cell = session.run(None, feed)
        output.append(values)
    probs = np.concatenate(output)
    smoothed = np.convolve(probs, np.ones(8) / 8, mode='same')
    talk = smoothed >= .32
    edges = np.flatnonzero(np.diff(np.r_[False, talk, False])).reshape(-1, 2)
    spans = []
    for a, b in edges:
        if spans and a - spans[-1][1] < 15:
            spans[-1][1] = b
        else:
            spans.append([a, b])
    sec = lambda n: round(float(n) * FRAME / RATE, 3)
    return dict(seconds=len(x) / RATE, peak=round(float(probs.max()), 4),
                window=round(float(smoothed.max()), 4), at=sec(smoothed.argmax()),
                spans=[[sec(a), sec(b)] for a, b in spans])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('input', type=Path)
    parser.add_argument('model', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    prefs = ort.SessionOptions()
    prefs.inter_op_num_threads = 1
    prefs.intra_op_num_threads = 1
    session = ort.InferenceSession(str(args.model), prefs, providers=['CPUExecutionProvider'])
    rows = json.loads(args.output.read_text('utf8')) if args.output.exists() else {}
    for path in sorted(args.input.glob('*.mp3')):
        if path.stem in rows and rows[path.stem].get('bytes') == path.stat().st_size:
            continue
        item = scan(session, path)
        item['bytes'] = path.stat().st_size
        rows[path.stem] = item
        temp = args.output.with_suffix('.part')
        temp.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n')
        os.replace(temp, args.output)
        print(path.stem, item['window'], 'at', item['at'], 'windows', len(item['spans']), flush=True)
    print(len(rows), 'files', sum(len(row['spans']) for row in rows.values()), 'review windows')


if __name__ == '__main__':
    main()
