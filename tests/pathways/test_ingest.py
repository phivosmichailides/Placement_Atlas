"""What a release may hold, where it came from, and what was changed on the way in. No network and no downloaded files."""
import contextlib, copy, io, json, sys, tempfile, unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/pathways"))
import common, fetch, sample, validate  # noqa: E402
from ingest import provenance, spec  # noqa: E402

NOTE = "The site refuses automated reading. Read in a browser."
PUBLIC = [p for p in sorted((ROOT / "pathways/data").glob("*.json")) if p.name not in ("index.json", "review.json")]


def source(reuse="facts-and-links", **more):
    return {"title": "T", "publisher": "P", "url": "https://a.example/x", "cycle": "2027", "format": "html", "licence": "none-stated", "reuse": reuse, **more}


REGISTER = {"web": source(), "open": source("publish"), "held": source("hold"), "odd": source("perhaps"), "hand": source(accessNote=NOTE, verifiedOn="2026-12-20")}


def listed(source_id):
    meta = {k: v for k, v in REGISTER[source_id].items() if k in ("title", "publisher", "url", "cycle", "licence")}
    return {**meta, "retrieved": None, "sha256": None, "accessNote": NOTE, "verifiedOn": "2026-12-20"} if source_id == "hand" else {**meta, "retrieved": "2026-12-24", "sha256": "a" * 64}


def platform(*sources, **tables):
    """A small, valid release that uses the tables every profession shares."""
    base = {"schemaVersion": 1, "release": {"id": "t", "profession": "dentistry", "pathway": "dft", "cycle": "2027", "title": "T", "dataStatus": "provisional", "country": "GB", "entryYear": 2027, "supersedes": None},
            "sources": {s: listed(s) for s in ("open", *sources)}, "stages": [{"id": "s1", "pathway": "dft", "order": 1, "label": "Rank", "src": "open"}],
            "regions": [{"id": "r1", "name": "Wales", "kind": "nation", "nation": "Wales", "src": "open"}, {"id": "r2", "name": "Gwent", "kind": "area", "nation": "Wales", "parent": "r1", "src": "open"}],
            "employers": [{"id": "e1", "name": "E", "src": "open"}], "sites": [{"id": "p1", "name": "S", "lat": 51.6, "lng": -3.0, "precision": "town", "src": "open"}],
            "items": [{"id": "i1", "kind": "scheme", "title": "I", "regionId": "r2", "employerId": "e1", "places": 0, "startDate": "2027-09-01", "details": {}, "src": "open"}],
            "rotations": [{"itemId": "i1", "order": 1, "setting": "Practice", "weeks": 52, "siteId": "p1", "siteBasis": "stated"}], "itemSites": [{"itemId": "i1", "siteId": "p1"}],
            "compensation": [{"id": "c1", "pathway": "dft", "basis": "salary", "amount": 1, "currency": "GBP", "period": "year", "src": "open"}], "hours": [{"itemId": "i1", "weekly": 35, "src": "open"}],
            "eligibility": [{"id": "q1", "itemId": "i1", "rule": "R", "value": "unknown", "src": "open"}],
            "conflicts": [{"id": "x1", "subject": "I", "field": "startDate", "values": [{"value": "2027-09-01", "src": "open"}, {"value": "2027-09-02", "src": "open"}]}]}
    return {**base, **tables}


