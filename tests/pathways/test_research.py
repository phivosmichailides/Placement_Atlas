"""Staging releases made from the research session's tables, and the check of the published dates against them."""
import contextlib, copy, io, json, re, sys, unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/pathways"))
import common, fetch, validate  # noqa: E402
from ingest import crosscheck, quality, research_csv, to_database  # noqa: E402

BUILT = {b["data"]["release"]["id"]: b for b in research_csv.build()}
STAGED = [p for p in sorted(common.STAGING.glob("*.json")) if p.name != "index.json"]
table = crosscheck.table


class Staging(unittest.TestCase):
    def test_the_committed_files_are_what_the_tables_give(self):
        """If this fails, run: python3 scripts/pathways/ingest/research_csv.py and then quality.py --write"""
        with contextlib.redirect_stdout(io.StringIO()) as out: self.assertEqual(research_csv.main(["--check"]), 0, out.getvalue())
        self.assertEqual(research_csv.outputs(), research_csv.outputs())

    def test_a_stale_file_or_a_leftover_file_fails_the_check(self):
        wanted = research_csv.outputs(); first = next(p for p in wanted if p.parent == common.STAGING)
        for change in ({**wanted, first: wanted[first] + " "}, {p: t for p, t in wanted.items() if p != first}):
            with mock.patch.object(research_csv, "outputs", lambda *_: change), contextlib.redirect_stdout(io.StringIO()) as out: self.assertEqual(research_csv.main(["--check"]), 1); self.assertIn(first.name, out.getvalue())

    def test_a_published_release_leaves_staging(self):
        with mock.patch.object(research_csv, "PUBLISHED", ("med-rent-2026-11",)): out = research_csv.outputs()
        self.assertIn(common.DATA / "medicine-rent-2026-11.json", out); self.assertNotIn(common.STAGING / "medicine-rent-2026-11.json", out); self.assertNotIn("med-rent-2026-11", out[common.STAGING / "index.json"])

    def test_every_staging_release_is_valid_and_has_no_errors(self):
        self.assertEqual(len(STAGED), 5); self.assertEqual(validate.check_index(), [])
        for path in STAGED: self.assertEqual(validate.check(path), [], path.name)
        for path, _, found in quality.everything(STAGED, research_csv.CHECKED): self.assertEqual(found["severity"]["error"], 0, path.name)

    def test_staging_adds_to_what_is_published_and_repeats_none_of_it(self):
        ids = lambda folder: {r["id"] for p in validate.release_files(folder) for t, rows in json.loads(p.read_text("utf-8")).items() if isinstance(rows, list) for r in rows if "id" in r}
        self.assertEqual(ids(common.DATA) & ids(common.STAGING), set())
        for id_, b in BUILT.items():
            rows = [r["id"] for t in ("timeline", "schemeFacts", "areaFacts") for r in b["data"].get(t, [])]; self.assertTrue(rows and all(i.startswith("med:" if id_.startswith("med") else "den:") for i in rows))
            self.assertFalse({"programmes", "practices", "schemePractices", "items"} & set(b["data"]))

    def test_each_source_carries_its_licence_and_either_a_fingerprint_or_a_note(self):
        register = {r["url"]: r for r in table("source_register.csv")}
        for b in BUILT.values():
            for id_, s in b["data"]["sources"].items():
                self.assertIn(common.SOURCES[id_]["reuse"], ("publish", "facts-and-links"))
                if s["url"] in register: self.assertEqual((s["sha256"], s["retrieved"]), (register[s["url"]]["sha256"], register[s["url"]]["retrieved"])); self.assertNotIn("accessNote", s)
                else: self.assertIsNone(s["sha256"]); self.assertEqual((s["verifiedOn"], s["verifiedBy"]), ("2026-12-25", "research re-check")); self.assertTrue(s["accessNote"])
                if s["licence"] == "ogl-3.0": self.assertIn("Open Government Licence v3.0", s["attribution"])

    def test_nothing_is_built_from_a_source_nobody_has_decided_about(self):
        with mock.patch.object(research_csv, "reuse_of", lambda owner: None):
            for make in research_csv.BUILDERS:
                b = make(); self.assertEqual(b["data"]["sources"], {}); self.assertEqual([r for t in ("timeline", "schemeFacts", "areaFacts", "rules") for r in b["data"].get(t, [])], []); self.assertIn("no-verdict", {r["kind"] for r in b["review"]})
        self.assertIsNone(research_csv.reuse_of("Somebody else"))

    def test_the_importer_does_not_ask_for_pages_the_research_already_holds(self):
        with mock.patch.object(fetch, "SOURCES", {"r": {**common.SOURCES["ons-private-rents"]}}), mock.patch.object(fetch, "get", side_effect=AssertionError("asked for")), mock.patch.object(fetch, "RAW", Path("/tmp")), contextlib.redirect_stdout(io.StringIO()) as out:
            self.assertEqual(fetch.main(["--check"]), 0); self.assertIn("not asked for", out.getvalue())


