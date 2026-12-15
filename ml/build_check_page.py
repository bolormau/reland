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
    (folder / "check_points.html").write_text(page.replace("/*DATA*/[]", json.dumps(data, separators=(",", ":"))))
    print(folder / "check_points.html", round((folder / "check_points.html").stat().st_size / 1e6, 1), "MB")


if __name__ == "__main__":
    main(sys.argv[1])
