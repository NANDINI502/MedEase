# MedEase

MedEase explains synthetic medical reports in simple language. It shows what each line means, compares numeric results with the reference range printed in the report, answers questions using only that report, and prepares questions to discuss with a doctor.

MedEase does not diagnose, prescribe medicine, or replace a doctor. Use the included demo reports or made-up reports only.

## What it does

- Explains lab reports and medical text line by line.
- Shows the original report beside the explanation.
- Highlights the source lines behind each explanation.
- Compares a result only when the report prints a readable reference range.
- Supports English, Hindi, and Hinglish.
- Accepts pasted text, PDF files, text files, photos, and scans.
- Reads photos in the browser; photos are not uploaded for OCR.
- Answers follow-up questions using only the uploaded report.
- Creates a printable list of questions for a doctor.

## Working flow

1. Choose a demo report, paste report text, or upload a PDF/photo/text file.
2. If the input is a photo or scan, review the extracted text and correct any number or decimal point.
3. MedEase sends the report text to the configured language model for wording.
4. The backend checks cited lines, numbers, flags, and range status before showing the result.
5. Read the plain-language summary, result cards, findings, and source-line citations.
6. Ask a follow-up question or print the doctor-question sheet.

## Run locally

Requirements: Python 3.12 and [uv](https://docs.astral.sh/uv/).

```powershell
uv sync
uv run uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000.

Create a `.env` file in the project root:

```env
LLM_BASE_URL=https://api.groq.com/openai/v1
LLM_API_KEY=your_groq_api_key
LLM_MODEL=openai/gpt-oss-120b
LLM_FALLBACK_MODEL=openai/gpt-oss-20b
MAX_REPORT_CHARS=6000
DEMO_CODE=
```

Never commit `.env` or expose the API key in frontend code.

## Project structure

```text
app/       FastAPI routes, extraction, checks, prompts, and model calls
frontend/  Plain HTML, CSS, JavaScript, fonts, PDF.js, and Tesseract assets
```

## Deployment

The project is configured for Vercel with `vercel.json`.

Set `LLM_API_KEY` as a sensitive production environment variable, then deploy:

```powershell
npx.cmd vercel --prod
```

Live demo: https://medease-nu.vercel.app

## Safety notes

- This is a demo and is not medical advice.
- Do not upload real patient reports.
- A missing range is shown as “No range to compare”; MedEase never invents a range.
- Urgent symptoms should be handled through local emergency services, not this app.