class Dates(unittest.TestCase):
    def test_the_step_form_window_has_the_printed_times(self):
        row, = BUILT["med-ukfp-2027-step"]["data"]["timeline"]; self.assertEqual((row["start"], row["end"], row["status"], row["stage"]), ("2027-03-01T09:00", "2027-05-12T09:00", "subject-to-change", "school"), "read once")
        self.assertEqual([r["subject"] for r in BUILT["med-ukfp-2027-step"]["review"]], ["Applicant ranks released"], "an event with no printed date is listed and not built")

    def test_every_verified_date_is_built_or_listed(self):
        rows = [r for r in table("recruitment_timeline.csv") if r["research_area"] == "verification"]; self.assertEqual(len(rows), 13)
        self.assertEqual(sum(len(b["data"].get("timeline", [])) for b in BUILT.values()) + len(BUILT["med-ukfp-2027-step"]["review"]), len(rows))

    def test_a_date_is_confirmed_only_when_the_page_says_what_it_is_for(self):
        for r in BUILT["den-2027-welsh-offers"]["data"]["timeline"]:
            self.assertEqual(r["status"], "confirmed" if r["id"].rsplit(":", 1)[1] in ("wero-applications", "wero-preferencing", "wero-interviews") else "subject-to-change", r["id"]); self.assertEqual((r["appliesTo"], r["pathway"]), (["Wales"], "dft")); self.assertIn("separate", r["note"])

    def test_a_date_that_was_not_read_again_is_not_confirmed(self):
        real = table
        with mock.patch.object(research_csv, "table", lambda name: [] if name.startswith("milestone") else real(name)):
            self.assertEqual({r["status"] for r in research_csv.medicine_dates()["data"]["timeline"] + research_csv.welsh_dates()["data"]["timeline"]}, {"subject-to-change"})

    def with_rows(self, name, change, make=research_csv.welsh_dates):
        """A builder run on the same tables with some rows of one of them changed."""
        real = table
        with mock.patch.object(research_csv, "table", lambda n: [change(dict(r)) for r in real(n)] if n == name else real(n)): return make()

    def test_a_date_first_seen_at_the_check_has_been_read_once_and_is_not_confirmed(self):
        first = [r for r in table("milestone_reverification_2026-12-25.csv") if r["result"] == "new_milestone"]; days = {(r["source_url"], r["official_start"][:10]) for r in first}; seen = 0
        for b in (BUILT["med-ukfp-2027-step"], BUILT["den-2027-welsh-offers"]):
            for r in b["data"]["timeline"]:
                if (b["data"]["sources"][r["src"]]["url"], r["start"][:10]) in days: seen += 1; self.assertEqual(r["status"], "subject-to-change", r["id"]); self.assertIn("Read once, on 25 December 2026", r["note"])
        self.assertEqual(seen, 5); self.assertNotIn("second reading", json.dumps(BUILT["med-ukfp-2027-step"]["lineage"].rows)); self.assertIn("read only once", json.dumps(BUILT["med-ukfp-2027-step"]["lineage"].rows))
        later = self.with_rows("milestone_reverification_2026-12-25.csv", lambda r: {**r, "result": "confirmed"}, research_csv.medicine_dates); self.assertEqual(later["data"]["timeline"][0]["status"], "confirmed", "a later reading that agrees confirms it")

    def test_a_date_two_official_pages_disagree_about_is_shown_with_both(self):
        data = BUILT["den-2027-welsh-offers"]["data"]; row = next(r for r in data["timeline"] if r["id"].endswith("wero-offers")); self.assertEqual(row["status"], "subject-to-change"); conflict, = data["conflicts"]
        self.assertEqual((conflict["subject"], conflict["values"]), (row["id"], [{"value": "2027-03-23", "src": "heiw-wero-dates"}, {"value": "2027-04", "src": "heiw-wero"}])); self.assertNotIn("resolution", conflict)
        found = next(r for _, d, r in quality.everything(STAGED, research_csv.CHECKED) if d["release"]["id"] == "den-2027-welsh-offers"); self.assertEqual([f["rule"] for f in found["findings"] if f["severity"] == "warning"], ["conflict.declared"])
        silent = self.with_rows("milestone_reverification_2026-12-25.csv", lambda r: {**r, "event_id_or_event": "Renamed"} if r["event_id_or_event"] == "DFT WERO place known" else r); self.assertNotIn("conflicts", silent["data"]); self.assertEqual([r["subject"] for r in silent["review"]], ["Offers released"])

    def test_a_month_or_another_year_is_never_published_as_a_day(self):
        for change, kind in (({"date_precision": "month"}, "incomplete"), ({"date_precision": "week"}, "incomplete"), ({"date_precision": ""}, "incomplete"), ({"recruitment_year": "2026"}, "other-cycle"), ({"recruitment_year": ""}, "other-cycle")):
            b = self.with_rows("recruitment_timeline.csv", lambda r: {**r, **change} if r["event"] == "Online interviews" and r["research_area"] == "verification" else r)
            self.assertNotIn("den:dft:2027:date:wero-interviews", {r["id"] for r in b["data"]["timeline"]}); self.assertEqual([(r["kind"], r["subject"]) for r in b["review"]], [(kind, "Online interviews")])

    def test_writing_the_uk_as_four_nations_is_recorded(self):
        self.assertIn(("appliesTo", "UK", research_csv.UK), [(c["field"], c["original"], c["value"]) for c in BUILT["med-ukfp-2027-step"]["lineage"].rows])

    def test_the_notes_say_only_what_is_known_about_how_a_page_was_read(self):
        for id_ in ("ukfp-step", "heiw-wero-dates", "heiw-academic-dates"): self.assertNotIn("refuse", common.SOURCES[id_]["accessNote"]); self.assertIn("No copy was kept", common.SOURCES[id_]["accessNote"]); self.assertTrue(common.SOURCES[id_]["notYetSaved"])

    def test_an_event_the_importer_does_not_know_is_not_guessed(self):
        real = table; new = lambda name: [{**r, "event": "Something new"} if r["research_area"] == "verification" else r for r in real(name)] if name == "recruitment_timeline.csv" else real(name)
        with mock.patch.object(research_csv, "table", new): b = research_csv.welsh_dates(); self.assertEqual(b["data"]["timeline"], []); self.assertEqual(len(b["review"]), 11)


