import argparse
import json
import re
import runpy
import subprocess
from pathlib import Path

here = Path(__file__).resolve().parent
web = runpy.run_path(str(here / "web-test.py"))
replay = here / "replay.mts"
continuous = {
    "cabin": "bedding frost glass port temp trim vapor water",
    "cabinAir": "cell co2 co load",
    "conditioning": "pressure",
    "frost": "damp load numb residual",
    "handset": "temp",
    "hydration": "filtering gap gastric load pending recent rich urge",
    "metabolism.minerals": "potassium iron reserve heme nonHeme vitamin fatigue",
    "metabolism": "arriving balance bank delta demand glycogen hungerHours lasting leanDelta pending quick spiceHeat stomach stool swift tail usualDelta wave",
    "physio": "boost debt grit pressure reserve stiff wet window",
    "rack": "jacket",
    "workload": "back bout focus hand",
}
measures = {f"{group}.{field}" for group, fields in continuous.items() for field in fields.split()}
measures.update({
    "chill", "thermalReserve", "thirst", "metabolism.days[].burn", "metabolism.days[].taste",
    "physio.breaks[][]", "physio.sleep[]",
})


def compare(a, b, n, gaps, strict, path=""):
    if type(a) is dict and type(b) is dict and a.keys() == b.keys():
        for key, value in a.items():
            compare(value, b[key], n, gaps, strict, f"{path}.{key}" if path else key)
        return
    if type(a) is list and type(b) is list and len(a) == len(b):
        for i, (old, new) in enumerate(zip(a, b)):
            compare(old, new, n, gaps, strict, f"{path}[{i}]")
        return
    if type(a) is type(b) and a == b:
        return
    if not strict and type(a) is type(b) is float and abs(a - b) <= 1e-9:
        field = re.sub(r"\[\d+\]", "[]", path)
        if field in measures:
            gaps[field] = max(gaps.get(field, 0), abs(a - b))
            return
    if isinstance(a, dict) and isinstance(b, dict):
        raise AssertionError(f"Input {n}, {path} keys changed: {a.keys() ^ b.keys()}")
    if isinstance(a, list) and isinstance(b, list):
        raise AssertionError(f"Input {n}, {path} length changed: {len(a)} != {len(b)}")
    raise AssertionError(f"Input {n}, {path} differs: {str(a)[:80]} != {str(b)[:80]}")


def run(browser, url, source, probe, options):
    trace = json.loads(source.read_text(encoding="utf-8"))
    page = browser.new_page(reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    gaps = {}
    node = subprocess.Popen(["node", replay, "snapshots", source, "0"], stdout=subprocess.PIPE)

    def compare_world(n, text):
        line = node.stdout.readline()
        if not line:
            raise RuntimeError(f"Node stopped before input {n}")
        i, state = json.loads(line)
        if n != i:
            raise RuntimeError(f"Mismatched checkpoint: Chromium {n}, Node {i}")
        compare(state, json.loads(text), n, gaps, options.strict)

    try:
        page.expose_function("compareWorld", compare_world)
        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_function("window.W && window.Slot")
        page.evaluate(probe)
        data = page.evaluate("trace => replayInBrowser(trace)", {**trace, "paced": options.paced})
        if node.stdout.readline() or node.wait(timeout=30):
            raise RuntimeError("Node checkpoint stream incomplete")
        if errors:
            raise RuntimeError(errors)
        print(json.dumps({
            "browser": browser.version, "seed": trace["seed"], "policy": trace["policy"],
            "paced": options.paced, **data, "floatFields": len(gaps), "maxFloatGap": max(gaps.values(), default=0),
        }, ensure_ascii=False), flush=True)
    finally:
        if node.poll() is None:
            node.terminate()
            node.wait()
        node.stdout.close()
        page.context.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("traces", type=Path, nargs="*")
    parser.add_argument("--strict", action="store_true")
    parser.add_argument("--paced", action="store_true")
    options = parser.parse_args()
    probe = subprocess.check_output(
        ["bun", "build", here / "replay-browser.ts", "--target=browser", "--format=iife"],
        text=True,
    )

    def exercise(browser, url, work):
        sources = options.traces
        if not sources:
            default = work / "winter.json"
            with default.open("wb") as out:
                subprocess.run(["node", replay, "record", "BRR-0-2030", "prepared"], stdout=out, check=True)
            sources = [default]
        for source in sources:
            run(browser, url, source, probe, options)

    web["check"](exercise)


if __name__ == "__main__":
    main()
