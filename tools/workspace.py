import fnmatch
import json
import os
import re
import subprocess
from functools import lru_cache
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


@lru_cache(maxsize=8)
def rules(root):
    patterns = []
    for line in (root / ".gitignore").read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#"):
            continue
        allow = line.startswith("!")
        pattern = line.removeprefix("!")
        name = pattern.strip("/")
        if "/" in name and not pattern.startswith("/") or "**" in name or "\\" in name:
            raise ValueError(f"unsupported ignore rule {line!r}")
        if not name or "/" in name and any(ch in name for ch in "*?["):
            raise ValueError(f"unsupported directory rule {line!r}")
        depth = name.count("/") + 1 if pattern.startswith("/") else 0
        patterns.append((allow, depth, pattern.endswith("/"), re.compile(fnmatch.translate(name))))
    return patterns


def ignored(relative, root=ROOT, directory=False):
    parts = Path(relative).parts
    for index, part in enumerate(parts):
        if part == ".git":
            return True
        skip = False
        for allow, depth, folder, pattern in rules(root):
            if folder and not directory and index == len(parts) - 1:
                continue
            if depth and index + 1 != depth:
                continue
            value = "/".join(parts[:index+1]) if depth else part
            if pattern.fullmatch(value):
                skip = not allow
        if skip:
            return True
    return False


def source_files(root=ROOT):
    if (root / ".git").exists():
        result = subprocess.run(
            ["git", "-c", "core.excludesFile=/dev/null", "ls-files", "-z", "--cached", "--others", "--exclude-per-directory=.gitignore"],
            cwd=root, check=True, stdout=subprocess.PIPE,
        )
        files = [root / n for n in result.stdout.decode().split("\0") if n and (root / n).is_file()]
    else:
        files = []
        for parent, children, names in os.walk(root):
            prefix = Path(parent).relative_to(root)
            children[:] = [d for d in children if not ignored(prefix / d, root, directory=True)]
            if any((Path(parent) / d).is_symlink() for d in children):
                raise ValueError(f"symlink in source tree {prefix}")
            files.extend(root / prefix / n for n in names if not ignored(prefix / n, root))
    for path in files:
        rel = path.relative_to(root)
        if ignored(rel, root):
            raise ValueError(f"tracked local artifact {rel.as_posix()}")
        if path.is_symlink() or not path.resolve().is_relative_to(root):
            raise ValueError(f"linked source file {rel}")
    return sorted(set(files))


def web_assets(files):
    html = (ROOT / "game/index.html").read_text(encoding="utf-8")
    styles = re.findall(r'href="([\w-]+\.css)"', html)
    if len(styles) != len(set(styles)):
        raise ValueError("duplicate stylesheet")
    paths = {p.relative_to(ROOT / "game").as_posix() for p in files if p.is_relative_to(ROOT / "game")}
    styles_on_disk = {name for name in paths if name.endswith(".css")}
    if styles_on_disk != set(styles):
        raise ValueError(f"unmatched stylesheet {sorted(styles_on_disk ^ set(styles))}")
    paths_to_copy = {"index.html", *styles}
    for path in sorted(paths):
        if path.startswith(("art/", "fonts/", "ost/")):
            if not re.fullmatch(r"(art/(foley/)?[\w-]+\.(png|webp|gif|mp3)|fonts/[\w-]+\.(woff2|txt)|ost/(\d{2,}\.mp3|上南泽\.m3u8))", path):
                raise ValueError(f"unexpected runtime asset {path}")
            if not path.startswith("art/foley/"):
                paths_to_copy.add(path)
    foley = (ROOT / "src/foley.ts").read_text(encoding="utf-8")
    sounds = re.findall(r"""from\s+['"]\.\./game/(art/foley/[\w-]+\.mp3)['"]\s+with\s*\{\s*type\s*:\s*['"]base64['"]\s*,?\s*\}""", foley)
    actual = [path for path in paths if path.startswith("art/foley/")]
    if sorted(sounds) != sorted(actual):
        raise ValueError("foley imports do not match source sounds")
    return sorted(paths_to_copy)


if __name__ == "__main__":
    print(json.dumps(web_assets(source_files()), ensure_ascii=False))
