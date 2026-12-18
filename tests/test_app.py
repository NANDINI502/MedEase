import io

import httpx
import openai
import pytest
from fastapi.testclient import TestClient
from reportlab.pdfgen import canvas

from app import config, extract, llm, samples, service
from app.main import app
from app.schemas import AnalyzeRequest, Answer, AskRequest, ReportAnalysis

client = TestClient(app, raise_server_exceptions=False)
BLOOD = samples.all_samples()[0]["text"]


def pdf(*lines: str) -> bytes:
    buffer = io.BytesIO()
    page = canvas.Canvas(buffer)
    for index, line in enumerate(lines):
        page.drawString(60, 780 - index * 20, line)
    page.save()
    return buffer.getvalue()


def upload(name: str, data: bytes):
    return client.post("/api/extract", files={"file": (name, data)})


def api_error(kind, status: int, message: str = "x", headers: dict | None = None):
    request = httpx.Request("POST", "http://model.test")
    return kind(message, response=httpx.Response(status, request=request, headers=headers), body=None)


def test_pages_and_saved_sample():
    assert client.get("/").status_code == 200
    assert client.get("/api/health").json()["ok"]
    body = client.post("/api/analyze", json={"text": BLOOD, "language": "en"}).json()
    assert body["saved"] and len(body["results"]) == 11


def test_extract_text_and_pdf():
    assert upload("a.txt", "Hb 10".encode("utf-16")).json()["lines"] == ["Hb 10"]
    assert upload("a.exe", b"MZ\x00").status_code == 415
    assert upload("a.txt", b"  ").json()["error"] == "empty"
    body = upload("a.pdf", pdf("Haemoglobin 10.2 g/dL 12.0 - 15.0", "Comment: repeat the test")).json()
    assert not body["scanned"] and "10.2" in body["text"]


def test_scan_with_only_a_watermark_goes_to_the_reader():
    assert upload("scan.pdf", pdf("Scanned by CamScanner")).json()["scanned"]


def test_broken_pdf_gives_a_clear_error(monkeypatch):
    def broken(*_args, **_kwargs):
        raise AttributeError("bad object")

    monkeypatch.setattr(extract, "PdfReader", broken)
    assert upload("a.pdf", b"%PDF-1.4").json() == {"error": "unreadable_file"}


def test_demo_code(monkeypatch):
    monkeypatch.setattr(config, "DEMO_CODE", "कोड")
    body = {"text": "Hb 10", "language": "en"}
    assert client.post("/api/analyze", json=body).json()["error"] == "demo_code"


def test_split_parts_keeps_every_line():
    lines = [f"Test {n}   {n}.5   mg/dL   1 - 9" for n in range(400)]
    parts = extract.split_parts("\n".join(lines), 1000)
    assert "\n".join(parts).split("\n") == lines
    assert all(len(part) <= 1000 for part in parts)


def test_bad_reply_tries_the_fallback_model(monkeypatch):
    used = []

    def request(_api, model, *_rest):
        used.append(model)
        if len(used) == 1:
            raise api_error(openai.BadRequestError, 400)
        return "ok"

    monkeypatch.setattr(config, "LLM_API_KEY", "x")
    monkeypatch.setattr(llm, "_request", request)
    assert llm.call("", "", Answer, 10) == "ok"
    assert used == [config.LLM_MODEL, config.LLM_FALLBACK_MODEL]


@pytest.mark.parametrize(
    ("message", "code", "wait"), [("tokens per day", "daily_limit", None), ("per minute", "rate_limit", 7)]
)
def test_limits(monkeypatch, message, code, wait):
    def request(*_args):
        raise api_error(openai.RateLimitError, 429, message, {"retry-after": "6.2"})

    monkeypatch.setattr(config, "LLM_API_KEY", "x")
    monkeypatch.setattr(llm, "_request", request)
    with pytest.raises(llm.LLMError) as caught:
        llm.call("", "", Answer, 10)
    assert (caught.value.code, caught.value.retry_after) == (code, wait)


def test_unconfirmed_answer_does_not_point_at_missing_lines():
    request = AskRequest(text=BLOOD, question="Is it 99?", language="en")
    answer = Answer(status="answered", text="It is 99.", lines=[])
    settled = service.settle_answer(answer, service.report_lines(BLOOD), request)
    assert settled["status"] == "unconfirmed" and "lines" not in settled["text"]


def test_line_references_are_removed_from_an_answer(monkeypatch):
    reply = Answer(status="needs_doctor", text="Haemoglobin is low (line 6). Ask your doctor.", lines=[6])
    monkeypatch.setattr(llm, "call", lambda *_args: reply)
    _, settled = service.run_answer(AskRequest(text=BLOOD, question="What should I do?", language="en"))
    assert settled["text"] == "Haemoglobin is low. Ask your doctor."


def analysis_with(text: str) -> ReportAnalysis:
    result = {
        "simple_name": "x", "unit": "g/dL", "lab_flag": None, "what_it_measures": "It shows sugar in blood.",
    }  # fmt: skip
    return ReportAnalysis(
        is_medical_report=True,
        title="",
        key_points=[{"text": text, "lines": [6, 11]}],
        results=[
            {"name": "Haemoglobin", "value": "10.2", "reference": "12.0 - 15.0", "lines": [6], **result},
            {"name": "MCHC", "value": "31.9", "reference": "31.5 - 34.5", "lines": [11], **result},
        ],
        findings=[],
        words=[],
        doctor_questions=[],
        suggested_questions=[],
    )


def test_one_meaning_for_two_tests_is_dropped():
    shown = service.analysis_response(analysis_with("x"), BLOOD)
    assert [item["what_it_measures"] for item in shown["results"]] == ["", ""]


def test_rows_that_show_the_opposite_are_not_cited():
    def cited(text: str) -> list[list[int]]:
        points = service.analysis_response(analysis_with(text), BLOOD)["key_points"]
        return [point["lines"] for point in points]

    # Line 6 is below its range, and line 11 is inside.
    assert cited("कई नतीजे कम हैं।") == [[6]]
    assert cited("कई नतीजे ज़्यादा हैं।") == []
    assert cited("कई नतीजे छपे हैं।") == [[6, 11]]


def test_an_english_reply_is_asked_again(monkeypatch):
    replies = [analysis_with("Haemoglobin is low."), analysis_with("ஹீமோகுளோபின் குறைவு.")]
    monkeypatch.setattr(llm, "call", lambda *_args: replies.pop(0))
    analysis = service.run_analysis(AnalyzeRequest(text=BLOOD, language="ta"))
    assert analysis.key_points[0].text == "ஹீமோகுளோபின் குறைவு." and not replies
