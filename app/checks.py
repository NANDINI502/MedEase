"""Check the model's analysis against the report before any of it is shown."""

import re
from collections import Counter

from app.claims import contradicted, contradicts_status, suggests_medicine
from app.ranges import RANGE_IN_LINE, parse_range, range_status
from app.schemas import Cited, ReportAnalysis, Result
from app.text import STRAY_SCRIPT, appears, compact, normalise, to_number, unsupported_numbers

EXPLAINED_SECTION = re.compile(
    r"^(findings?|impression|opinion|remarks?|comments?|conclusion|advice|advised)\b\s*(:|$)", re.IGNORECASE
)
# "Liver: enlarged" is a finding, so only these headings end an explained section.
OTHER_SECTION = re.compile(
    r"^(?:end of report|(?:patient|name|age|sex|gender|date|ref|referred|dr|doctor|signed|signature|"
    r"reported|verified|checked|authori[sz]ed|printed|clinical history|history|examination|"
    r"technique|procedure|indication|sample|specimen|disclaimer)\b[^:]{0,30}:)",
    re.IGNORECASE,
)
# Words shared by many test names, which do not show that a name belongs to a row.
COMMON_NAME_WORDS = set("total count serum plasma blood level test free ratio absolute".split())

ALARM = re.compile(r"\b(critical(?:ly)?|urgent(?:ly)?|immediate(?:ly)?)\b", re.IGNORECASE)
NEGATION = re.compile(r"\b(no|not|nil|without|non)\b[\s-]*(?:[\w/]+[\s-]+){0,3}$", re.IGNORECASE)


def flag_state(flag: str | None, status: str) -> str | None:
    if status not in ("below", "in_range", "above"):
        return None
    if flag is None:
        return None if status == "in_range" else "not_marked"
    mark = flag.strip(" ()[]").upper()
    if mark in ("H", "HH", "HIGH", "↑"):
        return "match" if status == "above" else "mismatch"
    if mark in ("L", "LL", "LOW", "↓"):
        return "match" if status == "below" else "mismatch"
    if mark in ("*", "**", "A", "ABNORMAL"):
        return "match" if status != "in_range" else "mismatch"
    return None


def valid_lines(numbers: list[int], lines: list[str]) -> list[int]:
    return sorted({number for number in numbers if 1 <= number <= len(lines)})


def flag_printed(flag: str, line: str) -> bool:
    """The L of mg/L and the * of 10*3/uL belong to a unit and are not flags."""
    return re.search(rf"(?<![A-Za-z/^]){re.escape(normalise(flag))}(?![\w/^])", normalise(line)) is not None


def named_in(name: str, text: str) -> bool:
    words = set(re.findall(r"\w+", normalise(name).lower())) - COMMON_NAME_WORDS
    return not words or any(appears(word, text) for word in words)


def row_line(result: Result, cited: list[int], lines: list[str]) -> int | None:
    if not named_in(result.name, " ".join(lines[number - 1] for number in cited)):
        return None
    for number in cited:
        line = lines[number - 1]
        if result.reference:
            if not appears(result.reference, line):
                continue
            # A limit of the range must not pass as the measured value.
            line = compact(line).replace(compact(result.reference), " ", 1)
        # A printed range that the model left out would otherwise show as "no range".
        elif RANGE_IN_LINE.search(normalise(line)):
            continue
        if appears(result.value, line):
            return number
    return None


