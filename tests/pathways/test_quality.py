"""The quality report: each check with a tiny release that triggers it and one that does not, and the committed reports."""
import contextlib, copy, io, json, sys, tempfile, unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/pathways"))
import common, sample, validate  # noqa: E402
from ingest import provenance, quality  # noqa: E402

TODAY = "2026-12-25"
REGISTER = {"web": {"reuse": "facts-and-links"}, "held": {"reuse": "hold"}, "odd": {}, "spare": {"reuse": "publish"}}
LONDON, CARDIFF, GLASGOW = {"lat": 51.5, "lng": -0.12}, {"lat": 51.48, "lng": -3.18}, {"lat": 55.86, "lng": -4.25}


def make(id_="t", sources=("web",), release=None, **tables):
    listed = {s: {"title": s, "publisher": "P", "url": "u", "cycle": "2027", "licence": "none-stated", "retrieved": "2026-12-24", "sha256": "a" * 64} for s in sources}
    data = {"schemaVersion": 1, "release": {"id": id_, "profession": "medicine", "pathway": "ukfp", "cycle": "2027", "title": "T", "dataStatus": "provisional", **(release or {})}, "sources": listed,
            "rules": [{"id": f"uses-{s}", "text": "T", "src": s} for s in sources], **tables}
    return data


def site(id_, name="S", **more): return {"id": id_, "name": name, "precision": "postcode", "src": "web", **more}
def event(id_, title="Offers", start="2027-03-01", end=None, **more): return {"id": id_, "title": title, "start": start, "end": end, "stage": "s", "appliesTo": ["England"], "status": "confirmed", "src": "web", **more}
def school(**more): return {"id": "s", "key": "severn", "name": "S", "nation": "England", "stages": [], "towns": [], "src": "web", **more}