class Releases(unittest.TestCase):
    def setUp(self): self.enterContext(mock.patch.object(validate, "SOURCES", REGISTER | common.SOURCES))

    def says(self, data, part, **where):
        found = validate.check_data(data, **where)
        self.assertTrue(any(part in p for p in found), f"{part!r} is not in {found}")

    def test_a_release_that_uses_every_shared_table_passes(self):
        self.assertEqual(validate.check_data(platform()), [])

    def test_pay_is_for_one_option_or_for_one_pathway(self):
        pay = platform()["compensation"][0]; both, neither = {**pay, "itemId": "i1"}, {k: v for k, v in pay.items() if k != "pathway"}
        self.says(platform(compensation=[both]), "not both"); self.says(platform(compensation=[neither]), "neither which option nor which pathway")
        self.assertEqual([m for *_, m in spec.problems(platform(compensation=[{**neither, "itemId": "i1"}]))], [])

    def test_a_past_fact_about_a_scheme_needs_a_scheme_a_year_and_a_source(self):
        fact = {"id": "f", "schemeId": "den:dft:ni:northern-ireland", "year": "2026", "src": "open"}; self.assertEqual(validate.check_data(platform(schemeFacts=[fact])), [])
        self.says(platform(schemeFacts=[{**fact, "schemeId": "zz"}]), "unknown scheme zz"); self.says(platform(schemeFacts=[{k: v for k, v in fact.items() if k != "year"}]), "no year"); self.says(platform(schemeFacts=[{**fact, "studyDay": ""}]), "blank; leave it out")

    def test_a_missing_required_field_is_reported_and_never_stops_the_check(self):
        for make in (sample.medicine, sample.dentistry, platform, lambda: json.loads((ROOT / "pathways/data/medicine.json").read_text("utf-8")), lambda: json.loads((ROOT / "pathways/data/dentistry.json").read_text("utf-8"))):
            good = make()
            for name, table in spec.TABLES.items():
                if not good.get(name): continue
                for field in table.fields:
                    data = copy.deepcopy(good); data[name][0].pop(field, None); found = validate.check_data(data)
                    if table.fields[field].required: self.assertTrue(any(f"no {'source' if field == 'src' else field}" in p for p in found), f"{name}.{field}: {found}")

    def test_a_value_of_the_wrong_kind_is_reported_and_never_stops_the_check(self):
        for make in (sample.medicine, sample.dentistry, platform):
            good = make()
            for name, table in spec.TABLES.items():
                if not good.get(name): continue
                for field in table.fields:
                    for wrong in ([[]], {"a": 1}, 7.5, True, "x"):
                        if spec.right_kind(table.fields[field].kind, wrong): continue
                        data = copy.deepcopy(good); data[name][0][field] = wrong
                        self.assertTrue(any(f"{field} should be" in p for p in validate.check_data(data)), f"{name}.{field} = {wrong}")
                self.assertTrue(validate.check_data({**good, name: "x"})); self.assertTrue(validate.check_data({**good, name: ["x"]}))
                for inner in table.nested: self.assertTrue(validate.check_data({**good, name: [{**good[name][0], inner: [3]}]}))
        for broken in ([], {}, {"release": {}}, {"release": []}, {"release": {}, "sources": []}, {"release": {}, "sources": {"a": 1}}): self.assertTrue(validate.check_data(broken))

    def test_rules_and_scheme_practice_links_need_a_known_source_and_known_records(self):
        data = platform(rules=[{"id": "a", "text": "T", "src": "nowhere"}]); self.says(data, "a: no source")
        data = platform(rules=[{"id": "a", "text": "T"}]); self.says(data, "a: no source")
        data = platform(rules=[{"id": "a", "text": "T", "src": "open"}] * 2); self.says(data, "used twice")
        for change, part in (({"src": "nowhere"}, "no source"), ({"schemeId": "nowhere"}, "unknown scheme nowhere"), ({"practiceId": "nowhere"}, "nowhere: unknown practice")):
            data = sample.dentistry(); data["schemePractices"][0].update(change); self.says(data, part)

    def test_a_held_list_can_point_to_the_published_release_for_its_school(self):
        real = json.loads((ROOT / "pathways/data/medicine.json").read_text("utf-8"))["schools"][0]["id"]
        make = lambda school: {"schemaVersion": 1, "release": {"id": "t", "profession": "medicine", "pathway": "ukfp", "cycle": "2027", "title": "T", "dataStatus": "provisional"}, "sources": {"web": listed("web")},
                               "groups": [{"id": "g", "schoolId": school, "name": "G", "programmeCount": 0, "src": "web"}]}
        self.assertEqual(validate.check_data(make(real), held=True), []); self.says(make("med:nowhere"), "unknown school med:nowhere", held=True)
        self.says(make("med:sample:school"), "unknown school", held=True)

    def test_every_kind_of_bad_link_and_value_in_the_shared_tables_is_reported(self):
        for name, change, part in (("stages", {"pathway": "ukfp"}, "unknown pathway"), ("regions", {"parent": "zz"}, "unknown region"), ("items", {"employerId": "zz"}, "unknown employer"), ("rotations", {"itemId": "zz"}, "unknown item"),
                                   ("itemSites", {"siteId": "zz"}, "unknown site"), ("rotations", {"siteBasis": "unknown"}, "site basis does not match"), ("compensation", {"amountMax": 0.5}, "below the bottom"), ("compensation", {"pathway": None}, "pathway is blank"),
                                   ("compensation", {"currency": "£"}, "unknown currency"), ("hours", {"weekly": 169}, "weekly cannot be 169"), ("hours", {"weekly": 0}, "weekly cannot be 0"), ("compensation", {"amount": 0}, "amount cannot be 0"), ("compensation", {"itemId": "i1"}, "not both"),
                                   ("eligibility", {"value": "maybe"}, "unknown value maybe"), ("eligibility", {"value": "text"}, "there is none"), ("regions", {"parent": "r2"}, "cannot be inside r2"), ("items", {"places": -1}, "places cannot be -1"), ("items", {"startDate": "2027-02-30"}, "bad date"),
                                   ("sites", {"lng": None}, "half of a point"), ("sites", {"precision": "unmapped"}, "marked as not mapped"), ("sites", {"lat": 40.0}, "point is outside the UK"), ("conflicts", {"values": []}, "at least two values")):
            data = platform(); data[name][0].update(change); self.says(data, part)

    def test_one_place_in_an_order_is_never_used_twice(self):
        for name, part in (("rotations", "two rotations in one slot"), ("stages", "two stages in one slot"), ("itemSites", "the same site twice"), ("hours", "two records of hours")):
            data = platform(); data[name].append(copy.deepcopy(data[name][0])); self.says(data, part)

    def test_a_gap_is_left_out_and_never_filled_in(self):
        for filler in ("", " ", None, "Unknown", "TBC", "n/a"):
            data = platform(); data["items"][0]["originalId"] = filler; self.assertTrue(validate.check_data(data), filler)
        data = platform(); data["items"][0]["places"] = 0; self.assertEqual(validate.check_data(data), [], "no places is a real answer")
        data = platform(); del data["items"][0]["places"]; self.assertEqual(validate.check_data(data), [])

    def test_the_six_to_nine_rule_is_for_medicine_only(self):
        self.assertEqual(spec.POSTS, {"medicine": (6, 9)})
        data = sample.medicine(); data["programmes"][0]["posts"].pop(); self.says(data, "5 placements")

    def test_one_profession_never_uses_the_tables_of_another(self):
        self.says({**sample.dentistry(), "schools": sample.medicine()["schools"]}, "schools: not used for dentistry")
        self.says({**sample.medicine(), "schemes": sample.dentistry()["schemes"]}, "schemes: not used for medicine")

    def test_ranks_for_a_very_small_group_are_refused(self):
        data = sample.dentistry(); data["schemes"][0]["history"] = {"2025": {"accepted": 4, "last": 9}}; self.says(data, "very small group")
        data["schemes"][0]["history"] = {"2025": {"accepted": 4}}; self.assertEqual(validate.check_data(data), [])

    def test_contact_details_are_refused(self):
        data = platform(); data["items"][0]["details"] = {"ask": ["someone@trust.example.uk"]}; self.says(data, "email address")

    def test_only_a_note_and_a_checked_date_can_stand_in_for_a_fingerprint(self):
        good = platform("hand"); self.assertEqual(validate.check_data(good), [])
        for change in ({"verifiedOn": None}, {"verifiedOn": "soon"}, {"accessNote": ""}, {"accessNote": None}, {"sha256": "a" * 64}, {"retrieved": "2026-12-24"}, {"firstRetrieved": "2026-12-24"}):
            data = copy.deepcopy(good); data["sources"]["hand"].update(change); self.assertTrue(validate.check_data(data), change)
        data = platform("web"); data["sources"]["web"].update(accessNote=NOTE, verifiedOn="2026-12-20", sha256=None, retrieved=None); self.says(data, "not registered as read by hand")
        for change in ({"sha256": None}, {"retrieved": None}, {"sha256": "x"}):
            data = platform("web"); data["sources"]["web"].update(change); self.assertTrue(validate.check_data(data), change)


