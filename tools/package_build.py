import hashlib
import os
import shutil
import tempfile
import zipfile
from pathlib import Path
from distribution import LAUNCHER, game_version, tracked, validate
from workspace import ROOT, source_files


def archive(folder, title, files):
    dest = folder / (title + ".zip")
    with zipfile.ZipFile(dest, "w") as output:
        for name, path in sorted(files.items()):
            if not name or "\\" in name or ".." in Path(name).parts or Path(name).is_absolute():
                raise ValueError(f"unsafe archive entry {name!r}")
            entry = zipfile.ZipInfo(title + "/" + name, (2026, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = (0o100755 if name == LAUNCHER else 0o100644) << 16
            if path.suffix not in {".png", ".webp", ".gif", ".mp3", ".woff2"}:
                entry.compress_type = zipfile.ZIP_DEFLATED
            with path.open("rb") as source, output.open(entry, "w") as member:
                shutil.copyfileobj(source, member, 1024 * 1024)
    with zipfile.ZipFile(dest) as opened:
        if opened.testzip() is not None or len(opened.infolist()) != len(files):
            raise ValueError(f"bad archive {title}")
        if LAUNCHER in files and not opened.getinfo(title + "/" + LAUNCHER).external_attr >> 16 & 0o111:
            raise ValueError("launcher is not executable")
    print(dest.name, len(files), "files,", dest.stat().st_size, "bytes")
    return dest


def package():
    dist = ROOT / "dist"
    if dist.is_symlink() or not tracked(dist):
        raise ValueError("run bun run build:native first")
    sources = source_files()
    runtime = validate(dist, sources, True)
    name = f"BRRnB-{game_version()}"
    output = ROOT / "exports"
    if output.is_symlink():
        raise ValueError("exports must be a local directory")
    output.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as stage:
        folder = Path(stage)
        build = archive(folder, name, runtime)
        code = archive(folder, name + "-Source", {p.relative_to(ROOT).as_posix():p for p in sources})
        sums = folder / (name + ".sha256")
        with sums.open("w", encoding="utf-8", newline="\n") as out:
            for path in (build, code):
                with path.open("rb") as f:
                    out.write(hashlib.file_digest(f, "sha256").hexdigest() + "  " + path.name + "\n")
        for path in (build, code, sums):
            os.replace(path, output / path.name)


if __name__ == "__main__":
    package()
