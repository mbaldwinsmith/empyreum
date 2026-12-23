from contextlib import closing

import pytest
from test_bundle import reading
from test_ingest import run_import

from empyreum.database import connect
from empyreum.review import execute, parser
from empyreum.study import study

PROPOSE = [
    "propose",
    "--author",
    "fixture",
    "--basis",
    "private test basis",
    "--wording",
    "test claim",
    "--verb",
    "refers to",
    "--origin",
    "synthetic/QQA/1/1",
    "--target",
    "synthetic/QQB/2/4",
]
REASON = ["--editor", "synthetic test", "--reason", "test decision"]


def command(path, *args):
    with closing(connect(path / "catalogue.sqlite")) as db:
        return execute(db, parser().parse_args(args))


def test_review_lifecycle_and_no_export(tmp_path):
    sources = reading(tmp_path)

    def run(*args):
        return command(tmp_path, *args)

    initial = run(*PROPOSE)
    assert initial["state"] == "pending" and initial["before"] is None
    assert initial["after"]["origin_context"]["lines"][0]["body"] == "Before the bend."
    with pytest.raises(ValueError, match="non-blank"):
        run("approve", "1", *REASON[:-1], "  ")
    with pytest.raises(ValueError, match="No change"):
        run("revise", "1")
    assert run("defer", "1", *REASON)["state"] == "deferred"
    assert run("approve", "1", *REASON)["state"] == "approved"
    second = run("revise", "1", "--basis", "more evidence")
    assert second["state"] == "pending" and second["before"] == initial["after"]
    assert second["after"]["basis"] == "more evidence"
    with pytest.raises(ValueError, match="latest"):
        run("revise", "1", "--wording", "changed")
    assert run("withdraw", "1", *REASON)["state"] == "withdrawn"
    assert run("decline", "2", *REASON)["state"] == "declined"
    third = run("revise", "2", "--wording", "reworded")
    assert third["state"] == "pending"
    assert len(third["history"][0]["decisions"]) == 2
    assert third["history"][0]["withdrawal"]["reason"] == "test decision"
    assert run("list")[0]["id"] == 3
    assert run("show", "3") == third
    raw = study(tmp_path, *sources).model_dump_json()
    for secret in [
        "private test basis",
        "test claim",
        "test decision",
        "more evidence",
        "reworded",
    ]:
        assert secret not in raw


def test_source_update_requires_new_revision(tmp_path):
    run_import(tmp_path)

    def run(*args):
        return command(tmp_path, *args)

    run(*PROPOSE)
    run_import(tmp_path, change="revision")
    assert not run("list")[0]["current_sources"]
    assert ["QQB", "2", "6"] in [
        r["item"] for r in run("changes") if r["kind"] == "previous"
    ]
    with pytest.raises(ValueError, match="current revision"):
        run("approve", "1", *REASON)
    with pytest.raises(ValueError, match="Source changed"):
        run("revise", "1", "--basis", "new")
    with pytest.raises(ValueError, match="No running text"):
        run(
            "revise",
            "1",
            "--origin",
            "synthetic/QQA/1/1",
            "--target",
            "synthetic/QQB/2/6",
        )
    change = run(
        "revise", "1", "--origin", "synthetic/QQA/1/1", "--target", "synthetic/QQB/2/4"
    )
    assert change["current_sources"] and change["state"] == "pending"
    assert change["before"]["target_context"]["lines"][0]["body"] == "First."
    assert change["after"]["target_context"]["lines"][0]["body"] == "Revised."
