"""Read lab rows straight from the printed lines, without the language model."""

import re
from dataclasses import dataclass

from app.ranges import RANGE_IN_LINE, parse_range, range_status
from app.text import NUMBER, normalise

COLUMN_GAP = re.compile(r"\s{3,}")
VALUE = re.compile(rf"({NUMBER})\s*(\S*)")
LAST_VALUE = re.compile(rf"(?<!\S)({NUMBER})[HL*]?(?!\S)")
FLAG = re.compile(r"[HL*]{1,2}", re.IGNORECASE)
PLAIN_UNITS = set("fl pg g mg ng ratio index mm cm mmhg bpm sec secs seconds".split())
NOT_A_TEST = re.compile(
    r"(?:age|date|page|patient|name|sample|lab|reg|bill|phone|mobile|id|ref)\b", re.IGNORECASE
)


@dataclass(frozen=True)
class Row:
    name: str
    value: str
    unit: str | None
    reference: str | None
    line: int

    @property
    def status(self) -> str:
        return range_status(self.value, self.reference, self.unit)


def is_unit(text: str) -> bool:
    return "/" in text or "%" in text or text.lower() in PLAIN_UNITS


def read_row(line: str, number: int = 0) -> Row | None:
    row = _from_columns(line, number) or _from_words(normalise(line), number)
    if row is None or NOT_A_TEST.match(row.name) or not re.search(r"[A-Za-z]{2}", row.name):
        return None
    return row


def read_rows(lines: list[str]) -> list[Row]:
    return [row for number, line in enumerate(lines, 1) if (row := read_row(line, number))]


def _from_columns(line: str, number: int) -> Row | None:
    """Name   10.2   g/dL   12.0 - 15.0   L, with the later columns in any order."""
    columns = [normalise(column) for column in COLUMN_GAP.split(line.strip())]
    # A serial number may come before the name.
    start = next((i for i, column in enumerate(columns) if re.search(r"[A-Za-z]{2}", column)), None)
    if start is None:
        return None
    rest = columns[start + 1 :]
    found = next(((i, match) for i, c in enumerate(rest) if (match := VALUE.fullmatch(c))), None)
    if found is None:
        return None
    index, match = found
    attached = match[2]
    if attached and not (is_unit(attached) or FLAG.fullmatch(attached)):
        return None
    others = rest[:index] + rest[index + 1 :]
    unit = next((text for text in [attached, *others] if is_unit(text) and not parse_range(text)), None)
    reference = next((text for text in others if parse_range(text, unit)), None)
    if unit is None and reference is None:
        return None
    return Row(columns[start], match[1], unit, reference, number)


def _from_words(line: str, number: int) -> Row | None:
    """Haemoglobin 10.2 g/dL 12.0 - 15.0, as photos are often read."""
    ranges = list(RANGE_IN_LINE.finditer(line))
    if not ranges:
        return None
    before = line[: ranges[-1].start()]
    values = list(LAST_VALUE.finditer(before))
    if not values:
        return None
    name = before[: values[-1].start()].strip(" :.-")
    words = before[values[-1].end() :].split()
    unit = next((word for word in words if is_unit(word)), None)
    return Row(name, values[-1][1], unit, ranges[-1][0], number)
