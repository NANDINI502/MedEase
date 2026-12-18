import pytest
from fastapi.testclient import TestClient

from app import samples
from app.extract import to_lines
from app.main import app
from app.prescription import read_medicine, read_prescription


def codes(line: str) -> list[str]:
    return [item["code"] for item in read_medicine(line)["codes"]]


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        ("Tab. X 500 mg BD x 5 days", ["twice_daily", "for_days"]),
        ("Tab X 500 mg 1-0-1 BD PC", ["twice_daily", "doses", "after_food"]),
        ("Tab X b.i.d. a.c. for 2 weeks", ["twice_daily", "before_food", "for_weeks"]),
        ("Cap X 1 - 1 - 1", ["doses"]),
        ("Tab X \u00bd-0-\u00bd", ["doses"]),
        ("Tab X HS", ["bedtime"]),
        ("Tab X 10 mg once weekly", ["once_weekly"]),
        ("Inj X Q8H", ["every_hours"]),
        ("Tab X SOS", ["when_needed"]),
        ("Tab X TDS", ["three_daily"]),
    ],
)
def test_short_forms(line, expected):
    assert codes(line) == expected


@pytest.mark.parametrize(
    "line",
    [
        "Tab X OD BD",  # two timings
        "Tab X 1-0-1 TDS",  # they disagree
        "Tab X 10 mg once weekly OD",
        "Eye drops X OD",  # right eye, or once a day
        "Tab X 1-0-0-1",
        "Tab X 0-0-0",
        "Tab X AC PC",
        "Tab X 500 mg",
        "Tab X 12-10-2026",  # a date
    ],
)
def test_unclear_timing_is_not_guessed(line):
    assert read_medicine(line) == {"unclear": True, "codes": []}


def test_doses_are_kept_apart():
    (doses,) = read_medicine("Tab X 1-0-2")["codes"]
    assert (doses["morning"], doses["noon"], doses["night"]) == ("1", "0", "2")


def test_reports_are_not_prescriptions():
    for sample in samples.all_samples():
        found = read_prescription(to_lines(sample["text"]))
        assert (found is not None) == (sample["id"] == "prescription"), sample["id"]
    assert read_prescription(["Impression: diabetes", "Tab X 500 mg BD"]) is None
    assert read_prescription(["Haemoglobin   10.2   g/dL   12.0 - 15.0", "Tab X 500 mg BD"]) is None


def test_endpoint_needs_no_model():
    text = next(s["text"] for s in samples.all_samples() if s["id"] == "prescription")
    body = TestClient(app).post("/api/analyze", json={"text": text, "language": "ta"}).json()
    assert [item["line"] for item in body["medicines"]] == [6, 7, 8, 9, 10]
    assert [item["unclear"] for item in body["medicines"]] == [False] * 4 + [True]