class SchemeFacts(unittest.TestCase):
    data, review = BUILT["den-2026-scheme-facts"]["data"], BUILT["den-2026-scheme-facts"]["review"]
    schemes = json.loads((common.DATA / "dentistry.json").read_text("utf-8"))["schemes"]

    def test_every_pack_is_used_once_or_listed_with_the_reason(self):
        packs = [r for r in table("dft_schemes.csv") if r["year"] == "2026"]; facts = self.data["schemeFacts"]
        self.assertEqual((len(packs), len(facts), sum(r["kind"] == "unmatched-name" for r in self.review)), (71, 43, 28)); self.assertEqual(len({f["schemeId"] for f in facts}), 43); self.assertEqual({f["year"] for f in facts}, {"2026"})

    def test_a_name_shared_by_two_schemes_is_told_apart_by_region_and_length(self):
        find = lambda region, name, kind="one-year DFT": research_csv.scheme_for({"region": region, "scheme": name, "type": kind}, self.schemes)
        self.assertEqual(find("North East", "Central Scheme")[0]["id"], "den:dft:north-east:central"); self.assertIsNone(find("North West", "Central Scheme")[0])
        self.assertIn("lasts 12 months", find("North East", "West 24 months Scheme", "two-year / longitudinal or joint DFT-DCT")[1]); self.assertIsNone(find("East of England", "Bedfordshire Scheme")[0], "a similar name is not the same name")
        double = [s for s in self.schemes if s["id"] == "den:dft:north-east:central"] * 2; self.assertEqual(research_csv.scheme_for({"region": "North East", "scheme": "Central Scheme", "type": "one-year DFT"}, double), (None, "2 schemes have this name"))

    def test_the_name_in_the_research_is_not_called_the_published_name(self):
        """The research's two tables name one document differently, so nobody knows yet what the pack itself is called."""
        self.assertFalse(any("publishedName" in f for f in self.data["schemeFacts"])); self.assertIn("Wales: Cardiff and Barry Scheme (HEIW)", {c["original"] for c in BUILT["den-2026-scheme-facts"]["lineage"].rows})

    def test_two_packs_for_one_scheme_are_both_left_out(self):
        real = table
        def twice(name): rows = real(name); return rows + [{**r, "scheme": "Derbyshire"} for r in rows if r["year"] == "2026" and r["scheme"] == "Derbyshire Scheme"] if name == "dft_schemes.csv" else rows
        with mock.patch.object(research_csv, "table", twice): b = research_csv.scheme_facts()
        self.assertNotIn("den:dft:east-midlands:derbyshire", {f["schemeId"] for f in b["data"]["schemeFacts"]}); self.assertEqual(sum("two schemes of that year" in r["detail"] for r in b["review"]), 2)

    def test_a_blank_is_left_out_and_never_a_nought(self):
        for f in self.data["schemeFacts"]: self.assertTrue(all(v not in ("", None, 0) for v in f.values()), f["id"])
        self.assertTrue(any("studyDay" not in f for f in self.data["schemeFacts"]))

    def test_no_notes_venues_or_people_come_across(self):
        text = json.dumps(self.data, ensure_ascii=False); self.assertNotRegex(text, r"\b(Dr|Mr|Mrs|Ms|Miss|Prof)\b\.? [A-Z]|@|\bES\b|\bFDs\b|[A-Z]{1,2}\d{1,2}[A-Z]? \d[A-Z]{2}\b")
        for r in table("dental_scheme_practice_lists.csv"):
            if len(r["notes"]) > 12: self.assertNotIn(r["notes"], text)