class Quality(unittest.TestCase):
    def report(self, data, **more): return quality.report(data, registry=REGISTER, today=TODAY, **more)

    def rules(self, data, **more): return {f["rule"]: f["severity"] for f in self.report(data, **more)["findings"]}

    def pair(self, rule, severity, bad, good, **more):
        """The first release triggers the rule, and the second does not."""
        self.assertEqual(self.rules(bad, **more).get(rule), severity, rule); self.assertNotIn(rule, self.rules(good, **more), rule)

    def test_a_clean_release_has_nothing_to_report(self):
        self.assertEqual(self.report(make(sites=[site("a", **LONDON)]))["findings"], [])

    def test_a_blank_is_missing_and_is_never_turned_into_zero(self):
        rows = [{"id": str(i), "kind": "k", "title": "T", "src": "web", **({} if places == "absent" else {"places": places})} for i, places in enumerate([0, 5, None, "", "absent"])]
        found = self.report(make(items=rows))
        self.assertEqual(found["completeness"]["items"]["places"], {"have": 2, "missing": 3, "share": 0.4}, "nought is an answer; a gap is not")
        self.assertEqual(found["counts"]["items"], 5); self.assertNotIn("sites", found["counts"], "a table with no records is not a table of noughts")
        self.assertEqual([quality.has_value(v) for v in (0, False, 0.0, None, "", " ", [], {})], [True] * 3 + [False] * 5)

    def test_records_inside_records_are_counted_too(self):
        found = self.report(make(schools=[school(towns=[{"name": "A", **LONDON}, {"name": "B"}])]))
        self.assertEqual((found["counts"]["schools.towns"], found["completeness"]["schools.towns"]["lat"]["missing"]), (2, 1))

    def test_a_missing_field_is_reported_not_raised(self):
        bad = make(sites=[{"id": "a", "src": "web"}]); found = [f for f in self.report(bad)["findings"] if f["rule"] == "structure.field"]
        self.assertEqual([(f["severity"], f["table"], f["record"], f["field"]) for f in found], [("error", "sites", "a", "name"), ("error", "sites", "a", "precision")])
        for broken in ({}, {"release": {}}, {"release": [], "sites": 3}, make(sites=["x"]), make(schools=[{"towns": [1], "firstPreferences": 2}])): self.assertGreater(self.report(broken)["severity"]["error"] + ("release" not in broken or broken["release"] in ({}, [])), 0)

    def test_a_field_nobody_has_described_is_named(self):
        self.pair("structure.not-described", "note", make(sites=[site("a", postcodee="X")]), make(sites=[site("a")]))
        self.pair("structure.not-described", "note", make(sitez=[]), make())

    def test_the_same_id_twice(self):
        self.pair("duplicate.id", "error", make(sites=[site("a"), site("a", "T")]), make(sites=[site("a"), site("b", "T")]))
        self.pair("duplicate.id", "error", make(sites=[site("a")], timeline=[event("a")]), make(sites=[site("a")], timeline=[event("b")]))

    def test_the_same_name_and_postcode(self):
        a = site("a", "The St. Mary's Hospital", postcode="AB1 2CD")
        self.pair("duplicate.name-postcode", "warning", make(sites=[a, site("b", "St Marys hospital", postcode="ab12cd")]), make(sites=[a, site("b", "St Marys hospital", postcode="AB1 2CE")]))
        self.assertNotIn("duplicate.name-postcode", self.rules(make(sites=[site("a"), site("b")])), "two unknown postcodes are not the same postcode")

    def test_two_names_for_one_place(self):
        near, far = {"lat": 51.5003, "lng": -0.12}, {"lat": 51.501, "lng": -0.12}   # about 33 and 111 metres north
        self.pair("duplicate.same-place", "warning", make(sites=[site("a", "One", **LONDON), site("b", "Two", **near)]), make(sites=[site("a", "One", **LONDON), site("b", "Two", **far)]))
        self.assertNotIn("duplicate.same-place", self.rules(make(sites=[site("a", "One"), site("b", "Two")])), "places without a position are not in one place")

    def test_the_same_published_identifier_twice(self):
        item = lambda id_, code: {"id": id_, "kind": "k", "title": "T", "src": "web", **({"originalId": code} if code else {})}
        self.pair("duplicate.original-id", "warning", make(items=[item("a", "7"), item("b", "7")]), make(items=[item("a", "7"), item("b", "8")]))
        self.assertNotIn("duplicate.original-id", self.rules(make(items=[item("a", None), item("b", None)])))
        self.assertIn("duplicate.original-id", self.rules(make(programmes=[{"id": i, "code": "7", "schoolId": "s", "groupId": "g", "posts": [], "src": "web"} for i in "ab"])))

    def test_a_declared_disagreement(self):
        row = {"id": "c", "subject": "I", "field": "places", "values": [{"value": 1, "src": "web"}, {"value": 2, "src": "web"}]}
        self.pair("conflict.declared", "warning", make(conflicts=[row]), make()); self.assertEqual(self.rules(make(conflicts=[{**row, "resolution": "The later page"}]))["conflict.declared"], "note")

    def test_a_published_ratio_is_set_against_its_parts(self):
        year = lambda ratio, primary=0.5: make(schools=[school(firstPreferences={"2026": {"programmes": 100, "firstChoices": 90, "ratio": ratio, "primary": {"firstChoices": 50, "ratio": primary}}})])
        self.pair("conflict.ratio", "warning", year(0.8), year(0.9)); self.assertIn("conflict.ratio", self.rules(year(0.9, 0.6)))
        self.assertNotIn("conflict.ratio", self.rules(make(schools=[school(firstPreferences={"2026": {"programmes": 0, "firstChoices": 90, "ratio": 1}, "2025": {"ratio": 1}})])))

    def test_one_event_with_two_dates(self):
        a = event("a"); self.pair("conflict.date", "error", make(timeline=[a, event("b", "offers ", "2027-03-02")]), make(timeline=[a, event("b", "offers ", "2027-03-01T12:00")]))
        for other in (event("b", start="2027-04-01", appliesTo=["Scotland"]), event("b", start=None, end="2027-05-01"), event("b", "Results", "2027-04-01"), event("b", start="2027-04-01", pathway="other")): self.assertNotIn("conflict.date", self.rules(make(timeline=[a, other])))

    def test_two_dates_are_allowed_only_when_somebody_has_said_which_is_right(self):
        a, b = event("a"), event("b", start="2027-03-02"); row = {"id": "c", "subject": "b", "field": "start", "values": [{"value": "2027-03-01", "src": "web"}, {"value": "2027-03-02", "src": "web"}]}
        for conflict in (row, {**row, "resolution": "The later page", "field": "end"}, {**row, "resolution": "The later page", "subject": "z"}, {**row, "resolution": "The later page", "values": row["values"][:1]}): self.assertEqual(self.rules(make(timeline=[a, b], conflicts=[conflict]))["conflict.date"], "error")
        self.assertNotIn("conflict.date", self.rules(make(timeline=[a, b], conflicts=[{**row, "resolution": "The later page"}])))
        with tempfile.TemporaryDirectory() as temp, contextlib.redirect_stdout(io.StringIO()), mock.patch.object(quality, "SOURCES", REGISTER):
            path = Path(temp) / "x.json"; path.write_text(json.dumps(make(timeline=[a, b]))); self.assertEqual(quality.main([str(path), "--check"]), 1, "the build stops")

    def test_a_postcode_in_a_sentence_is_looked_at(self):
        self.pair("text.postcode", "warning", make(timeline=[event("a", note="12 Acacia Avenue, Bristol BS1 4DJ")]), make(timeline=[event("a", note="See https://a.example/BS1-4DJ or BS1")]))

    def test_a_place_near_the_uk_that_a_school_lists_is_not_out_of_place(self):
        jersey = make(schools=[school(key="wessex", towns=[{"name": "Jersey", "lat": 49.19, "lng": -2.11, "precision": "town"}])]); self.assertEqual(self.report(jersey)["findings"], [])
        self.assertIn("geography.outside-nation", self.rules(make(sites=[site("a", nation="England", lat=49.19, lng=-2.11)])), "it is not in England, if the record says that it is")

    def test_a_place_outside_the_country(self):
        self.pair("geography.outside-country", "error", make(sites=[site("a", lat=48.85, lng=2.35)]), make(sites=[site("a", **LONDON)]))

    def test_a_swapped_latitude_and_longitude(self):
        self.pair("geography.swapped", "error", make(sites=[site("a", lat=-0.12, lng=51.5)]), make(sites=[site("a", **LONDON)]))

    def test_a_place_outside_its_nation(self):
        self.pair("geography.outside-nation", "error", make(sites=[site("a", nation="Scotland", **LONDON)]), make(sites=[site("a", nation="Scotland", **GLASGOW)]))
        towns = lambda point: make(schools=[school(nation="Wales", key="wales", towns=[{"name": "T", **point}])]); self.pair("geography.outside-nation", "warning", towns(LONDON), towns(CARDIFF))
        self.assertNotIn("geography.outside-nation", self.rules(make(sites=[site("a", **LONDON)])), "a site that states no nation cannot disagree with one")
        programme = lambda point: make(schools=[school(nation="Wales", key="wales")], sites=[site("a", **point)], programmes=[{"id": "p", "code": "1", "schoolId": "s", "groupId": "g", "posts": [{"year": 1, "order": 1, "siteId": "a", "siteBasis": "stated"}], "src": "web"}])
        self.pair("geography.outside-nation", "warning", programme(GLASGOW), programme(CARDIFF))

    def test_a_place_outside_its_region(self):
        towns = lambda point: make(schools=[school(towns=[{"name": "T", **point}])]); self.pair("conflict.region", "warning", towns(LONDON), towns({"lat": 51.45, "lng": -2.59}))
        practice = lambda point: make(schemes=[{"id": "s", "name": "S", "region": "South West", "kind": "standard", "months": 12, "inLatest": True, "src": "web"}], practices=[{"id": "p", "name": "P", "precision": "postcode", "src": "web", **point}],
                                      schemePractices=[{"schemeId": "s", "practiceId": "p", "cycle": "2027", "status": "general", "src": "web"}]); self.pair("conflict.region", "warning", practice(LONDON), practice({"lat": 50.72, "lng": -3.53}))

    def test_a_position_that_does_not_say_how_exact_it_is(self):
        towns = lambda **more: make(schools=[school(key="london", towns=[{"name": "T", **LONDON, **more}])]); self.pair("geography.no-precision", "note", towns(), towns(precision="town"))

    def test_the_age_of_a_source(self):
        old = make(); old["sources"]["web"]["retrieved"] = "2026-01-01"; self.pair("source.stale", "warning", old, make()); self.assertNotIn("source.stale", self.rules(old, stale_after=400))
        old["sources"]["web"]["verifiedOn"] = "2026-12-20"; found = self.report(old); self.assertEqual(found["sources"]["list"]["web"]["ageDays"], 5, "checking it again counts"); self.assertEqual(found["severity"]["warning"], 0)
        none = make(); none["sources"]["web"]["retrieved"] = None; self.pair("source.no-date", "warning", none, make()); self.assertIsNone(self.report(none)["sources"]["list"]["web"]["ageDays"], "an unknown age is not an age of nought")
        late = make(); late["sources"]["web"]["retrieved"] = "2027-01-01"; self.pair("source.future-date", "warning", late, make())
        self.assertIn("source.stale", {f["rule"] for f in quality.report(make(), registry={"web": {"reuse": "publish", "staleAfterDays": 1}}, today="2026-12-28")["findings"]})

    def test_a_source_read_by_a_person_is_named(self):
        hand = make(); hand["sources"]["web"].update(accessNote="Read in a browser", verifiedOn="2026-12-20", retrieved=None, sha256=None); self.pair("source.read-by-hand", "note", hand, make())
        self.assertEqual(self.report(hand)["sources"]["list"]["web"]["readBy"], "a person")

    def test_a_source_the_research_read_is_not_called_the_importers(self):
        data, register = make(), {"web": {"reuse": "publish", "from": "research"}}; self.assertEqual(quality.report(data, registry=register, today=TODAY)["sources"]["list"]["web"]["readBy"], "the research session")

    def test_a_copy_saved_after_a_reading_is_to_be_compared(self):
        hand = make(); hand["sources"]["web"].update(accessNote="No copy was kept", verifiedOn="2026-12-20", retrieved=None, sha256=None)
        self.assertEqual(self.rules(hand, lock={"web": {"sha256": "b" * 64, "retrieved": "2026-12-24"}})["source.copy-to-compare"], "warning"); self.assertNotIn("source.copy-to-compare", self.rules(hand))

    def test_a_page_with_a_changing_token_has_not_changed(self):
        first = {"retrieved": "2026-12-24", "sha256": "a" * 64, "content": "words"}
        again, moved = provenance.lock_entry(first, "2026-12-30", "b" * 64, "words", 1), provenance.lock_entry(first, "2026-12-30", "b" * 64, "other words", 1)
        self.assertNotIn("source.newer-copy", self.rules(make(), lock={"web": again})); self.assertIn("source.newer-copy", self.rules(make(), lock={"web": moved}))

    def test_a_source_that_has_changed_since(self):
        moved, same = ({"web": {"sha256": c * 64}} for c in "ba"); self.assertIn("source.newer-copy", self.rules(make(), lock=moved)); self.assertNotIn("source.newer-copy", self.rules(make(), lock=same))

    def test_sources_and_records_that_do_not_meet(self):
        self.pair("source.not-pointed-at", "warning", make(rules=[]), make()); self.pair("source.not-listed", "error", make(sites=[site("a", src="zz")]), make()); self.pair("source.not-registered", "error", make(sources=("zz",)), make())
        clash = make(rules=[], conflicts=[{"id": "c", "subject": "I", "field": "f", "values": [{"value": 1, "src": "web"}, {"value": 2, "src": "web"}]}]); self.assertNotIn("source.not-pointed-at", self.rules(clash), "a source named inside a record counts")
        names = {f["record"] for f in quality.between([make()], REGISTER, TODAY)["findings"] if f["rule"] == "source.not-used"}; self.assertEqual(names, {"held", "odd", "spare"})

    def test_a_source_that_may_not_be_shown_is_an_error_unless_held(self):
        self.pair("licence.hold", "error", make(sources=("held",)), make()); self.pair("licence.no-verdict", "error", make(sources=("odd",)), make())
        self.assertEqual(self.report(make(sources=("held", "odd")), held=True)["severity"]["error"], 0)
        self.assertEqual(self.report(make())["licence"], {"recordsByReuse": {"facts-and-links": 1}, "recordsByLicence": {"none-stated": 1}})

    def test_review_items_join_the_findings_and_keep_their_record(self):
        plain = common.Review(); plain.add("not-mapped", "A", "B", "web"); plain.add("conflict", "A", "B", "web"); plain.add("k", "A", "B", "web", severity="error", record_id="r", field="f", rule="u")
        found = self.report(make(), review_items=plain.items); self.assertEqual(found["review"], {"conflict": 1, "k": 1, "not-mapped": 1})
        self.assertEqual([(f["severity"], f["rule"], f["record"], f["field"]) for f in found["findings"]], [("error", "u", "r", "f"), ("warning", "review.conflict", None, None), ("note", "review.not-mapped", None, None)])

    def test_one_id_in_two_releases(self):
        def says(a, b): return {f["rule"]: f["severity"] for f in quality.between([a, b], {}, TODAY)["findings"]}
        a, b = make("a", rules=[], sites=[site("x")]), make("b", rules=[], sites=[site("x", "Other")])
        self.assertEqual(says(a, b), {"duplicate.across-releases": "error"}); self.assertEqual(says(a, make("b", rules=[], sites=[site("x")])), {"duplicate.across-releases": "note"}); self.assertEqual(says(a, make("b", rules=[], sites=[site("y")])), {})
        self.assertEqual(says(a, make("b", rules=[], sites=[site("x", "Other")], release={"supersedes": "a"})), {"release.replaces": "note"}, "a correction repeats the ids it corrects")
        self.assertEqual(says(a, make("b", rules=[], sites=[site("x", "Other")], release={"profession": "dentistry"})), {}, "professions never share a catalogue")
        self.assertEqual(says(make("a"), make("a")), {"duplicate.release": "error"})

    def test_one_event_with_two_dates_in_two_releases(self):
        def says(date): return [f["rule"] for f in quality.between([make("a", rules=[], timeline=[event("x")]), make("b", rules=[], timeline=[event("y", start=date)])], {}, TODAY)["findings"]]
        self.assertEqual(says("2027-03-02"), ["conflict.date"]); self.assertEqual(says("2027-03-01"), [])

    def test_saying_that_a_release_is_replaced_hides_nothing_unless_it_is(self):
        old, new = make("den-2027-x", rules=[], timeline=[event("x")]), lambda **head: make("den-2027-y", rules=[], timeline=[event("y", start="2027-03-02")], release={"supersedes": "den-2027-x", **head})
        rules = lambda b, published=(): {f["rule"]: f["severity"] for f in quality.between([old, b], {}, TODAY, published)["findings"]}
        self.assertEqual(rules(new(), {"den-2027-x"}), {"release.replaces": "note"}); self.assertEqual(rules(new(slot="ukfp:2027:x")), {"release.replaces": "note"}); self.assertEqual(quality.slot_of(old["release"]), "ukfp:2027:x")
        self.assertEqual(rules(new(), {"den-2027-x", "den-2027-y"}), {"release.replaces": "error", "conflict.date": "error"}, "both are published, so a page shows both"); self.assertEqual(rules(new(slot="ukfp:2027:else")), {"release.replaces": "error", "conflict.date": "error"})
        repeated = json.loads((common.DATA / "medicine.json").read_text("utf-8")); staged = json.loads((common.STAGING / "medicine-step-2027.json").read_text("utf-8")); staged["timeline"].append({**repeated["timeline"][0], "id": "med:other", "end": "2026-10-14T12:00", "src": "ukfp-step"})
        self.assertIn(("conflict.date", "error"), {(f["rule"], f["severity"]) for f in quality.between([repeated, staged], today=TODAY)["findings"]})

    def test_the_report_is_the_same_every_time_for_one_date(self):
        data = make(sites=[site("b", "Two", **LONDON), site("a", "One", **LONDON), site("a", "Z")], sitez=[]); before = copy.deepcopy(data); one = json.dumps(self.report(data))
        self.assertEqual(one, json.dumps(self.report(data))); self.assertEqual(data, before, "the release is not changed"); self.assertEqual(json.loads(one)["generated"], TODAY)


