"""Spell out the short forms on a prescription. The language model takes no part in this.

Nothing is said about what a medicine is for, or whether it is right. A timing that could be
read in two ways is marked as unclear instead of being guessed.
"""

import re

from app.rows import read_rows
from app.text import normalise

FORM = re.compile(
    r"^(?:\d{1,2}[.)]?\s*)?(?:rx:?\s*)?(?:(?:eye|ear|nasal)\s+)?"
    r"(?:(?:tab(?:let)?|cap(?:sule)?|syp|syr(?:up)?|inj(?:ection)?|susp(?:ension)?|oint(?:ment)?|drops?|"
    r"cream|gel|lotion|sachet|inhaler|spray|neb)\b|[tc]\.)",
    re.IGNORECASE,
)
STRENGTH = re.compile(r"\d\s*(?:mg|mcg|ml|iu|gm?)\b(?!\s*/)", re.IGNORECASE)
REPORT_SECTION = re.compile(r"^(?:findings?|impression|opinion|conclusion)\b", re.IGNORECASE)

PART = r"(½|1/2|[0-4])"
DOSES = re.compile(rf"(?<![\d/.-]){PART}\s*-\s*{PART}\s*-\s*{PART}(?!\s*-?\s*\d)(?![/-])")
# 1-0-0-1 can mean evening or night, so it is left for the pharmacist.
FOUR_DOSES = re.compile(r"(?<![\d/.-])\d\s*-\s*\d\s*-\s*\d\s*-\s*\d(?![\d/-])")
EVERY_HOURS = re.compile(r"\b(?:q\s*(\d{1,2})\s*h(?:rly)?|every (\d{1,2}) (?:hours?|hrs?)|(\d{1,2}) hourly)\b", re.IGNORECASE)
DURATION = re.compile(r"(?<!every )(?<!after )\b(?:x\s*|for\s+)?(\d{1,3})\s*(day|week|wk|month)s?\b", re.IGNORECASE)
DURATION_UNIT = {"day": "for_days", "week": "for_weeks", "wk": "for_weeks", "month": "for_months"}

# How many times a day each of these means.
TIMES_A_DAY = {"once_daily": 1, "twice_daily": 2, "three_daily": 3, "four_daily": 4}
FREQUENCY = {
    "once_daily": r"o\.?d\.?|once (?:daily|a day)",
    "twice_daily": r"b\.?d\.?|b\.?i\.?d\.?|twice (?:daily|a day)",
    "three_daily": r"t\.?d\.?s\.?|t\.?i\.?d\.?|thrice (?:daily|a day)|three times (?:daily|a day)",
    "four_daily": r"q\.?i\.?d\.?|q\.?d\.?s\.?|four times (?:daily|a day)",
    "once_weekly": r"(?:once )?weekly|once a week",
    "alternate_days": r"eod|qod|alternate days?|every other day",
    "at_once": r"stat",
}
DETAIL = {
    "bedtime": r"h\.?s\.?|at bed ?time",
    "before_food": r"a\.?c\.?|bbf|before (?:food|meals?|breakfast)|empty stomach",
    "after_food": r"p\.?c\.?|after (?:food|meals?|breakfast)",
    "when_needed": r"s\.?o\.?s\.?|p\.?r\.?n\.?|(?:if|when) needed",
}
SHORT_FORMS = {
    code: re.compile(rf"(?<![A-Za-z.]){'(?:' + words + ')'}(?![A-Za-z])", re.IGNORECASE)
    for code, words in (FREQUENCY | DETAIL).items()
}
# For eyes and ears OD, AD and the like name a side, not a timing.
SIDED = re.compile(r"\b(?:eyes?|ears?|ophthalmic|drops?)\b", re.IGNORECASE)


def is_medicine(line: str) -> bool:
    return FORM.match(line) is not None or (STRENGTH.search(line) is not None and bool(_frequencies(line)))


def _frequencies(line: str) -> list[dict]:
    found = [{"code": code} for code in FREQUENCY if SHORT_FORMS[code].search(line)]
    if match := EVERY_HOURS.search(line):
        found.append({"code": "every_hours", "n": int(next(filter(None, match.groups())))})
    if (match := DOSES.search(line)) and set(match.groups()) != {"0"}:
        morning, noon, night = match.groups()
        found.append({"code": "doses", "morning": morning, "noon": noon, "night": night})
    return found


def _agree(frequencies: list[dict]) -> bool:
    """One timing, or 1-0-1 beside BD, which say the same thing."""
    if len(frequencies) < 2:
        return True
    doses = next((item for item in frequencies if item["code"] == "doses"), None)
    others = [item["code"] for item in frequencies if item["code"] != "doses"]
    if doses is None or len(others) != 1:
        return False
    taken = sum(doses[part] != "0" for part in ("morning", "noon", "night"))
    return TIMES_A_DAY.get(others[0]) == taken


def read_medicine(line: str) -> dict:
    """The timing printed on one line, as codes that the page puts into words."""
    line = normalise(line)
    frequencies = _frequencies(line)
    details = [{"code": code} for code in DETAIL if SHORT_FORMS[code].search(line)]
    sided = SIDED.search(line) is not None and SHORT_FORMS["once_daily"].search(line) is not None
    both_meals = {"before_food", "after_food"} <= {item["code"] for item in details}
    clear = _agree(frequencies) and not sided and not both_meals and not FOUR_DOSES.search(line)
    if not clear or not frequencies and not details:
        return {"unclear": True, "codes": []}
    durations = {(DURATION_UNIT[unit.lower()], int(n)) for n, unit in DURATION.findall(line)}
    if len(durations) == 1:
        ((code, n),) = durations
        details.append({"code": code, "n": n})
    return {"unclear": False, "codes": frequencies + details}


def read_prescription(lines: list[str]) -> list[dict] | None:
    """The medicine lines, or None when this is not a prescription."""
    numbers = [number for number, line in enumerate(lines, 1) if is_medicine(normalise(line))]
    medicines = [{"line": number, **read_medicine(lines[number - 1])} for number in numbers]
    if all(item["unclear"] for item in medicines):
        return None
    # A discharge summary or lab report may list medicines too, and needs the full explanation.
    has_results = any(row.line not in numbers for row in read_rows(lines))
    if has_results or any(REPORT_SECTION.match(normalise(line)) for line in lines):
        return None
    return medicines
