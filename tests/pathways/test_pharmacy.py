"""The pharmacy catalogue in the general release shape. The catalogue is read from the repository and never changed."""
import contextlib, io, json, sys, tempfile, unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/pathways"))
import validate  # noqa: E402
from ingest import pharmacy, quality  # noqa: E402

HEADER = ["Preference", "Employer Name", "Programme Title", "Region", "Employer Type", "Specialties", "Skilled worker visa", "Places Available", "Salary", "Hours Per Week", "Setting 1", "Length 1", "Setting 2", "Length 2", "Start Date"]
ROW = {"Preference": "Made-up Pharmacy AB1 2CD/7", "Employer Name": "Made-up Pharmacy", "Programme Title": "Made-up Pharmacy AB1 2CD", "Region": "Wales", "Employer Type": "Other", "Specialties": "-", "Skilled worker visa": "No", "Places Available": "0",
       "Salary": "£27,000", "Hours Per Week": "37.5", "Setting 1": "Industry ", "Length 1": "39", "Setting 2": "general practice", "Length 2": "13", "Start Date": "19/07/2027 00:00:00"}


def one(**more):
    """A made-up catalogue of one programme, through the same code."""
    row, out = {**ROW, **more}, io.StringIO()
    import csv
    writer = csv.writer(out, quoting=csv.QUOTE_ALL, lineterminator="\n"); writer.writerow(HEADER); writer.writerow([row[h] for h in HEADER])
    return pharmacy.build("test", "hold", out.getvalue(), {"AB12CD": [51.5, -3.2]})


