"""Rules of ml/plot_report.py on made-up images. Run: python -m pytest backend"""
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ml"))
import plot_report as p

REF, PLOT = np.zeros((60, 60), bool), np.zeros((60, 60), bool)
REF[:, :30], PLOT[20:40, 35:55] = True, True


def desert(seed, light=1.0):
    """Bare land with a little noise. light: a brighter or darker summer, the same everywhere."""
    base = np.array([0.10, 0.14, 0.19, 0.23, 0.32, 0.30])[:, None, None] * np.ones((6, 60, 60))
    return base * light * np.exp(np.random.default_rng(seed).normal(0, 0.01, base.shape))


def row(year, changed, plants=None, dry=False):
    return {"year": year, "changed": changed, "plants": plants, "dry": dry}


def run(images):
    ctx, quality = p.context(images, REF, size=6)
    return p.measure(images, PLOT, REF, ctx), quality


def test_quiet_land_in_a_darker_summer_is_not_called_worked():
    rows, quality = run({2019: desert(1), 2020: desert(2, 0.7), 2021: desert(3, 1.2)})
    assert rows[0]["changed"] is None and all(r["changed"] == 0 for r in rows[1:])
    assert p.state(rows)["state"] == "quiet" and p.state(rows)["last_worked"] is None
    assert quality["false_worked"] == 0


def test_dumping_is_seen_in_the_right_year():
    later = [desert(4), desert(5), desert(6)]
    for x in later:
        x[:, 20:40, 35:55] *= 0.6
    rows, _ = run(dict(zip([2019, 2020, 2021, 2022], [desert(1), *later])))
    assert rows[1]["changed"] == 1 and rows[2]["changed"] == 0
    assert p.state(rows) == {"last_worked": 2020, "last_change": 2020, "quiet_summers": 2, "state": "quiet"}


def test_a_cloudy_summer_is_a_gap_and_the_next_one_is_compared_with_the_last_clear_one():
    cloudy, after = desert(2), desert(3)
    cloudy[:, 20:40, 35:50] = np.nan
    after[:, 20:40, 35:55] *= 0.6
    rows, _ = run({2019: desert(1), 2020: cloudy, 2021: after})
    assert rows[1]["changed"] is None and rows[2]["changed"] == 1


def test_plants_are_not_judged_in_a_dry_summer():
    """The mistake this rule prevents: in a drought the desert becomes as bare as the dump, and the dump looks recovered."""
    def summer(seed, plants):
        x = desert(seed)
        x[3] = x[2] * (1 + plants)                 # greener land everywhere ...
        x[:, 20:40, 35:55] = desert(seed)[:, 20:40, 35:55] * (0.5 if seed == 2 else 1)  # ... except on the dump, worked every year
        x[3, 20:40, 35:55] = x[2, 20:40, 35:55] * 1.10
        return x
    rows, _ = run({2019: summer(1, 0.3), 2020: summer(2, 0.3), 2021: summer(3, 0.10)})
    assert rows[1]["dry"] is False and rows[1]["plants"] == 0
    assert rows[2]["dry"] is True and rows[2]["plants"] is None


def test_too_little_untouched_land_stops_the_report():
    with pytest.raises(ValueError, match="untouched"):
        p.context({2019: desert(1), 2020: desert(2)}, np.zeros((60, 60), bool))


def test_grow_keeps_a_safe_distance():
    m = np.zeros((30, 30), bool)
    m[10:12, 20] = True
    g = p.grow(m, 4)
    assert g[6:16, 16:25].all() and g.sum() == 10 * 9


def test_answers_to_a_claim():
    tech, bio = {"year": 2022, "kind": "technical"}, {"year": 2022, "kind": "biological"}
    quiet = [row(2022, 0.9), row(2023, 0.05, 0), row(2024, 0.06, 3)]
    assert p.answer(quiet, None) is None
    assert p.answer(quiet, tech) == "yes"
    assert p.answer(quiet[:2], tech) == "unclear"                       # one quiet summer is not enough
    assert p.answer([*quiet, row(2025, 0.4)], tech) == "no"             # worked again after the claim
    assert p.answer([*quiet, row(2025, 0.15)], tech) == "unclear"       # some change: a person must look
    assert p.answer(quiet, bio) == "unclear"                            # few plants are never a "no"
    assert p.answer([row(2023, 0.0, 40), row(2024, 0.0, 25)], bio) == "yes"
    assert p.answer([row(2023, 0.0, 40), row(2024, 0.0, None, True)], bio) == "unclear"  # a dry summer proves nothing
    assert p.answer([row(2023, None), row(2024, None)], bio) == "unclear"


def test_small_yearly_changes_that_add_up_are_not_called_quiet():
    images = {2022 + i: desert(i + 1) for i in range(4)}
    for i, x in enumerate(images.values()):
        x[:, 20:40, 35:55] *= 0.9 ** i                # 10% darker every year: below the yearly limit
    ctx, _ = p.context(images, REF, size=6)
    rows = p.measure(images, PLOT, REF, ctx)
    slow = p.slow_change(images, PLOT, REF, 2022)
    assert max(r["changed"] or 0 for r in rows) < p.SOME and slow == 1
    claim = {"year": 2022, "kind": "technical"}
    assert p.answer(rows, claim) == "yes" and p.answer(rows, claim, slow) == "unclear"
    assert p.slow_change(images, PLOT, REF, 2025) is None and p.slow_change(images, PLOT, REF, 2010) is None


def test_bad_plot_files_stop_with_a_clear_message():
    ring = [[[105.4, 43.6], [105.5, 43.6], [105.5, 43.7], [105.4, 43.6]]]
    f = lambda i, g=None, **k: {"properties": {"id": i, **k}, "geometry": g or {"type": "Polygon", "coordinates": ring}}
    p.check_plots({"features": [f("a"), f("b", claim={"year": 2022, "kind": "technical"})]})
    for bad in ([], [f("a"), f("a")], [f("a", {"type": "Point", "coordinates": [1, 2]})], [f("a", claim={"year": "2022", "kind": "technical"})],
                [f("a", {"type": "Polygon", "coordinates": [[[500000, 4800000]] * 4]})]):
        with pytest.raises(ValueError):
            p.check_plots({"features": bad})


def test_the_map_frame_holds_every_plot():
    """A big plot must not pull the frame away from a small one at the edge."""
    m = np.zeros((900, 900), bool)
    m[300:320, 200:230] = m[600:750, 400:500] = True
    r0, r1, c0, c1 = p.window(m, m.shape, pad=0.12)
    assert r0 < 300 and r1 > 750 and c0 < 200 and c1 > 500
    assert abs((c1 - c0) / (r1 - r0) - 4 / 3) < 0.02


def test_the_published_report_has_every_field_and_picture():
    import json
    folder = p.ROOT / "web/public/data/reports"
    for f in folder.glob("*.json"):
        r = json.loads(f.read_text())
        assert r["plots"] and (folder / f"{r['id']}-map.webp").exists()
        for q in r["plots"]:
            assert all(0 <= v <= 1 for xy in q["on_map"] + q["outline"] for v in xy), f"{q['id']} is outside its picture"
            assert all((folder / f"{r['id']}-{q['id']}-{y}.webp").exists() for y in r["shown"])
            assert p.answer(q["years"], q["claim"], q["since_claim"]) == q["answer"]
            if r["sample"] and q["claim"]:
                assert q["claim"]["test"], "a sample must never show a claim as a company's own"
