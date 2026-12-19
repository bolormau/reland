import numpy as np
import pandas as pd
import pytest

import pick_check_points as pick
import score_check_points as score


def predictions():
    rng, rows = np.random.default_rng(0), []
    for a in range(1, 24):
        for part, n in (("in", 150), ("out", 200), ("ref", 100)):
            cur = rng.random(n)
            rows.append(pd.DataFrame({"aid": f"omn-{a:02d}", "part": part, "year": 2025, "current": cur, "average": np.where(rng.random(n) < .1, 1 - cur, cur)}))
    return pd.concat(rows, ignore_index=True).assign(pid=lambda d: d.index)


def key():
    r = pick.pick(predictions())
    return r.assign(second=r.n <= 30)


def people(k, says):
    f = pd.DataFrame({"n": k.n, "answer": says})
    return f, f[f.n <= 30]


def test_300_points_stand_for_all_and_the_choice_repeats():
    k = key()
    assert len(k) == 300 and k.pid.is_unique and round(k.weight.sum()) == 10350
    assert k.pid.tolist() == key().pid.tolist()
    assert (k[k.n <= 30].aid.nunique()) > 5


def test_split_never_takes_more_than_there_is():
    assert pick.split(35, {"in": 52, "out": 37, "ref": 1}) and pick.split(35, {"in": 52, "out": 37, "ref": 1})["ref"] == 1
    assert sum(pick.split(50, {"in": 3, "out": 2}).values()) == 5 and pick.split(5, {}) == {}


def test_a_better_model_passes_and_a_worse_one_fails():
    k = key()
    r, _, info, rules, _s = score.judge(k, *people(k, np.where(k.average >= .5, "mine", "not")))
    assert all(rules.values()) and r.loc["right", "average"] == 1 and info["range"][0] > 0
    _, _, info, rules, _s = score.judge(k, *people(k, np.where(k.current >= .5, "mine", "not")))
    assert not rules["3 right more often, range above zero"] and info["range"][1] < 0


def test_coin_flips_do_not_pass():
    k, rng = key(), np.random.default_rng(3)
    assert sum(all(score.judge(k, *people(k, rng.choice(["mine", "not"], 300)))[3].values()) for _ in range(20)) <= 3


def test_unsure_and_disagreement_stop_it():
    k = key()
    says = np.where(k.average >= .5, "mine", "not").astype(object)
    half = says.copy()
    half[:100] = "unsure"
    assert not score.judge(k, *people(k, half))[3]["1 enough sure answers"]
    f, s = people(k, says)
    s = s.assign(answer=np.where(s.answer == "mine", "not", "mine"))
    assert not score.judge(k, f, s)[3]["2 the two people agree"]


def test_unfinished_work_gives_no_result():
    k = key()
    f, s = people(k, np.where(k.average >= .5, "mine", "not"))
    with pytest.raises(SystemExit, match="no answer yet"):
        score.judge(k, f.iloc[:299], s)
    with pytest.raises(SystemExit, match="first 30"):
        score.judge(k, f, s.iloc[:20])


def test_last_look_changes_only_the_differing_points():
    raw = pd.DataFrame({"n": [1, 2, 3], "answer": ["mine", "not", "not"]})
    second = pd.DataFrame({"n": [1, 2, 3], "answer": ["mine", "mine", "not"]})
    got = score.settle((raw, second), pd.DataFrame({"n": [2], "answer": ["unsure"]}))
    assert got.answer.tolist() == ["mine", "unsure", "not"]
    with pytest.raises(SystemExit, match="exactly the 1 points"):
        score.settle((raw, second), pd.DataFrame({"n": [3], "answer": ["mine"]}))