class Catalogue(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data, cls.line = pharmacy.build("test", "hold"); cls.report = pharmacy.checked(cls.data, "test", "hold")

    def test_the_counts_agree_with_the_pharmacy_app(self):
        d = self.data; said = [e["value"] for e in d["eligibility"]]
        self.assertEqual(len(d["items"]), 4064); self.assertEqual(sum(r["kind"] == "region" for r in d["regions"]), 12); self.assertEqual((said.count("yes"), said.count("no"), said.count("unknown")), (877, 3187, 0))
        each = quality.collections.Counter(quality.collections.Counter(r["itemId"] for r in d["rotations"]).values()); self.assertEqual(dict(each), {1: 2435, 2: 1609, 3: 17, 4: 3})
        weeks = quality.collections.Counter()
        for r in d["rotations"]: weeks[r["itemId"]] += r["weeks"]
        self.assertEqual(set(weeks.values()), {52})
        self.assertEqual(quality.collections.Counter(r["setting"] for r in d["rotations"]).most_common(3), [("Community Pharmacy", 3647), ("Hospital", 1045), ("General Practice", 915)])

    def test_pay_hours_places_and_start_dates_are_in_the_published_ranges(self):
        d = self.data; pay, hours, places, starts = [p["amount"] for p in d["compensation"]], [h["weekly"] for h in d["hours"]], [i["places"] for i in d["items"]], {i["startDate"] for i in d["items"]}
        self.assertEqual((len(pay), min(pay), max(pay)), (4064, 23132, 38488)); self.assertEqual((len(hours), min(hours), max(hours), len(set(hours))), (4064, 35, 45, 19))
        self.assertEqual((min(places), max(places), places.count(0)), (0, 8, 64)); self.assertEqual((min(starts), max(starts), len(starts)), ("2027-07-12", "2027-08-02", 21))

    def test_each_programme_keeps_the_text_the_app_saves_choices_under(self):
        ids = [i["originalId"] for i in self.data["items"]]; self.assertEqual(len(set(ids)), 4064); self.assertTrue(all(i.endswith("/" + x["details"]["code"]) for i, x in zip(ids, self.data["items"])))

    def test_it_passes_the_same_checks_as_every_other_release(self):
        s = self.data["sources"][pharmacy.SOURCE]; taken = [{"from": s["retrieved"], "to": s["retrieved"], "sha256": s["sha256"]}]
        with mock.patch.multiple(validate, SOURCES={pharmacy.SOURCE: pharmacy.registration("test", "hold")}, copies=lambda *_: taken):
            self.assertEqual(validate.check_data(self.data, held=True), []); self.assertTrue(any("may not be published" in p for p in validate.check_data(self.data)))

    def test_the_quality_report_runs_and_finds_no_error(self):
        self.assertEqual(self.report["severity"]["error"], 0); self.assertEqual(self.report["counts"]["items"], 4064)

    def test_a_place_with_no_known_position_has_none(self):
        for s in self.data["sites"]: self.assertEqual("lat" in s, s["precision"] == "postcode")
        self.assertTrue(all(r["siteBasis"] == "unknown" and "siteId" not in r for r in self.data["rotations"]), "the export does not say which place a rotation is at")

    def test_the_committed_totals_match_and_name_nobody(self):
        """If this fails, run pharmacy.py with --summary."""
        text = pharmacy.SUMMARY.read_text("utf-8"); self.assertEqual(json.loads(text), json.loads(json.dumps(pharmacy.summary(self.data, self.line, self.report))))
        for name in {e["name"] for e in self.data["employers"]} | {i["details"]["trainingProvider"] for i in self.data["items"]}: self.assertNotIn(json.dumps(name)[1:-1], text)


class Values(unittest.TestCase):
    def test_a_published_nought_is_kept_and_a_missing_value_is_left_out(self):
        self.assertEqual(one()[0]["items"][0]["places"], 0)
        gaps, _ = one(**{"Places Available": "", "Salary": "", "Hours Per Week": "", "Length 1": "", "Start Date": "", "Region": "", "Skilled worker visa": "-"})
        item = gaps["items"][0]; self.assertFalse({"places", "startDate", "regionId"} & set(item)); self.assertEqual((gaps["compensation"], gaps["hours"]), ([], [])); self.assertNotIn("weeks", gaps["rotations"][0]); self.assertNotIn("specialties", item["details"])
        self.assertEqual(gaps["eligibility"][0]["value"], "unknown")

    def test_a_published_nought_for_pay_hours_or_weeks_is_kept_and_then_reported(self):
        data, _ = one(**{"Salary": "£0", "Hours Per Week": "0", "Length 1": "0"}); self.assertEqual((data["compensation"][0]["amount"], data["hours"][0]["weekly"], data["rotations"][0]["weeks"]), (0, 0, 0))
        said = " ".join(m for *_, m in pharmacy.spec.problems(data)); [self.assertIn(f"{field} cannot be 0", said) for field in ("amount", "weekly", "weeks")]

    def test_another_spelling_of_the_repository_or_another_name_for_a_file_is_no_way_in(self):
        with tempfile.TemporaryDirectory() as folder:
            real, alias = Path(folder, "repository").resolve(), Path(folder, "Repository-in-capitals"); real.mkdir(); alias.symlink_to(real)   # one folder with two names, as on a disk that ignores capitals
            with mock.patch.object(pharmacy, "ROOT", alias): self.assertFalse((real / "x.json").is_relative_to(alias)); self.assertTrue(pharmacy.inside_repository(real / "new" / "x.json")); self.assertFalse(pharmacy.inside_repository(Path(folder, "x.json")))
            inside, outside, made = real / "kept.json", Path(folder, "p.json"), one(); inside.write_text("kept"); outside.hardlink_to(inside)
            with mock.patch.object(pharmacy, "build", lambda *_: made), contextlib.redirect_stdout(io.StringIO()): self.assertEqual(pharmacy.main(["--licence=x", "--reuse=hold", f"--out={outside}"]), 0)
            self.assertEqual(inside.read_text(), "kept")

    def test_a_tag_in_the_title_counts_only_when_the_column_says_nothing(self):
        for column, title, said in (("", "Made-up SWV /7", "yes"), ("No", "Made-up SWV /7", "no"), ("YES", "Made-up /7", "yes"), ("", "Made-up /7", "unknown")): self.assertEqual(one(**{"Skilled worker visa": column, "Preference": title})[0]["eligibility"][0]["value"], said)

    def test_postcodes_are_read_as_the_app_reads_them(self):
        self.assertEqual(pharmacy.places_in("One AB1 2CD and AB12CD", "Two EFO 2GH"), (["AB1 2CD", "AB12CD", "EF0 2GH"], []))
        self.assertEqual(pharmacy.places_in("In BD8 only", ""), ([], ["BD8"])); self.assertEqual(pharmacy.places_in("BD8 near BD8 9DP", ""), (["BD8 9DP"], [])); self.assertEqual(pharmacy.places_in("Worksop", ""), ([], ["S80"]))

    def test_every_changed_value_is_recorded(self):
        data, line = one(); changed = {(c["table"], c["field"]): (c["original"], c["value"]) for c in line.rows}
        self.assertEqual(changed["compensation", "amount"], ("£27,000", 27000)); self.assertEqual(changed["items", "startDate"], ("19/07/2027 00:00:00", "2027-07-19")); self.assertEqual(changed["rotations", "1.setting"], ("Industry ", "Industry"))
        self.assertEqual(changed["items", "details.specialties"], ("-", None)); self.assertEqual(changed["eligibility", "value"], ("No", "no")); self.assertEqual([r["setting"] for r in data["rotations"]], ["Industry", "General Practice"])

    def test_the_release_is_never_written_inside_the_repository_and_the_licence_is_never_assumed(self):
        with contextlib.redirect_stdout(io.StringIO()), mock.patch.object(pharmacy, "build", side_effect=AssertionError("nothing should be built")):
            self.assertEqual(pharmacy.main(["--licence=x", "--reuse=hold", f"--out={ROOT / 'pathways/staging/p.json'}"]), 2)
            for args in ([], ["--out=/x"], ["--licence=x", "--out=/x"], ["--reuse=hold", "--out=/x"], ["--licence=x", "--reuse=maybe", "--out=/x"], ["--licence=x", "--reuse=hold"]): self.assertEqual(pharmacy.main(args), 2, args)
        with self.assertRaises(ValueError): pharmacy.registration("", "hold")
        made = one()
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(pharmacy, "build", lambda *_: made), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(pharmacy.main(["--licence=x", "--reuse=hold", f"--out={folder}/p.json"]), 0); self.assertEqual(json.loads(Path(folder, "p.json").read_text("utf-8"))["release"]["profession"], "pharmacy")


if __name__ == "__main__":
    unittest.main()
