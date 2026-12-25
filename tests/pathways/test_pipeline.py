"""Pipeline checks that need no network and no downloaded files:  python3 -m unittest discover -s tests/pathways"""
import copy, json, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/pathways"))
import geo, sample, specialties, specialties_js, stamp, validate  # noqa: E402
from diff_release import diff  # noqa: E402


class Pipeline(unittest.TestCase):
    def problems(self, data, name="x.json"):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / name; path.parent.mkdir(exist_ok=True); path.write_text(json.dumps(data), "utf-8")
            return validate.check(path)

    def test_published_releases_pass(self):
        files = [p for p in (ROOT / "pathways/data").glob("*.json") if p.name not in ("index.json", "review.json")]
        self.assertGreaterEqual(len(files), 4)
        for path in files: self.assertEqual(validate.check(path), [], path.name)

    def test_sample_builds_are_repeatable_and_match_the_committed_files(self):
        for name, build in (("medicine-sample.json", sample.medicine), ("dentistry-sample.json", sample.dentistry)):
            self.assertEqual(json.loads(json.dumps(build())), json.loads((ROOT / "pathways/data" / name).read_text("utf-8")))

    def test_a_town_is_never_a_guess(self):
        at = lambda type_, region, lat, lng, district="": {"type": type_, "region": region, "lat": lat, "lng": lng, "district": district}
        fife, kent, surrey = at("Suburban Area", "Scotland", 56.2, -3.2), at("Town", "South East", 51.1, 0.9, "Ashford"), at("Town", "South East", 51.4, -0.5, "Spelthorne")
        self.assertIsNone(geo.pick("Newcastle", [fife], ["North East"]), "a place in another region is not used")
        self.assertIsNone(geo.pick("Ashford", [kent, surrey], ["South East"]), "two towns cannot be told apart")
        self.assertEqual(geo.pick("Blackburn", [at("Village", "North West", 54, -3), kent | {"region": "North West"}], ["North West"])["type"], "Town")
        bow, borough = at("Suburban Area", "London", 51.52, -0.02, "Tower Hamlets"), at("Other Settlement", "London", 51.4, 0.01, "Bromley")
        self.assertEqual(geo.pick("Bromley", [bow, borough], ["London"]), borough); self.assertIsNone(geo.pick("Hayes", [bow, borough], ["London"]))
        self.assertEqual(geo.pick("Llandough", [bow, borough], ["London"], near={"lat": 51.53, "lng": -0.03}), bow)

    def test_every_link_carries_the_current_version(self):
        self.assertEqual(stamp.check(), [], "run: python3 scripts/pathways/stamp.py")

    def test_any_change_needs_a_new_version(self):
        names = [p.relative_to(ROOT / "pathways").as_posix() for p in (ROOT / "pathways").rglob("*") if p.is_file() and not {"held", "staging"} & set(p.parts) and p.name not in ("review.json", "package.json")]
        self.assertGreater(len(names), 25)
        for name in names:
            with tempfile.TemporaryDirectory() as temp:
                folder = Path(temp) / "pathways"; shutil.copytree(ROOT / "pathways", folder); old = stamp.current(folder)
                self.assertEqual(stamp.stamp(folder), old, "no change, no new version")
                path = folder / name; path.write_text(path.read_text("utf-8") + "\n", "utf-8")
                self.assertIn("a file changed but the version did not", stamp.check(folder), name)
                new = stamp.stamp(folder); self.assertNotEqual(new, old); self.assertEqual(stamp.check(folder), [])
                for file in stamp.files(folder): self.assertNotIn(old, file.read_text("utf-8"), file.name)

    def test_every_kind_of_link_is_versioned(self):
        for line in ("import a from './x.js';", 'import "../x.js";', "import {\n a\n} from './x.js';", "export * from './x.js';", "await import('./x.js')"):
            new = stamp.write(Path("a.js"), line, "V"); self.assertIn("x.js?v=V", new); self.assertEqual(stamp.write(Path("a.js"), new, ""), line)

    def test_an_undone_release_needs_a_new_version(self):
        with tempfile.TemporaryDirectory() as temp:
            def git(*args): subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", *args], cwd=temp, check=True, capture_output=True)
            def release(version): (folder / "sw.js").write_text(f"const VERSION = '{version}';\n"); git("add", "."); git("commit", "-m", version); git("update-ref", "refs/remotes/origin/main", "HEAD")
            folder = Path(temp) / "pathways"; folder.mkdir(); git("init"); self.assertFalse(stamp.used_before("one", temp))
            release("one"); self.assertFalse(stamp.used_before("one", temp)); release("two")
            self.assertEqual([stamp.used_before(v, temp) for v in ("one", "two", "three")], [True, False, False])
            release("one"); self.assertTrue(stamp.used_before("one", temp), "still true once the undo is live")

    def test_a_version_replaced_by_a_merge_is_remembered(self):
        with tempfile.TemporaryDirectory() as temp:
            def git(*args): subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", *args], cwd=temp, check=True, capture_output=True)
            def commit(version): (folder / "sw.js").write_text(f"const VERSION = '{version}';\n"); git("add", "."); git("commit", "-m", version)
            folder = Path(temp) / "pathways"; folder.mkdir(); git("init", "-b", "main"); commit("zero"); git("checkout", "-b", "work"); commit("draft"); git("checkout", "main"); commit("one")
            git("checkout", "work"); git("merge", "-s", "ours", "main"); commit("two"); git("checkout", "main"); git("merge", "--no-ff", "work"); git("update-ref", "refs/remotes/origin/main", "HEAD")
            self.assertEqual([stamp.used_before(v, temp) for v in ("one", "two", "draft")], [True, False, False])
            git("revert", "-m", "1", "--no-edit", "HEAD"); git("update-ref", "refs/remotes/origin/main", "HEAD"); self.assertTrue(stamp.used_before("one", temp))

    def test_robots_rules_are_followed(self):
        import fetch
        self.assertTrue(fetch.allowed("", "https://a.example/x"))
        self.assertTrue(fetch.allowed("User-agent: GPTBot\nDisallow: /", "https://a.example/x"))
        self.assertFalse(fetch.allowed("User-agent: ClaudeBot\nDisallow: /", "https://a.example/x"))
        self.assertFalse(fetch.allowed("User-agent: *\nDisallow: /private", "https://a.example/private/x"))

    def test_validator_catches_bad_records(self):
        good = sample.medicine(); self.assertEqual(self.problems(good), [])
        def broken(change):
            data = copy.deepcopy(good); change(data); return self.problems(data)
        self.assertTrue(broken(lambda d: d["programmes"].append(copy.deepcopy(d["programmes"][0]))))
        self.assertTrue(broken(lambda d: d["programmes"][0].update(groupId="nope")))
        self.assertTrue(broken(lambda d: d["programmes"][0]["posts"][0].update(specialty="wizardry")))
        self.assertTrue(broken(lambda d: d["programmes"][0].update(name="Real sounding", code="REAL/1")))
        self.assertTrue(broken(lambda d: d["groups"][0].update(programmeCount=999)))

    def test_held_sources_cannot_be_published(self):
        held = next(k for k, v in validate.SOURCES.items() if v["reuse"] == "hold")
        data = json.loads((ROOT / "pathways/data/medicine.json").read_text("utf-8"))
        data["sources"][held] = {"title": "x", "publisher": "x", "url": "x", "retrieved": "2026-12-24", "sha256": "x"}
        self.assertTrue(any("may not be published" in p for p in self.problems(data)))

    def test_change_detection(self):
        old = sample.medicine(); new = copy.deepcopy(old)
        gone = new["programmes"].pop(); new["programmes"][0]["posts"][0]["title"] = "Changed"
        out = diff(old, new)["programmes"]
        self.assertEqual((len(out["added"]), len(out["removed"]), len(out["changed"])), (0, 1, 1)); self.assertIn(gone["id"], json.dumps(out["removed"]))

    def test_every_table_the_sources_and_the_head_of_a_release_are_compared(self):
        old = {"release": {"id": "r", "dataStatus": "provisional"}, "sources": {"s": {"sha256": "a"}}, "hours": [{"itemId": "i", "weekly": 37.5}], "rotations": [{"itemId": "i", "order": 1, "setting": "A"}], "itemSites": [{"itemId": "i", "siteId": "p"}], "schemePractices": [{"schemeId": "s", "practiceId": "p"}]}
        new = {"release": {"id": "r", "dataStatus": "confirmed"}, "sources": {"s": {"sha256": "b"}}, "hours": [{"itemId": "i", "weekly": 45}], "rotations": [{"itemId": "i", "order": 1, "setting": "B"}], "itemSites": [], "schemePractices": [{"schemeId": "s", "practiceId": "q"}]}
        out = diff(old, new); self.assertEqual(set(out), set(old)); self.assertEqual(out["hours"]["changed"], {"i": ["weekly"]}); self.assertEqual(out["release"]["changed"], {"r": ["dataStatus"]}); self.assertEqual((out["schemePractices"]["added"], out["schemePractices"]["removed"]), (["s q"], ["s p"]))
        self.assertEqual(diff(old, copy.deepcopy(old)), {}); self.assertEqual(diff({}, {"items": [{"title": "T"}]})["items"]["added"], ["record 1, which has no id"])

    def build(self, folder, builders, published=()):
        """build.py itself, writing to a folder of its own. Returns its exit code and what it said."""
        import build, contextlib, io
        from unittest import mock
        with mock.patch.multiple(build, RELEASES=builders, DATA=folder, HELD=folder / "held"), mock.patch.object(build.research_csv, "PUBLISHED", published), mock.patch.object(build.stamp, "stamp", lambda: "v"), mock.patch.object(build.quality, "write_sidecars", return_value=[]) as after, contextlib.redirect_stdout(io.StringIO()) as said:
            return build.main(), said.getvalue(), after

    def test_a_published_research_release_is_built_with_the_rest(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp); code, said, after = self.build(folder, [("medicine-sample.json", False, lambda: (sample.medicine(), []))], ("med-rent-2026-11", "den-2026-scheme-facts")); self.assertEqual(code, 0, said)
            self.assertEqual((folder / "medicine-rent-2026-11.json").read_text("utf-8"), (ROOT / "pathways/staging/medicine-rent-2026-11.json").read_text("utf-8"), "the same file as in staging")
            self.assertEqual([r["id"] for r in json.loads((folder / "index.json").read_text("utf-8"))["releases"]], ["med-sample", "den-2026-scheme-facts", "med-rent-2026-11"]); self.assertEqual(list(json.loads((folder / "review.json").read_text("utf-8"))), ["den-2026-scheme-facts"])
            self.assertEqual([i for i, *_ in after.call_args.args[0]], ["den-2026-scheme-facts"], "a release with no changed values has no list of them")

    def test_a_refused_build_never_replaces_a_published_file(self):
        with tempfile.TemporaryDirectory() as temp:
            folder, bad, two = Path(temp), sample.medicine(), sample.medicine(); target = folder / "a.json"; target.write_text('"kept"'); bad["programmes"][0]["groupId"] = "nope"
            event = {"id": "med:sample:a", "title": "Offers", "start": "2027-03-01", "stage": "s", "appliesTo": ["England"], "status": "confirmed", "src": "sample"}; two["timeline"] = [event, {**event, "id": "med:sample:b", "start": "2027-03-02"}]
            for data, part in ((bad, "unknown group"), (two, "two dates for its start"), ("file", "no release")): code, said, _ = self.build(folder, [("a.json", False, lambda: (data, []))]); self.assertEqual((code, target.read_text()), (1, '"kept"')); self.assertIn(part, said)

    def test_browser_and_pipeline_use_the_same_specialty_list(self):
        texts = ["ITU", "Cardiology", "Trauma & Orthopaedics", "GP", "Endocrinology/Diabetes Mellitus", "Obs & Gynae", "Acute Medicine", "Haematology", "Wizardry", "", "ENT", "T & O", "GP - F2", "constructor", "Neurology", "Care of the Elderly", "Gen Surg (Vascular)", "Psychiatry of old age"]
        script = "import {classify} from './pathways/app/core/specialty.js';console.log(JSON.stringify(JSON.parse(process.argv[1]).map(t=>classify(t).key)))"
        js = json.loads(subprocess.run(["node", "--input-type=module", "-e", script, json.dumps(texts)], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
        self.assertEqual(js, [specialties.classify(t)[0] for t in texts])


if __name__ == "__main__":
    unittest.main()
