"""Puts the pictures into one HTML file that works without a server. Usage: python ml/build_check_page.py <check_points folder>"""
import csv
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
    # The last look: every point where the two passes of the first person differ. The models play no part in this choice.
    first, second = folder / "labels_first_raw.csv", folder / "labels_first.csv"
    if first.exists() and second.exists():
        read = lambda p: {int(r["n"]): r["answer"] for r in csv.DictReader(p.open())}
        a, b = read(first), read(second)
        part = [d for d in data if a[d["n"]] != b[d["n"]]]
        (folder / "check_last_look.html").write_text(page.replace("/*DATA*/[]", json.dumps(part, separators=(",", ":"))))
        print(folder / "check_last_look.html", len(part), "points")


if __name__ == "__main__":
    main(sys.argv[1])
