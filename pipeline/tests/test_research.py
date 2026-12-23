from contextlib import closing

import pytest
from test_ingest import run_import

from empyreum.database import connect
from empyreum.research import investigate


def test_blind_round_and_disputed_revision(tmp_path):
    run_import(tmp_path)
    with closing(connect(tmp_path / "catalogue.sqlite")) as db, db:

        def call(command, data=None, task=1):
            return investigate(db, command, task, data)

        a = call("scripture", {"address": "synthetic/QQA/1/1"})
        item = dict(
            kind="Fathers",
            edition="test",
            locator="1.2",
            attribution="fixture",
            context="Beside the bend.",
            trail="one",
            intermediary="florilegium",
        )
        b = call("register", item)
        c = call("register", dict(item, kind="liturgy", locator="2.3"))
        proposal = dict(
            origin=b,
            target=a,
            verb="quotes",
            researcher="A",
            claim="Direct quotation",
            evidence="bend",
            alternative="common word",
            uncertainty="speaker",
            indexes=[b, c],
        )
        with pytest.raises(ValueError, match="Unknown witness"):
            call("propose", dict(proposal, target="unknown"))
        assert call("propose", proposal) == 1
        assert call("propose", dict(proposal, claim="Competing explanation")) == 2
        assert "Direct quotation" not in str(call("packet"))
        with pytest.raises(ValueError, match="reading first"):
            call("compare")
        r = dict(
            verifier="B",
            origin_quote="Beside",
            target_quote="Before",
            reading="shared noun only",
            speaker="unknown",
            attribution="unconfirmed",
            numbering="local",
            missing=False,
            indirect=True,
        )
        for bad in [dict(r, verifier="A"), dict(r, origin_quote="fabricated")]:
            with pytest.raises(ValueError):
                call("read", bad)
        assert len(call("read", r)["flags"]) == 2
        critique = dict(
            critic="C",
            objection="Weak match",
            wording="Shared noun",
            reason="No quoted phrase",
            result="revise",
        )
        with pytest.raises(ValueError, match="escalate"):
            call("critique", dict(critique, result="submit"))
        call("critique", critique)
        assert (
            call("revise", dict(proposal, claim="Possible echo", verb="refers to")) == 3
        )
        with pytest.raises(ValueError, match="reading first"):
            call("compare", task=3)
        check = call("read", dict(r, missing=True, origin_quote=""), 3)
        assert "Missing passage" in check["flags"]
        assert (
            call("critique", dict(critique, result="escalate"), 3)["status"]
            == "human review required"
        )
        assert call("compare")["proposal"]["claim"] == "Direct quotation"
