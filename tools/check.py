import ast
import io
import re
from workspace import ROOT, source_files, web_assets
import tokenize
from urllib.parse import unquote


def expect(observed, target, title):
    if observed != target:
        raise ValueError(f"{title}: expected {target!r}, got {observed!r}")


def check_tree():
    files = source_files()
    required = {
        "README.md", "AGENTS.md", "LICENSE", "NOTICE", ".editorconfig", ".gitignore", ".gitattributes",
        "docs/ARCHITECTURE.md", "docs/PLAY.md", "docs/PROVENANCE.md", "package.json", "bun.lock",
        "src/main.ts", "src/core.ts", "src/rules.ts", "game/index.html", "src/world.ts", "native/launcher.ts",
    }
    relative = {f.relative_to(ROOT).as_posix() for f in files}
    expect(sorted(required - relative), [], "missing files")
    expect(len({s.casefold() for s in relative}), len(relative), "case collision")
    legacy = sorted(name for name in relative if name.startswith(("game/", "src/", "native/", "tools/", "prototypes/")) and name.endswith((".js", ".jsx", ".mjs", ".cjs")))
    expect(legacy, [], "JavaScript source")
    modules = {name for name in relative if name.startswith("src/") and name.endswith((".ts", ".tsx")) and not name.endswith(".d.ts")}
    queue = ["src/main.ts", "src/core.ts", "src/babylon.ts", "src/core.test.ts"]
    reachable = set()
    while queue:
        name = queue.pop()
        if name in reachable:
            continue
        reachable.add(name)
        path = ROOT / name
        for ref in re.findall(r"""(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.[^'"]+)['"]""", path.read_text(encoding="utf-8")):
            rel = (path.parent / ref).resolve().relative_to(ROOT).as_posix()
            if not rel.startswith("src/"):
                continue
            dependency = next((rel + ext for ext in ("", ".ts", ".tsx") if rel + ext in modules), None)
            if dependency is None:
                raise ValueError(f"unresolved source import: {name} -> {ref}")
            queue.append(dependency)
    expect(sorted(modules - reachable), [], "unreachable source files")
    assets = web_assets(files)
    print(f"entries: {len(modules)} modules, {len(assets)} web assets")
    source = {".py", ".js", ".ts", ".mts", ".tsx", ".cpp", ".h", ".hpp", ".cs", ".gd", ".rs", ".html", ".css"}
    textfiles = source | {".json", ".md", ".yml", ".yaml", ".toml"}
    links = 0
    for path in files:
        rel = path.relative_to(ROOT)
        if path.parent == ROOT / "docs" and not re.fullmatch(r"[A-Z0-9-]+\.md", path.name):
            raise ValueError(f"document name: {rel}")
        if rel.parts[0] in {"game", "tools"} and path.suffix in {".js", ".css", ".ts", ".mts"} and not re.fullmatch(r"[a-z0-9-]+\.[a-z]+", path.name):
            raise ValueError(f"module name: {rel}")
        if rel.parts[0] == "tools" and path.suffix in {".ts", ".mts"} and path.name != "test.ts" and re.search(r"(^test-|tests?\.)", path.name) and not path.name.endswith("-test.ts"):
            raise ValueError(f"unregistered test: {rel}")
        if path.suffix not in textfiles and path.name not in {"LICENSE", "NOTICE", ".editorconfig", ".gitignore", ".gitattributes"}:
            continue
        body = path.read_text(encoding="utf-8")
        if not body.strip() or "\ufffd" in body or re.search(r"(?i)[a-z]:[/\\]users[/\\]|/(?:workspace|home|Users)/[^/\s]+/", body):
            raise ValueError(f"empty, damaged, or local path: {rel}")
        if path.name != "LICENSE" and any(line.rstrip() != line for line in body.splitlines()):
            raise ValueError(f"trailing spaces: {rel}")
        if path.suffix in source:
            notice = (path.parent / "LICENSE").read_text(encoding="utf-8")
            if "This Source Code Form is subject" not in notice:
                raise ValueError(f"missing source notice: {rel}")
        if path.suffix == ".md":
            for raw in re.findall(r"\]\(([^)]+)\)", body):
                url = unquote(raw.split("#", 1)[0])
                if not url or url.startswith(("https://", "mailto:", "http://")):
                    continue
                target = (path.parent / url).resolve()
                if not target.is_relative_to(ROOT) or target.relative_to(ROOT).as_posix() not in relative:
                    raise ValueError(f"invalid link: {rel} -> {url}")
                links += 1
        if path.suffix == ".py":
            tokens = tokenize.generate_tokens(io.StringIO(body).readline)
            expect(any(t.type == tokenize.COMMENT for t in tokens), False, f"comments: {rel}")
            tree = ast.parse(body)
            for node in ast.walk(tree):
                if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
                    expect(ast.get_docstring(node), None, f"docstring: {rel}")
        if path.suffix in {".html", ".js", ".css", ".ts", ".mts", ".tsx", ".cpp", ".cs", ".rs", ".h", ".hpp"}:
            if re.search(r"<!--|/\*|^\s*//", body, re.MULTILINE):
                raise ValueError(f"review source comment: {rel}")
        if path.suffix == ".gd" and re.search(r"^\s*#", body, re.MULTILINE):
            raise ValueError(f"review source comment: {rel}")
    expect("Exhibit A - Source Code Form" in (ROOT / "LICENSE").read_text(encoding="utf-8"), True, "license")
    print(f"tree: {len(files)} files, {links} local links")


if __name__ == "__main__":
    check_tree()
