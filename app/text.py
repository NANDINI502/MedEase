"""Text helpers shared by every check."""

import re
import unicodedata
from decimal import Decimal

NUMBER = r"\d+(?:,\d+)*(?:\.\d+)?"
# Digits that belong to a name (B12, HbA1c, CA-125, 25-OH) are not numbers.
NUMBER_IN_TEXT = re.compile(rf"(?<![A-Za-z\d.,])(?<![A-Za-z]-){NUMBER}(?!\d|-[A-Z])")

# The model sometimes slips a Chinese or Japanese character into another language.
STRAY_SCRIPT = re.compile(r"[\u3040-\u30ff\u3400-\u9fff]")


def normalise(text: str) -> str:
    text = "".join(
        str(unicodedata.digit(char)) if char.isdecimal() and not char.isascii() else char
        for char in text
    )
    text = re.sub(r"[\u2010-\u2015\u2212]", "-", text)
    text = re.sub(r"[\u2018\u2019]", "'", text)
    return re.sub(r"\s+", " ", text).strip()


def to_number(text: str) -> Decimal | None:
    text = normalise(text)
    if not re.fullmatch(NUMBER, text):
        return None
    return Decimal(text.replace(",", ""))


def compact(text: str) -> str:
    return re.sub(r"\s*-\s*", "-", normalise(text)).lower()


def appears(token: str, line: str) -> bool:
    """Whole-token match, so that 4 is not found inside 4.4."""
    token, line = compact(token), compact(line)
    if not token:
        return False
    before = after = ""
    if token[0].isdigit():
        before = r"(?<!\d)(?<!\d[.,])"
    elif token[0].isalpha():
        before = r"(?<![a-z])"
    if token[-1].isdigit():
        after = r"(?![.,]?\d)"
    elif token[-1].isalpha():
        after = r"(?![a-z])"
    return re.search(before + re.escape(token) + after, line) is not None


def numbers_in(text: str) -> set[Decimal]:
    found = NUMBER_IN_TEXT.findall(normalise(text))
    return {Decimal(number.replace(",", "")) for number in found}


def unsupported_numbers(text: str, sources: list[str]) -> list[str]:
    allowed: set[Decimal] = set()
    for source in sources:
        allowed |= numbers_in(source)
    return sorted(str(number) for number in numbers_in(text) - allowed)
