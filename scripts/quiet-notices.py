"""Collect source and font attributions for Archive's bundled web build."""
from collections import defaultdict
import json
from pathlib import Path
import shutil
import subprocess
import sys

source, destination = (Path(arg).resolve() for arg in sys.argv[1:])
destination.mkdir(parents=True, exist_ok=True)
for original, filename in {
    "LICENSE": "Quiet-MIT.txt",
    "THIRD_PARTY.md": "Quiet-upstream-notices.md",
    "vendor/zed/LICENSE-APACHE": "Zed-Apache-2.0.txt",
    "assets/editor-icons/LICENSE-archive-lucide": "Lucide-Feather.txt",
    "assets/fonts/excalidraw/OFL.txt": "Excalidraw-fonts.txt",
    "assets/fonts/excalidraw/LICENSE-ComicShanns.txt": "Comic-Shanns.txt",
    "assets/fonts/katex/LICENSE": "KaTeX.txt",
}.items():
    shutil.copyfile(source / original, destination / filename)

def cargo(*arguments):
    return subprocess.check_output(["cargo", *arguments], cwd=source, text=True)

target = "wasm32-unknown-unknown"
tree = cargo("tree", "--locked", "-p", "quiet_md", "--target", target, "-e", "normal",
             "--format", "{p}", "--prefix", "none")
used = {tuple(line.split()[:2]) for line in tree.splitlines()}
packages = json.loads(cargo("metadata", "--format-version", "1", "--locked", "--filter-platform", target))["packages"]
# Many crates share identical Apache/ISC/MIT terms. Preserve distinct copyright notices.
notices = defaultdict(set)
for package in packages:
    name, version = package["name"], package["version"]
    if (name, "v" + version) not in used:
        continue
    root = Path(package["manifest_path"]).parent
    label = f"{name} {version} ({package.get('license') or 'see source'})"
    if package.get("repository"):
        label += " — " + package["repository"]
    for entry in sorted(root.iterdir()):
        if entry.name.upper().startswith(("LICENSE", "LICENCE", "COPYING", "NOTICE")):
            candidates = [entry] if entry.is_file() else sorted(entry.rglob("*"))
            for file in candidates:
                if file.is_file():
                    try:
                        content = file.read_text(encoding="utf-8").strip()
                    except UnicodeDecodeError:
                        continue
                    if content:
                        notices[content].add(label)

with (destination / "Rust-notices.txt").open("w", encoding="utf-8") as output:
    for body, labels in sorted(notices.items(), key=lambda item: sorted(item[1])):
        output.write("\n".join(sorted(labels)) + "\n\n" + body + "\n\n")

(destination / "Archive.txt").write_text("""Archive's browser notebook uses Quiet by s1dashu at
https://github.com/s1dashu/quiet-md/tree/980dafa5964b445aec9c488d0e699a9bfab3f9bf.

The distribution replaces the 82 shell and 24 editor Nucleo assets with
Lucide 1.84.0 icons and uses Quiet's MIT folder artwork for its app icon.
Modifications to the browser and original source revision are documented at
https://github.com/Crucifixion-Fxl/Archive/tree/main/scripts.

Quiet-upstream-notices.md describes the origin of the upstream assets.
Rust-notices.txt contains component notices from the browser dependency tree.
The board fonts (Excalidraw Font Authors), KaTeX fonts, GPUI (Zed Industries),
and Lucide/Feather icons have accompanying license texts. The licenses for Inter and JetBrains Mono are included
alongside the fonts in ../fonts/. The Excalidraw board icons derive from Excalidraw (MIT,
Copyright Excalidraw) and Tabler Icons (MIT, Copyright Paweł Kuna).
""", encoding="utf-8")
