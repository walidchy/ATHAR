"""Parts put together dry: what can go where, in which order, and what is said when it cannot."""

from __future__ import annotations

import random
from itertools import combinations, permutations

import pytest
from patterns.board import Board, Noun, mid
from patterns.wood import moves, stool

from app.services.simulations import book, joinery, woodworking

PIECES = {"stool": woodworking.challenge("stool"), **book.models("woodworking")}


def played(name: str, order: str) -> dict:
    work = PIECES[name]["work"]
    return joinery.replay(work, moves(work, order))


def volume(boxes) -> float:
    return sum((b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]) for b in boxes)


def apart(a, b) -> bool:
    return any(a[i + 3] <= b[i] + 1e-6 or b[i + 3] <= a[i] + 1e-6 for i in range(3))


def test_what_is_left_of_a_block_is_the_block_less_what_was_cut():
    block, hole, corner = (0, 0, 0, 10, 10, 10), (3, 3, 0, 7, 7, 10), (8, 8, 8, 12, 12, 12)
    left = joinery.carve([block], [hole, corner])
    assert volume(left) == pytest.approx(1000 - 160 - 8)
    assert all(apart(a, b) for a, b in combinations(left, 2))
    assert all(apart(piece, hole) and apart(piece, corner) for piece in left)
    assert joinery.carve([block], []) == [block], "a block nobody cut stays whole"
    assert joinery.carve([block], [block]) == []


@pytest.mark.parametrize("name", PIECES)
def test_no_two_parts_stand_in_the_same_wood(name):
    wood = joinery.wood_of(PIECES[name]["work"])
    for a, b in combinations(wood.slots, 2):
        for mine, theirs in ((wood.bodies[a], wood.bodies[b]), (wood.bodies[a], wood.tenons[b])):
            assert all(apart(p, q) for p in mine for q in theirs), (a, b)


@pytest.mark.parametrize(
    "name,order,code,by",
    [
        # what goes between two parts goes in before they are held apart
        ("ladder", "A side-l rung-1 side-r rung-2", "no_room", ["side-l", "side-r"]),
        ("balustrade", "A rail-b baluster-1 rail-t baluster-2", "no_room", ["rail-b", "rail-t"]),
        ("door-two", "A stile-l rail-t rail-m stile-r panel-t", "no_room", ["stile-l", "stile-r"]),
        ("door-four", "A stile-l rail-t rail-m muntin-t", "no_room", ["rail-m", "rail-t"]),
        ("drawer", "A side-l back side-r front", "no_room", ["side-l", "side-r"]),
        ("box", "A side-l front back side-r bottom", "no_room", ["side-l", "side-r"]),
        ("bookcase", "A side-l board-b side-r board-t", "no_room", ["side-l", "side-r"]),
        ("chair", "A leg-fl str-l leg-fr str-r rail-f str-m", "no_room", ["str-l", "str-r"]),
        # one push follows one line
        ("balustrade", "A rail-b baluster-1 post-l rail-t", "crossed_tenons", None),
        ("lattice", "A short-f rail-f long-l", "crossed_tenons", None),
        ("stool", "A leg-bl rail-b leg-fr rail-r leg-br", "crossed_tenons", None),
        # the joint is free, and something else stands on the way to it
        ("bookcase", "A side-l board-b board-t side-r back shelf-b", "in_the_way", ["back"]),
        ("trestle-table", "A stretcher wedge-l post-l", "in_the_way", ["wedge-l"]),
        # what rests on other parts waits for all of them
        ("chest", "A post-fl low-f post-fr lid", "seat_too_early", ["post-bl", "post-br"]),
        ("trestle-table", "A post-l bearer-l top", "seat_too_early", ["bearer-r"]),
    ],
)
def test_a_part_is_refused_for_the_reason_hands_would_find(name, order, code, by):
    report = played(name, order)
    [fault] = report["faults"]
    assert (fault["code"], fault.get("by")) == (code, by), fault
    assert fault["move"] == len(moves(PIECES[name]["work"], order)) - 1, "the parts before it go in"


