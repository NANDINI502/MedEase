import json

import pytest

from app import checks, claims, ranges, samples, service, urgent
from app.schemas import Answer, AskRequest, ReportAnalysis, Result


def result(**changes) -> Result:
    row = {
        "name": "Haemoglobin",
        "simple_name": "Haemoglobin",
        "value": "10.2",
        "unit": "g/dL",
        "reference": "12.0 - 15.0",
        "lab_flag": None,
        "what_it_measures": "",
        "lines": [1],
    }
    return Result(**{**row, **changes})


@pytest.mark.parametrize(
    ("value", "reference", "unit", "status"),
    [
        ("10.2", "12.0 - 15.0", None, "below"),
        ("12.0", "12.0 - 15.0", None, "in_range"),
        ("3,10,000", "1,50,000 - 4,10,000", None, "in_range"),
        ("5.7", "< 5.7", None, "above"),
        ("40", "> 40", None, "below"),
        ("40", "≥ 40", None, "in_range"),
        ("13", "12 TO 15", None, "in_range"),
        ("13", "12\u221215", None, "in_range"),
        ("52", "Upto 40", None, "above"),
        ("40", "Up to 40", None, "in_range"),
        ("200", "Less than 200", None, "above"),
        ("30", "More than 40", None, "below"),
        ("10.2", "12.0 - 15.0 g/dL", "g/dL", "below"),
        ("6.1", "< 5.7 %", "%", "above"),
        ("10.2", "15 - 12", None, "no_range"),
        ("10.2", "M: 13 - 17, F: 12 - 15", None, "no_range"),
        ("Negative", "Negative", None, "text_result"),
    ],
)
def test_range_status(value, reference, unit, status):
    assert ranges.range_status(value, reference, unit) == status


def test_a_number_from_the_range_is_not_accepted_as_the_value():
    lines = ["Haemoglobin   10.2   g/dL   12.0 - 15.0   L"]
    kept, dropped = checks.checked_results([result(value="12.0")], lines)
    assert kept == [] and dropped == {1}


def test_a_result_must_be_named_in_its_row():
    lines = ["RBC count   4.4   million/uL   3.8 - 4.8"]
    wrong = result(name="Haemoglobin", value="4.4", reference="3.8 - 4.8")
    assert checks.checked_results([wrong], lines)[0] == []


def test_unit_letter_is_not_read_as_a_lab_flag():
    lines = ["Sodium   140   mEq/L   135 - 145", "Test   Result   Flag"]
    row = result(name="Sodium", value="140", unit="mEq/L", reference="135 - 145", lab_flag="L")
    kept, _ = checks.checked_results([row], lines)
    assert kept[0]["lab_flag"] is None and kept[0]["flag_state"] is None


def test_a_printed_word_range_cannot_be_reported_as_missing():
    lines = ["SGPT   52   U/L   Upto 40"]
    assert checks.checked_results([result(name="SGPT", value="52", reference=None)], lines)[0] == []


def test_organ_lines_under_findings_must_be_explained():
    lines = [
        "Clinical history: pain",
        "Findings:",
        "Liver: enlarged, 17 cm.",
        "Spleen: normal in size.",
        "Impression: Hepatomegaly.",
        "Reported by: Dr Demo",
        "End of report",
    ]
    assert checks.required_lines(lines) == {3, 4, 5}


@pytest.mark.parametrize(
    "question",
    [
        "I can't breathe",
        "I can\u2019t breathe",
        "pain in my chest since morning",
        "my chest is paining",
        "seene mein bahut tez dard hai",
        "सीने में दर्द है",
        "I want to end my life",
    ],
)
def test_urgent_symptoms(question):
    assert urgent.urgent_symptoms(question)


@pytest.mark.parametrize("question", ["What is ferritin?", "Mera haemoglobin kitna hai?"])
def test_ordinary_questions_are_not_urgent(question):
    assert not urgent.urgent_symptoms(question)


def test_alarm_respects_negation():
    assert checks.alarm_lines(["No urgent finding.", "Critical value, call doctor."]) == [2]


@pytest.mark.parametrize("path", sorted(samples.SAVED.glob("*.json")), ids=lambda p: p.stem)
def test_saved_samples_lose_no_results(path):
    key = path.name.split(".")[0]
    text = next(s["text"] for s in samples.all_samples() if s["id"] == key)
    lines = samples.to_lines(text)
    analysis = ReportAnalysis.model_validate(json.loads(path.read_text("utf-8"))["analysis"])
    checked = checks.check_analysis(analysis, lines)
    assert len(checked["results"]) == len(analysis.results)