def checked_results(results: list[Result], lines: list[str]) -> tuple[list[dict], set[int]]:
    kept, dropped = [], set()
    for result in results:
        cited = valid_lines(result.lines, lines)
        row = row_line(result, cited, lines)
        if row is None:
            dropped.update(cited)
            continue
        item = result.model_dump()
        item["lines"] = [row] + [number for number in cited if number != row]
        if item["unit"] and not appears(item["unit"], lines[row - 1]):
            item["unit"] = None
        if item["lab_flag"] and not flag_printed(item["lab_flag"], lines[row - 1]):
            item["lab_flag"] = None
        meaning = item["what_it_measures"]
        if unsupported_numbers(meaning, [lines[n - 1] for n in cited]) or STRAY_SCRIPT.search(meaning):
            item["what_it_measures"] = ""
        item["status"] = range_status(item["value"], item["reference"], item["unit"])
        bounds = parse_range(item["reference"], item["unit"]) if item["reference"] else None
        low, high = bounds[:2] if bounds else (None, None)
        number = to_number(item["value"])
        item["low"] = None if low is None else float(low)
        item["high"] = None if high is None else float(high)
        item["number"] = None if number is None else float(number)
        kept.append(item)

    # One sentence given for several tests cannot be right for all of them.
    meanings = Counter(item["what_it_measures"] for item in kept)
    for item in kept:
        if meanings[item["what_it_measures"]] > 1:
            item["what_it_measures"] = ""

    lab_marks = any(item["lab_flag"] for item in kept) or any(
        re.search(r"\bflag\b", line, re.IGNORECASE) for line in lines
    )
    for item in kept:
        item["flag_state"] = flag_state(item["lab_flag"], item["status"])
        if item["flag_state"] == "not_marked" and not lab_marks:
            item["flag_state"] = None
    return kept, dropped


def checked_cited(items: list[Cited], lines: list[str], anywhere: bool = False) -> list[dict]:
    kept = []
    for item in items:
        cited = valid_lines(item.lines, lines)
        sources = lines if anywhere else [lines[number - 1] for number in cited]
        if cited and not unsupported_numbers(item.text, sources) and not STRAY_SCRIPT.search(item.text):
            kept.append({"text": item.text, "lines": cited})
    return kept


def without_contradictions(items: list[Cited], results: list[dict]) -> list[Cited]:
    """Uncite the rows that show the opposite, such as a low result under "several are high"."""
    kept = []
    for item in items:
        wrong = {result["lines"][0] for result in contradicted(item.text, results)}
        kept.append(item.model_copy(update={"lines": [number for number in item.lines if number not in wrong]}))
    return kept


def required_lines(lines: list[str]) -> set[int]:
    required, in_section = set(), False
    for number, line in enumerate(lines, 1):
        text = normalise(line)
        if heading := EXPLAINED_SECTION.match(text):
            in_section = True
            if text[heading.end() :].strip():
                required.add(number)
            continue
        if OTHER_SECTION.match(text):
            in_section = False
        if in_section or RANGE_IN_LINE.search(text):
            required.add(number)
    return required


def alarm_lines(lines: list[str]) -> list[int]:
    found = []
    for number, line in enumerate(lines, 1):
        for sentence in re.split(r"(?<=[.;!?])\s+", line):
            if any(not NEGATION.search(sentence[: m.start()]) for m in ALARM.finditer(sentence)):
                found.append(number)
                break
    return found


def check_analysis(analysis: ReportAnalysis, lines: list[str]) -> dict:
    results, dropped = checked_results(analysis.results, lines)
    key_points, findings = (
        [
            item
            for item in checked_cited(without_contradictions(items, results), lines)
            if not contradicts_status(item["text"], results)
            and not suggests_medicine(item["text"], lines)
        ]
        for items in (analysis.key_points, analysis.findings)
    )

    explained = {number for item in key_points + findings for number in item["lines"]}
    rows = {number for item in results for number in item["lines"]}
    unexplained = (required_lines(lines) - explained - rows) | (dropped - rows)

    report = "\n".join(lines)
    words = [
        word.model_dump()
        for word in analysis.words
        if appears(word.term, report)
        and not unsupported_numbers(word.meaning, lines)
        and not STRAY_SCRIPT.search(word.meaning)
    ]
    return {
        "title": "" if unsupported_numbers(analysis.title, lines) else analysis.title,
        "key_points": key_points,
        "results": results,
        "findings": findings,
        "words": words[:8],
        "doctor_questions": checked_cited(analysis.doctor_questions, lines, anywhere=True)[:5],
        "suggested_questions": [
            question
            for question in analysis.suggested_questions
            if not unsupported_numbers(question, lines)
        ][:3],
        "unexplained": sorted(unexplained),
        "alarm_lines": alarm_lines(lines),
    }
