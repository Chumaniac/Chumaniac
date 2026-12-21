"""Randomised checks of the invariants the core text and evidence helpers rely on.

Each test draws a few hundred seeded cases, so a failure reproduces exactly.
"""
import json
import math
import random

import pytest

from inkwise.core import DIMENSIONS, fuse_ranks, require_review, split_text, validate_quote
from inkwise.evaluation import cohort, propose_weights
from inkwise.revisions import MAX_PIECES, compare_text
from inkwise.rubrics import canonical, digest

ALPHABET = "甲乙丙丁戊abc 😀\n。！？.!?”’\"'"


def text_of(rng, low=1, high=400):
    value = "".join(rng.choice(ALPHABET) for _ in range(rng.randint(low, high)))
    return value if value.strip() else "甲" + value


def test_split_text_covers_every_code_point_once_within_bounds():
    rng = random.Random(20261208)
    for _ in range(400):
        text = text_of(rng)
        limit = rng.randint(1, 120)
        overlap = rng.randint(0, limit - 1)
        chunks = split_text(text, limit, overlap)
        assert chunks[0].start == 0 and chunks[-1].end == len(text)
        for previous, current in zip(chunks, chunks[1:]):
            assert previous.end == current.start
        for chunk in chunks:
            assert 0 < chunk.end - chunk.start <= limit
            assert 0 <= chunk.context_start <= chunk.start and chunk.end <= chunk.context_end <= len(text)
            assert chunk.start - chunk.context_start <= overlap and chunk.context_end - chunk.end <= overlap
        assert "".join(text[chunk.start:chunk.end] for chunk in chunks) == text


def test_split_text_rejects_blank_oversized_and_unsafe_windows():
    for text in ("", " \n\t", "字" * 15001):
        with pytest.raises(ValueError):
            split_text(text)
    for limit, overlap in ((0, 0), (5, 5), (5, -1)):
        with pytest.raises(ValueError):
            split_text("hello", limit, overlap)


def test_compare_text_reconstructs_both_sides_and_stays_bounded():
    rng = random.Random(7)
    for _ in range(300):
        before = text_of(rng, 1, 900)
        after = before if rng.random() < .1 else text_of(rng, 1, 900) if rng.random() < .3 else mutate(rng, before)
        value = compare_text(before, after)
        parts = value["parts"]
        assert value["granularity"] in ("sentence", "passage")
        assert len(parts) <= MAX_PIECES
        assert "".join(part["before"] for part in parts) == before
        assert "".join(part["after"] for part in parts) == after
        for part in parts:
            assert part["kind"] in ("equal", "replace", "insert", "delete")
            if part["kind"] == "equal":
                assert part["before"] == part["after"] != ""
            elif part["kind"] == "insert":
                assert part["before"] == "" and part["after"] != ""
            elif part["kind"] == "delete":
                assert part["before"] != "" and part["after"] == ""
            else:
                assert part["before"] != "" and part["after"] != "" and part["before"] != part["after"]


def mutate(rng, text):
    position = rng.randrange(len(text) + 1)
    return text[:position] + text_of(rng, 1, 30) + text[position + rng.randint(0, 20):] or "甲"


def test_fuse_ranks_ignores_route_order_and_repeats():
    rng = random.Random(11)
    for _ in range(300):
        routes = [[rng.choice("abcdefgh") for _ in range(rng.randint(0, 12))] for _ in range(rng.randint(0, 4))]
        fused = fuse_ranks(routes)
        shuffled = routes[:]
        rng.shuffle(shuffled)
        assert fuse_ranks(shuffled) == fused
        assert fuse_ranks([list(dict.fromkeys(route)) for route in routes]) == fused
        assert {identifier for identifier, _ in fused} == {identifier for route in routes for identifier in route}
        assert fused == sorted(fused, key=lambda item: (-item[1], item[0]))
        assert all(0 < score <= len(routes) / 61 + 1e-12 for _, score in fused)
    with pytest.raises(ValueError):
        fuse_ranks([["a"]], 0)


def test_validate_quote_accepts_exactly_the_non_empty_slice():
    rng = random.Random(13)
    for _ in range(500):
        text = text_of(rng, 1, 60)
        start, end = rng.randint(-3, len(text) + 3), rng.randint(-3, len(text) + 3)
        quote = text[max(0, start):max(0, end)] if rng.random() < .7 else text_of(rng, 1, 8)
        expected = 0 <= start < end <= len(text) and text[start:end] == quote
        assert validate_quote(text, start, end, quote) is expected


def test_require_review_safety_gates_outrank_agreement():
    rng = random.Random(17)
    for _ in range(300):
        initial = {dimension: rng.choice([0, 1, 1.5, 2, 3, 4]) for dimension in DIMENSIONS}
        revised = {dimension: rng.choice([0, 1, 1.5, 2, 3, 4]) for dimension in DIMENSIONS}
        flags = {name: rng.random() < .7 for name in ("rules_available", "ocr_confirmed", "evidence_valid")}
        moved = any(abs(initial[dimension] - revised[dimension]) >= 1 for dimension in DIMENSIONS)
        assert require_review(initial, revised, **flags) is (moved or not all(flags.values()))
        assert require_review(initial, revised, **flags) is require_review(revised, initial, **flags)
    good = dict.fromkeys(DIMENSIONS, 2)
    for bad in ({**good, "content": 4.5}, {**good, "content": math.nan}, {**good, "content": True},
                {key: value for key, value in good.items() if key != "grammar"}, {**good, "extra": 1}):
        with pytest.raises(ValueError):
            require_review(bad, good, rules_available=True, ocr_confirmed=True, evidence_valid=True)


def test_canonical_form_is_independent_of_key_order_and_round_trips():
    rng = random.Random(19)
    for _ in range(200):
        items = [(text_of(rng, 1, 6), rng.choice([1, 2.5, "值", None, True, [1, "二"], {"内": 1}])) for _ in range(rng.randint(0, 8))]
        value = dict(items)
        shuffled = list(value.items())
        rng.shuffle(shuffled)
        assert canonical(dict(shuffled)) == canonical(value)
        assert json.loads(canonical(value)) == value
        assert digest(canonical(dict(shuffled))) == digest(canonical(value))


def test_cohort_is_stable_and_depends_on_every_input():
    assert {cohort("t", "c", "e", "s") for _ in range(5)} <= {"A", "B"}
    assert len({cohort("t", "c", "e", "s") for _ in range(5)}) == 1
    groups = [cohort("tenant", f"class-{index}", "experiment", "salt") for index in range(400)]
    assert 120 < groups.count("A") < 280
    assert any(cohort("tenant", f"class-{index}", "experiment", "other-salt") != groups[index] for index in range(400))


def test_proposed_weights_stay_on_the_simplex_inside_the_change_bound():
    rng = random.Random(23)
    for _ in range(12):
        size = rng.randint(2, 6)
        raw = [rng.random() + .05 for _ in range(size)]
        baseline = [value / sum(raw) for value in raw]
        features = [[rng.random() for _ in range(size)] for _ in range(rng.randint(2, 30))]
        labels = [rng.random() for _ in features]
        bound = rng.choice([.005, .01, .02])
        weights = propose_weights(features, labels, baseline, max_change=bound, iterations=40)
        assert abs(sum(weights) - 1) < 1e-9
        for proposed, original in zip(weights, baseline):
            assert -1e-12 <= proposed <= 1 + 1e-12
            assert abs(proposed - original) <= bound + 1e-12
    with pytest.raises(ValueError):
        propose_weights([[.1, .2], [.3, .4]], [.1, .2], [.5, .5], max_change=.05)
