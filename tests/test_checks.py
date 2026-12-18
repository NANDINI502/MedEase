import json

import pytest

from app import checks, samples
from app.schemas import ReportAnalysis, Result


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
    assert checks.range_status(value, reference, unit) == status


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
    assert checks.urgent_symptoms(question)


@pytest.mark.parametrize("question", ["What is ferritin?", "Mera haemoglobin kitna hai?"])
def test_ordinary_questions_are_not_urgent(question):
    assert not checks.urgent_symptoms(question)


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