def test_two_halves_do_not_close_on_a_part_that_needs_them_open():
    """A rail alone on the first bench cannot enter between two legs that the second bench already holds."""
    report = played("stool", "A rail-f B str-f leg-fl leg-fr close")
    assert [(f["code"], f["by"]) for f in report["faults"]] == [("no_room", ["rail-f"])]
    assert played("stool", "A rail-f B leg-fl leg-fr close")["faults"] == [], "two loose legs still move"


def test_one_push_closes_the_same_joints_whatever_the_order_of_the_groups():
    """A loose rail between two halves goes home with them. Which half is looked at first must not matter."""
    wood = joinery.wood_of(PIECES["stool"]["work"])
    standing = [{"rail-l"}, {"leg-fr", "rail-f", "str-f", "rail-r"}]
    moving = [{"leg-bl", "rail-b", "str-b", "leg-br"}]
    for order in permutations(standing):
        [group], way = wood.push(moving, list(order))
        assert group == set().union(*standing, *moving) and way == [0, 0, -1]


@pytest.mark.parametrize("name", PIECES)
def test_a_piece_whose_parts_all_went_in_is_closed(name):
    """However a learner goes about it: nothing breaks, and a joint is only open where a part is missing or loose."""
    work, chance = PIECES[name]["work"], random.Random(name)
    places = [slot["id"] for slot in work["slots"]]
    for _ in range(40):
        words = ["A"]
        for place in chance.sample(places, len(places)):
            words += [
                *(["B"] if chance.random() < 0.15 else ["A"]),
                place,
                *(["close"] if chance.random() < 0.1 else []),
            ]
        report = joinery.replay(work, moves(work, " ".join([*words, "close"])))
        assert report["closedJoints"] <= report["totalJoints"] == len(work["joints"])
        if len(report["placed"]) == len(places):
            assert report["closedJoints"] == report["totalJoints"]
        assert not set(report["placed"]) & set(report["aside"])


def test_the_bench_is_told_which_side_a_part_came_from():
    assert played("stool", "A leg-fl rail-f")["way"] == [1, 0, 0]
    assert played("drawer", "A side-l front back side-r bottom")["way"] == [0, 0, -1], "it slides in from behind"
    assert played("chest", "A post-fl")["way"] is None, "the first part is simply put down"
    assert played("stool", "A leg-fl leg-fr rail-f")["way"] is None, "two loose legs come to the rail, one a side"


def test_a_leg_turned_the_wrong_way_does_not_receive_its_rails():
    work = PIECES["stool"]["work"]
    for turn in range(4):
        move = {"op": "place", "part": "leg", "slot": "leg-fr", "bench": "A", "turn": turn}
        faults = joinery.replay(work, [move])["faults"]
        assert [f["code"] for f in faults] == ([] if turn == 1 else ["mortise_outside"])


@pytest.mark.parametrize(
    "ops",
    [
        "close",
        ["close"],
        [{"op": "place", "slot": "nowhere"}],
        [{"op": "place", "slot": "leg-fl", "part": "leg", "bench": "C"}],
        [{"op": "place", "slot": "leg-fl", "part": "leg", "bench": "A", "turn": True}],
        [{"op": "close"}] * (joinery.MAX_OPS + 1),
    ],
)
def test_moves_that_mean_nothing_are_turned_away(ops):
    with pytest.raises(ValueError):
        joinery.replay(PIECES["stool"]["work"], ops)


def test_the_memory_of_pieces_does_not_grow_for_ever():
    work = PIECES["ladder"]["work"]
    for _ in range(joinery._MOST_KNOWN + 5):
        joinery.replay(dict(work), [])
    assert len(joinery._KNOWN) <= joinery._MOST_KNOWN


def test_the_drawing_board_refuses_wood_that_overlaps():
    board, noun = Board(lift=0), Noun("Bar", "Barre", "قضيب", "القضيب")
    board.kind("bar", noun, "leg")
    board.put("one", "bar", noun.at("left"), (0, 100), mid(10, 20), mid(0, 20))
    board.put("two", "bar", noun.at("right"), (90, 190), mid(10, 20), mid(0, 20))
    with pytest.raises(AssertionError, match="share the same wood"):
        board.work()


def test_the_stool_of_the_exercises_is_drawn_like_the_rest():
    assert woodworking.challenge("stool")["work"] == stool()