class Rent(unittest.TestCase):
    def test_every_town_and_region_is_there_with_the_wording_of_its_match(self):
        for id_, name, key in (("med-rent-2026-11", "rent_by_school_town.csv", "school_key"), ("den-rent-2026-11", "rent_by_dental_region.csv", "dental_region")):
            rows, facts = table(name), BUILT[id_]["data"]["areaFacts"]; self.assertEqual([(r[key], r.get("town"), r["match"]) for r in rows], [(f["key"], f.get("town"), f["match"]) for f in facts])
            for r, f in zip(rows, facts):
                for column, field in (("rent_all", "rentAll"), ("rent_one_bed", "rentOneBed"), ("rent_two_bed", "rentTwoBed")): self.assertEqual(f.get(field), float(r[column]) if r[column] else None)
        self.assertEqual({k: sum(f["matchKind"] == k for f in BUILT["med-rent-2026-11"]["data"]["areaFacts"]) for k in ("firm", "approximate", "not-matched", "no-position")}, {"firm": 188, "approximate": 26, "not-matched": 11, "no-position": 38})

    def test_the_towns_and_regions_are_the_ones_in_the_published_lists(self):
        schools = json.loads((common.DATA / "medicine.json").read_text("utf-8"))["schools"]; self.assertEqual({(s["key"], t["name"]) for s in schools for t in s["towns"]}, {(f["key"], f["town"]) for f in BUILT["med-rent-2026-11"]["data"]["areaFacts"]})
        self.assertEqual({s["region"] for s in SchemeFacts.schemes}, {f["key"] for f in BUILT["den-rent-2026-11"]["data"]["areaFacts"]})

    def test_the_display_rules_travel_with_the_figures(self):
        for id_ in ("med-rent-2026-11", "den-rent-2026-11"):
            scope = BUILT[id_]["data"]["release"]["scope"]
            for words in ("existing and new tenancies", "not the asking rent", "not known", "not part of the match", "November 2026"): self.assertIn(words, scope)

    def test_the_credit_line_is_the_one_the_licence_page_asks_for(self):
        for id_ in ("med-rent-2026-11", "den-rent-2026-11"):
            source, head = BUILT[id_]["data"]["sources"]["ons-private-rents"], BUILT[id_]["data"]["release"]; self.assertEqual((head["dataStatus"], "official statistics in development" in head["scope"]), ("provisional", True))
            for words in ("Contains public sector information licensed under the Open Government Licence v3.0.", source["url"], f"retrieved {source['retrieved']}", "Adapted by Placement Atlas", "The matching of places to areas is ours"): self.assertIn(words, source["attribution"])

    def test_a_figure_and_a_match_must_agree(self):
        good = BUILT["med-rent-2026-11"]["data"]; matched, not_matched = (next(i for i, f in enumerate(good["areaFacts"]) if f["matchKind"] == k) for k in ("firm", "no-position"))
        def says(at, **more): d = copy.deepcopy(good); d["areaFacts"][at].update(more); return " ".join(validate.check_data(d, staging=True))
        self.assertEqual(says(matched), ""); self.assertIn("has a figure for one", says(not_matched, rentOneBed=500)); self.assertIn("month is missing", says(matched, period=None)); self.assertIn("unknown school or region", says(matched, key="nowhere")); self.assertIn("not what a medicine area", says(matched, subject="region")); self.assertIn("cannot be 0", says(matched, rentAll=0))


