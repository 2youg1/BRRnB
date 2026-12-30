import shutil
import subprocess
import tempfile
from pathlib import Path
from workspace import ROOT, ignored, source_files, web_assets


def check():
    keep = {
        ".env.example", ".gitignore", "README.md", "bun.lock", "game/fonts/font.woff2",
        "game/art/title.png", "game/art/dragon.gif", "game/ost/01.mp3", "game/art/foley/action.mp3",
        "game/ost/上南泽.m3u8", "game/world.js", "docs/ARCHITECTURE.md", "game/dist/map.js",
        "tools/build.ts", "fixtures/score.json", "fixtures/winter.json", "docs/CLIMATE.md",
        "src/shell.tsx", "game/index.html", "locality/note.md", "tests/brand.session.md",
        "tools/coverage.json", "tools/bench/results/good.js", "game/art/cover.map.png",
    }
    skip = {
        "local/notes.md", "local/batch/audio.ogg", "local/.env.example", "scratch/metrics.png",
        "artifacts/replays/snapshot.json", "tmp/preview.html", "dist/web/game.js",
        "out/draft.pdf", "reports/profile.heapsnapshot", "exports/bundle.zip",
        "profiles/Default/Bookmarks", "bench/results/report.csv", "captures/screen.png",
        "BRRnB", "BRRnB.exe", "BRRnB-第11天.json",
        "Home-Sold-Separately-Motorpool.mp4", "HomeSoldSeparately-第11天.json",
        "享平-第3天.json", ".env", ".env.prod", "game/.env.local", "tools/bun.log.2",
        "docs/.DS_Store", "tools/__pycache__/check.pyc", "src/.vscode/settings.json",
        ".pi/input", "node_modules/solid-js/index.js", "tools/node_modules/left-pad/index.js",
        "tools/assembly.new", "Memo.md", "Roadmap.md", "trial.session.md", "tmp.trace.json",
        "test-results/story/snap.png", "dist/HomeSoldSeparately", ".cache/cache.json",
        "benchmarks/results/summary.md", "ost-work/submix.wav", "game/art/foley/.DS_Store",
        "game/ost/10.mp3.part", "tools/world.js~", "local.key", "tools/workspace.pyc",
    }
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory).resolve()
        for name in keep | skip:
            f = root / name
            f.parent.mkdir(parents=True, exist_ok=True)
            f.touch()
        shutil.copyfile(ROOT / ".gitignore", root / ".gitignore")

        def test_tree():
            actual = {p.relative_to(root).as_posix() for p in source_files(root)}
            if actual != keep:
                raise ValueError(f"tree mismatch {sorted(actual ^ keep)}")

        test_tree()
        mode = "portable"
        if shutil.which("git"):
            def git(*args, data=None):
                return subprocess.run(
                    ["git", "-c", "core.excludesFile=/dev/null", *args], cwd=root,
                    check=True, input=data, stdout=subprocess.PIPE,
                ).stdout

            git("init", "-q")
            test_tree()
            paths = sorted(keep | skip)
            result = git("check-ignore", "--no-index", "-z", "--stdin", data=("\0".join(paths) + "\0").encode())
            actual = set(result.decode().strip("\0").split("\0"))
            local = {path for path in paths if ignored(path, root)}
            if local != actual or actual != skip:
                raise ValueError(f"git disagreement {sorted(actual ^ local)}")
            git("add", "-f", "--", "dist/web/game.js")
            try:
                source_files(root)
            except ValueError as error:
                if "tracked local artifact dist/web/game.js" not in str(error):
                    raise
            else:
                raise ValueError("tracked build artifact escaped detection")
            mode += " + git"
    assets = web_assets(source_files())
    if any(name.startswith("art/foley/") for name in assets):
        raise ValueError("embedded samples duplicated")
    print(f"workspace: {len(keep)} retained, {len(skip)} ignored, {len(assets)} web assets, {mode}")


if __name__ == "__main__":
    check()
