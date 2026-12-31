import argparse
import hashlib
import json
import os
import re
import shutil
import tempfile
from pathlib import Path
from workspace import ROOT, source_files, web_assets


LAUNCHER = "BRRnB" + (".exe" if os.name == "nt" else "")
STAMP = ".build.json"
WEB = "web/"
PACKAGE_LICENSES = ("solid-js", "@solidjs/signals", "@solidjs/web", "seroval", "seroval-plugins", "effect")


def game_version():
    value = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
    if not re.fullmatch(r"[0-9]+[.][0-9]+[.][0-9]+", value):
        raise ValueError("expected a numeric game version")
    return value


def contents(sources, native):
    files = {WEB + p: ROOT / "game" / p for p in web_assets(sources)}
    files.update({name: ROOT / name for name in ("LICENSE", "NOTICE")})
    for package in PACKAGE_LICENSES:
        files["licenses/" + package.replace("/", "-") + ".txt"] = ROOT / "node_modules" / package / "LICENSE"
    files["licenses/effect-notices.txt"] = ROOT / "node_modules/effect/THIRD_PARTY_NOTICES.md"
    babylon = ROOT / "node_modules/@babylonjs/core"
    files["licenses/babylonjs.txt"] = babylon / "license.md"
    files["licenses/babylonjs-notices.txt"] = babylon / "NOTICE.md"
    files[WEB + "vehicle.js"] = None
    files.update({"开始游戏.html": None, "先读我.txt": None, WEB + "game.js": None})
    if native:
        files[LAUNCHER] = None
        files["BUN-LICENSE.md"] = ROOT / "native/BUN-LICENSE.md"
    return files


def prepare(stage, native):
    plan = contents(source_files(), native)
    for name, source in plan.items():
        if source is None:
            continue
        target = stage / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
    entry = (ROOT / "开始游戏.html").read_text(encoding="utf-8")
    entry = entry.replace("dist/web/", "web/").replace("dist 目录", "web 目录")
    (stage / "开始游戏.html").write_text(entry, encoding="utf-8")
    manual = (ROOT / "docs/PLAY.md").read_text(encoding="utf-8")
    if not native:
        manual = manual.replace("Linux x64 上可在游戏目录运行 ./BRRnB，保留旁边的 web 目录和终端窗口。按 Ctrl+C 退出启动器。", "")
    manual = manual.replace("# ", "").replace("#", "").strip()
    (stage / "先读我.txt").write_text(f"BRR&B v{game_version()}\n\n{manual}\n", encoding="utf-8-sig")
    print(f"Staged {len(plan)} files")


def files_of(directory):
    paths = {}
    for f in directory.rglob("*"):
        if f.is_symlink():
            raise ValueError(f"unexpected link in build: {f}")
        if f.is_file() and f != directory / STAMP:
            paths[f.relative_to(directory).as_posix()] = f
    return paths


def digest(files):
    result = {}
    for name, path in sorted(files.items()):
        with path.open("rb") as f:
            result[name] = hashlib.file_digest(f, "sha256").hexdigest()
    return result


def tracked(directory):
    stamp = directory / STAMP
    if stamp.is_symlink() or not stamp.is_file():
        return False
    try:
        hashes = json.loads(stamp.read_text(encoding="utf-8"))
        return digest(files_of(directory)) == hashes
    except (OSError, ValueError):
        return False


def validate(directory, sources, native):
    expected = contents(sources, native)
    files = files_of(directory)
    if files.keys() != expected.keys():
        raise ValueError(f"build manifest differs {sorted(files.keys() ^ expected.keys())}")
    if any(not f.stat().st_size for f in files.values()):
        raise ValueError("empty build asset")
    return files


def publish(stage, native):
    files = validate(stage, source_files(), native)
    (stage / STAMP).write_text(json.dumps(digest(files), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    target = ROOT / "dist"
    if target.is_symlink() or (target.exists() and not target.is_dir()):
        raise ValueError("dist must be a directory")
    if not target.exists():
        stage.rename(target)
        return
    owned = tracked(target)
    parent = stage.parent if owned else ROOT / "local"
    if parent.is_symlink():
        raise ValueError("unexpected build parent symlink")
    parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="build-swap-", dir=stage.parent) as swap:
        if owned:
            previous = Path(swap) / "previous"
        else:
            previous = Path(tempfile.mkdtemp(prefix="previous-", dir=parent)) / "dist"
        target.rename(previous)
        try:
            stage.rename(target)
        except BaseException:
            previous.rename(target)
            raise
        if not owned:
            print("Preserved unrecognized build at", previous.relative_to(ROOT))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("task", choices=("prepare", "publish"))
    parser.add_argument("stage", type=Path)
    parser.add_argument("--native", action="store_true")
    args = parser.parse_args()
    folder = args.stage.resolve()
    if folder.parent != ROOT / ".cache" or not folder.name.startswith("build-") or not folder.is_dir():
        raise ValueError("expected local staging directory")
    (prepare if args.task == "prepare" else publish)(folder, args.native)
