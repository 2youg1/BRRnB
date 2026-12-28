import argparse
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import time
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "local" / "score"
TARGET = -18.0
THRESHOLD = -55
MAX_PAUSE = 3.0


def ffmpeg(source, *args):
    cmd = [
        "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "info", "-nostats",
        "-xerror", "-y", "-i", str(source), "-vn", "-sn", "-dn", *args,
    ]
    result = subprocess.run(cmd, capture_output=True, encoding="utf-8", errors="replace", timeout=180)
    if result.returncode:
        raise RuntimeError(result.stderr.strip()[-500:])
    return result.stdout, result.stderr


def complete(source):
    with wave.open(str(source), "rb") as audio:
        size = audio.getnframes()
        if not size:
            return False
        audio.setpos(size - 1)
        return len(audio.readframes(1)) == audio.getsampwidth() * audio.getnchannels()


def measure(source):
    graph = f"silencedetect=noise={THRESHOLD}dB:d=0.4,ebur128=peak=true:framelog=verbose"
    progress, log = ffmpeg(source, "-af", graph, "-progress", "pipe:1", "-f", "null", "-")

    def value(pattern, text=log):
        matches = re.findall(pattern, text)
        if not matches:
            raise ValueError("Missing audio measurements")
        return float(matches[-1])

    silence = []
    for start, end in zip(re.findall(r"silence_start: ([\d.]+)", log),
                          re.findall(r"silence_end: ([\d.]+)", log), strict=True):
        a, b = float(start), float(end)
        if silence and a - silence[-1][1] < 0.025:
            silence[-1][1] = b
        else:
            silence.append([a, b])
    return {
        "duration": value(r"out_time_us=(\d+)", progress) / 1000000,
        "lufs": value(r"\bI:\s+([-\d.]+) LUFS"),
        "lra": value(r"\bLRA:\s+([\d.]+) LU"),
        "peak_db": value(r"Peak:\s+([-\d.]+) dBFS"),
        "silence": silence,
    }


def keep(meter):
    total = meter["duration"]
    start, end = 0, total
    ranges = []
    for a, b in meter["silence"]:
        if a <= 0.05 and b - a > 0.8:
            start = b - 0.24
        elif total - b <= 0.05 and b - a > 1.5:
            end = a + 0.8
        elif b - a > MAX_PAUSE:
            ranges.append((start, a + 0.7))
            start = b - 0.7
    ranges.append((start, end))
    if sum(b - a for a, b in ranges) < 5 or meter["lufs"] < -50:
        raise ValueError("Insufficient usable audio")
    return ranges


def chain(ranges, gain, ceiling):
    count = len(ranges)
    graph = ["[0:a]asplit=" + str(count) + "".join(f"[s{i}]" for i in range(count))]
    for i, (start, end) in enumerate(ranges):
        filters = [f"[s{i}]atrim=start={start:.6f}:end={end:.6f}", "asetpts=PTS-STARTPTS"]
        if i:
            filters.append("afade=t=in:d=0.10:curve=hsin")
        if i + 1 < count:
            filters.append(f"afade=t=out:st={end - start - 0.10:.6f}:d=0.10:curve=hsin")
        graph.append(",".join(filters) + f"[c{i}]")
    duration = sum(b - a for a, b in ranges)
    fade = min(3.6, duration / 5)
    peak = math.pow(10, ceiling / 20)
    master = [
        "".join(f"[c{i}]" for i in range(count)) + f"concat=n={count}:v=0:a=1",
        "afade=t=in:d=0.06:curve=hsin",
        f"afade=t=out:st={duration - fade:.6f}:d={fade:.6f}:curve=hsin",
        f"volume={gain:.2f}dB:precision=double",
        "aresample=96000",
        f"alimiter=limit={peak:.6f}:attack=5:release=150:level=false:latency=true",
        "aresample=48000",
    ]
    graph.append(",".join(master) + "[master]")
    return ";".join(graph)


def master(source, temp, number, title):
    raw = measure(source)
    ranges = keep(raw)
    expected = sum(b - a for a, b in ranges)
    gain = TARGET - raw["lufs"] + 0.1
    ceiling = -2.1
    for attempt in range(3):
        ffmpeg(
            source, "-filter_complex", chain(ranges, gain, ceiling), "-map", "[master]",
            "-map_metadata", "-1", "-metadata", f"title={title}", "-metadata", f"track={number}",
            "-id3v2_version", "3", "-c:a", "libmp3lame", "-q:a", "2", "-write_xing", "1", str(temp),
        )
        final = measure(temp)
        if abs(final["duration"] - expected) > 0.08:
            raise ValueError("Duration mismatch after encoding")
        if final["peak_db"] <= -1 and (abs(final["lufs"] - TARGET) <= 0.6 or attempt == 2):
            final.update(source=raw, removed=round(raw["duration"] - final["duration"], 4),
                         gain_db=round(gain, 2), ceiling_db=round(ceiling, 2))
            return final
        gain += max(-3, min(3, TARGET - final["lufs"]))
        if final["peak_db"] > -1:
            ceiling -= final["peak_db"] + 1.5
    raise ValueError("Decoded peaks exceed ceiling")


