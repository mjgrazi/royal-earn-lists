"""Parse the text of Royal Caribbean casino earn-list PDFs.

Created by Mike Graziano
"""

import re
import subprocess
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

MINIMUM_COLUMNS = 7
TIER_CODE = re.compile(r"\b\d{4}[ACD]\w+")
POINTS = re.compile(r"([\d,]+)\s+Points")
NIGHTS = re.compile(r"^(\d+)(?: Night|n\b)")
BONUS = re.compile(r"^\$[\d,]+ FreePlay$", re.IGNORECASE)
ONBOARD_CREDIT = re.compile(r"^\$[\d,]+$")


@dataclass
class Sailing:
    ship: str
    port: str
    date: str
    itinerary: str
    nights: int | None
    room: str
    offer: str
    bonus: str = ""
    obc: str = ""


@dataclass
class TierResult:
    taxes: str
    offer_name: str
    sailings: list[Sailing] = field(default_factory=list)
    issues: list[str] = field(default_factory=list)


def extract_text(pdf: Path) -> str:
    """Return layout-preserving text for a PDF."""
    completed = subprocess.run(
        ["pdftotext", "-layout", "-enc", "UTF-8", str(pdf), "-"],
        check=True,
        capture_output=True,
        timeout=120,
    )
    return completed.stdout.decode("utf-8")


def parse_index(text: str) -> dict[str, int]:
    """Map each tier code to its points, pairing code lines with the next points line."""
    points_by_code: dict[str, int] = {}
    pending: list[str] = []
    for line in text.splitlines():
        codes = TIER_CODE.findall(line)
        if codes:
            pending = codes
            continue
        values = POINTS.findall(line)
        if values and pending:
            if len(values) != len(pending):
                raise ValueError(f"Index pairs {pending} with {values}")
            points_by_code.update(
                (code, int(value.replace(",", ""))) for code, value in zip(pending, values)
            )
            pending = []
    if pending:
        raise ValueError(f"Index has no points for {pending}")
    return points_by_code


def _unique(values) -> list[str]:
    return list(dict.fromkeys(" ".join(value.split()) for value in values))


def _parse_row(line: str) -> Sailing:
    columns = re.split(r"\s{2,}", line)
    if len(columns) < MINIMUM_COLUMNS:
        raise ValueError(f"{len(columns)} columns")
    _, ship, port, date, itinerary, *rest = columns
    sail_date = datetime.strptime(date, "%B %d, %Y").date().isoformat()

    bonus = obc = ""
    descriptions = []
    for value in rest:
        if BONUS.match(value) and not bonus:
            bonus = value
        elif ONBOARD_CREDIT.match(value) and not obc:
            obc = value
        else:
            descriptions.append(value)
    if len(descriptions) != 2:
        raise ValueError(f"unexpected columns {descriptions}")
    room, offer = descriptions

    nights = NIGHTS.match(itinerary)
    return Sailing(
        ship=ship.replace("®", "").strip(),
        port=port,
        date=sail_date,
        itinerary=itinerary,
        nights=int(nights[1]) if nights else None,
        room=room,
        offer=offer.title(),
        bonus=bonus,
        obc=obc,
    )


def parse_tier(code: str, text: str) -> TierResult:
    """Parse one tier PDF, recording rows that do not fit the expected columns."""
    result = TierResult(
        taxes=" | ".join(_unique(re.findall(r"JUST PAY BETWEEN[^\n]*?FEES", text))),
        offer_name=" / ".join(_unique(line for line in text.splitlines() if "CRUISE FARE" in line)),
    )
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not re.match(rf"{re.escape(code)}\b", line):
            continue
        try:
            result.sailings.append(_parse_row(line))
        except ValueError as error:
            result.issues.append(f"{code}: {error}: {line}")
    return result
