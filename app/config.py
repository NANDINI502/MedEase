import os

from dotenv import load_dotenv

load_dotenv()

LLM_BASE_URL = os.getenv("LLM_BASE_URL", "https://api.groq.com/openai/v1")
LLM_API_KEY = os.getenv("LLM_API_KEY", "").strip()
LLM_MODEL = os.getenv("LLM_MODEL", "openai/gpt-oss-120b")
LLM_FALLBACK_MODEL = os.getenv("LLM_FALLBACK_MODEL", "openai/gpt-oss-20b")
MAX_REPORT_CHARS = int(os.getenv("MAX_REPORT_CHARS", "6000"))
DEMO_CODE = os.getenv("DEMO_CODE", "")

MAX_UPLOAD_BYTES = 4 * 1024 * 1024
MAX_INPUT_CHARS = 100_000
