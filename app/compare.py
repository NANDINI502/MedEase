"""Compare the printed results of two reports. The language model takes no part in this."""

import re
from decimal import Decimal

from app.ranges import parse_range
from app.rows import Row, read_rows
from app.text import normalise, to_number

# Words that labs add or leave out around the same test name.
OPTIONAL_WORDS = set("serum plasma blood total count level s".split())
SAME_TEST = {
    "haemoglobin": ["hb", "hgb", "hemoglobin"],
    "haematocrit": ["pcv", "hct", "hematocrit"],
    "wbc": ["tlc", "leucocyte", "leukocyte"],
    "platelet": ["plt", "platelets"],
    "sgpt": ["alt"],
    "sgot": ["ast"],
    "triglycerides": ["triglyceride", "tg"],
    "hba1c": ["glycated haemoglobin", "glycated hemoglobin", "glycosylated haemoglobin"],
    "ldl cholesterol": ["ldl"],
    "hdl cholesterol": ["hdl"],
    "fasting glucose": ["fasting sugar", "glucose fasting", "sugar fasting", "fbs"],
    "vitamin d": ["vit d", "25 oh vitamin d", "vitamin d 25 oh"],
    "vitamin b12": ["vit b12", "b12"],
}
ALIASES = {alias: name for name, aliases in SAME_TEST.items() for alias in aliases}


def test_key(name: str) -> str:
    name = re.sub(r"\(.*?\)", " ", normalise(name).lower())
    words = [word for word in re.findall(r"[a-z0-9]+", name) if word not in OPTIONAL_WORDS]
    key = " ".join(words)
    return ALIASES.get(key, key)


def unit_key(unit: str | None) -> str:
    unit = re.sub(r"[µμ]", "u", normalise(unit or "").lower()).replace(" ", "")
    return re.sub(r"^gm(?=/|%)", "g", unit).replace("cumm", "ul")


def by_test(rows: list[Row]) -> dict[str, Row]:
    """One row per test. A test printed twice with different values is left out as unclear."""
    found: dict[str, Row] = {}
    unclear = set()
    for row in rows:
        key = test_key(row.name)
        if key in found and to_number(found[key].value) != to_number(row.value):
            unclear.add(key)
        found.setdefault(key, row)
    return {key: row for key, row in found.items() if key and key not in unclear}


def distance(row: Row) -> Decimal:
    """How far a value lies outside its printed range."""
    low, high, _ = parse_range(row.reference, row.unit)
    value = to_number(row.value)
    return low - value if row.status == "below" else value - high


def change(before: Row, now: Row, same_range: bool) -> str:
    old, new = to_number(before.value), to_number(now.value)
    moved = "same" if new == old else "up" if new > old else "down"
    outside = {"below", "above"}
    if before.status in outside and now.status == "in_range":
        return "into_range"
    if before.status == "in_range" and now.status in outside:
        return "out_of_range"
    if moved == "same":
        return "same"
    if before.status == now.status == "in_range":
        return "still_in_range"
    if not same_range or not {before.status, now.status} <= outside:
        return moved
    if before.status != now.status:
        return "other_side"
    return "closer" if distance(now) < distance(before) else "further"


def compare_row(before: Row, now: Row) -> dict:
    same_unit = unit_key(before.unit) == unit_key(now.unit)
    ranges = [parse_range(row.reference, row.unit) if row.reference else None for row in (before, now)]
    same_range = ranges[0] == ranges[1]
    return {
        "name": now.name,
        "line": now.line,
        "before": {"value": before.value, "unit": before.unit, "status": before.status},
        "now": {"value": now.value, "unit": now.unit, "status": now.status},
        "change": change(before, now, same_range) if same_unit else "units_differ",
        "ranges_differ": not same_range,
    }


def compare_reports(before: list[str], now: list[str]) -> dict:
    old, new = by_test(read_rows(before)), by_test(read_rows(now))
    return {
        "rows": [compare_row(old[key], row) for key, row in new.items() if key in old],
        "only_now": [row.name for key, row in new.items() if key not in old],
        "only_before": [row.name for key, row in old.items() if key not in new],
    }
