import argparse
import hashlib
import json
import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from score_master import ROOT, WORK, TARGET, MAX_PAUSE


def dump(data):
    return json.dumps(data, ensure_ascii=False, indent=2) + '\n'


def write(path, text):
    path.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.NamedTemporaryFile(mode='w', dir=path.parent, delete=False, encoding='utf8') as f:
        f.write(text)
    os.replace(f.name, path)


def probe(file, n, title):
    probe = subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_entries',
        'stream=channels,sample_rate,codec_name:format=duration:format_tags=title,track',
        '-of', 'json', str(file),
    ])
    info = json.loads(probe)
    if info['streams'] != [dict(channels=2, sample_rate='48000', codec_name='mp3')]:
        raise ValueError(f'Unexpected format on track {n}')
    data = info['format']
    if data['tags']['title'] != title or data['tags']['track'] != str(n):
        raise ValueError(f'Unexpected title or index on track {n}')
    return float(data['duration'])


def track(n, row, album, logs):
    title, _, spec = row
    k = f'{n:02d}'
    path = album / (k + '.mp3')
    audit = json.loads((logs / (k + '.json')).read_text(encoding='utf8'))
    if audit['title'] != title or audit['index'] != n or audit['bytes'] != path.stat().st_size:
        raise ValueError(f'Inconsistent track {k}')
    duration = probe(path, n, title)
    if abs(duration - audit['duration']) > .08:
        raise ValueError(f'Wrong duration on track {k}')
    if audit['peak_db'] > -1 or abs(audit['lufs'] - TARGET) > .7:
        raise ValueError(f'Unexpected levels on track {k}')
    if any(b - a > MAX_PAUSE for a, b in audit['silence']):
        raise ValueError(f'Unexpected silence on track {k}')
    result = dict(id=n, title=title, duration=duration, src='ost/' + path.name,
                  station=spec['station'], family=spec['family'], liner=spec['liner'])
    if len(spec.get('parts', [])) > 1:
        parts = zip(spec['parts'], audit['parts'], strict=True)
        result['parts'] = [dict(title=p['title'], start=r['start']) for p, r in parts]
    checks = {key: audit[key] for key in ['index', 'title', 'filename', 'duration', 'lufs', 'lra', 'peak_db', 'bytes']}
    checks['container_seconds'] = duration
    checks['longest_pause'] = round(max([0, *[b - a for a, b in audit['silence']]]), 6)
    checks['sha256'] = hashlib.sha256(path.read_bytes()).hexdigest()
    return result, checks


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--plan', type=Path, default=ROOT / 'fixtures' / 'score.json')
    parser.add_argument('--album', type=Path, default=ROOT / 'game' / 'ost')
    parser.add_argument('--reports', type=Path, default=WORK / 'reports')
    parser.add_argument('--spectrum', type=Path, default=WORK / 'spectrum.json')
    parser.add_argument('--dest', type=Path, default=ROOT)
    parser.add_argument('--jobs', type=int, default=2)
    args = parser.parse_args()
    plan = json.loads(args.plan.read_text(encoding='utf8'))
    with ThreadPoolExecutor(max_workers=args.jobs) as workers:
        results = list(workers.map(lambda pair: track(*pair, args.album, args.reports), enumerate(plan, 1)))
    tracks, checks = zip(*results, strict=True)
    meters = json.loads(args.spectrum.read_text(encoding='utf8'))
    for t, check in zip(tracks, checks, strict=True):
        meter = meters[f"{t['id']:02d}"]
        if meter['sha256'] != check['sha256']:
            raise ValueError('Spectrum from different master')
        t['spectrum'] = meter['data']
    if len({c['sha256'] for c in checks}) != len(checks):
        raise ValueError('Repeated audio file')
    m3u = ['#EXTM3U', '#PLAYLIST:BRR&B · 上南泽']
    for t in tracks:
        m3u.extend([f"#EXTINF:{t['duration']:.3f},{t['id']:02d} · {t['title']}", Path(t['src']).name])
    write(args.dest / 'game' / 'ost' / '上南泽.m3u8', '\n'.join(m3u) + '\n')
    write(args.dest / 'fixtures' / 'audio-checks.json', dump(checks))
    catalog = args.dest / 'src' / 'tracks.ts'
    write(catalog, "import type { Track } from './track'\n\nexport const Tracks: readonly Track[] = " + dump(tracks))
    subprocess.run(['bun', 'fmt', '--no-script', str(catalog)], cwd=ROOT, check=True)
    print(len(tracks), 'tracks', round(sum(t['duration'] for t in tracks), 3), 's including MP3 padding')
    print(round(sum(c['duration'] for c in checks), 6), 's decoded', sum(c['bytes'] for c in checks), 'bytes')


if __name__ == '__main__':
    main()
