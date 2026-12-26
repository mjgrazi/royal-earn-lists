"""Tests for the earn-list parser and refresh pipeline.

Created by Mike Graziano
"""

import json
import sys
import tempfile
import unittest
from datetime import date, datetime, timezone
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parents[1]))

import refresh as updater
from parser import parse_index, parse_tier

INDEX = """
2612AVIP1                           2612A01
 70,000 Points                        25,000 Points

2612A02A                  `           2612A10
 9,000  Points                          400 Points
"""
ROW = "  2612A01   Oasis Of The Seas®   Miami, Florida   {date}   {itinerary}   {tail}\n"
STANDARD = ROW.format(
    date="January 10, 2027",
    itinerary="3 Night Bahamas & Perfect Day Cruise",
    tail="Balcony - GTY   Cruise fare for 2 guests   $1,000 FreePlay   $50",
)
FOOTER = "JUST PAY BETWEEN $34.00 AND $371.18 IN TAXES AND FEES\n"


class ParserTests(unittest.TestCase):
    def test_index_pairs_codes_with_points(self):
        self.assertEqual(
            parse_index(INDEX),
            {"2612AVIP1": 70000, "2612A01": 25000, "2612A02A": 9000, "2612A10": 400},
        )

    def test_index_rejects_unpaired_codes(self):
        with self.assertRaises(ValueError):
            parse_index("2612A01   2612A02\n 25,000 Points\n")

    def test_standard_row(self):
        result = parse_tier("2612A01", "CRUISE FARE FOR 2\n" + STANDARD + FOOTER + FOOTER)
        sailing = result.sailings[0]
        self.assertEqual((sailing.ship, sailing.date, sailing.nights), ("Oasis Of The Seas", "2027-01-10", 3))
        self.assertEqual((sailing.room, sailing.offer), ("Balcony - GTY", "Cruise Fare For 2 Guests"))
        self.assertEqual((sailing.bonus, sailing.obc), ("$1,000 FreePlay", "$50"))
        self.assertEqual(result.taxes, FOOTER.strip())
        self.assertEqual(result.offer_name, "CRUISE FARE FOR 2")

    def test_bonus_position_and_absence_do_not_shift_columns(self):
        early = ROW.format(date="May 1, 2027", itinerary="7n Cruise", tail="$200 FreePlay   Interior   Cruise Fare For 1 Guest   $25")
        absent = ROW.format(date="May 1, 2027", itinerary="7n Cruise", tail="Interior   Cruise Fare For 1 Guest   $25")
        neither = ROW.format(date="May 1, 2027", itinerary="7n Cruise", tail="Interior   Cruise Fare For 1 Guest")
        found = parse_tier("2612A01", early + absent + neither).sailings
        self.assertEqual([(s.room, s.bonus, s.obc) for s in found], [("Interior", "$200 FreePlay", "$25"), ("Interior", "", "$25"), ("Interior", "", "")])

    def test_missing_nights_stay_blank(self):
        row = ROW.format(date="May 1, 2027", itinerary="Mystery Cruise", tail="Interior   Cruise Fare For 1 Guest")
        self.assertIsNone(parse_tier("2612A01", row).sailings[0].nights)

    def test_malformed_rows_become_issues(self):
        result = parse_tier("2612A01", "  2612A01   Oasis   Miami\n" + STANDARD.replace("January", "Janvier"))
        self.assertEqual((len(result.sailings), len(result.issues)), (0, 2))


class RefreshTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.data = Path(folder.name)
        self.posted = {"2612A": INDEX, "2612A01": STANDARD + STANDARD.replace("January 10", "January 17")}
        self.downloads = 0
        self.outage = False
        for name, replacement in (("probe", self.probe), ("download_text", self.download)):
            patcher = patch.object(updater, name, replacement)
            patcher.start()
            self.addCleanup(patcher.stop)

    def probe(self, code):
        if self.outage:
            raise updater.RefreshError(f"{code}: timed out")
        return {"size": len(self.posted[code]), "etag": ""} if code in self.posted else None

    def download(self, code):
        self.downloads += 1
        return self.posted[code]

    def run_refresh(self, day=date(2026, 12, 26), hour=1, force=False):
        return updater.refresh(self.data, day, datetime(2026, 12, 26, hour, tzinfo=timezone.utc), force)

    def manifest(self):
        return json.loads((self.data / "manifest.json").read_text())

    def test_month_window_crosses_years(self):
        self.assertEqual(updater.month_window(date(2026, 12, 31)), ["2612", "2701"])
        self.assertEqual(updater.month_window(date(2027, 1, 1)), ["2701", "2702"])
        self.assertEqual(updater.month_window(date(2026, 11, 30)), ["2611", "2612"])

    def test_counts_merge_dates(self):
        self.assertEqual(self.run_refresh(), [])
        entry = self.manifest()["lists"][0]
        self.assertEqual((entry["offers"], entry["sailings"], entry["mergedRows"]), (2, 2, 1))

    def test_unchanged_sources_only_advance_last_checked(self):
        self.run_refresh()
        before, downloads = self.manifest(), self.downloads
        self.run_refresh(hour=5)
        self.assertEqual((self.manifest(), self.downloads), (before, downloads))
        self.assertIn("T05:", json.loads((self.data / "status.json").read_text())["lastChecked"])

    def test_force_downloads_again_without_a_spurious_update(self):
        self.run_refresh()
        before, downloads = self.manifest(), self.downloads
        self.assertEqual(self.run_refresh(hour=5, force=True), [])
        self.assertGreater(self.downloads, downloads)
        self.assertEqual(self.manifest(), before)

    def test_outage_keeps_existing_data(self):
        self.run_refresh()
        before = self.manifest()
        self.outage = True
        self.assertTrue(self.run_refresh())
        self.assertEqual(self.manifest(), before)
        self.assertTrue((self.data / "2612A.json").exists())

    def test_unparseable_or_missing_tier_keeps_existing_data(self):
        self.run_refresh()
        before = (self.data / "2612A.json").read_text()
        self.posted["2612A01"] = "a different layout"
        self.assertTrue(self.run_refresh())
        del self.posted["2612A01"]
        self.assertTrue(self.run_refresh())
        self.assertEqual((self.data / "2612A.json").read_text(), before)

    def test_rollover_drops_older_months(self):
        self.run_refresh()
        self.posted = {"2701A": INDEX.replace("2612", "2701"), "2701A01": STANDARD.replace("2612", "2701")}
        self.assertEqual(self.run_refresh(day=date(2027, 1, 1)), [])
        self.assertEqual([entry["id"] for entry in self.manifest()["lists"]], ["2701A"])
        self.assertFalse((self.data / "2612A.json").exists())


if __name__ == "__main__":
    unittest.main()