def process(args, number, row, prior):
    title = row[0]
    key = f"{number:02d}"
    source = args.source / (key + ".wav")
    dest = args.dest / (key + ".mp3")
    if dest.exists():
        if prior and prior["title"] == title and dest.stat().st_size == prior["bytes"]:
            return prior
        info = measure(dest)
    else:
        if len(row) < 3 and (not source.is_file() or not complete(source)):
            return None
        with tempfile.TemporaryDirectory(dir=args.dest, prefix="master-" + key + "-") as work:
            temp = Path(work) / dest.name
            if len(row) >= 3:
                from score_mix import produce
                info = produce(args.source, temp, number, row)
            else:
                info = master(source, temp, number, title)
            os.link(temp, dest)
    flags = []
    if info["duration"] < 75:
        flags.append("short")
    if abs(info["lufs"] - TARGET) > 0.7 or info["peak_db"] > -1:
        flags.append("level")
    if any(b - a > MAX_PAUSE for a, b in info["silence"]):
        flags.append("silence")
    info.update(index=number, key=key, filename=dest.name, title=title, bytes=dest.stat().st_size,
                flags=flags)
    print(f"{key} {title}  {info['duration']:.2f}s  {info['lufs']} LUFS  "
          f"{info['peak_db']} dBTP  {', '.join(flags)}", file=sys.stderr, flush=True)
    return info


def report(args, records, planned, errors):
    tracks = [records[n] for n in sorted(records)]
    duration = round(sum(row["duration"] for row in tracks), 4)
    data = {
        "planned": planned, "count": len(tracks), "duration": duration,
        "bytes": sum(row["bytes"] for row in tracks), "errors": errors, "tracks": tracks,
    }
    if args.audit is None:
        return data
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=args.audit.parent,
                                     delete=False) as stream:
        json.dump(data, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    Path(stream.name).replace(args.audit)
    return data


def main():
    parser = argparse.ArgumentParser(description="核对现有 MP3，按曲目表为缺少的曲目处理本地 WAV。")
    parser.add_argument("--plan", type=Path, default=ROOT / "fixtures" / "score.json", help="曲名与创作说明 JSON")
    parser.add_argument("--source", type=Path, default=WORK, help="可选源目录，包括 keep 旧母带、old 旧录音和 new 新录音")
    parser.add_argument("--dest", type=Path, default=ROOT / "game" / "ost", help="MP3 目录，已存在的曲目只测量")
    parser.add_argument("--audit", type=Path, default=WORK / "ost-audit.json", help="报告路径，传入 - 输出至标准输出")
    parser.add_argument("--watch", action="store_true", help="等待尚未写完的输入，直到整张专辑处理完成")
    args = parser.parse_args()
    args.dest.mkdir(exist_ok=True, parents=True)
    if args.audit == Path("-"):
        args.audit = None
    else:
        args.audit.parent.mkdir(exist_ok=True, parents=True)
    rows = {}
    errors = {}
    while True:
        try:
            plan = json.loads(args.plan.read_text("utf-8"))
            titles = [row[0] for row in plan]
        except (OSError, json.JSONDecodeError):
            if not args.watch:
                raise
            time.sleep(5)
            continue
        if not titles:
            parser.error("曲目表为空")
        rows = {n: item for n, item in rows.items() if n <= len(titles)}
        errors = {n: error for n, error in errors.items() if int(n) <= len(titles)}
        for n, title in enumerate(titles, 1):
            try:
                item = process(args, n, plan[n - 1], rows.get(n))
                if not item:
                    rows.pop(n, None)
                    if not args.watch:
                        errors[str(n)] = f"缺少 {n:02d}.mp3，且没有对应的完整 WAV"
                        print(errors[str(n)], file=sys.stderr)
                elif item is not rows.get(n):
                    rows[n] = item
                    errors.pop(str(n), None)
                    if args.watch:
                        report(args, rows, len(titles), errors)
            except (OSError, EOFError, ValueError, RuntimeError, wave.Error, subprocess.SubprocessError) as exc:
                rows.pop(n, None)
                if errors.get(str(n)) != str(exc):
                    print(f"{n:02d} ERROR {exc}", file=sys.stderr, flush=True)
                    errors[str(n)] = str(exc)
        result = report(args, rows, len(titles), errors)
        if not args.watch or len(rows) >= len(titles):
            print(f"{len(rows)}/{len(titles)} tracks", file=sys.stderr, flush=True)
            if args.audit is None:
                print(json.dumps(result, ensure_ascii=False, indent=2))
            return int(bool(errors) or len(rows) != len(titles))
        time.sleep(6)


if __name__ == "__main__":
    raise SystemExit(main())
