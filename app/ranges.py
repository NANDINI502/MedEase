"""Printed reference ranges, and where a value lies against them."""

import re
from decimal import Decimal

from app.text import NUMBER, normalise, to_number

RANGE = re.compile(rf"\(?\s*({NUMBER})\s*(?:-|to)\s*({NUMBER})\s*\)?", re.IGNORECASE)
LIMIT_WORDS = {
    "≤": "<=",
    "≥": ">=",
    "upto": "<=",
    "up to": "<=",
    "less than": "<",
    "below": "<",
    "more than": ">",
    "greater than": ">",
    "above": ">",
}
LIMIT = re.compile(
    rf"\(?\s*(<=|>=|<|>|{'|'.join(LIMIT_WORDS)})\s*({NUMBER})\s*\)?", re.IGNORECASE
)
RANGE_IN_LINE = re.compile(
    rf"(?<![\w./-])(?<!\d,){NUMBER}\s*(?:-|to)\s*{NUMBER}(?![\w/-]|\.\d|,\d)"
    rf"|(?:<=|>=|<|>|≤|≥|\b(?:up ?to|less than|more than|greater than))\s*{NUMBER}",
    re.IGNORECASE,
)


def parse_range(
    reference: str, unit: str | None = None
) -> tuple[Decimal | None, Decimal | None, str] | None:
    text = normalise(reference)
    if unit:
        text = text.removesuffix(normalise(unit)).strip()
    if match := RANGE.fullmatch(text):
        low, high = to_number(match[1]), to_number(match[2])
        return (low, high, "between") if low < high else None
    if match := LIMIT.fullmatch(text):
        operator = LIMIT_WORDS.get(match[1].lower(), match[1])
        bound = to_number(match[2])
        return (None, bound, operator) if "<" in operator else (bound, None, operator)
    return None


def range_status(value: str, reference: str | None, unit: str | None = None) -> str:
    number = to_number(value)
    if number is None:
        return "text_result"
    bounds = parse_range(reference, unit) if reference else None
    if bounds is None:
        return "no_range"
    low, high, operator = bounds
    if low is not None and (number < low or (operator == ">" and number == low)):
        return "below"
    if high is not None and (number > high or (operator == "<" and number == high)):
        return "above"
    return "in_range"