class Files(unittest.TestCase):
    def test_public_releases_have_no_errors(self):
        done = quality.everything(validate.release_files(common.DATA), TODAY); self.assertGreaterEqual(len(done), 4)
        for path, _, found in done: self.assertEqual([f for f in found["findings"] if f["severity"] == "error"], [], path.name)
        self.assertEqual(quality.between([d for _, d, _ in done], today=TODAY)["severity"]["error"], 0)

    def test_the_committed_reports_match_the_data(self):
        """If this fails, run: python3 scripts/pathways/ingest/quality.py --write"""
        across = json.loads((provenance.REPORTS / "between-releases.json").read_text("utf-8")); day = across["generated"]
        stale_after = next(iter(json.loads(p.read_text("utf-8"))["sources"]["staleAfterDays"] for p in provenance.REPORTS.glob("*.quality.json")))
        made = quality.outputs(quality.everything(validate.release_files(common.DATA, common.STAGING), day, stale_after), day)
        self.assertEqual({p.name for p in made}, {p.name for pattern in ("*.quality.json", "between-releases.json", "research-checks.json", "README.md") for p in provenance.REPORTS.glob(pattern)}, "a release without a report, or a report without a release")
        for path, content in made.items():
            text = path.read_text("utf-8"); self.assertEqual(text if path.suffix == ".md" else json.loads(text), content if path.suffix == ".md" else json.loads(json.dumps(content)), path.name)
        self.assertIn(f"Generated on {day}", (provenance.REPORTS / "README.md").read_text("utf-8"))

    def test_check_fails_only_on_errors(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "x.json"
            def run(data, *args): path.write_text(json.dumps(data), "utf-8"); return quality.main([str(path), f"--today={TODAY}", *args])
            with contextlib.redirect_stdout(io.StringIO()), mock.patch.object(quality, "SOURCES", REGISTER):
                warns = make(rules=[]); self.assertGreater(quality.report(warns, registry=REGISTER, today=TODAY)["severity"]["warning"], 0); self.assertEqual(run(warns, "--check"), 0)
                bad = make(sources=("held",)); self.assertEqual(run(bad, "--check"), 1); self.assertEqual(run(bad), 0); self.assertEqual(run(bad, "--write"), 2, "one file cannot make the whole summary")

    def test_the_build_writes_reports_and_leaves_the_data_alone(self):
        """write_sidecars is what build.py calls last. Held releases are reported apart, in the folder git ignores."""
        with tempfile.TemporaryDirectory() as temp:
            data, held, staging, reports = (Path(temp) / n for n in ("data", "data/held", "staging", "reports")); held.mkdir(parents=True); staging.mkdir()
            (data / "a.json").write_text(json.dumps(sample.medicine()), "utf-8"); (held / "b.json").write_text(json.dumps(make("secret", sources=("held",))), "utf-8"); (held / "review.json").write_text('{"secret": [{"kind": "k", "subject": "s", "detail": "d", "source": "held"}]}')
            before = {p: p.read_bytes() for p in Path(temp).rglob("*.json")}; line = provenance.Lineage(); line.changed("sites", "a", "name", "x", "y", "r")
            with mock.patch.multiple(quality, DATA=data, HELD=held, STAGING=staging, REPORTS=reports, SOURCES=REGISTER), mock.patch.object(validate, "STAGING", staging): saved = quality.write_sidecars([("secret", True, line), ("med-sample", False, line)], TODAY)
            self.assertEqual({p: p.read_bytes() for p in before}, before)
            self.assertEqual(sorted(p.name for p in reports.iterdir()), ["README.md", "between-releases.json", "med-sample.lineage.json", "med-sample.quality.json"])
            self.assertEqual(sorted(p.name for p in (held / "reports").iterdir()), ["README.md", "between-releases.json", "secret.lineage.json", "secret.quality.json"]); self.assertEqual(len(saved), 8)
            for path in reports.iterdir(): self.assertNotIn("secret", path.read_text("utf-8"), "nothing about a held release is in the folder that is committed")
            self.assertEqual(json.loads((held / "reports/secret.quality.json").read_text("utf-8"))["review"], {"k": 1})

    def test_a_builder_may_hand_over_its_lineage_or_not(self):
        """build.py itself, with the made-up releases in place of the builders that need downloads."""
        import build
        with tempfile.TemporaryDirectory() as temp:
            data, line = Path(temp) / "data", provenance.Lineage()
            builders = [("medicine-sample.json", False, lambda: (sample.medicine(), [])), ("dentistry-sample.json", False, lambda: (sample.dentistry(), [], line))]
            with mock.patch.multiple(build, RELEASES=builders, DATA=data, HELD=data / "held"), mock.patch.object(build.stamp, "stamp", lambda: "v"), mock.patch.object(build.quality, "write_sidecars", return_value=[]) as after, contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(build.main(), 0)
            after.assert_called_once_with([("den-sample", False, line)])
            for name, *_ in builders: self.assertEqual((data / name).read_bytes(), (ROOT / "pathways/data" / name).read_bytes())
            self.assertEqual(sorted(p.name for p in data.glob("*.json")), ["dentistry-sample.json", "index.json", "medicine-sample.json", "review.json"])

    def test_the_summary_uses_no_words_about_chance(self):
        self.assertNotRegex((provenance.REPORTS / "README.md").read_text("utf-8").lower(), r"\b(chance|likely|likelihood|probability|odds)\b|—")


if __name__ == "__main__":
    unittest.main()
