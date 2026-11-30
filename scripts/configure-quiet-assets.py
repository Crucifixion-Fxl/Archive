"""Apply Archive's distributable UI assets to a pinned Quiet source checkout before building.

Arguments: extracted Quiet source, lucide-static 1.84.0 npm package directory.
Run against pristine sources at 980dafa5964b445aec9c488d0e699a9bfab3f9bf.
"""
from pathlib import Path
import re
import shutil
import sys

quiet, lucide = map(Path, sys.argv[1:])
inventory = (quiet / "docs/ICONS.md").read_text()
shell_icons = inventory.split("## `assets/icons/`")[1].split("The 19 project-drawn")[0]
editor_icons = inventory.split("| File | Nucleo UI Outline 18 icon |")[1].split("24 files, each")[0]
alternatives = {
    "arrow-redo": "redo-2", "arrow-undo": "undo-2", "batch": "list-checks",
    "bin": "trash-2", "circle-filled": "circle", "circle-question": "circle-help",
    "divider": "separator-horizontal", "doc-md": "file-text", "doc": "file-text",
    "export": "upload", "eye-open": "eye", "image-broken": "image-off",
    "info-mark": "info", "layer-front": "bring-to-front", "page-width": "unfold-horizontal",
    "pin-filled": "pin", "restore": "history", "search-clear": "search-x",
    "settings-gear": "settings", "shape-circle": "circle", "shape-line": "slash",
    "shape-square": "square", "sort-down": "arrow-down-narrow-wide",
    "table-import": "table-2", "todo-check": "check", "tree-triangle": "triangle-right",
    "view-grid": "grid-2x2", "view-list": "list", "view-settings": "sliders-horizontal",
    "whiteboard": "shapes", "button": "rectangle-ellipsis", "todo": "list-todo",
}
for directory, section, expected in [("icons", shell_icons, 82), ("editor-icons", editor_icons, 24)]:
    names = re.findall(r"^\| `([^\x60]+)\.svg`", section, re.MULTILINE)
    if len(names) != expected:
        raise ValueError("Unexpected upstream icon inventory in " + directory)
    for name in names:
        source = lucide / "icons" / (alternatives.get(name, name) + ".svg")
        shutil.copyfile(source, quiet / "assets" / directory / (name + ".svg"))
    shutil.copyfile(lucide / "LICENSE", quiet / "assets" / directory / "LICENSE-archive-lucide")
    notice = quiet / "assets" / directory / "LICENSE-nucleo"
    if notice.exists():
        notice.unlink()

# Use the MIT-licensed original folder drawing for the About icon.
# The upstream PNG is separately owned by the project.
import subprocess
subprocess.run(["magick", "-background", "none", "-density", "768",
                str(quiet / "assets/icons/folder.svg"),
                str(quiet / "assets/branding/app-icon.png")], check=True)