class Staging(unittest.TestCase):
    """Staging is public to anyone who switches it on, so it follows the public rules."""

    def setUp(self): self.enterContext(mock.patch.object(validate, "SOURCES", REGISTER))

    def in_folder(self, data, folder="staging", inside=False):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / folder / "x.json"; path.parent.mkdir(); path.write_text(json.dumps(data), "utf-8")
            if not inside: return validate.check(path)
            with contextlib.chdir(path.parent): return validate.check("x.json")

    def test_a_hold_source_in_staging_is_refused(self):
        data = platform("held")
        for inside in (False, True): self.assertTrue(any("may not be published" in p for p in self.in_folder(data, inside=inside)))
        self.assertEqual(self.in_folder(data, "held"), [], "a held release may use one")

    def test_a_source_nobody_has_cleared_is_refused(self):
        self.assertTrue(any("whether it may be reused" in p for p in self.in_folder(platform("odd"))))
        self.assertEqual(self.in_folder(platform("web")), [])

    def test_a_real_list_of_programmes_or_practices_is_refused(self):
        practice = {"id": "den:practice:x", "name": "X", "precision": "unmapped", "src": "open"}
        self.assertTrue(any("may not be published without permission" in p for p in self.in_folder(platform(practices=[practice]))))
        self.assertEqual(self.in_folder(platform(practices=[practice]), "held"), [])
        medicine = sample.medicine(); medicine["release"]["dataStatus"] = "provisional"; self.assertTrue(any("list of programmes" in p for p in self.in_folder(medicine)))
        self.assertEqual(self.in_folder(sample.dentistry()), [], "made-up lists are allowed")

    def test_the_general_table_is_not_a_way_round_that(self):
        data = platform("web"); data["items"][0].update(kind="training practice", src="web"); self.assertTrue(any("may not be published without permission" in p for p in self.in_folder(data)))
        data["items"][0]["src"] = "open"; self.assertEqual(self.in_folder(data), [], "the source may be republished")

    def test_calling_a_real_release_fictional_is_not_a_way_round_that(self):
        data = platform("held"); data["release"]["dataStatus"] = "fictional"; self.assertTrue(any("is real, and this release is fictional" in p for p in self.in_folder(data)))

    def test_the_staging_index_lists_what_is_there(self):
        self.assertEqual(validate.check_index(), [])
        with tempfile.TemporaryDirectory() as temp:
            folder, index = Path(temp), Path(temp) / "index.json"; self.assertTrue(validate.check_index(folder))
            index.write_text('{"releases": []}'); self.assertEqual(validate.check_index(folder), [])
            data = platform(); (folder / "a.json").write_text(json.dumps(data)); self.assertTrue(validate.check_index(folder))
            row = {"file": "a.json", **{k: data["release"][k] for k in ("id", "profession", "cycle", "title", "dataStatus")}}
            index.write_text(json.dumps({"releases": [row]})); self.assertEqual(validate.check_index(folder), [])
            index.write_text(json.dumps({"releases": [{**row, "dataStatus": "confirmed"}]})); self.assertTrue(validate.check_index(folder))
            index.write_text(json.dumps({"releases": [row], "programmes": []})); self.assertTrue(validate.check_index(folder))

    def test_staging_is_checked_when_no_file_is_named(self):
        with tempfile.TemporaryDirectory() as temp:
            (Path(temp) / "index.json").write_text('{"releases": []}'); out = io.StringIO()
            with mock.patch.multiple(validate, STAGING=Path(temp), SOURCES=common.SOURCES), contextlib.redirect_stdout(out):
                self.assertEqual(validate.main([]), 0); (Path(temp) / "bad.json").write_text('{"release": {}}'); self.assertEqual(validate.main([]), 1)
            self.assertIn("FAIL staging/bad.json", out.getvalue())