class CrossCheck(unittest.TestCase):
    releases = [json.loads(p.read_text("utf-8")) for p in validate.release_files(common.DATA)]

    def rules(self, releases, **more): return [(f["rule"], f["severity"], f["record"]) for f in crosscheck.compare(releases, **more)["findings"]]

    def test_every_published_date_is_compared_and_agrees(self):
        found = crosscheck.compare(self.releases); self.assertEqual({r["id"] for d in self.releases if d["release"]["cycle"] == "2027" for r in d["timeline"]}, set(crosscheck.EVENTS))
        self.assertEqual([f for f in found["findings"] if f["severity"] != "note"], []); self.assertEqual(found["counts"]["different"], 1, "only the upgrade deadline, where the official pages disagree"); self.assertGreater(found["counts"]["same"], 60)

    def test_a_different_date_is_reported_with_both_values_and_both_sources(self):
        changed = copy.deepcopy(self.releases); row = next(r for d in changed for r in d["timeline"] if r["id"].endswith("school-preferences")); row["end"] = "2027-02-11T12:00"; before = copy.deepcopy(changed)
        found = [f for f in crosscheck.compare(changed)["findings"] if f["rule"] == "conflict.research-date"]; self.assertEqual(len(found), 2); self.assertEqual(changed, before, "neither side is changed")
        for f in found: self.assertRegex(f["message"], r"2027-02-11T12:00 in med-ukfp-2027-schools \(https://\S+\) and 2027-02-10\S* in the research \(https://\S+\)")

    def test_a_clock_time_is_compared_only_when_both_give_one(self):
        self.assertFalse(crosscheck.differs("2027-02-10T12:00", "2027-02-10")); self.assertTrue(crosscheck.differs("2027-02-10T12:00", "2027-02-10T13:00")); self.assertTrue(crosscheck.differs("2027-02-10T12:00", "2027-02-11"))

    def test_a_disagreement_between_official_pages_is_a_warning_unless_the_release_says_so(self):
        id_ = "den:dft:2027:date:upgrades"; self.assertIn(("conflict.official-pages", "note", id_), self.rules(self.releases))
        silent = copy.deepcopy(self.releases); next(r for d in silent for r in d["timeline"] if r["id"] == id_).pop("note"); self.assertIn(("conflict.official-pages", "warning", id_), self.rules(silent))

    def test_a_renamed_event_is_reported_and_not_guessed(self):
        rows = [{**r, "event": "Renamed"} if r["event"] == "References window" else r for r in table("recruitment_timeline.csv")]; self.assertIn(("conflict.not-comparable", "warning", "med:ukfp:2027:date:references"), self.rules(self.releases, timeline=rows))

    def test_what_the_page_does_not_print_is_listed(self):
        self.assertEqual(sum(r == "research.not-printed-at-source" for r, *_ in self.rules(self.releases)), sum(r["result"] == "not_stated" for r in table("milestone_reverification_2026-12-25.csv")))


