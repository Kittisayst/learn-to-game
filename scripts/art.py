#!/usr/bin/env python3
"""Build the game's pixel art into public/assets/, or check that the sources still give what the game uses.

    python scripts/art.py check              # every source; exits 1 when one would change the game's art
    python scripts/art.py build items tiles  # only these
    python scripts/art.py build --all

Needs Pillow, and pxl (the sibling folder ../ai-assets/claude-pxl, or set PXL to its bin/pxl.js).

Most sheets are drawn as code in art/<name>.px.js. Some frames were made outside that code (image generation,
one-off scripts); their pixels are kept in art/imported/<name>.png + .json and **win over** a frame of the same
name drawn in code. The farmer comes from scripts/build-player-atlas.py. See art/README.md.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "art"
OUT = ART / "out"
IMPORTED = ART / "imported"
ASSETS = ROOT / "public" / "assets"
PXL = Path(os.environ.get("PXL", ROOT.parent / "ai-assets" / "claude-pxl" / "bin" / "pxl.js"))

# source name -> [(file in art/out, file in public/assets)]; a .json beside a .png goes with it.
TARGETS: dict[str, list[tuple[str, str]]] = {
    name: [(f"{name}.png", f"{name}.png")]
    for name in [
        "beasts", "border", "buildings", "campfire", "chicken", "critters", "edges", "fences", "furniture",
        "grass", "hive", "items", "npcs", "props", "tiles", "torch", "trees", "water",
    ]
}
TARGETS["decor"] = [("decor.png", "decor.png")] + [
    (f"sprites/shadow_{kind}.png", f"shadow_{kind}.png") for kind in ["actor", "stall", "tree"]
]
TARGETS["shop"] = [("sprites/stall.png", "shop.png")]
TARGETS["workbench"] = [("sprites/workbench.png", "workbench.png")]
TARGETS["favicon"] = [("sprites/favicon.png", "../favicon.png")]  # public/favicon.png

# Pictures shown larger than they are drawn, without smoothing.
SCALE = {"favicon": 4}

# Sheet layout (frames per row, gap) for the sheets that are put together here.
LAYOUT = {"beasts": (None, 0), "furniture": (6, 1), "items": (5, 0), "npcs": (12, 0), "props": (None, 1), "tiles": (8, 0)}


def load_image(path: Path) -> Image.Image:
    return Image.open(path).convert("RGBA")


def pixels(image: Image.Image) -> tuple:
    """Size and colours, with every fully transparent pixel counted as the same."""
    data = bytearray(image.tobytes())
    for i in range(3, len(data), 4):
        if data[i] == 0:
            data[i - 3:i] = b"\0\0\0"
    return image.size, bytes(data)


def load_frames(png: Path) -> tuple[dict[str, Image.Image], dict]:
    """The frames of a sheet by name, in reading order, and the sheet's JSON."""
    sheet = load_image(png)
    data = json.loads(png.with_suffix(".json").read_text(encoding="utf-8"))
    rects = {name: entry["frame"] for name, entry in data["frames"].items()}
    frames = {
        name: sheet.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]))
        for name, r in sorted(rects.items(), key=lambda item: (item[1]["y"], item[1]["x"]))
    }
    return frames, data


def pack(frames: dict[str, Image.Image], cols: int | None, pad: int) -> tuple[Image.Image, dict]:
    """Rows of `cols` frames, the same way pxl lays out a sheet."""
    per_row = cols or len(frames)
    x = y = row_height = width = 0
    places = {}
    for i, (name, image) in enumerate(frames.items()):
        if i > 0 and i % per_row == 0:
            x, y, row_height = 0, y + row_height + pad, 0
        places[name] = (x, y)
        width = max(width, x + image.width)
        x += image.width + pad
        row_height = max(row_height, image.height)
    return paint(frames, places, (width, y + row_height))


def paint(frames: dict[str, Image.Image], places: dict, size: tuple[int, int]) -> tuple[Image.Image, dict]:
    """A sheet with each frame at its place, and the frame data for it."""
    sheet = Image.new("RGBA", size, (0, 0, 0, 0))
    rects = {}
    for name, image in frames.items():
        left, top = places[name]
        sheet.paste(image, (left, top))
        box = {"w": image.width, "h": image.height}
        rects[name] = {
            "frame": {"x": left, "y": top, **box}, "rotated": False, "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, **box}, "sourceSize": box,
        }
    return sheet, rects


