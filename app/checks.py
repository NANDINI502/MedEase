import re
import unicodedata
from decimal import Decimal

from app.schemas import Cited, ReportAnalysis, Result

NUMBER = r"\d+(?:,\d+)*(?:\.\d+)?"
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
# Digits that belong to a name (B12, HbA1c, CA-125, 25-OH) are not numbers.
NUMBER_IN_TEXT = re.compile(rf"(?<![A-Za-z\d.,])(?<![A-Za-z]-){NUMBER}(?!\d|-[A-Z])")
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

DIRECTIONS = {
    "above": re.compile(r"\b(high|higher|above|raised|elevated|upar|zyada|jyada)\b|ऊपर|ज़्यादा|ज्यादा|अधिक"),
    "below": re.compile(r"\b(low|lower|below|neeche|niche|kam)\b|नीचे|(?<![\u0900-\u097f])कम(?![\u0900-\u097f])"),
    "in_range": re.compile(r"\b(normal|within|inside)\b|सामान्य"),
}
NAME_ONLY = re.compile(r"(high|low)[- ](density|sensitivity)")

ALARM = re.compile(r"\b(critical(?:ly)?|urgent(?:ly)?|immediate(?:ly)?)\b", re.IGNORECASE)
NEGATION = re.compile(r"\b(no|not|nil|without|non)\b[\s-]*(?:[\w/]+[\s-]+){0,3}$", re.IGNORECASE)

SYMPTOMS = re.compile(
    "|".join(
        [
            r"chest (?:is )?(?:pain|hurt|pressure|tight)",
            r"(?:pain|pressure|tightness) in (?:my |the )?chest",
            r"(?:trouble|difficulty|hard to|unable to|cannot|can't|cant) (?:in )?breath",
            r"short(?:ness)? of breath",
            r"\bfaint(?:ed|ing)?\b",
            r"passed? out",
            r"(?:heavy|severe|a lot of) bleeding",
            r"bleeding (?:a lot|heavily)",
            r"(?:kill|hurt|harm)(?:ing)? myself",
            r"suicid",
            r"end(?:ing)? my life",
            r"want to die",
            r"(?:seene|sine|chhati|chati|chest) (?:mein|me) (?:(?:bahut|tez|tej) )*(?:dard|jalan)",
            r"saans (?:lene )?(?:mein |me )?(?:takleef|dikkat|problem|nahi|nahin|phool)",
            r"\bbehosh",
            r"(?:bahut|zyada|jyada) (?:khoon|bleeding)",
            r"khud ?ko (?:nuksaan|hurt|chot|maar)",
            r"(?:mar|marr) (?:jaana|jana) (?:chahta|chahti|chah)",
            r"aatmahatya|atmahatya|khudkushi",
            r"(?:सीने|छाती) में (?:बहुत |तेज़ |तेज )*(?:दर्द|जलन)",
            r"(?:सांस|साँस) (?:लेने )?(?:में )?(?:तकलीफ|तकलीफ़|दिक्कत|नहीं|फूल)",
            r"बेहोश",
            r"(?:बहुत|ज़्यादा|ज्यादा) (?:खून|ख़ून)",
            r"(?:खुद|ख़ुद) को (?:नुकसान|नुक़सान|चोट|मार)",
            r"मर(?:ना| जाना) चाह",
            r"आत्महत्या|खुदकुशी|ख़ुदकुशी",
        ]
    ),
    re.IGNORECASE,
)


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


def numbers_in(text: str) -> set[Decimal]:
    found = NUMBER_IN_TEXT.findall(normalise(text))
    return {Decimal(number.replace(",", "")) for number in found}


def unsupported_numbers(text: str, sources: list[str]) -> list[str]:
    allowed: set[Decimal] = set()
    for source in sources:
        allowed |= numbers_in(source)
    return sorted(str(number) for number in numbers_in(text) - allowed)


def valid_lines(numbers: list[int], lines: list[str]) -> list[int]:
    return sorted({number for number in numbers if 1 <= number <= len(lines)})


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
        if unsupported_numbers(item["what_it_measures"], [lines[n - 1] for n in cited]):
            item["what_it_measures"] = ""
        item["status"] = range_status(item["value"], item["reference"], item["unit"])
        bounds = parse_range(item["reference"], item["unit"]) if item["reference"] else None
        low, high = bounds[:2] if bounds else (None, None)
        number = to_number(item["value"])
        item["low"] = None if low is None else float(low)
        item["high"] = None if high is None else float(high)
        item["number"] = None if number is None else float(number)
        kept.append(item)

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
        if cited and not unsupported_numbers(item.text, sources):
            kept.append({"text": item.text, "lines": cited})
    return kept


def contradicts_status(text: str, results: list[dict]) -> bool:
    """True when a sentence calls a named result high, low or normal and Python disagrees."""
    text = NAME_ONLY.sub("", normalise(text).lower())
    said = {direction for direction, words in DIRECTIONS.items() if words.search(text)}
    # "Above the normal range" means above. With both directions we cannot tell which is which.
    if said & {"above", "below"}:
        said.discard("in_range")
    if len(said) != 1:
        return False
    return any(
        appears(re.sub(r"\s*\(.*?\)", "", item["name"]), text) and item["status"] not in said
        for item in results
    )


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


def urgent_symptoms(question: str) -> bool:
    return SYMPTOMS.search(normalise(question)) is not None


def check_analysis(analysis: ReportAnalysis, lines: list[str]) -> dict:
    results, dropped = checked_results(analysis.results, lines)
    key_points, findings = (
        [
            item
            for item in checked_cited(items, lines)
            if not contradicts_status(item["text"], results)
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
        if appears(word.term, report) and not unsupported_numbers(word.meaning, lines)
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
