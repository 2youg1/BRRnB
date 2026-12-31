import subprocess
from pathlib import Path


def mount(page, name):
    root = Path(__file__).resolve().parents[1]
    code = subprocess.check_output(
        ["bun", "build", str(root / "src" / (name + ".ts")), "--target=browser", "--format=esm"],
        cwd=root, encoding="utf-8",
    )
    page.evaluate("""async code => {
      const url = URL.createObjectURL(new Blob([code], {type: 'text/javascript'}))
      try {
        Object.assign(window, await import(url))
      } finally {
        URL.revokeObjectURL(url)
      }
    }""", code)
