import json
from functools import cache
from pathlib import Path

from app.extract import to_lines

FOLDER = Path(__file__).parent
SAVED = FOLDER / "saved"

NAMES = {
    "blood_test": "Blood test",
    "chest_xray": "Chest X-ray",
    "metabolic_panel": "Sugar, cholesterol and thyroid",
}


@cache
def all_samples() -> list[dict]:
    return [
        {"id": key, "name": name, "text": (FOLDER / f"{key}.txt").read_text(encoding="utf-8")}
        for key, name in NAMES.items()
    ]


def sample_id(text: str) -> str | None:
    lines = to_lines(text)
    return next((s["id"] for s in all_samples() if to_lines(s["text"]) == lines), None)


def saved_path(key: str, language: str) -> Path:
    return SAVED / f"{key}.{language}.json"


def saved(text: str, language: str) -> dict | None:
    key = sample_id(text)
    if key is None or not saved_path(key, language).exists():
        return None
    return json.loads(saved_path(key, language).read_text(encoding="utf-8"))
