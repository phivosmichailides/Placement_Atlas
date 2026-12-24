"""Pipeline checks that need no network and no downloaded files:  python3 -m unittest discover -s tests/pathways"""
import copy, json, subprocess, sys, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/pathways"))
import sample, specialties, specialties_js, validate  # noqa: E402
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

    def test_browser_and_pipeline_use_the_same_specialty_list(self):
        texts = ["ITU", "Cardiology", "Trauma & Orthopaedics", "GP", "Endocrinology/Diabetes Mellitus", "Obs & Gynae", "Acute Medicine", "Haematology", "Wizardry", "", "ENT", "T & O", "GP - F2", "constructor", "Neurology", "Care of the Elderly", "Gen Surg (Vascular)", "Psychiatry of old age"]
        script = "import {classify} from './pathways/app/core/specialty.js';console.log(JSON.stringify(JSON.parse(process.argv[1]).map(t=>classify(t).key)))"
        js = json.loads(subprocess.run(["node", "--input-type=module", "-e", script, json.dumps(texts)], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
        self.assertEqual(js, [specialties.classify(t)[0] for t in texts])


if __name__ == "__main__":
    unittest.main()