class Database(unittest.TestCase):
    def script(self, path):
        with contextlib.redirect_stdout(io.StringIO()) as out: self.assertEqual(to_database.main([str(path)]), 0, path.name)
        return out.getvalue()

    def test_every_real_release_gives_the_same_script_each_time(self):
        for path in validate.release_files(common.DATA, common.STAGING):
            data = json.loads(path.read_text("utf-8"))
            if data["release"]["dataStatus"] == "fictional":
                with self.assertRaisesRegex(SystemExit, "made up"): to_database.main([str(path)])
                continue
            text = self.script(path); self.assertEqual(text, self.script(path)); parts = re.findall(r"\$(doc|lineage|quality)\$(.*?)\$\1\$::jsonb", text, re.S); self.assertEqual([p[0] for p in parts], ["doc", "lineage", "quality"])
            doc, lineage, report = (json.loads(p[1]) for p in parts); self.assertEqual({k: v for k, v in doc.items() if k != "sources"}, {k: v for k, v in data.items() if k != "sources"}); self.assertEqual(report["release"]["id"], data["release"]["id"])
            for id_, s in doc["sources"].items(): self.assertEqual(s["reuse"], common.SOURCES[id_]["reuse"]); self.assertEqual({k: s[k] for k in data["sources"][id_]}, data["sources"][id_])
            self.assertTrue(all(set(c) == {"table", "id", "field", "from", "to", "rule"} for c in lineage)); self.assertLess(text.index("load_platform"), text.index("load_reports")); self.assertTrue(text.rstrip().endswith("commit;"))

    def test_no_text_in_a_release_can_end_the_quotes(self):
        for nasty in ("$doc$", "x$doc", "$doc$; drop table x; $doc1$", "$doc1$doc$ $doc2"):
            out = to_database.quoted(nasty); tag = out[:out.index("$", 1) + 1]; self.assertTrue(out.startswith(tag) and out.endswith(tag)); self.assertEqual(out.find(tag, len(tag)), len(out) - len(tag), "the tag appears again only at the end"); self.assertEqual(out[len(tag):-len(tag)], nasty)
        data = json.loads(STAGED[0].read_text("utf-8")); data["release"]["scope"] = "$doc$::jsonb); drop table x; --"; report = {"release": {"id": data["release"]["id"]}}
        self.assertIn("$doc1${", to_database.script(data, None, report)); self.assertIn("$doc1$::jsonb);\nselect", to_database.script(data, None, report))

    def test_a_release_the_checker_refuses_gets_no_script(self):
        good = json.loads((common.STAGING / "medicine-step-2027.json").read_text("utf-8")); report = {"release": {"id": good["release"]["id"]}}; self.assertIn("load_platform", to_database.script(good, None, report))
        unknown = copy.deepcopy(good); unknown["sources"]["made-up"] = {**good["sources"]["ukfp-step"], "reuse": "publish", "attribution": "Made up"}; unknown["timeline"][0]["src"] = "made-up"
        with self.assertRaisesRegex(SystemExit, "made-up: not in sources.json"): to_database.script(unknown, None, report)
        claims = copy.deepcopy(good); claims["sources"]["ukfp-step"].update(reuse="publish", attribution="Made up")
        with self.assertRaisesRegex(SystemExit, "attribution is not what the register says"): to_database.script(claims, None, report)
        self.assertEqual({k: to_database.with_register(claims)["sources"]["ukfp-step"].get(k) for k in ("reuse", "attribution")}, {"reuse": "facts-and-links", "attribution": None}, "nothing the release claims is passed on")
        with self.assertRaisesRegex(SystemExit, "two dates"): to_database.script(good, None, {**report, "findings": [{"severity": "error", "message": "It has two dates"}]})

    def test_reports_about_another_release_are_refused(self):
        data = json.loads(STAGED[0].read_text("utf-8"))
        with self.assertRaisesRegex(SystemExit, "not about"): to_database.script(data, None, {"release": {"id": "other"}})
        with contextlib.redirect_stderr(io.StringIO()) as said: self.assertEqual(to_database.main([str(STAGED[0]), "--reports-dir", "/nowhere"]), 1); self.assertIn("--write", said.getvalue())


if __name__ == "__main__":
    unittest.main()