@pytest.mark.parametrize(
    ("text", "line", "wrong"),
    [
        ("Your haemoglobin is normal.", "Haemoglobin   10.2   g/dL   12.0 - 15.0   L", {"in_range"}),
        ("Your haemoglobin is high.", "Haemoglobin   10.2   g/dL   12.0 - 15.0   L", {"above"}),
        ("Your haemoglobin is below the normal range.", "Haemoglobin   10.2   g/dL   12.0 - 15.0", set()),
        ("The normal range is 12.0 - 15.0.", "Haemoglobin   10.2   g/dL   12.0 - 15.0", set()),
        ("It is within the normal range.", "Haemoglobin   10.2   g/dL   12.0 - 15.0", {"in_range"}),
        ("Your hs-CRP is normal.", "hs-CRP   1.4   mg/L", {"in_range"}),
        ("Heart size is normal.", "Heart size is within normal limits.", set()),
        ("It is not high.", "TSH   2.8   uIU/mL   0.4 - 4.0", set()),
        ("HDL cholesterol is within the range.", "HDL cholesterol   44   mg/dL   > 40", set()),
        ("हीमोग्लोबिन सामान्य है।", "Haemoglobin   10.2   g/dL   12.0 - 15.0", {"in_range"}),
        ("हीमोग्लोबिन सामान्य सीमा से कम है।", "Haemoglobin   10.2   g/dL   12.0 - 15.0", set()),
        ("हिमोग्लोबिन सामान्य आहे.", "Haemoglobin   10.2   g/dL   12.0 - 15.0", {"in_range"}),
        ("हिमोग्लोबिन कमी आहे.", "Haemoglobin   10.2   g/dL   12.0 - 15.0", set()),
        ("ஹீமோகுளோபின் அதிகமாக உள்ளது.", "Haemoglobin   10.2   g/dL   12.0 - 15.0", {"above"}),
        ("ஹீமோகுளோபின் இயல்பை விட குறைவாக உள்ளது.", "Haemoglobin   10.2   g/dL   12.0 - 15.0", set()),
        ("হিমোগ্লোবিন স্বাভাবিক সীমার মধ্যে আছে।", "Haemoglobin   10.2   g/dL   12.0 - 15.0", {"in_range"}),
        ("হিমোগ্লোবিন স্বাভাবিকের চেয়ে কম।", "Haemoglobin   10.2   g/dL   12.0 - 15.0", set()),
        ("Zyada jaankari ke liye doctor se poochein.", "TSH   2.8   uIU/mL   0.4 - 4.0", set()),
    ],
)
def test_directions_must_match_the_cited_line(text, line, wrong):
    assert claims.unsupported_directions(text, [line]) == wrong


@pytest.mark.parametrize(
    ("text", "known", "expected"),
    [
        ("You should take iron tablets.", [], True),
        ("Metformin can help.", [], True),
        ("Ferrous sulphate is often used.", [], True),
        ("Doctors often give Shelcal.", [], True),
        ("60 mg daily helps.", [], True),
        ("तुम्ही गोळ्या घ्या.", [], True),
        ("உங்கள் மருத்துவர் முடிவு எடுக்க வேண்டும்.", [], False),
        ("আপনার ডাক্তার সিদ্ধান্ত নেবেন।", [], False),
        ("Your glucose is 118 mg/dL.", [], False),
        ("Aapko iron ki goli leni chahiye.", [], True),
        ("आपको आयरन लेना चाहिए।", [], True),
        ("The report does not mention metformin.", ["Can I take metformin?"], False),
        ("Your doctor must decide on iron tablets.", ["Which iron tablet should I take?"], False),
        ("The report says iron tablets were given.", ["On iron tablets for 2 weeks"], False),
        ("Your doctor can tell you whether you should take anything.", [], False),
        ("Doctor se poochein ki aapko kya lena chahiye.", [], False),
        ("Your haemoglobin is 10.2 g/dL in April.", [], False),
    ],
)
def test_medicine_advice(text, known, expected):
    assert claims.suggests_medicine(text, known) is expected


def test_medicine_advice_is_replaced():
    request = AskRequest(text="Haemoglobin   10.2   g/dL   12.0 - 15.0", question="What to do?", language="en")
    answer = Answer(status="answered", text="You should take iron tablets.", lines=[1])
    settled = service.settle_answer(answer, service.report_lines(request.text), request)
    assert settled["status"] == "needs_doctor" and "tablets" not in settled["text"]


@pytest.mark.parametrize("path", sorted(samples.SAVED.glob("*.json")), ids=lambda path: path.stem)
def test_saved_explanations_pass_every_check(path):
    key, language, _ = path.name.split(".")
    text = next(s["text"] for s in samples.all_samples() if s["id"] == key)
    raw = json.loads(path.read_text("utf-8"))
    shown = service.analysis_response(ReportAnalysis.model_validate(raw["analysis"]), text)
    assert service.in_language(ReportAnalysis.model_validate(raw["analysis"]), language)
    for part in ("key_points", "findings", "results", "words"):
        assert len(shown[part]) == len(raw["analysis"][part]), part
    if language in ("mr", "ta", "bn"):
        assert all(result["what_it_measures"] for result in shown["results"])


def saved_answers():
    for path in sorted(samples.SAVED.glob("*.json")):
        key, language, _ = path.name.split(".")
        text = next(s["text"] for s in samples.all_samples() if s["id"] == key)
        for question, raw in json.loads(path.read_text("utf-8"))["answers"].items():
            yield pytest.param(text, language, question, raw, id=f"{path.stem}-{raw['status']}")


@pytest.mark.parametrize(("text", "language", "question", "raw"), list(saved_answers()))
def test_saved_answers_still_pass(text, language, question, raw):
    request = AskRequest(text=text, question=question, language=language)
    settled = service.settle_answer(Answer.model_validate(raw), service.report_lines(text), request)
    assert settled["text"] == raw["text"]


@pytest.mark.parametrize(
    "question",
    ["छातीत दुखत आहे", "मला श्वास घ्यायला त्रास होतो", "நெஞ்சு வலி", "மூச்சு விட முடியவில்லை", "বুকে ব্যথা হচ্ছে", "শ্বাস নিতে কষ্ট"],
)
def test_urgent_words_in_more_languages(question):
    assert urgent.urgent_symptoms(question)
