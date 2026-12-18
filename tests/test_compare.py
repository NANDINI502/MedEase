import pytest
from fastapi.testclient import TestClient

from app import samples
from app.compare import compare_reports, test_key as key_of
from app.main import app
from app.rows import read_row, read_rows


def one(before: str, now: str) -> dict:
    (row,) = compare_reports([before], [now])["rows"]
    return row


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        ("Haemoglobin   10.2   g/dL   12.0 - 15.0   L", ("Haemoglobin", "10.2", "g/dL", "12.0 - 15.0")),
        ("1   Haemoglobin   10.2   L   12.0 - 15.0   g/dL", ("Haemoglobin", "10.2", "g/dL", "12.0 - 15.0")),
        ("Haemoglobin 10.2 g/dL 12.0 - 15.0", ("Haemoglobin", "10.2", "g/dL", "12.0 - 15.0")),
        ("Vitamin D (25-OH)   18   ng/mL   30 - 100", ("Vitamin D (25-OH)", "18", "ng/mL", "30 - 100")),
        ("Vitamin B12 412 pg/mL 197 - 771", ("Vitamin B12", "412", "pg/mL", "197 - 771")),
        ("HbA1c   6.1 %   < 5.7", ("HbA1c", "6.1", "%", "< 5.7")),
        ("hs-CRP   1.4   mg/L", ("hs-CRP", "1.4", "mg/L", None)),
    ],
)
def test_read_row(line, expected):
    row = read_row(line)
    assert (row.name, row.value, row.unit, row.reference) == expected


@pytest.mark.parametrize(
    "line",
    [
        "Name: Asha Verma   Age/Sex: 34 / F",
        "Age   34   Years / F",
        "Sample ID   12345   Pune",
        "HBsAg   Non Reactive",
        "HbA1c from 5.7 to 6.4 % falls in the prediabetes range.",
        "Cough for 2 to 3 weeks",
        "A 4 mm calcified nodule is seen.",
    ],
)
def test_lines_that_are_not_rows(line):
    assert read_row(line) is None


def test_every_numeric_sample_row_is_read():
    counts = {s["id"]: len(read_rows(samples.to_lines(s["text"]))) for s in samples.all_samples()}
    assert counts == {"blood_test": 11, "chest_xray": 0, "metabolic_panel": 10, "prescription": 0}


@pytest.mark.parametrize(
    ("before", "now", "change"),
    [
        ("10.2", "12.5", "into_range"),
        ("12.5", "10.2", "out_of_range"),
        ("9.1", "10.2", "closer"),
        ("10.2", "9.1", "further"),
        ("16.0", "15.5", "closer"),
        ("10.2", "16.0", "other_side"),
        ("13.0", "14.0", "still_in_range"),
        ("10.2", "10.20", "same"),
    ],
)
def test_change(before, now, change):
    line = "Haemoglobin   {}   g/dL   12.0 - 15.0"
    assert one(line.format(before), line.format(now))["change"] == change


def test_names_and_units_from_different_labs():
    row = one("Hb   9.1   gm/dl   12 - 15", "Haemoglobin   10.2   g/dL   12.0 - 15.0")
    assert row["change"] == "closer" and not row["ranges_differ"]
    assert key_of("ALT (SGPT)") == key_of("SGPT (ALT)")
    assert key_of("Free T3") != key_of("Total T3")


def test_unlike_results_are_not_judged():
    glucose = one("Fasting glucose   6.5   mmol/L   3.9 - 5.5", "Fasting glucose   118   mg/dL   70 - 99")
    assert glucose["change"] == "units_differ"
    ranges = one("TSH   6   uIU/mL   0.4 - 4.0", "TSH   5.5   uIU/mL   0.5 - 5.0")
    assert ranges["ranges_differ"] and ranges["change"] == "down"


def test_a_test_printed_twice_is_left_out():
    lines = ["Glucose   90   mg/dL   70 - 99", "Glucose   140   mg/dL   70 - 99"]
    assert compare_reports(lines, lines[:1])["rows"] == []


def test_compare_endpoint():
    client = TestClient(app)
    sample = samples.all_samples()[0]
    body = client.post("/api/compare", json={"before": sample["earlier"], "now": sample["text"]}).json()
    assert {row["name"]: row["change"] for row in body["rows"]}["MCHC"] == "into_range"
    assert len(body["rows"]) == 9 and body["only_now"] == ["RDW-CV", "Vitamin B12"]
    assert client.post("/api/compare", json={"before": " ", "now": "x"}).json() == {"error": "empty"}
