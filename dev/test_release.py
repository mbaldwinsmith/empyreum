import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from release import check_policy, digest, dump, inventory, offline, sections, verify


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        (self.root / "offline").mkdir()
        (self.root / "scripture/test").mkdir(parents=True)
        self.page = self.root / "scripture/test/read.html"
        self.page.write_text("Test notice")
        self.versions = self.root / "offline/versions.json"
        self.versions.write_bytes(
            dump({"version": 1, "packs": {"fixture": digest(self.page.read_bytes())}})
        )
        (self.root / "alpha").mkdir()
        (self.root / "alpha/release.json").write_bytes(
            dump(
                {
                    "fixture": {
                        "batch": {"snapshot": "snapshot:test"},
                        "notice": "Test notice",
                    }
                }
            )
        )
        p = patch("release.SRC", self.root)
        p.start()
        self.addCleanup(p.stop)

    def test_missing_notice(self):
        offline(self.root)
        self.page.write_text("No credit")
        with self.assertRaisesRegex(ValueError, "Missing notice"):
            offline(self.root)

    def test_unlisted_asset_and_substitution(self):
        files = inventory(self.root)
        for name in (
            "assets/extra.js",
            "offline/restricted.pack",
            "scripture/test/read.html",
        ):
            with self.assertRaises(ValueError):
                check_policy({**files, name: "changed"}, sections(files))

    def test_restricted_pack(self):
        m = json.loads(self.versions.read_bytes())
        m["packs"]["restricted"] = "wrong"
        self.versions.write_bytes(dump(m))
        with self.assertRaisesRegex(ValueError, "Unexpected offline"):
            offline(self.root)

    def test_manifest(self):
        manifest = self.root / "release/manifest.json"
        manifest.parent.mkdir()
        raw = dump({"files": inventory(self.root)})
        manifest.write_bytes(raw)
        verify(self.root, digest(raw))
        with self.assertRaises(ValueError):
            verify(self.root, "0" * 64)
        self.page.unlink()
        with self.assertRaises(ValueError):
            verify(self.root, digest(raw))


if __name__ == "__main__":
    unittest.main()
