# MedEase

MedEase explains synthetic medical reports in simple language. It shows what each line means, compares numeric results with the reference range printed in the report, answers questions using only that report, and prepares questions to discuss with a doctor.

MedEase does not diagnose, prescribe medicine, or replace a doctor. Use the included demo reports or made-up reports only.

## What it does

- Explains lab reports and medical text line by line.
- Shows the original report beside the explanation.
- Highlights the source lines behind each explanation.
- Compares a result only when the report prints a readable reference range.
- Supports English, Hindi, Hinglish, Marathi, Tamil, and Bengali.
- Accepts pasted text, PDF files, text files, photos, and scans.
- Reads photos in the browser; photos are not uploaded for OCR.
- Answers follow-up questions using only the uploaded report.
- Compares the numbers with an earlier report, without using the language model.
- Saves reports by person, only in the browser and only when asked.
- Spells out the printed short forms on a prescription (1-0-1, BD, SOS) without using the language model. An unclear timing is never guessed.
- Takes a spoken question in browsers that support it. The browser may send the voice to its maker.
- Creates a printable sheet for the doctor, and a WhatsApp message that leaves out the patient's name.

## Working flow

1. The page opens on a demo report. Press "Use my own report" to paste text, upload a PDF/photo/text file, or choose another sample.
2. If the input is a photo or scan, review the extracted text and correct any number or decimal point.
3. MedEase sends the report text to the configured language model for wording.
4. The backend checks cited lines, numbers, flags, range status, and medicine advice before showing the result.
5. Read the plain-language summary, result cards, findings, and source-line citations.
6. Add an earlier report to see what changed, ask a follow-up question, or print or share the doctor sheet.
7. Save the report under a person's name to open or compare it later on the same device.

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
tests/     Backend tests, run with `uv run pytest`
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
- Saved reports are not encrypted. Anyone who can use the browser can open them.
- The Marathi, Tamil, and Bengali wording still needs a check by native speakers.
- A missing range is shown as “No range to compare”; MedEase never invents a range.
- Urgent symptoms should be handled through local emergency services, not this app.
