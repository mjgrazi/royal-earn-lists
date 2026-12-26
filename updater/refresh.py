"""Refresh the published earn-list data from Royal Caribbean's public PDFs.

Created by Mike Graziano
"""

import argparse
import json
import re
import sys
import tempfile
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from parser import Sailing, TierResult, extract_text, parse_index, parse_tier

BASE_URL = "https://www.royalcaribbean.com/content/dam/royal/resources/pdf/casino/offers"
LETTERS = ("A", "C", "D")
TIERS = ("VIP1", "VIP2", "01", "02", "02A", "03", "03A", "04", "05", "06", "07", "08", "09", "10")
FORMAT_VERSION = 1
TIMEOUT_SECONDS = 40
ATTEMPTS = 4
WORKERS = 5
MAXIMUM_ISSUE_RATIO = 0.02
DICTIONARY_FIELDS = ("ship", "port", "itinerary", "room", "offer", "bonus", "obc")


class RefreshError(Exception):
    """A list could not be refreshed and its previous data should be kept."""


def month_window(today: date) -> list[str]:
    """Return the current and next month in YYMM form."""
    following = date(today.year + today.month // 12, today.month % 12 + 1, 1)
    return [today.strftime("%y%m"), following.strftime("%y%m")]


def request(code: str, headers: dict[str, str]):
    """Fetch a PDF response as (headers, body), or None when it is not posted."""
    target = urllib.request.Request(
        f"{BASE_URL}/{code}.pdf", headers={"User-Agent": "Mozilla/5.0", **headers}
    )
    for attempt in range(ATTEMPTS):
        try:
            with urllib.request.urlopen(target, timeout=TIMEOUT_SECONDS) as response:
                return response.headers, response.read()
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
            failure = error
        except OSError as error:
            failure = error
        if attempt < ATTEMPTS - 1:
            time.sleep(2**attempt)
    raise RefreshError(f"{code}: {failure}")


def probe(code: str) -> dict | None:
    """Return the size and ETag of a posted PDF, or None when it is not posted."""
    response = request(code, {"Range": "bytes=0-0"})
    if response is None:
        return None
    headers, _ = response
    content_range = re.search(r"/(\d+)$", headers.get("Content-Range", ""))
    size = content_range[1] if content_range else headers.get("Content-Length", "0")
    return {"size": int(size), "etag": headers.get("ETag", "").strip('"')}


def download_text(code: str) -> str:
    """Download a PDF and return its text."""
    response = request(code, {})
    if response is None or not response[1].startswith(b"%PDF"):
        raise RefreshError(f"{code}: download was not a PDF")
    with tempfile.TemporaryDirectory() as folder:
        pdf = Path(folder) / "list.pdf"
        pdf.write_bytes(response[1])
        return extract_text(pdf)


def encode_list(list_id: str, points: dict[str, int], tiers: dict[str, TierResult]) -> dict:
    """Encode a list with repeated strings replaced by dictionary positions."""
    positions: dict[str, dict[str, int]] = {name: {} for name in DICTIONARY_FIELDS}

    def encode(tier_index: int, sailing: Sailing) -> list:
        values = [
            positions[name].setdefault(getattr(sailing, name), len(positions[name]))
            for name in DICTIONARY_FIELDS
        ]
        return [tier_index, sailing.date, sailing.nights, *values]

    rows = [
        encode(index, sailing)
        for index, tier in enumerate(tiers.values())
        for sailing in tier.sailings
    ]
    return {
        "id": list_id,
        "tiers": [
            {
                "code": code,
                "points": points.get(code),
                "taxes": tier.taxes,
                "offerName": tier.offer_name,
                "pdf": f"{BASE_URL}/{code}.pdf",
            }
            for code, tier in tiers.items()
        ],
        "dictionaries": {name: list(entries) for name, entries in positions.items()},
        "columns": ["tier", "date", "nights", *DICTIONARY_FIELDS],
        "rows": rows,
    }


def summarize(encoded: dict, issues: list[str], sources: dict) -> dict:
    """Build the manifest entry shown on the list picker."""
    rows = encoded["rows"]
    ship_column = encoded["columns"].index("ship")
    port_column = encoded["columns"].index("port")
    return {
        "id": encoded["id"],
        "month": encoded["id"][:4],
        "letter": encoded["id"][4],
        "offers": len(rows),
        "sailings": len({(row[1], row[ship_column], row[port_column]) for row in rows}),
        "mergedRows": len({(row[0], *row[2:]) for row in rows}),
        "issues": issues,
        "sources": sources,
    }


def build_list(list_id: str, sources: dict) -> tuple[dict, dict]:
    """Download and parse every posted PDF for a list."""
    if list_id not in sources:
        raise RefreshError(f"{list_id}: the points index is not posted")
    codes = [f"{list_id}{tier}" for tier in TIERS if f"{list_id}{tier}" in sources]
    if not codes:
        raise RefreshError(f"{list_id}: no tier PDFs are posted")
    with ThreadPoolExecutor(WORKERS) as pool:
        texts = dict(zip([list_id, *codes], pool.map(download_text, [list_id, *codes])))

    points = parse_index(texts[list_id])
    tiers = {code: parse_tier(code, texts[code]) for code in codes}
    issues = [issue for tier in tiers.values() for issue in tier.issues]
    for code, tier in tiers.items():
        total = len(tier.sailings) + len(tier.issues)
        if not tier.sailings or len(tier.issues) > total * MAXIMUM_ISSUE_RATIO:
            raise RefreshError(f"{code}: {len(tier.issues)} of {total} rows could not be parsed")
        if code not in points:
            issues.append(f"{code}: no point value in the index")
    encoded = encode_list(list_id, points, tiers)
    return encoded, summarize(encoded, issues, sources)


def refresh_list(list_id: str, previous: dict | None, data: Path) -> dict | None:
    """Return the manifest entry for a list, rebuilding its data when the PDFs changed."""
    codes = [list_id, *(f"{list_id}{tier}" for tier in TIERS)]
    with ThreadPoolExecutor(WORKERS) as pool:
        sources = {code: found for code, found in zip(codes, pool.map(probe, codes)) if found}
    if not sources and previous is None:
        return None
    missing = sorted(set(previous["sources"]) - set(sources)) if previous else []
    if missing:
        raise RefreshError(f"{list_id}: previously posted PDFs are missing: {', '.join(missing)}")
    if previous and previous["sources"] == sources and (data / f"{list_id}.json").exists():
        return previous
    encoded, entry = build_list(list_id, sources)
    (data / f"{list_id}.json").write_text(
        json.dumps(encoded, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
    )
    return entry


def refresh(data: Path, today: date, now: datetime, force: bool = False) -> list[str]:
    """Update the data folder and return the errors for lists that kept older data."""
    data.mkdir(parents=True, exist_ok=True)
    manifest_path = data / "manifest.json"
    manifest = json.loads(manifest_path.read_text("utf-8")) if manifest_path.exists() else {}
    if manifest.get("version") != FORMAT_VERSION:
        manifest = {}
    previous = {entry["id"]: entry for entry in manifest.get("lists", [])}
    timestamp = now.astimezone(timezone.utc).isoformat(timespec="seconds")

    entries: list[dict] = []
    errors: list[str] = []
    for list_id in (month + letter for month in month_window(today) for letter in LETTERS):
        kept = previous.get(list_id)
        try:
            baseline = {**kept, "sources": {code: {} for code in kept["sources"]}} if kept and force else kept
            entry = refresh_list(list_id, baseline, data)
        except (RefreshError, ValueError, OSError) as error:
            errors.append(str(error))
            entry = kept
        except Exception as error:
            errors.append(f"{list_id}: {type(error).__name__}: {error}")
            entry = kept
        if entry:
            entries.append(entry)

    if not entries:
        return errors or ["No earn lists are posted for the current or next month"]

    if entries != manifest.get("lists"):
        updated = {"version": FORMAT_VERSION, "lastUpdated": timestamp, "lists": entries}
        manifest_path.write_text(json.dumps(updated, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    published = {entry["id"] for entry in entries}
    for path in data.glob("[0-9][0-9][0-9][0-9][ACD].json"):
        if path.stem not in published:
            path.unlink()
    status = {"lastChecked": timestamp, "complete": not errors}
    (data / "status.json").write_text(json.dumps(status) + "\n", encoding="utf-8")
    return errors


def main() -> int:
    arguments = argparse.ArgumentParser(description=__doc__)
    arguments.add_argument("--data", type=Path, default=Path("public/data"))
    arguments.add_argument("--force", action="store_true", help="download and parse every PDF again")
    options = arguments.parse_args()
    now = datetime.now(ZoneInfo("America/New_York"))
    errors = refresh(options.data, now.date(), now, options.force)
    for error in errors:
        print(f"::error::{error}")
    manifest = options.data / "manifest.json"
    if manifest.exists():
        for entry in json.loads(manifest.read_text("utf-8"))["lists"]:
            print(f"{entry['id']}: {entry['offers']} offers, {entry['sailings']} sailings, {entry['mergedRows']} merged rows")
            for issue in entry["issues"]:
                print(f"::warning::{issue}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
