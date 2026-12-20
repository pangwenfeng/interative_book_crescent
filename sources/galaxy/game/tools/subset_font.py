import argparse
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("font", type=Path)
    args = parser.parse_args()
    project = Path(__file__).resolve().parents[2]
    sources = [project / "game-script.md", project / "game" / "main.gd", project / "game" / "visual.gd"]
    sources += list((project / "game" / "systems").glob("*.gd"))
    sources += list((project / "content").glob("*.json"))
    text = "".join(path.read_text(encoding="utf-8") for path in sources if path.is_file())
    text += "".join(chr(value) for value in range(32, 127))
    text += "、，。！？：；（）《》“”‘’—…·→←↑↓✓✦"
    font = TTFont(args.font)
    if "fvar" in font:
        instantiateVariableFont(font, {"wght": 400}, inplace=True)
    options = subset.Options()
    options.layout_features = ["*"]
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(text=text)
    subsetter.subset(font)
    destination = project / "assets" / "noto-sc.ttf"
    destination.parent.mkdir(parents=True, exist_ok=True)
    font.save(destination)
    print(f"Created {destination} ({destination.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