def arrange(frames: dict[str, Image.Image], name: str) -> tuple[dict, tuple[int, int]]:
    """Where each frame goes. What the game already has stays put (a tile's place is its id); new frames
    go after the last one."""
    current = ASSETS / f"{name}.json"
    old, size = {}, (0, 0)
    if current.exists():
        old = {f: e["frame"] for f, e in json.loads(current.read_text(encoding="utf-8"))["frames"].items()}
        size = load_image(ASSETS / f"{name}.png").size

    picture = load_image(ASSETS / f"{name}.png") if old else None

    def unchanged(frame: str) -> bool:
        r = old.get(frame)
        return bool(r) and pixels(picture.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]))) == pixels(frames[frame])

    places: dict[str, tuple[int, int]] = {}
    # Frames still showing what is in their cell claim it first.
    for frame, image in sorted(frames.items(), key=lambda item: not unchanged(item[0])):
        rect = old.get(frame)
        if not rect or (rect["w"], rect["h"]) != image.size:
            continue
        here = (rect["x"], rect["y"])
        # Two names may share a cell only while they show the same picture.
        if any(places[other] == here and pixels(frames[other]) != pixels(image) for other in places):
            continue
        places[frame] = here

    cols, pad = LAYOUT[name]
    new = [f for f in frames if f not in places]
    if new:
        sizes = {image.size for image in frames.values()}
        if len(sizes) == 1 and pad == 0:
            # A grid: the cells after the last used one.
            (w, h), = sizes
            per_row = cols or len(frames)
            last = max((y // h * per_row + x // w for x, y in places.values()), default=-1)
            for i, frame in enumerate(new, last + 1):
                places[frame] = (i % per_row * w, i // per_row * h)
        else:
            # Mixed sizes: rows of their own underneath.
            _, rects = pack({f: frames[f] for f in new}, cols, pad)
            top = size[1] + pad if size[1] else 0
            for frame in new:
                places[frame] = (rects[frame]["frame"]["x"], top + rects[frame]["frame"]["y"])

    width = max(size[0], *(places[f][0] + image.width for f, image in frames.items()))
    height = max(size[1], *(places[f][1] + image.height for f, image in frames.items()))
    return places, (width, height)


def compose(name: str, built: Path) -> tuple[Image.Image, dict]:
    """The pxl sheet with the imported frames laid over it."""
    drawn, data = load_frames(built)
    kept, _ = load_frames(IMPORTED / f"{name}.png")
    frames = {**drawn, **kept}
    if (ASSETS / f"{name}.json").exists():
        missing = [f for f in load_frames(ASSETS / f"{name}.png")[0] if f not in frames]
        if missing:
            raise SystemExit(f"{name}: the game has frames that no source gives: {', '.join(missing)}")

    places, size = arrange(frames, name)
    sheet, rects = paint(frames, places, size)
    data["frames"] = rects
    data["meta"]["size"] = {"w": sheet.width, "h": sheet.height}
    return sheet, data


def run_pxl(name: str) -> None:
    if not PXL.exists():
        raise SystemExit(f"pxl not found at {PXL} (set PXL to its bin/pxl.js)")
    done = subprocess.run(
        ["node", str(PXL), "build", str(ART / f"{name}.px.js"), "--out", str(OUT)],
        capture_output=True, text=True, encoding="utf-8",
    )
    if done.returncode != 0:
        raise SystemExit(f"{name}: pxl failed\n{done.stderr or done.stdout}")


def results(name: str) -> list[tuple[str, Image.Image, dict | None]]:
    """What building `name` gives: (file in public/assets, picture, frame data)."""
    run_pxl(name)
    if (IMPORTED / f"{name}.png").exists() and name in LAYOUT:
        sheet, data = compose(name, OUT / f"{name}.png")
        return [(f"{name}.png", sheet, data)]

    made = []
    for source, target in TARGETS[name]:
        image = load_image(OUT / source)
        if (IMPORTED / target).exists():
            image = load_image(IMPORTED / target)
        if name in SCALE:
            image = image.resize((image.width * SCALE[name], image.height * SCALE[name]), Image.Resampling.NEAREST)
        beside = (OUT / source).with_suffix(".json")
        # Only the files the game has a JSON for.
        wanted = (ASSETS / target).with_suffix(".json").exists() and beside.exists()
        made.append((target, image, json.loads(beside.read_text(encoding="utf-8")) if wanted else None))
    return made


def same(target: str, image: Image.Image, data: dict | None) -> bool:
    path = ASSETS / target
    if not path.exists() or pixels(load_image(path)) != pixels(image):
        return False
    if data is None:
        return True
    old = json.loads(path.with_suffix(".json").read_text(encoding="utf-8"))
    rects = lambda sheet: {name: entry["frame"] for name, entry in sheet["frames"].items()}
    return rects(old) == rects(data)


def player_atlas(check: bool) -> bool:
    spec = importlib.util.spec_from_file_location("player_atlas", ROOT / "scripts" / "build-player-atlas.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    with tempfile.TemporaryDirectory() as temp:
        png, data = Path(temp) / "player.png", Path(temp) / "player.json"
        module.pack_atlas(module.build_all_frames(), png, data, OUT / "_preview" / "player.png")
        image, atlas = load_image(png), json.loads(data.read_text(encoding="utf-8"))
        up_to_date = same("player.png", image, atlas)
        if not check and not up_to_date:
            (ASSETS / "player.png").write_bytes(png.read_bytes())
            (ASSETS / "player.json").write_bytes(data.read_bytes())
    return up_to_date


def main() -> int:
    every = sorted([*TARGETS, "player"])
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["check", "build"])
    parser.add_argument("names", nargs="*", metavar="name", help=", ".join(every))
    parser.add_argument("--all", action="store_true", help="build every source")
    args = parser.parse_args()

    unknown = [n for n in args.names if n not in every]
    if unknown:
        parser.error(f"unknown source: {', '.join(unknown)}")
    if args.command == "build" and not args.names and not args.all:
        parser.error("say which sources to build, or --all")

    check = args.command == "check"
    changed = []
    for name in args.names or every:
        if name == "player":
            if not player_atlas(check):
                changed.append("player.png")
            continue
        for target, image, data in results(name):
            if same(target, image, data):
                continue
            changed.append(target)
            if not check:
                image.save(ASSETS / target)
                if data is not None:
                    text = json.dumps(data, indent=1) + "\n"
                    (ASSETS / target).with_suffix(".json").write_text(text, encoding="utf-8", newline="\n")

    if check:
        if changed:
            print(f"Differs from what the game uses: {', '.join(changed)}")
            return 1
        print("All art sources give exactly what the game uses.")
        return 0

    print(f"Updated: {', '.join(changed)}" if changed else "Nothing changed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
