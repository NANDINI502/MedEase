import mimetypes
import secrets
from pathlib import Path
from urllib.parse import unquote

from fastapi import FastAPI, Header, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app import compare, config, extract, prescription, samples, service, urgent
from app.llm import LLMError
from app.schemas import Answer, AnalyzeRequest, AskRequest, CompareRequest, ReportAnalysis

# Windows can report .mjs as text/plain, which browsers refuse to run as a module.
mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("application/wasm", ".wasm")

app = FastAPI(title="MedEase", docs_url=None, redoc_url=None, openapi_url=None)

STATUS = {
    "demo_code": 401,
    "too_large": 413,
    "wrong_type": 415,
    "rate_limit": 429,
    "daily_limit": 429,
    "failed": 502,
}


def error(code: str, **extra) -> JSONResponse:
    return JSONResponse({"error": code, **extra}, STATUS.get(code, 422))


@app.exception_handler(extract.ExtractError)
@app.exception_handler(service.ReportError)
def report_problem(_: Request, problem) -> JSONResponse:
    return error(problem.code)


@app.exception_handler(RequestValidationError)
def bad_request(_: Request, __: RequestValidationError) -> JSONResponse:
    return JSONResponse({"error": "failed"}, 422)


def allowed(code: str | None) -> bool:
    if not config.DEMO_CODE:
        return True
    return secrets.compare_digest(unquote(code or "").encode(), config.DEMO_CODE.encode())


@app.get("/api/health")
def health():
    return {"ok": True, "model": config.LLM_MODEL}


@app.get("/api/samples")
def list_samples():
    return {"samples": samples.all_samples(), "urgent_pattern": urgent.SYMPTOMS.pattern}


@app.post("/api/extract")
def extract_file(file: UploadFile):
    data = file.file.read(config.MAX_UPLOAD_BYTES + 1)
    if len(data) > config.MAX_UPLOAD_BYTES:
        return error("too_large")
    is_pdf = data.startswith(b"%PDF")
    is_utf16 = data.startswith((b"\xff\xfe", b"\xfe\xff"))
    if is_pdf:
        text, pages = extract.from_pdf(data)
    elif (file.filename or "").lower().endswith(".txt") and (is_utf16 or b"\x00" not in data):
        text, pages = extract.from_text(data), 1
    else:
        return error("wrong_type")
    lines = extract.to_lines(text)
    if not lines and not is_pdf:
        return error("empty")
    return {"lines": lines, "text": text, "pages": pages, "scanned": is_pdf and extract.only_stamps(lines)}


@app.post("/api/analyze")
def analyze(body: AnalyzeRequest, x_demo_code: str | None = Header(None)):
    lines = service.report_lines(body.text)
    if medicines := prescription.read_prescription(lines):
        return {"lines": lines, "medicines": medicines}
    if parts := service.parts_needed(body.text):
        return {"parts": parts}
    if stored := samples.saved(body.text, body.language):
        analysis = ReportAnalysis.model_validate(stored["analysis"])
        return {"saved": True, **service.analysis_response(analysis, body.text)}
    if not allowed(x_demo_code):
        return error("demo_code")
    try:
        analysis = service.run_analysis(body)
    except LLMError as problem:
        return error(problem.code, retry_after=problem.retry_after)
    return {"saved": False, **service.analysis_response(analysis, body.text)}


@app.post("/api/compare")
def compare_reports(body: CompareRequest):
    return compare.compare_reports(service.report_lines(body.before), service.report_lines(body.now))


@app.post("/api/ask")
def ask(body: AskRequest, x_demo_code: str | None = Header(None)):
    is_urgent = urgent.urgent_symptoms(body.question)
    if service.parts_needed(body.text):
        return error("failed", urgent=is_urgent)
    stored = samples.saved(body.text, body.language)
    if stored and (raw := stored["answers"].get(body.question)):
        lines = service.report_lines(body.text)
        answer = service.settle_answer(Answer.model_validate(raw), lines, body)
        return {"saved": True, "urgent": is_urgent, **answer}
    if not allowed(x_demo_code):
        return error("demo_code", urgent=is_urgent)
    try:
        _, answer = service.run_answer(body)
    except LLMError as problem:
        return error(problem.code, retry_after=problem.retry_after, urgent=is_urgent)
    return {"saved": False, "urgent": is_urgent, **answer}


app.frontend("/", directory=Path(__file__).resolve().parent.parent / "frontend")
