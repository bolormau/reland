"""Puts the pictures into one HTML file that works without a server. Usage: python ml/build_check_page.py <check_points folder>"""
import json
import sys
from pathlib import Path


def main(folder):
    folder = Path(folder)
    data = json.loads((folder / "images.json").read_text())
    assert len(data) == 300 and all(set(d) == {"n", "lon", "lat", "date", "res", "pics"} for d in data), "the page must not hold answers or area names"
    page = (Path(__file__).parent / "check_points.html").read_text()
    assert page.count("/*DATA*/[]") == 1
    for name, part in (("check_points.html", data), ("check_30_second_person.html", [d for d in data if d["n"] <= 30])):
        (folder / name).write_text(page.replace("/*DATA*/[]", json.dumps(part, separators=(",", ":"))))
        print(folder / name, len(part), "points", round((folder / name).stat().st_size / 1e6, 2), "MB")


if __name__ == "__main__":
    main(sys.argv[1])