class Provenance(unittest.TestCase):
    def test_sources_of_the_published_releases_are_rebuilt_byte_for_byte(self):
        for path in PUBLIC:
            data = json.loads(path.read_text("utf-8"))
            if data["release"]["dataStatus"] != "fictional": self.assertEqual(json.dumps(common.source_entries(data["sources"])), json.dumps(data["sources"]), path.name)

    def test_extra_source_fields_are_published_only_when_set(self):
        lock = {"web": {"retrieved": "2026-12-24", "sha256": "a" * 64}, "hand": {"retrieved": "2026-12-24", "sha256": "a" * 64}}
        register = {**REGISTER, "full": source("publish", licenceUrl="https://a.example/l", attribution="Contains A.", verifiedOn="2026-12-20", verifiedBy="second reader")}
        with mock.patch.object(common, "SOURCES", register), mock.patch.object(common, "load_lock", lambda: lock):
            out = common.source_entries(["web", "hand", "full"])
            self.assertEqual(list(out["web"]), ["title", "publisher", "url", "cycle", "licence", "retrieved", "sha256"])
            self.assertEqual([out["full"][k] for k in ("reuse", "licenceUrl", "attribution", "verifiedOn", "verifiedBy")], ["publish", "https://a.example/l", "Contains A.", "2026-12-20", "second reader"])
            self.assertEqual((out["hand"]["sha256"], out["hand"]["retrieved"], out["hand"]["accessNote"]), (None, None, NOTE), "a page read by a person never borrows a fingerprint")
            self.assertEqual(list(provenance.source_problems("hand", out["hand"], register["hand"])), [])
            lock["web"]["firstRetrieved"] = "2026-12-01"; self.assertEqual(common.source_entries(["web"])["web"]["firstRetrieved"], "2026-12-01")

    def test_the_lock_keeps_the_first_date_and_an_earlier_fingerprint(self):
        old = {"retrieved": "2026-12-24", "sha256": "s1", "content": "c1", "bytes": 1}; before = copy.deepcopy(old)
        same = provenance.lock_entry(old, "2026-12-30", "s2", "c1", 2)
        self.assertEqual(same, {"retrieved": "2026-12-30", "sha256": "s2", "content": "c1", "bytes": 2, "firstRetrieved": "2026-12-24", "checked": "2026-12-30"})
        moved = provenance.lock_entry(same, "2027-01-05", "s3", "c2", 3); self.assertEqual(moved["firstRetrieved"], "2027-01-05")
        self.assertEqual(moved["history"], [{"from": "2026-12-24", "to": "2026-12-30", "sha256": "s2"}])
        again = provenance.lock_entry(moved, "2027-02-01", "s4", "c3", 3); self.assertEqual(again["history"][:1], moved["history"]); self.assertEqual(len(again["history"]), 2)
        self.assertEqual(old, before); self.assertNotIn("history", provenance.lock_entry({}, "2027-01-01", "s", "c", 1))

    def run_fetch(self, folder, args, body):
        raw = lambda s: Path(folder) / f"{s}.html"
        with mock.patch.multiple(fetch, SOURCES=REGISTER, LOCK=Path(folder) / "lock.json", RAW=Path(folder), raw_path=raw, get=body, page_text=lambda s: raw(s).read_text(),
                                 load_lock=lambda: json.loads((Path(folder) / "lock.json").read_text()) if (Path(folder) / "lock.json").exists() else {}), contextlib.redirect_stdout(io.StringIO()) as out:
            return fetch.main(args), out.getvalue()

    def test_a_look_without_saving_writes_nothing_to_the_lock(self):
        with tempfile.TemporaryDirectory() as folder:
            lock = Path(folder) / "lock.json"
            self.run_fetch(folder, ["--check"], lambda s: b"one"); self.assertFalse(lock.exists())
            self.run_fetch(folder, [], lambda s: b"one"); kept = lock.read_bytes(); self.assertIn("firstRetrieved", json.loads(kept)["web"])
            code, said = self.run_fetch(folder, ["--check"], lambda s: b"two"); self.assertIn("CHANGED web", said); self.assertEqual(lock.read_bytes(), kept)

    def test_a_page_read_by_a_person_is_never_asked_for(self):
        with tempfile.TemporaryDirectory() as folder:
            asked = []; code, said = self.run_fetch(folder, [], lambda s: asked.append(s) or b"one")
            self.assertNotIn("hand", asked); self.assertIn("web", asked); self.assertIn("READ BY HAND hand", said)
        with mock.patch.object(fetch, "SOURCES", REGISTER), self.assertRaisesRegex(RuntimeError, "by a person"): fetch.get("hand")

    def test_lineage_keeps_the_original_value_and_the_rule(self):
        line = provenance.Lineage(); self.assertEqual(line.changed("items", "i1", "title", "GP  ", "GP", "spaces"), "GP")
        line.changed("items", "i1", "title", "GP  ", "GP", "spaces"); line.changed("items", "i1", "kind", "same", "same", "nothing"); line.changed("items", "i1", "places", "0", 0, "number")
        with tempfile.TemporaryDirectory() as folder:
            path = line.write("den-x", folder); self.assertEqual(path.name, "den-x.lineage.json"); saved = json.loads(path.read_text("utf-8"))
            self.assertEqual(saved, {"release": "den-x", "changes": [{"table": "items", "id": "i1", "field": "title", "original": "GP  ", "value": "GP", "rule": "spaces"}, {"table": "items", "id": "i1", "field": "places", "original": "0", "value": 0, "rule": "number"}]})
            for name in ("../x", "a/b", "", ".hidden"):
                with self.assertRaises(ValueError): line.write(name, folder)

    def test_a_review_item_is_unchanged_unless_it_names_a_record(self):
        review = common.Review(); review.add("k", "s", "d", "x"); review.add("k", "s", "d", "x", severity="warning", record_id="r", field="f", rule="u")
        self.assertEqual(json.dumps(review.items[0]), '{"kind": "k", "subject": "s", "detail": "d", "source": "x"}')
        self.assertEqual(review.items[1], {**review.items[0], "severity": "warning", "record_id": "r", "field": "f", "rule": "u"})


if __name__ == "__main__":
    unittest.main()
