import argparse
import base64
import subprocess
import tempfile
from pathlib import Path

home = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description="打包独立的 WebGPU 车厢试作")
parser.add_argument("output", type=Path)
args = parser.parse_args()
source = (home / "winter.html").read_text(encoding="utf-8")
marker = '<script type="module">'
start, script = source.split(marker)
code, end = script.split("</script>")
with tempfile.NamedTemporaryFile(mode="w", dir=home, encoding="utf-8", suffix=".js") as module:
    module.write(code)
    module.flush()
    compiled = subprocess.run(
        ["bun", "build", module.name, "--target=browser", "--format=esm"],
        cwd=home,
        text=True,
        stdout=subprocess.PIPE,
        check=True,
    ).stdout
art = base64.b64encode((home.parents[1] / "game/art/title-empty.png").read_bytes()).decode()
css = (home / "builder.css").read_text(encoding="utf-8")
notice = (home / "LICENSE").read_text(encoding="utf-8").strip()
start = start.replace('<link rel="stylesheet" href="./builder.css">', f"<style>{css}</style>")
start = start.replace("</head>", f'<meta name="notice" content="{notice}">\n<meta name="artwork" content="BRR&amp;B · game/art/title-empty.png · 项目原有生成素材。美术素材与程序源码的许可分别适用。">\n</head>')
assert "../../game/art/title-empty.png" in compiled and "</script>" not in compiled
args.output.write_text(start + marker + compiled.replace("../../game/art/title-empty.png", "data:image/png;base64," + art) + "</script>" + end, encoding="utf-8")
